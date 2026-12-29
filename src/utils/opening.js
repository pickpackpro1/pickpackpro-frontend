import { getSession } from './auth';

// The opening motion: shown once per tab for each user, while every page's data and code is downloaded.
// Each finished download is one step, so the motion ends when the app is really ready.
const OPENED_STORAGE_KEY = 'pickpackpro-opened';
// A slow connection must never keep anyone out: the app opens after this and the rest keeps loading behind it.
const LONGEST_OPENING_MS = 6000;
const CHECK_LOGIN_MS = 250;

let state = { isOpen: false, done: 0, total: 0, isFinished: false };
let timers = [];
const listeners = new Set();

const update = (changes) => {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
};

const getUserName = () => String(getSession()?.email || '').trim().toLowerCase();

const wasOpenedBefore = () => {
  try {
    return window.sessionStorage.getItem(OPENED_STORAGE_KEY) === getUserName();
  } catch {
    return true;
  }
};

const stopTimers = () => {
  timers.forEach((timer) => {
    window.clearTimeout(timer);
    window.clearInterval(timer);
  });
  timers = [];
};

export const subscribeToOpening = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const getOpening = () => state;

export const finishOpening = () => {
  if (!state.isOpen || state.isFinished) return;
  stopTimers();
  update({ isFinished: true });
};

export const closeOpening = () => {
  stopTimers();
  document.documentElement.classList.remove('opening');
  if (state.isOpen) update({ isOpen: false });
};

export const showOpening = () => {
  if (state.isOpen) return;
  if (!getSession()?.token || !getUserName() || wasOpenedBefore() || navigator.connection?.saveData) {
    document.documentElement.classList.remove('opening');
    return;
  }

  try {
    window.sessionStorage.setItem(OPENED_STORAGE_KEY, getUserName());
  } catch {
    // Without storage the motion simply shows again next time.
  }
  update({ isOpen: true, done: 0, total: 0, isFinished: false });
  timers = [
    window.setTimeout(finishOpening, LONGEST_OPENING_MS),
    // The saved login turned out to be no longer valid, so the login page is showing underneath.
    window.setInterval(() => {
      if (!getSession()?.token) closeOpening();
    }, CHECK_LOGIN_MS),
  ];
};

// Runs every download at once and counts each one that ends, whether it worked or not.
export const runOpeningSteps = async (steps) => {
  update({ total: steps.length });
  await Promise.all(steps.map((step) =>
    Promise.resolve()
      .then(step)
      .catch(() => {})
      .then(() => update({ done: state.done + 1 }))
  ));
  finishOpening();
};
