// Runs one pre-request or post-response script in a worker thread with a fresh vm context, a CPU timeout and memory
// limits. The worker is terminated if it overruns, so a stuck script cannot hold up the app.
import {Worker} from 'node:worker_threads';
import {PM_RUNTIME} from './pm-runtime.js';

export const SCRIPT_TIMEOUT_MS = 5000;

/**
 * job: {script, scopes: {local,data,environment,collection,global} as plain objects, request:{url, urlParts, method, headers, body},
 * response?: {code, status, headers, text, responseTime, size}, info: {eventName, iteration, iterationCount, requestName, requestId, location}, environmentName}
 */
export function runScript(job, {timeoutMs = SCRIPT_TIMEOUT_MS} = {}) {
  if (!job.script || !job.script.trim()) return Promise.resolve({changes: [], tests: [], logs: [], nextRequest: undefined, error: null, headers: job.request.headers});
  return new Promise(resolve => {
    let done = false;
    const finish = value => { if (done) return; done = true; clearTimeout(timer); worker.terminate().catch(() => {}); resolve(value); };
    const worker = new Worker(PM_RUNTIME, {eval: true, workerData: {...job, timeoutMs}, resourceLimits: {maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16, stackSizeMb: 4}, env: {}, stdout: true, stderr: true});
    const timer = setTimeout(() => finish({changes: [], tests: [], logs: [], error: 'The script ran longer than ' + Math.round(timeoutMs / 1000) + ' seconds and was stopped.', headers: job.request.headers}), timeoutMs + 2000);
    worker.once('message', finish);
    worker.once('error', error => finish({changes: [], tests: [], logs: [], error: String(error?.message ?? error), headers: job.request.headers}));
    worker.once('exit', code => finish({changes: [], tests: [], logs: [], error: code ? 'The script stopped unexpectedly (exit ' + code + ').' : null, headers: job.request.headers}));
  });
}
