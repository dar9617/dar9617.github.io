// The page holds both languages; the `lang` attribute of the root decides which one is shown.
import { chooseLanguage } from './page.js';

const KEY = 'language';
const root = document.documentElement;

function savedLanguage() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage can be blocked; the browser's own language is a fine default
  }
}

function switchLanguage() {
  root.lang = root.lang === 'id' ? 'en' : 'id';
  try {
    localStorage.setItem(KEY, root.lang);
  } catch {
    // Not remembered, still switched.
  }
}

export function setUpLanguage(button) {
  root.lang = chooseLanguage(savedLanguage(), navigator.language);
  button.addEventListener('click', switchLanguage);
}
