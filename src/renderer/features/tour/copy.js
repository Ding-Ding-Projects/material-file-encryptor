/** Interface words of the tour, in English and Cantonese. Step text lives with each step in steps.js. */
export const TOUR_COPY = Object.freeze({
  stepOf: {en: 'Step {number} of {total} of this tour', yue: '呢個導覽第 {number} 步，共 {total} 步'},
  back: {en: 'Back', yue: '上一步'},
  skip: {en: 'Skip this step', yue: '略過呢一步'},
  next: {en: 'Next', yue: '下一步'},
  finish: {en: 'Finish', yue: '完成'},
  close: {en: 'Close the tour', yue: '關閉導覽'},
  missing: {en: 'This part is not on screen right now.', yue: '呢部分而家唔喺畫面上。'},
  'missing:locked': {en: 'This part appears once the drive is unlocked.', yue: '解鎖磁碟之後先會見到呢部分。'},
  'missing:unlocked': {en: 'The drive is already unlocked, so the unlock card is not shown.', yue: '磁碟已經解鎖，所以唔會顯示解鎖卡。'},
  'reveal:navigation': {en: 'Open the navigation', yue: '打開導覽列'},
  'reveal:accessibility': {en: 'Show the accessibility button', yue: '顯示無障礙掣'},
  'reveal:unlock': {en: 'Go to the unlock card', yue: '去解鎖卡'},
  'reveal:page': {en: 'Open this page', yue: '打開呢個頁面'},
  finished: {en: 'Tour finished. Take a tour again any time from Help, Settings or Ctrl+Shift+F.', yue: '導覽完成。隨時可以喺說明、設定或者 Ctrl+Shift+F 再開導覽。'},
  closed: {en: 'Tour closed. It resumes where you stopped next time.', yue: '導覽已關閉。下次會由你停低嘅地方繼續。'},
  takeTour: {en: 'Take a tour', yue: '導覽'},
  takeTourOf: {en: 'Take a tour of {name}', yue: '導覽「{name}」'},
  resumeTour: {en: 'Resume the tour', yue: '繼續導覽'},
  offerTitle: {en: 'Take a tour?', yue: '睇下導覽？'},
  offerBody: {en: 'A short walk past the main controls. Close it at any time; it never blocks the app.', yue: '帶你行一轉主要控制項。隨時可以關閉，唔會阻住你用程式。'},
  offerStart: {en: 'Start the tour', yue: '開始導覽'},
  offerLater: {en: 'Not now', yue: '遲啲先'},
  paletteGroup: {en: 'Help', yue: '說明'},
  paletteDescription: {en: 'A guided walk past the live controls, one step at a time.', yue: '逐步帶你認識畫面上嘅控制項。'}
});

export function tourText(key, language = 'en', values = {}) {
  const row = TOUR_COPY[key] ?? TOUR_COPY.missing;
  const fill = text => text.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
  if (language === 'yue') return fill(row.yue);
  if (language === 'bilingual') return `${fill(row.en)} · ${fill(row.yue)}`;
  return fill(row.en);
}

export function localize(value, language = 'en') {
  if (!value || typeof value !== 'object') return String(value ?? '');
  if (language === 'yue') return value.yue ?? value.en;
  if (language === 'bilingual') return value.yue && value.yue !== value.en ? `${value.en} · ${value.yue}` : value.en;
  return value.en;
}
