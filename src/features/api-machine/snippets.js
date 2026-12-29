// Code snippets for one request or a whole folder. Variables are never filled in: {{name}} becomes a variable or an
// environment read in the target language, so a snippet never carries a key, token or password.
import {rawUrl, flatten} from './model.js';

export const LANGUAGES = Object.freeze([
  ['curl', 'cURL'], ['fetch', 'JavaScript fetch'], ['axios', 'Node.js axios'], ['python', 'Python requests'], ['go', 'Go net/http'], ['csharp', 'C# HttpClient'],
  ['java', 'Java HttpClient'], ['powershell', 'PowerShell'], ['php', 'PHP cURL'], ['ruby', 'Ruby Net::HTTP'], ['rust', 'Rust reqwest'], ['swift', 'Swift URLSession'], ['kotlin', 'Kotlin OkHttp'], ['httpie', 'HTTPie']
]);

/** UPPER_SNAKE environment name for a Postman variable. */
export const envName = name => String(name).replace(/^\$/, '').replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').toUpperCase() || 'VALUE';
const camel = name => envName(name).toLowerCase().replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());

/** The request with its authorization turned into plain headers or query values, still holding {{variables}}. */
export function flattenAuth(request) {
  const headers = (request.header ?? []).filter(h => !h.disabled && h.key).map(h => ({key: h.key, value: String(h.value ?? '')}));
  let url = rawUrl(request.url);
  const a = Object.fromEntries((request.auth?.[request.auth?.type] ?? []).map(x => [x.key, x.value]));
  const note = [];
  switch (request.auth?.type) {
    case 'bearer': headers.push({key: 'Authorization', value: 'Bearer ' + (a.token ?? '')}); break;
    case 'oauth2': headers.push({key: 'Authorization', value: (a.headerPrefix || 'Bearer') + ' ' + (a.accessToken ?? '')}); break;
    case 'basic': headers.push({key: 'Authorization', value: BASIC + JSON.stringify([a.username ?? '', a.password ?? ''])}); break;
    case 'apikey': if (a.in === 'query') url += (url.includes('?') ? '&' : '?') + a.key + '=' + a.value; else headers.push({key: a.key, value: a.value}); break;
    case undefined: case 'noauth': case 'inherit': break;
    default: note.push(request.auth.type + ' signing is done by the app at send time and is not in this snippet');
  }
  const b = request.body;
  let body = null, type = null;
  if (b?.mode === 'raw') { body = b.raw ?? ''; type = b.options?.raw?.language === 'json' ? 'application/json' : 'text/plain'; }
  else if (b?.mode === 'urlencoded') { body = (b.urlencoded ?? []).filter(p => !p.disabled).map(p => p.key + '=' + (p.value ?? '')).join('&'); type = 'application/x-www-form-urlencoded'; }
  else if (b?.mode === 'graphql') { body = JSON.stringify({query: b.graphql?.query ?? '', variables: b.graphql?.variables ? safeJson(b.graphql.variables) : undefined}); type = 'application/json'; }
  else if (b?.mode === 'formdata') note.push('multipart form fields: ' + (b.formdata ?? []).filter(p => !p.disabled).map(p => p.key + (p.type === 'file' ? ' (file)' : '')).join(', '));
  if (type && !headers.some(h => /^content-type$/i.test(h.key))) headers.push({key: 'Content-Type', value: type});
  return {method: request.method, url, headers, body, note};
}
const BASIC = '\u0001basic';
const safeJson = s => { try { return JSON.parse(s); } catch { return s; } };

/** Splits "a {{b}} c" into literal and variable parts. Basic credentials become a two-variable part. */
function parts(text) {
  if (String(text).startsWith(BASIC)) return [{basic: JSON.parse(String(text).slice(BASIC.length))}];
  const out = []; let last = 0;
  for (const m of String(text).matchAll(/\{\{\s*([^{}]+?)\s*\}\}/g)) { if (m.index > last) out.push({lit: text.slice(last, m.index)}); out.push({v: m[1]}); last = m.index + m[0].length; }
  if (last < text.length) out.push({lit: text.slice(last)});
  return out;
}
const vars = r => [...new Set([r.url, ...r.headers.map(h => h.value), ...r.headers.map(h => h.key), r.body ?? ''].flatMap(t => parts(t)).flatMap(p => p.v ? [p.v] : p.basic ? p.basic.flatMap(x => parts(x)).filter(x => x.v).map(x => x.v) : []))];

// Per-language string builders: each takes the parts of one value and returns an expression.
const join = (ps, lit, v, concatOperator, basic) => ps.length ? ps.map(p => p.lit !== undefined ? lit(p.lit) : p.v ? v(p.v) : basic(p.basic)).join(concatOperator) : lit('');
const L = {
  js: {lit: s => JSON.stringify(s), v: n => camel(n), concatOperator: ' + ', basic: ([u, p]) => "'Basic ' + btoa(" + strip(u, 'js') + " + ':' + " + strip(p, 'js') + ')', decl: n => 'const ' + camel(n) + ' = process.env.' + envName(n) + ';'},
  py: {lit: s => JSON.stringify(s), v: n => camel(n), concatOperator: ' + ', basic: ([u, p]) => "'Basic ' + base64.b64encode((" + strip(u, 'py') + " + ':' + " + strip(p, 'py') + ").encode()).decode()", decl: n => camel(n) + " = os.environ['" + envName(n) + "']"},
  go: {lit: s => JSON.stringify(s), v: n => camel(n), concatOperator: ' + ', basic: ([u, p]) => '"Basic " + base64.StdEncoding.EncodeToString([]byte(' + strip(u, 'go') + ' + ":" + ' + strip(p, 'go') + '))', decl: n => camel(n) + ' := os.Getenv("' + envName(n) + '")'},
  cs: {lit: s => JSON.stringify(s), v: n => camel(n), concatOperator: ' + ', basic: ([u, p]) => '"Basic " + Convert.ToBase64String(Encoding.UTF8.GetBytes(' + strip(u, 'cs') + ' + ":" + ' + strip(p, 'cs') + '))', decl: n => 'var ' + camel(n) + ' = Environment.GetEnvironmentVariable("' + envName(n) + '");'},
  java: {lit: s => JSON.stringify(s), v: n => camel(n), concatOperator: ' + ', basic: ([u, p]) => '"Basic " + Base64.getEncoder().encodeToString((' + strip(u, 'java') + ' + ":" + ' + strip(p, 'java') + ').getBytes())', decl: n => 'String ' + camel(n) + ' = System.getenv("' + envName(n) + '");'},
  kt: {lit: s => JSON.stringify(s).replace(/\$/g, '\\$'), v: n => camel(n), concatOperator: ' + ', basic: ([u, p]) => 'Credentials.basic(' + strip(u, 'kt') + ', ' + strip(p, 'kt') + ')', decl: n => 'val ' + camel(n) + ' = System.getenv("' + envName(n) + '")'},
  ps: {lit: s => "'" + s.replace(/'/g, "''") + "'", v: n => '$env:' + envName(n), concatOperator: ' + ', basic: ([u, p]) => "'Basic ' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(" + strip(u, 'ps') + " + ':' + " + strip(p, 'ps') + '))', decl: () => null},
  php: {lit: s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'", v: n => '$' + camel(n), concatOperator: ' . ', basic: ([u, p]) => "'Basic ' . base64_encode(" + strip(u, 'php') + " . ':' . " + strip(p, 'php') + ')', decl: n => '$' + camel(n) + " = getenv('" + envName(n) + "');"},
  rb: {lit: s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'", v: n => camel(n).replace(/[A-Z]/g, c => '_' + c.toLowerCase()), concatOperator: ' + ', basic: ([u, p]) => "'Basic ' + Base64.strict_encode64(" + strip(u, 'rb') + " + ':' + " + strip(p, 'rb') + ')', decl: n => camel(n).replace(/[A-Z]/g, c => '_' + c.toLowerCase()) + " = ENV.fetch('" + envName(n) + "')"},
  rs: {lit: s => JSON.stringify(s), v: n => '&' + camel(n).replace(/[A-Z]/g, c => '_' + c.toLowerCase()), concatOperator: null, basic: ([u, p]) => 'format!("Basic {}", base64::encode(format!("{}:{}", ' + strip(u, 'rs').replace(/^&/, '') + ', ' + strip(p, 'rs').replace(/^&/, '') + ')))', decl: n => 'let ' + camel(n).replace(/[A-Z]/g, c => '_' + c.toLowerCase()) + ' = std::env::var("' + envName(n) + '")?;'},
  sw: {lit: s => JSON.stringify(s), v: n => camel(n), concatOperator: ' + ', basic: ([u, p]) => '"Basic " + Data((' + strip(u, 'sw') + ' + ":" + ' + strip(p, 'sw') + ').utf8).base64EncodedString()', decl: n => 'let ' + camel(n) + ' = ProcessInfo.processInfo.environment["' + envName(n) + '"]!'},
  sh: {lit: s => s, v: n => '${' + envName(n) + '}', concatOperator: '', basic: ([u, p]) => 'Basic $(printf "%s:%s" "' + strip(u, 'sh') + '" "' + strip(p, 'sh') + '" | base64)', decl: () => null}
};
function strip(text, lang) { const l = L[lang]; return join(parts(text), l.lit, l.v, l.concatOperator ?? ' + ', l.basic); }
function expr(text, lang) {
  const l = L[lang], ps = parts(text);
  if (lang === 'rs' && ps.some(p => p.v || p.basic)) { const fmt = ps.map(p => p.lit !== undefined ? p.lit.replace(/[{}]/g, m => m + m) : '{}').join(''); return 'format!(' + JSON.stringify(fmt) + ', ' + ps.filter(p => !p.lit && p.lit !== '').map(p => p.v ? l.v(p.v).replace(/^&/, '') : l.basic(p.basic)).join(', ') + ')'; }
  return join(ps, l.lit, l.v, l.concatOperator ?? ' + ', l.basic);
}
const sq = s => "'" + String(s).replace(/'/g, `'\\''`) + "'";
const shDq = s => '"' + String(s).replace(/(["\\`])/g, '\\$1') + '"';

/** One request as code. Returns {code, variables, notes}. */
export function snippet(request, language) {
  const r = flattenAuth(request), names = vars(r), decls = l => names.map(n => L[l].decl(n)).filter(Boolean);
  const note = r.note.length ? r.note : [];
  const H = r.headers;
  let code;
  switch (language) {
    case 'curl': case 'httpie': {
      const basic = H.find(h => h.value.startsWith(BASIC)), rest = H.filter(h => h !== basic);
      const user = basic ? JSON.parse(basic.value.slice(BASIC.length)).map(v => expr(v, 'sh')).join(':') : null;
      const lines = language === 'curl'
        ? ['curl --request ' + r.method, '  --url ' + shDq(expr(r.url, 'sh')), ...(user ? ['  --user ' + shDq(user)] : []), ...rest.map(h => '  --header ' + shDq(h.key + ': ' + expr(h.value, 'sh'))), ...(r.body != null ? ['  --data-raw ' + (names.some(n => r.body.includes('{{' + n)) ? shDq(expr(r.body, 'sh')) : sq(r.body))] : [])]
        : ['http ' + r.method + ' ' + shDq(expr(r.url, 'sh')), ...(user ? ['  --auth ' + shDq(user)] : []), ...rest.map(h => '  ' + shDq(h.key + ':' + expr(h.value, 'sh'))), ...(r.body != null ? ['  --raw ' + shDq(expr(r.body, 'sh'))] : [])];
      code = lines.join(' \\\n');
      break;
    }
    case 'fetch': code = [...decls('js'), '', 'const response = await fetch(' + expr(r.url, 'js') + ', {', "  method: '" + r.method + "',", '  headers: {', ...H.map(h => '    ' + JSON.stringify(h.key) + ': ' + expr(h.value, 'js') + ','), '  },', ...(r.body != null ? ['  body: ' + expr(r.body, 'js') + ','] : []), '});', 'console.log(response.status, await response.text());'].join('\n'); break;
    case 'axios': code = ["const axios = require('axios');", ...decls('js'), '', 'const response = await axios.request({', "  method: '" + r.method + "',", '  url: ' + expr(r.url, 'js') + ',', '  headers: {', ...H.map(h => '    ' + JSON.stringify(h.key) + ': ' + expr(h.value, 'js') + ','), '  },', ...(r.body != null ? ['  data: ' + expr(r.body, 'js') + ','] : []), '  validateStatus: () => true,', '});', 'console.log(response.status, response.data);'].join('\n'); break;
    case 'python': code = ['import base64, os', 'import requests', '', ...decls('py'), '', 'response = requests.request(', '    ' + JSON.stringify(r.method) + ',', '    ' + expr(r.url, 'py') + ',', '    headers={', ...H.map(h => '        ' + JSON.stringify(h.key) + ': ' + expr(h.value, 'py') + ','), '    },', ...(r.body != null ? ['    data=' + expr(r.body, 'py') + ','] : []), ')', 'print(response.status_code, response.text)'].join('\n'); break;
    case 'go': code = ['package main', '', 'import (', '\t"encoding/base64"', '\t"fmt"', '\t"io"', '\t"net/http"', '\t"os"', '\t"strings"', ')', '', 'func main() {', ...decls('go').map(d => '\t' + d), '\tvar body io.Reader', ...(r.body != null ? ['\tbody = strings.NewReader(' + expr(r.body, 'go') + ')'] : []), '\treq, err := http.NewRequest("' + r.method + '", ' + expr(r.url, 'go') + ', body)', '\tif err != nil {', '\t\tpanic(err)', '\t}', ...H.map(h => '\treq.Header.Set(' + JSON.stringify(h.key) + ', ' + expr(h.value, 'go') + ')'), '\tres, err := http.DefaultClient.Do(req)', '\tif err != nil {', '\t\tpanic(err)', '\t}', '\tdefer res.Body.Close()', '\tdata, _ := io.ReadAll(res.Body)', '\tfmt.Println(res.StatusCode, string(data))', '\t_ = base64.StdEncoding', '}'].join('\n'); break;
    case 'csharp': code = ['using System.Text;', '', ...decls('cs'), 'using var client = new HttpClient();', 'using var request = new HttpRequestMessage(new HttpMethod("' + r.method + '"), ' + expr(r.url, 'cs') + ');', ...H.filter(h => !/^content-type$/i.test(h.key)).map(h => 'request.Headers.TryAddWithoutValidation(' + JSON.stringify(h.key) + ', ' + expr(h.value, 'cs') + ');'), ...(r.body != null ? ['request.Content = new StringContent(' + expr(r.body, 'cs') + ', Encoding.UTF8, ' + JSON.stringify(H.find(h => /^content-type$/i.test(h.key))?.value.split(';')[0] ?? 'text/plain') + ');'] : []), 'using var response = await client.SendAsync(request);', 'Console.WriteLine((int)response.StatusCode + " " + await response.Content.ReadAsStringAsync());'].join('\n'); break;
    case 'java': code = ['import java.net.URI;', 'import java.net.http.*;', 'import java.util.Base64;', '', 'public class Request {', '  public static void main(String[] args) throws Exception {', ...decls('java').map(d => '    ' + d), '    HttpRequest request = HttpRequest.newBuilder(URI.create(' + expr(r.url, 'java') + '))', ...H.map(h => '        .header(' + JSON.stringify(h.key) + ', ' + expr(h.value, 'java') + ')'), '        .method("' + r.method + '", ' + (r.body != null ? 'HttpRequest.BodyPublishers.ofString(' + expr(r.body, 'java') + ')' : 'HttpRequest.BodyPublishers.noBody()') + ')', '        .build();', '    HttpResponse<String> response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());', '    System.out.println(response.statusCode() + " " + response.body());', '  }', '}'].join('\n'); break;
    case 'kotlin': code = ['import okhttp3.*', 'import okhttp3.MediaType.Companion.toMediaType', 'import okhttp3.RequestBody.Companion.toRequestBody', '', ...decls('kt'), 'val request = Request.Builder()', '    .url(' + expr(r.url, 'kt') + ')', ...H.map(h => '    .addHeader(' + JSON.stringify(h.key) + ', ' + expr(h.value, 'kt') + ')'), '    .method("' + r.method + '", ' + (r.body != null ? expr(r.body, 'kt') + '.toRequestBody(' + JSON.stringify(H.find(h => /^content-type$/i.test(h.key))?.value ?? 'text/plain') + '.toMediaType())' : 'null') + ')', '    .build()', 'OkHttpClient().newCall(request).execute().use { println("${it.code} ${it.body?.string()}") }'].join('\n'); break;
    case 'powershell': code = ['$headers = @{', ...H.filter(h => !/^content-type$/i.test(h.key)).map(h => "  '" + h.key.replace(/'/g, "''") + "' = " + expr(h.value, 'ps')), '}', '$response = Invoke-WebRequest -Method ' + r.method + ' -Uri (' + expr(r.url, 'ps') + ') -Headers $headers' + (H.find(h => /^content-type$/i.test(h.key)) ? " -ContentType '" + H.find(h => /^content-type$/i.test(h.key)).value + "'" : '') + (r.body != null ? ' -Body (' + expr(r.body, 'ps') + ')' : '') + ' -SkipHttpErrorCheck', '"$($response.StatusCode) $($response.Content)"'].join('\n'); break;
    case 'php': code = ['<?php', ...decls('php'), '$curl = curl_init();', 'curl_setopt_array($curl, [', '  CURLOPT_URL => ' + expr(r.url, 'php') + ',', "  CURLOPT_CUSTOMREQUEST => '" + r.method + "',", '  CURLOPT_RETURNTRANSFER => true,', '  CURLOPT_HTTPHEADER => [', ...H.map(h => "    '" + h.key + ": ' . " + expr(h.value, 'php') + ','), '  ],', ...(r.body != null ? ['  CURLOPT_POSTFIELDS => ' + expr(r.body, 'php') + ','] : []), ']);', '$body = curl_exec($curl);', 'echo curl_getinfo($curl, CURLINFO_HTTP_CODE) . " " . $body;'].join('\n'); break;
    case 'ruby': code = ["require 'net/http'", "require 'base64'", '', ...decls('rb'), 'uri = URI(' + expr(r.url, 'rb') + ')', "request = Net::HTTPGenericRequest.new('" + r.method + "', " + (r.body != null) + ', true, uri)', ...H.map(h => 'request[' + JSON.stringify(h.key) + '] = ' + expr(h.value, 'rb')), ...(r.body != null ? ['request.body = ' + expr(r.body, 'rb')] : []), "response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: uri.scheme == 'https') { |http| http.request(request) }", 'puts "#{response.code} #{response.body}"'].join('\n'); break;
    case 'rust': code = ['// Cargo.toml: reqwest = { version = "0.12", features = ["blocking"] }, base64 = "0.21"', 'fn main() -> Result<(), Box<dyn std::error::Error>> {', ...decls('rs').map(d => '    ' + d), '    let client = reqwest::blocking::Client::new();', '    let response = client', '        .request(reqwest::Method::from_bytes(b"' + r.method + '")?, ' + expr(r.url, 'rs') + ')', ...H.map(h => '        .header(' + JSON.stringify(h.key) + ', ' + expr(h.value, 'rs') + ')'), ...(r.body != null ? ['        .body(' + expr(r.body, 'rs') + ')'] : []), '        .send()?;', '    println!("{} {}", response.status(), response.text()?);', '    Ok(())', '}'].join('\n'); break;
    case 'swift': code = ['import Foundation', '', ...decls('sw'), 'var request = URLRequest(url: URL(string: ' + expr(r.url, 'sw') + ')!)', 'request.httpMethod = "' + r.method + '"', ...H.map(h => 'request.setValue(' + expr(h.value, 'sw') + ', forHTTPHeaderField: ' + JSON.stringify(h.key) + ')'), ...(r.body != null ? ['request.httpBody = (' + expr(r.body, 'sw') + ').data(using: .utf8)'] : []), 'let (data, response) = try await URLSession.shared.data(for: request)', 'print((response as! HTTPURLResponse).statusCode, String(decoding: data, as: UTF8.self))'].join('\n'); break;
    default: throw new Error('Unknown snippet language: ' + language);
  }
  if (['curl', 'httpie', 'powershell'].includes(language) && names.length) code = '# Set first: ' + names.map(envName).join(', ') + '\n' + code;
  return {code, variables: names.map(n => ({name: n, env: envName(n)})), notes: note};
}

/** A whole folder (or collection) as one script in a language: every request in run order. */
export function folderSnippet(collection, language, folder = null) {
  const entries = flatten(collection).filter(e => !folder || e.folders.includes(folder));
  if (!entries.length) throw new Error('That folder has no requests.');
  const comment = ['python', 'ruby', 'powershell', 'curl', 'httpie'].includes(language) ? '#' : '//';
  return entries.map(e => comment + ' ' + [...e.folders, e.name].join(' / ') + '\n' + snippet({...e.item.request, auth: e.item.request.auth && e.item.request.auth.type !== 'inherit' ? e.item.request.auth : e.inheritedAuth}, language).code).join('\n\n');
}
