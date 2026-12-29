import { useRef, useState } from 'react';
import { getSession } from './auth';
import { API_MUTATION_EVENT_NAME } from './toast';

// Keeps the last list each page showed, so opening the page again shows it straight away while fresh
// data loads. Kept per user, in this browser tab only, and always replaced by the fresh answer.
const STORAGE_PREFIX = 'pickpackpro-page-memory:';
const MAX_AGE_MS = 2 * 60 * 60 * 1000;
const MAX_STORED_CHARS = 400_000;
const memory = new Map();

const getUserKey = () => {
  const session = getSession();
  return String(session?.userId || session?.id || '').trim();
};

const isUsable = (entry, userKey) =>
  Boolean(entry && userKey && entry.userKey === userKey && Date.now() - Number(entry.savedAt || 0) <= MAX_AGE_MS);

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

export const forgetPages = () => {
  memory.clear();
  try {
    Object.keys(window.sessionStorage)
      .filter((key) => key.startsWith(STORAGE_PREFIX))
      .forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // Nothing stored.
  }
};

if (typeof window !== 'undefined') {
  // A deleted record must never reappear, even for the moment before fresh data arrives.
  window.addEventListener(API_MUTATION_EVENT_NAME, (event) => {
    const { method = '', url = '' } = event?.detail || {};
    if (String(method).toUpperCase() === 'DELETE' || /delete|void|cancel/i.test(String(url))) forgetPages();
  });
}

export const usePageMemory = (pageKey) => {
  const [remembered] = useState(() => recallPage(pageKey));
  const isQuietLoad = useRef(Boolean(remembered));

  return {
    remembered,
    // Only the first load after opening the page is quiet, and only when there is something to show meanwhile.
    shouldShowLoader: () => {
      const show = !isQuietLoad.current;
      isQuietLoad.current = false;
      return show;
    },
    remember: (value) => rememberPage(pageKey, value),
  };
};
