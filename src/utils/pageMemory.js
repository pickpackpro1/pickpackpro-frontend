import { useEffect, useRef, useState } from 'react';
import { getSession } from './auth';
import { claimPreloadedAnswers, releasePreloadedAnswers } from './pagePreload';
import { API_MUTATION_EVENT_NAME } from './toast';

// Keeps the last list each page showed, so opening the page again shows it straight away while fresh
// data loads. Kept per user, in this browser tab only, and always replaced by the fresh answer.
const STORAGE_PREFIX = 'pickpackpro-page-memory:';
export const PAGE_MEMORY_MAX_AGE_MS = 2 * 60 * 60 * 1000;
const MAX_STORED_CHARS = 400_000;
const memory = new Map();
const forgetListeners = new Set();

const getUserKey = () => {
  const session = getSession();
  return String(session?.userId || session?.id || '').trim();
};

const isUsable = (entry, userKey) =>
  Boolean(entry && userKey && entry.userKey === userKey && Date.now() - Number(entry.savedAt || 0) <= PAGE_MEMORY_MAX_AGE_MS);

export const recallPage = (pageKey) => {
  const userKey = getUserKey();
  const kept = memory.get(pageKey);
  if (kept) return isUsable(kept, userKey) ? kept.value : null;

  try {
    const stored = JSON.parse(window.sessionStorage.getItem(STORAGE_PREFIX + pageKey) || 'null');
    return isUsable(stored, userKey) ? stored.value : null;
  } catch {
    return null;
  }
};

export const rememberPage = (pageKey, value) => {
  const userKey = getUserKey();
  if (!userKey) return;

  const entry = { userKey, savedAt: Date.now(), value };
  memory.set(pageKey, entry);
  try {
    const text = JSON.stringify(entry);
    if (text.length <= MAX_STORED_CHARS) window.sessionStorage.setItem(STORAGE_PREFIX + pageKey, text);
    else window.sessionStorage.removeItem(STORAGE_PREFIX + pageKey);
  } catch {
    // Storage may be full or blocked; the in-memory copy still works.
  }
};

export const onPagesForgotten = (listener) => forgetListeners.add(listener);

export const forgetPages = () => {
  memory.clear();
  try {
    Object.keys(window.sessionStorage)
      .filter((key) => key.startsWith(STORAGE_PREFIX))
      .forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // Nothing stored.
  }
  forgetListeners.forEach((listener) => listener());
};

if (typeof window !== 'undefined') {
  // A deleted record must never reappear, even for the moment before fresh data arrives.
  window.addEventListener(API_MUTATION_EVENT_NAME, (event) => {
    const { method = '', url = '' } = event?.detail || {};
    if (String(method).toUpperCase() === 'DELETE' || /delete|void|cancel/i.test(String(url))) forgetPages();
  });
}

export const usePageMemory = (pageKey) => {
  const [{ remembered, openedFromPreload }] = useState(() => {
    const kept = recallPage(pageKey);
    return { remembered: kept, openedFromPreload: !kept && claimPreloadedAnswers(window.location.pathname) };
  });
  const isQuietLoad = useRef(Boolean(remembered));
  const newestLoads = useRef({});

  return {
    remembered,
    openedFromPreload,
    // Only the first load after opening the page is quiet, and only when there is something to show meanwhile.
    shouldShowLoader: () => {
      const show = !isQuietLoad.current;
      isQuietLoad.current = false;
      return show;
    },
    // Call at the start of a load. The returned check is true until a newer load starts, so an older answer that
    // arrives late (a search typed while the list was loading) never replaces a newer one.
    // Lists that load separately on one page each pass their own name.
    startLoad: (listName = 'main') => {
      const thisLoad = (newestLoads.current[listName] || 0) + 1;
      newestLoads.current[listName] = thisLoad;
      return () => thisLoad === newestLoads.current[listName];
    },
    loadQuietly: () => {
      isQuietLoad.current = true;
    },
    remember: (value) => rememberPage(pageKey, value),
  };
};

const REFRESH_AFTER_PRELOAD_MS = 400;

// A page opened with an answer that was loaded earlier in the background shows it at once, then loads fresh data.
export const useRefreshAfterPreload = (pageMemory, reload) => {
  const latestReload = useRef(reload);
  useEffect(() => {
    latestReload.current = reload;
  });
  const { openedFromPreload } = pageMemory;

  useEffect(() => {
    if (!openedFromPreload) return undefined;

    const timer = window.setTimeout(() => {
      releasePreloadedAnswers();
      pageMemory.loadQuietly();
      latestReload.current();
    }, REFRESH_AFTER_PRELOAD_MS);
    return () => window.clearTimeout(timer);
    // Runs once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
};
