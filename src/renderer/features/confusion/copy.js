// English and Hong Kong Cantonese wording for the chick tab. Each entry is [English, Cantonese].
export const CONFUSION_COPY = Object.freeze({
  lead: ['What the app is doing right now, what waits, and what went wrong.', '程式而家做緊乜、邊啲排緊隊，同埋出咗乜問題。'],
  now: ['Now', '而家'],
  waiting: ['Waiting', '排緊隊'],
  problems: ['Problems', '問題'],
  help: ['Quick help', '快速說明'],
  idle: ['Nothing is running right now.', '而家冇嘢運行緊。'],
  emptyQueue: ['Nothing is waiting.', '冇嘢排緊隊。'],
  noProblems: ['No problems since the app started.', '程式開咗之後未有問題。'],
  stepReached: ['step reached {time}', '{time} 到達呢步'],
  waitsFor: ['Waits for {what}', '等緊 {what}'],
  waitsTurn: ['Waits for the running job to finish', '等緊運行中嘅工作完成'],
  cancel: ['Cancel', '取消'],
  openLog: ['Open history', '打開歷史'],
  running: ['{count} running', '{count} 個運行緊'],
  queued: ['{count} waiting', '{count} 個排緊隊'],
  failed: ['{count} problems', '{count} 個問題'],
  at: ['at {time}', '喺 {time}'],
});
export const CONFUSION_HELP = Object.freeze([
  [['Why is Unlock greyed out?', '點解解鎖係灰色？'], ['Choose the encrypted storage folder first, then type the drive password. Hover the greyed-out button to see every reason and the steps.', '先揀加密儲存資料夾，再輸入磁碟密碼。將滑鼠放喺灰色按鈕上面，就會見到所有原因同步驟。']],
  [['Why does my job wait?', '點解我嘅工作要等？'], ['Jobs that touch the same drive run one at a time. Waiting shows what each one waits for, and you can cancel it.', '影響同一個磁碟嘅工作會逐個做。「排緊隊」會顯示每個工作等緊乜，你可以取消。']],
  [['Why does nothing show after unlocking?', '點解解鎖之後乜都冇顯示？'], ['The drive mounts in File Explorer as its letter. On a computer that is not running Windows, storage can be set up but not mounted.', '磁碟會喺檔案總管以佢嘅磁碟機代號出現。唔係 Windows 嘅電腦可以設定儲存，但唔可以掛載。']],
  [['Where is the log?', '記錄喺邊？'], ['Open history shows every job with its steps and times. Each problem below has its own link.', '「打開歷史」會顯示每個工作同佢嘅步驟同時間。下面每個問題都有自己嘅連結。']],
]);
