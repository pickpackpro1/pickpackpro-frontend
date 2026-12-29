import { getSession } from './auth';
import { getOpening, runOpeningSteps } from './opening';
import { onPagesForgotten, PAGE_MEMORY_MAX_AGE_MS, recallPage, rememberPage } from './pageMemory';
import { getFirstRequests, getPagesForRole } from './pageRequests';

// Loads the other pages' data quietly once the open page has finished, so the first visit to a page can show it at once.
// A page only ever uses these answers at the moment it opens, and always loads fresh data right after.
const ANSWER_PREFIX = 'answer:';
const START_DELAY_MS = 1000;
const RESTART_AFTER_DELETE_MS = 5000;
const CHECK_AGAIN_MS = 250;
const PAGES_AT_ONCE = 2;
// Attendance must be live, so a check-in button never shows an old state. The audit log is several megabytes.
const PAGES_NEVER_PRELOADED = ['/tasks', '/audit-log'];

const claimed = new Map();
let role = '';

export const claimPreloadedAnswers = (path) => {
  claimed.clear();
  const requests = PAGES_NEVER_PRELOADED.includes(path) ? [] : getFirstRequests(role, path);
  const answers = requests.map((url) => recallPage(ANSWER_PREFIX + url));
  if (!answers.length || answers.some((answer) => !answer)) return false;

  requests.forEach((url, index) => claimed.set(url, answers[index]));
  return true;
};

export const releasePreloadedAnswers = () => claimed.clear();

export const takePreloadedAnswer = (requestUrl) => {
  const answer = claimed.get(requestUrl);
  if (!answer) return null;

  claimed.delete(requestUrl);
  return new Response(answer, { status: 200, headers: { 'content-type': 'application/json' } });
};

export const createPagePreloader = ({ fetchAnswer, isPageLoading, loadPageCode }) => {
  // These pages keep their own last list, so they need nothing from here.
  const openedPages = new Set();
  let timer = 0;
  let isWorking = false;
  let version = 0;
  let startedFor = '';

  const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

  const waitForQuietMoment = async () => {
    while (isPageLoading() || document.visibilityState === 'hidden') await wait(CHECK_AGAIN_MS);
  };

  const isNeeded = (path) => {
    openedPages.add(window.location.pathname);
    return !openedPages.has(path) && getFirstRequests(role, path).some((url) => !recallPage(ANSWER_PREFIX + url));
  };

  const getPagesToPreload = () => getPagesForRole(role).filter((path) => !PAGES_NEVER_PRELOADED.includes(path));

  const loadPage = async (path, startVersion) => {
    if (!isNeeded(path)) return;
    await Promise.all(getFirstRequests(role, path).map(async (url) => {
      const answer = await fetchAnswer(url);
      if (answer && startVersion === version) rememberPage(ANSWER_PREFIX + url, answer);
    }));
  };

  // While the opening motion plays nobody is working yet, so everything loads at the same time.
  const preloadDuringOpening = async () => {
    version += 1;
    openedPages.clear();
    window.clearTimeout(timer);
    isWorking = true;
    const startVersion = version;
    const waitForOpenPage = async () => {
      do await wait(CHECK_AGAIN_MS); while (isPageLoading());
    };
    await runOpeningSteps([
      waitForOpenPage,
      () => loadPageCode(role),
      ...getPagesToPreload().map((path) => () => loadPage(path, startVersion)),
    ]);
    isWorking = false;
  };

  const preload = async () => {
    const startVersion = version;
    const pages = getPagesToPreload();

    const loadPages = async () => {
      while (pages.length) {
        await waitForQuietMoment();
        if (startVersion !== version) return;
        const path = pages.shift();
        if (path) await loadPage(path, startVersion);
      }
    };

    await Promise.all(Array.from({ length: PAGES_AT_ONCE }, loadPages));
  };

  const schedule = (delay) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(async () => {
      if (isWorking) {
        schedule(CHECK_AGAIN_MS);
        return;
      }
      isWorking = true;
      await preload().catch(() => {});
      isWorking = false;
    }, delay);
  };

  const startOver = (delay) => {
    version += 1;
    openedPages.clear();
    if (role && !navigator.connection?.saveData) schedule(delay);
  };

  // Something was deleted: every kept answer is gone, so load them again.
  onPagesForgotten(() => startOver(RESTART_AFTER_DELETE_MS));
  // Kept answers expire after a while; a tab that stays open all day gets new ones.
  window.setInterval(() => startOver(0), PAGE_MEMORY_MAX_AGE_MS);

  return {
    start: (nextRole) => {
      openedPages.add(window.location.pathname);
      const nextUser = nextRole ? `${nextRole}:${String(getSession()?.email || '').toLowerCase()}` : '';
      if (nextUser === startedFor) return;
      startedFor = nextUser;
      role = nextRole;
      if (role && getOpening().isOpen) preloadDuringOpening();
      else startOver(START_DELAY_MS);
    },
  };
};
