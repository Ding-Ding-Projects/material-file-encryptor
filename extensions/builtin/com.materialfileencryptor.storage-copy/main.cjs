// Built-in extension: copies the encrypted storage folder into a new dated folder and verifies each copied size.
// It never receives the key or the password, so what it copies stays encrypted.
const fs = require('node:fs');
const path = require('node:path');
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const request = JSON.parse(input);
  const yue = request.language === 'yue';
  const answer = {protocol: 'mfe-extension/1', requestId: request.requestId, ok: true};
  try {
    const source = path.resolve(request.context.storage.path);
    const destinationRoot = path.resolve(request.context.destination.path);
    const relative = path.relative(source, destinationRoot);
    if (!relative || (!relative.startsWith('..') && !path.isAbsolute(relative))) throw Object.assign(new Error(), {code: 'INSIDE'});
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const target = path.join(destinationRoot, path.basename(source) + '-' + stamp);
    fs.mkdirSync(target, {recursive: false});
    let files = 0, bytes = 0;
    const copy = (from, to) => {
      for (const entry of fs.readdirSync(from, {withFileTypes: true})) {
        const a = path.join(from, entry.name), b = path.join(to, entry.name);
        if (entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) { fs.mkdirSync(b); copy(a, b); continue; }
        if (!entry.isFile()) continue;
        fs.copyFileSync(a, b, fs.constants.COPYFILE_EXCL);
        const size = fs.statSync(a).size;
        if (fs.statSync(b).size !== size) throw Object.assign(new Error(), {code: 'SIZE', file: entry.name});
        files++; bytes += size;
      }
    };
    copy(source, target);
    answer.message = yue ? `已複製 ${files} 個加密檔案（${(bytes / 1024 ** 2).toFixed(1)} MB）去 ${target}。` : `Copied ${files} encrypted files (${(bytes / 1024 ** 2).toFixed(1)} MB) to ${target}.`;
  } catch (error) {
    answer.ok = false;
    answer.error = error.code === 'INSIDE' ? (yue ? '目的地唔可以喺加密儲存入面。' : 'The destination cannot be inside the encrypted storage.')
      : error.code === 'SIZE' ? (yue ? `複製後大小唔啱：${error.file}` : `A copied file has the wrong size: ${error.file}`)
      : (yue ? '複製失敗：' : 'The copy failed: ') + (error.code || error.message);
  }
  process.stdout.write(JSON.stringify(answer) + '\n');
});
