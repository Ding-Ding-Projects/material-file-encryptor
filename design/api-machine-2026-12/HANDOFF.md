# API machine, December 2026: design handoff

Checked-in copy of the design canvas. A board is a design, not shipped behaviour.

- `ApiMachine.dc.html` is the API machine page, built from the real app window used by the other tool pages.
- Collections tree with a search and pattern builder; the app's own collection is read-only with a copy action.
- Request: method, URL with variables, Params, Authorization, Headers, Body, Scripts (pm API in a sandbox) and Settings.
- Response: status, time and size, then Body, Headers, Tests and Code (snippets keep keys as variables).
- Stages: empty, ready, sent, failed (connection refused) and running (a collection run over a data file).
