# Base64 toolkit

## What it does

The Base64 toolkit encodes and decodes text and files. It is meant for the everyday jobs: reading a Base64 value someone sent you, turning a small file into a `data:` URL, or checking what bytes are really inside an encoded string.

## How it works

- **Text.** Encode or decode with a choice of standard or URL-safe alphabet and an optional strict mode that refuses stray characters. Text that is not valid in the chosen encoding is reported as binary data and shown in the hex view instead of as garbled text.
- **Hex view.** Shows the decoded bytes as hexadecimal beside their printable characters.
- **`data:` URLs.** Builds a `data:` URL from the input and a media type, and decodes a pasted `data:` URL back to its bytes.
- **Files.** Encode a file or decode an encoded file. Files stream in bounded chunks with a progress bar and a Cancel button; picked files are written beside the source with a `.base64.txt` name (or the original name when decoding), and dropped files are processed in the window.
- **Undo and redo** cover the text areas.

## Current state

Built: everything above.

In progress: pause and resume for large files, a SHA-256 round-trip check that proves the decoded file matches the original, and a sandboxed preview of decoded images and text. The documentation website's workspace (`workspace.html`) has its own copy under the Base64 toolkit tab. It runs entirely in the browser: the same variants, padding, line length, strict decoding with offsets, text encodings and `data:` URLs, plus files streamed in pieces with pause, cancel, a SHA-256 round trip and a conversion-speed chart. The browser saves results through its own download, so no file is replaced.

## Verification

`test/toolbox-base64.test.js` covers text and byte encoding, both alphabets, strict decoding, streaming encoders and decoders, `data:` URL building and parsing, the hex view, file naming and type sniffing. It does not drive the built page.

## Suggested articles

- [Type generator](quicktype-studio.md)
- [Local file converter](../converter/README.md)
- [Sketch board](drawing-board.md)
