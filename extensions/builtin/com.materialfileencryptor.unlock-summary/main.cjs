// Built-in extension: one JSON request on standard input, one JSON answer on standard output.
const fs = require('node:fs');
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const request = JSON.parse(input);
  const answer = {protocol: 'mfe-extension/1', requestId: request.requestId, ok: true};
  const yue = request.language === 'yue';
  try {
    const root = request.context.drive.root;
    const items = fs.readdirSync(root).length;
    let free = null;
    try { const stat = fs.statfsSync(root); free = Number(stat.bavail) * Number(stat.bsize); } catch { /* free space is optional */ }
    const freeText = free === null ? '' : (yue ? '，可用空間 ' : ', ') + (free / 1024 ** 3).toFixed(1) + ' GB' + (yue ? '' : ' free');
    const name = request.context.drive.name || request.context.drive.letter || (yue ? '磁碟' : 'The drive');
    answer.message = yue ? `${name} 已解鎖：最上層有 ${items} 個項目${freeText}。` : `${name} is unlocked: ${items} items at the top level${freeText}.`;
    answer.notification = {title: yue ? '磁碟已解鎖' : 'Drive unlocked', body: answer.message.slice(0, 300)};
  } catch (error) {
    answer.ok = false;
    answer.error = (yue ? '讀唔到磁碟：' : 'The drive could not be read: ') + error.code;
  }
  process.stdout.write(JSON.stringify(answer) + '\n');
});
