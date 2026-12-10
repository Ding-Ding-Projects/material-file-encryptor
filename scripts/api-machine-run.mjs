#!/usr/bin/env node
// Runs a Postman collection from the command line the way Newman does, with the same engine as the app's API machine.
// Usage: node scripts/api-machine-run.mjs run <collection.json> [-e env.json] [-g globals.json] [-d data.csv|json]
//        [-n iterations] [--folder name] [--delay-request ms] [--timeout-request ms] [--bail] [--reporter-json-export file]
// Exit code 1 when any request or test failed, 2 for a usage problem. Secret values are masked in the JSON report.
import fs from 'node:fs/promises';
import {normalizeCollection} from '../src/features/api-machine/model.js';
import {runCollection, parseData} from '../src/features/api-machine/runner.js';
import {importPostman} from '../src/features/api-machine/convert.js';

const args = process.argv.slice(2);
if (args[0] !== 'run' || !args[1]) { console.error('Usage: node scripts/api-machine-run.mjs run <collection.json> [-e env.json] [-d data.csv] [-n N] [--folder name] [--bail] [--reporter-json-export file]'); process.exit(2); }
const opt = {};
for (let i = 2; i < args.length; i++) {
  const a = args[i];
  if (['-e', '--environment', '-g', '--globals', '-d', '--iteration-data', '-n', '--iteration-count', '--folder', '--delay-request', '--timeout-request', '--reporter-json-export'].includes(a)) opt[a.replace(/^-+/, '')] = args[++i];
  else if (a === '--bail') opt.bail = true;
  else { console.error('Unknown option ' + a); process.exit(2); }
}
const read = async f => JSON.parse(await fs.readFile(f, 'utf8'));
try {
  const collection = normalizeCollection((await read(args[1])).collection ?? await read(args[1]));
  const environment = opt.e ?? opt.environment ? importPostman(await read(opt.e ?? opt.environment)).environment : null;
  const globals = opt.g ?? opt.globals ? (await read(opt.g ?? opt.globals)).values ?? [] : [];
  const dataFile = opt.d ?? opt['iteration-data'];
  const data = dataFile ? parseData(await fs.readFile(dataFile, 'utf8'), dataFile) : [];
  const iterations = opt.n ?? opt['iteration-count'] ? Number(opt.n ?? opt['iteration-count']) : undefined;
  console.log(collection.info.name + '\n');
  const summary = await runCollection(collection, {environment, globals, data, iterations, folder: opt.folder, delayMs: Number(opt['delay-request'] ?? 0), timeoutMs: Number(opt['timeout-request'] ?? 30000), bail: !!opt.bail,
    onResult: r => {
      console.log((r.iteration ? 'Iteration ' + (r.iteration + 1) + ' ' : '') + '→ ' + [...r.folders, r.name].join(' / '));
      if (r.response) console.log('  ' + r.request.method + ' ' + r.request.url + ' [' + r.response.code + ' ' + r.response.status + ', ' + r.response.size + 'B, ' + r.response.time + 'ms]');
      for (const t of r.tests) console.log('  ' + (t.passed ? '✓' : '✗') + ' ' + t.name + (t.passed ? '' : '\n    ' + t.error));
      for (const e of r.errors) console.log('  ! ' + e);
    }});
  const s = summary.stats;
  console.log('\n  iterations ' + s.iterations + ' · requests ' + s.requests + ' (' + s.failedRequests + ' failed) · tests ' + s.tests + ' (' + s.failedTests + ' failed) · script errors ' + s.scriptErrors);
  if (opt['reporter-json-export']) {
    const secrets = new Set(summary.secrets);
    const mask = h => /^(authorization|cookie|proxy-authorization|x-api-key)$/i.test(h.key) || secrets.has(h.key) ? {...h, value: '•••'} : h;
    const report = {...summary, environment: summary.environment && {...summary.environment, values: summary.environment.values.map(v => secrets.has(v.key) ? {...v, value: '•••'} : v)}, collectionVariables: summary.collectionVariables.map(v => secrets.has(v.key) ? {...v, value: '•••'} : v), executions: summary.executions.map(x => ({...x, request: x.request && {...x.request, headers: x.request.headers.map(mask)}, response: x.response && {...x.response, headers: x.response.headers.map(mask)}}))};
    await fs.writeFile(opt['reporter-json-export'], JSON.stringify(report, null, 2));
  }
  process.exit(summary.failures.length ? 1 : 0);
} catch (error) { console.error(error.message); process.exit(2); }
