// Read one JSON request from standard input, write one JSON answer to standard output.
let input = '';
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const request = JSON.parse(input);
  const name = request.context.drive?.name ?? 'your drive';
  process.stdout.write(JSON.stringify({
    protocol: 'mfe-extension/1',
    requestId: request.requestId,
    ok: true,
    message: `Hello! ${name} is unlocked.`,
    notification: {title: 'Hello', body: `${name} is unlocked.`}
  }) + '\n');
});
