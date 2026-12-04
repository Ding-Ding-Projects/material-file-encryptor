# Built-in authenticator

## What it does

The application has its own time-based one-time password (TOTP) authenticator. You can use it as a second factor for element locks and protected settings, and register it with a QR code instead of typing a secret.

## How it works

- **Registration.** Paste an `otpauth://totp/...` link or scan its QR code. SHA-1, SHA-256 and SHA-512, 6 to 8 digits and periods from 1 second to a day are accepted; anything else is refused with a clear message.
- **Codes.** Codes follow RFC 6238. A code from the previous or next period is accepted to allow for a small clock difference.
- **QR codes.** The application can show a QR code for an entry so another authenticator app can scan it, and can read a QR code from an image.
- **Storage.** Secrets are kept encrypted. They never appear in logs, exports, notifications or error messages.

## Current state

Built: registration, code generation and verification, QR display and decoding, and use as a lock factor.

In progress: the authenticator as its own tab reachable from the command palette, reading QR codes from the clipboard and the camera, a report of clock difference, and published test vectors for SHA-1, SHA-256 and SHA-512.

## Suggested articles

- [Access, authenticator and support desk](../access/local-access.md)
- [Unlock ladder](unlock-ladder.md)
- [Context menus](context-menus.md)
