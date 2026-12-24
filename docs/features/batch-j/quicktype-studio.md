# Type generator

## What it does

The type generator turns example JSON, or one JSON Schema document, into typed code. Paste one or more samples of the same shape, choose a target language and a name for the top-level type, and the page produces classes, interfaces or structs you can copy or export.

## How it works

- **Sources.** JSON samples (up to 8, each at most 200 KiB) or a single JSON Schema. Lenient JSON is accepted on request: comments and trailing commas are stripped before parsing.
- **Languages.** TypeScript, C#, Python, Go, Rust, Java, Swift and Kotlin are offered first; every other language the bundled engine supports is listed after them, each with its own renderer options.
- **Inference switches.** Options such as detecting dates, enums and maps are passed to the engine as typed switches, never as free text.
- **Where it runs.** Generation runs in the main process, never on the interface thread. Schema references are never fetched, so the generator makes no network request.
- **Missing component.** The generator package ships separately. When it is absent the page says so in plain words instead of showing a module error.

## Current state

Built: JSON and JSON Schema sources, every bundled language with its options, inference switches, lenient JSON, copy and export.

In progress: TypeScript and GraphQL as sources, a form-based JSON editor, an inferred-types inspector, and a truthful empty start instead of the sample document the page opens with today. The documentation website's workspace (`workspace.html`) has the same page under the Type generator tab. It runs the application's own bundled generator in a browser worker, so every language, option and inference switch is available and nothing leaves the browser. Schema references are never fetched.

## Verification

`test/quicktype-studio.test.js` covers lenient JSON, language and option listing, option validation, naming of the top-level type and the main-process service. It does not drive the built page.

## Suggested articles

- [Base64 toolkit](base64-tools.md)
- [Local tools and workspaces](../interface/local-tools-workspaces.md)
- [Command palette](command-palette.md)
