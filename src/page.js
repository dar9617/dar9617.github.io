// Small decisions about the page. Pure functions, tested without a browser.

/** Indonesian for Indonesian and Malay browsers, English for everyone else, unless chosen before. */
export function chooseLanguage(saved, browserLanguage) {
  if (saved === 'id' || saved === 'en') return saved;
  return /^(id|ms)\b/i.test(browserLanguage) ? 'id' : 'en';
}

/**
 * How far the reader is through the chapters: 0 at the first, 1 at the second, and so on.
 * `tops` are the scroll positions where each chapter begins, in order.
 */
export function chapterAt(tops, scroll) {
  const last = tops.length - 1;
  if (scroll <= tops[0]) return 0;
  if (scroll >= tops[last]) return last;
  const index = tops.findLastIndex((top) => top <= scroll);
  return index + (scroll - tops[index]) / (tops[index + 1] - tops[index]);
}
