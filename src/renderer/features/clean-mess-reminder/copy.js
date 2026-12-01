// English and Hong Kong Cantonese wording for the "Did you clean the mess yet?" reminder. English source strings are the
// keys, so the application translator (and the personal wording file) apply to them like every other label.
export const REMINDER_TITLE = 'Did you clean the mess yet?';
// The reason is always said in full, in every language mode. It is never shortened and never hidden behind a control.
export const REMINDER_REASON = "Your brother's expectations are sky high. Even an atom growing wrong will start a war!";
export const REMINDER_REASON_YUE = '你兄弟要求高到上天，連一粒原子生錯咗都會開戰！';

export const CLEAN_MESS_COPY = Object.freeze({
  [REMINDER_TITLE]: '執咗啲嘢未？',
  [REMINDER_REASON]: REMINDER_REASON_YUE,
  'Cleaned': '執好咗',
  'Remind me in 3 hours': '3 個鐘後提醒我',
  'Turn off': '關閉',
  'Clean-up reminder': '執嘢提醒',
  'Remind me to clean the mess': '提醒我執嘢',
  'Remind at most once in this many hours': '最少相隔幾多個鐘先再提醒',
  '3 hours': '3 個鐘',
  '6 hours': '6 個鐘',
  '12 hours': '12 個鐘',
  '24 hours': '24 個鐘',
  'The shortest gap is 3 hours. Quiet hours, Low stimulation and Snooze skip a reminder instead of saving it up.': '最短相隔 3 個鐘。安靜時段、低刺激同暫停期間會略過提醒，唔會儲起嚟之後一次過出。',
  'Reset reminder': '重設提醒',
  'Clean-up reminder reset.': '執嘢提醒已重設。',
  'The reminder was turned off. You can turn it on again in Settings.': '提醒已關閉，可以喺設定再開啟。',
  'Saved.': '已儲存。',
  'Choose 3, 6, 12 or 24 hours. A shorter gap is not allowed.': '請揀 3、6、12 或 24 個鐘，唔可以更短。',
});
