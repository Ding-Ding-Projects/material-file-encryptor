// Built-in extension: streams the chosen file through SHA-256 and answers with the digest.
const fs = require('node:fs');
const {createHash} = require('node:crypto');
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const request = JSON.parse(input);
  const yue = request.language === 'yue';
  const reply = answer => process.stdout.write(JSON.stringify({protocol: 'mfe-extension/1', requestId: request.requestId, ...answer}) + '\n');
  const file = request.context.file;
  const hash = createHash('sha256');
  fs.createReadStream(file.path)
    .on('error', error => reply({ok: false, error: (yue ? '讀唔到檔案：' : 'The file could not be read: ') + error.code}))
    .on('data', chunk => hash.update(chunk))
    .on('end', () => {
      const digest = hash.digest('hex');
      const answer = {ok: true, message: `SHA-256 ${file.name}: ${digest}`};
      if (request.action === 'save') answer.createFiles = [{name: file.name + '.sha256', content: `${digest} *${file.name}\n`}];
      reply(answer);
    });
});
