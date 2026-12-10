# API machine

The API machine sends HTTP requests and runs collections the way Postman and Newman do, with the same files. Open it from Local tools or the Tools menu.

## Collections and requests

- Collections are stored as Postman Collection v2.1, so an export opens in Postman unchanged.
- Each request has a method, a URL, query parameters and path variables (`/orders/:id`), headers, a body, authorization, scripts and settings. Body types are raw (JSON, text, XML, HTML, JavaScript), form URL encoded, form data with files, and GraphQL.
- **API machine example** is a read-only collection that comes with the app. Start its mock server and every request and test in it passes. **Make a copy** gives you an editable copy.
- The request list has a search box that accepts regular expressions.

## Variables and environments

Variables are written `{{name}}`. When the same name exists in more than one scope, the narrowest scope wins, as in Postman:

1. local (set by a script)
2. iteration data
3. environment
4. collection
5. global

Dynamic values such as `{{$guid}}`, `{{$timestamp}}` and `{{$randomInt}}` are supported. A variable that is not set anywhere stays visible as `{{name}}`, and the response panel lists it.

An environment variable can be marked **Secret**. Secret values are stored with Windows protected storage and never come back to the page. They are blanked in every export, and masked as `•••` in headers, URLs, logs, test messages, the request history and HAR files, including when an API echoes them back.

## Authorization

The supported types are:

- Basic
- Bearer token
- API key, in a header or the query
- OAuth 2.0 access token
- OAuth 1.0a, HMAC-SHA1 or HMAC-SHA256
- AWS Signature Version 4
- Digest, MD5 or SHA-256, which answers the server's challenge once
- JWT bearer, HS256, HS384 or HS512

A request can also inherit authorization from its folder or collection. Hawk, NTLM, Akamai EdgeGrid and ASAP are not supported yet. A request that uses one of them says so instead of being sent unsigned.

## Scripts

Pre-request and post-response scripts use Postman's `pm` API, including:

- `pm.test`
- `pm.expect`, with `to.equal`, `deep.equal`, `be.above`, `include`, `have.property`, `have.lengthOf` and more
- `pm.response.to.have.status` and `pm.response.json()`
- `pm.environment`, `pm.collectionVariables`, `pm.globals`, `pm.variables` and `pm.iterationData`
- `pm.request.headers`
- `pm.execution.setNextRequest`
- the older `tests[...]` and `postman.setEnvironmentVariable`

Each script runs in its own worker thread, in a fresh JavaScript context where the `pm` objects are built inside the context itself. Scripts cannot reach `require`, `process`, files, the network or the app. Building code from strings (for example `Function(...)`) is switched off. A script that runs longer than 5 seconds is stopped.

`pm.sendRequest` and `pm.require` are not available, and asynchronous tests are reported as not supported.

## Collection runner

**Run collection** runs every request in order. For each request it runs the collection, folder and request scripts, and variables set by one request are available to the next.

A CSV file (with a header row and quoted fields) or a JSON array of objects gives one iteration per row, unless a number of iterations is set. `pm.execution.setNextRequest(name)` jumps to a request, and `setNextRequest(null)` ends the iteration. Results stream in as each request finishes. A finished run can be exported as HAR.

The same engine runs from the command line, like Newman:

```
node scripts/api-machine-run.mjs run collection.json -e environment.json -d data.csv -n 2 --reporter-json-export report.json
```

It prints each request and test, then a summary. It exits with 1 when a request or test failed and 2 for a usage problem. Secret values are masked in the JSON report.

## Import and export

**Import** reads:

- Postman collections (v2.0 and v2.1) and environments
- a cURL command
- OpenAPI 3 or Swagger 2 in JSON (YAML needs converting first)
- HAR 1.2
- Insomnia v4 exports

Every import lists what it could not carry over, such as a curl `--proxy` option, a mutual TLS scheme, an XML request body or Insomnia plugins.

Collections export as Postman v2.1 or OpenAPI 3.0, environments as Postman environments, and one request as a cURL command.

## Code snippets

The **Code** tab writes the request in 14 forms:

- cURL
- HTTPie
- JavaScript fetch
- Node.js axios
- Python requests
- Go
- C#
- Java
- Kotlin OkHttp
- PowerShell
- PHP
- Ruby
- Rust
- Swift

Variables become environment reads, such as `API_TOKEN` or `process.env.API_TOKEN`, so a snippet never contains a key. A whole folder can be written out as one script.

## Live connections

**Live connections** opens long-lived connections, several at a time, and logs every message in and out:

- **WebSocket** (`ws://`, `wss://`), with optional subprotocols. Custom headers cannot be set on it, so put a token in the address or a subprotocol.
- **Server-Sent Events**, which read `event`, `data`, `id` and comments as the HTML standard describes.
- **Socket.IO v4**, with a namespace and named events in both directions. The server's pings are answered.
- **MQTT 3.1.1** (`mqtt://`, `mqtts://`), with a user name and password, subscriptions and publishing to a topic. The broker's refusal reason is shown.

Addresses can use environment variables. A secret value used in an address, or echoed back in a message, is shown as `•••`. gRPC calls are in the next section.

## gRPC

**Load a .proto file** reads a proto3 file with its packages, messages, nested types, enums, and repeated, map and oneof fields. The services are then listed for you to call.

- Pick a method, type the server as `grpc://host:port` (plain) or `grpcs://host:port` (TLS), and edit the request as JSON. A skeleton is filled in from the message.
- Add metadata rows if the call needs them, then choose **Call**. The status name, the server's message and the decoded response are shown.
- Messages follow proto3 JSON: 64-bit numbers are strings, bytes are base64 and enums are names.
- Addresses, requests and metadata can use environment variables, and secret values are masked in what comes back.

Every method kind can be called. The method list marks server, client and two-way streams. For a client or two-way stream, the request is a JSON list and each item is sent as one message, in order, after which the call waits for the server to finish. To type messages one at a time instead, choose **Open the stream**: the call appears under live connections, each message you send is written straight away, answers are listed as they arrive, and **Finish sending** closes your side of the call. For a server or two-way stream, every message received is listed with the time it arrived, including messages that came before an error status. Well-known types such as `google.protobuf.Timestamp` need their own .proto file loaded, and compressed responses are not read.

## Documentation

**Export documentation** saves one self-contained HTML page describing every request: its method, URL, query parameters, headers, authorization, body and saved examples. It works offline and follows the system's light or dark setting. **Export Markdown** writes the same content as Markdown. Variables stay as `{{names}}`, and secret variables are listed only as secret.

## Capture proxy

**Start the capture proxy** listens on `127.0.0.1` until you stop it. Point an app or a browser at its address.

- Plain HTTP requests are forwarded and recorded. **Save as a collection** turns them into requests, and `Authorization`, `Cookie` and `X-API-Key` values become `{{captured_…}}` variables.
- HTTPS requests pass straight through and are listed by host only, because reading them would need a certificate you have not installed.

## Container runs

**Run in a disposable container** runs the collection with the app's own runner inside `node:22-alpine`, using Docker. The run:

- has its own network, this computer's network or no network, as you choose
- uses a read-only file system, all capabilities dropped and a memory limit
- mounts the collection, environment and data file read-only from a temporary folder, which is deleted afterwards

The container is removed when the run ends or is stopped. The full output is kept as a log file, with secret values masked, and **Open the log file** shows it. Docker Desktop must be installed and running.

## Runs on an SSH host

**Run on the SSH host** runs the collection on another computer, for example a lab server, signing in with your SSH key or agent only. The app never types a password into SSH.

1. It makes a private folder under `/tmp` on the host.
2. It copies the runner and the job there with `scp`.
3. It runs the collection in a disposable `node:22-alpine` container if Docker is running there, otherwise with the host's Node.js 18 or newer. Either choice can also be forced.
4. It deletes the folder afterwards, also when the run fails or is stopped.

A host with neither Docker nor Node.js is reported, and nothing is installed on it. The output is kept in a local log file with secret values masked. The OpenSSH client (`ssh` and `scp`) must be installed on this computer.

## Mock server

**Start a mock from this collection** listens on `127.0.0.1` and answers from the collection's saved example responses. Path parameters and `{{variables}}` match any value. The `x-mock-response-name` or `x-mock-response-code` header picks one example. Recent hits are listed under the mock.

## In the browser

The documentation site's workspace has an **API machine** tab with the same page while it is paired with an unlocked desktop app. Requests, scripts, runs, mocks, live connections and gRPC calls run in the desktop app; the page shows their results and receives run and live-connection updates by polling the app about once a second.

- Importing, loading a .proto file and choosing a data file use the browser's file picker, up to 200 KB. Exports download through the browser.
- The capture proxy, container runs and SSH host runs are not offered in the browser, and the desktop app refuses them from a paired page.
- Secret values stay in the desktop app, exactly as on the desktop page.

## Not verified yet

Every part described above is built. These checks have not been done yet:

- the browser page has not been checked on the live site with a paired app

The request engine, scripts, runner, imports, snippets, mock and live connections, gRPC against a local HTTP/2 server, documentation, the capture proxy and the container arguments are covered by scripted tests against local test servers, including small WebSocket, event stream, Socket.IO and MQTT servers. A real container run has not been done, because no Docker engine was running where the tests ran. They have not been run in the built app on Windows.
