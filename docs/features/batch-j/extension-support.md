# Application extensions

> **Status: in progress.** This feature is being built. Nothing on this page is available in a released build yet; this article describes what is being built and will be updated when it ships. It is about extending the desktop application, not about the browser extension.

## What it will do

Extensions add small, focused abilities to the desktop application, such as an action after a drive unlocks, an extra action for a kind of file, or another backup destination.

- **One folder per extension** with a versioned manifest that names the extension, its version, what it adds and the permissions it needs.
- **Out-of-process.** Each extension runs as its own process and talks to the application through a small, language-neutral JSON protocol, so an extension can be written in any language and cannot reach into the application's memory.
- **Permissions and consent.** The application asks before an extension runs for the first time, and again whenever a new version asks for more.
- **Limits.** Every call has a time limit and a size limit. Passwords, keys and other secrets are never handed to an extension.
- **Manager.** A searchable page lists installed extensions with their permissions, lets you turn each one off, and shows why one was stopped.
- **Built-in extensions** cover useful defaults, and a public author guide comes with runnable samples.

## Suggested articles

- [Browser extension workflows](../workflows/README.md)
- [Destructive actions](../interface/destructive-actions.md)
- [Command palette](command-palette.md)
