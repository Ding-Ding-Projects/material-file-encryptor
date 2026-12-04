// Built-in extension: parses a JSON file and asks the app to save an indented copy beside it.
const fs = require('node:fs');
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const request = JSON.parse(input);
  const yue = request.language === 'yue';
  const answer = {protocol: 'mfe-extension/1', requestId: request.requestId, ok: true};
  const file = request.context.file;
  try {
    if (file.size > 24 * 1024) throw Object.assign(new Error(), {code: 'TOO_LARGE'});
    const value = JSON.parse(fs.readFileSync(file.path, 'utf8').replace(/^﻿/, ''));
    const name = file.name.replace(/\.json$/i, '') + '.tidy.json';
    answer.createFiles = [{name, content: JSON.stringify(value, null, 2) + '\n'}];
    answer.message = yue ? `已儲存 ${name}。` : `Saved ${name}.`;
  } catch (error) {
    answer.ok = false;
    answer.error = error.code === 'TOO_LARGE' ? (yue ? '呢個工具只處理 24 KB 以下嘅檔案。' : 'This tool handles files up to 24 KB.')
      : error instanceof SyntaxError ? (yue ? '呢個檔案唔係有效嘅 JSON：' : 'The file is not valid JSON: ') + error.message
      : (yue ? '讀唔到檔案：' : 'The file could not be read: ') + error.code;
  }
  process.stdout.write(JSON.stringify(answer) + '\n');
});
