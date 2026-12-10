# Installer builder

The Installer builder page builds every installer for an app from one project file, `installer.isproj.json`, kept in the app's folder. Open it from Local tools or the Tools menu.

## Starting a project

Choose **Open a project folder** and pick the folder that holds the app's `package.json` and its build output. **Create from this app** reads the name, version, author and electron-builder settings (the NSIS GUID, per-machine install and desktop shortcut) and switches every target on. **Import a project** reads an exported project file instead.

## Targets

| Target | Tool | Output |
| --- | --- | --- |
| Inno Setup | Inno Setup 6.4.3 | `Name-1.2.3-setup.exe` |
| NSIS | NSIS 3.11 | `Name-1.2.3-nsis.exe` |
| WiX MSI | WiX 5.0.2 (needs the .NET SDK) | `Name-1.2.3-x64.msi` |
| Squirrel.Windows | Squirrel.Windows 2.0.1 | `squirrel/Setup.exe`, `RELEASES`, full and delta packages |
| 7-Zip self-extracting | 7-Zip 24.09 and its installer module | `Name-1.2.3-portable.exe` |
| Zip archive | Built into the app | `Name-1.2.3-win-x64.zip` (files stored, not compressed) |

Switch a target off with its **Build** switch. **Build all** builds every switched-on target; **Build this target** builds only the selected one. Only the zip target builds on systems other than Windows.

## Build tools and pins

The tools row shows each tool's version and state. **Fetch** downloads a missing tool into the app's own data folder. The first time a tool is used, its SHA-256 is pinned. If that file later changes, builds that need it stop, and **Trust this copy** asks for the two-step confirmation before pinning the new copy.

## What a build guarantees

- Each target builds in its own staging folder. A failed target keeps the earlier output, and the next target still builds.
- Every `.exe` and `.msi` must report `NotSigned`. Signing is not offered, and a project that asks for it is refused.
- `build-receipt.json` in the output folder lists every output with its size and SHA-256.
- Paths in the project must stay inside the app folder. Links inside the payload are not followed, and the exclude list (for example `*.pdb`) leaves files out.

## Install test

For Inno Setup, NSIS and MSI installers that install for one user, **Test this installer** does the following:

1. Installs silently into a throwaway folder under your profile.
2. Starts the app and checks it is still running after six seconds.
3. Checks the uninstall entry.
4. Uninstalls the app and checks that no files are left.

A per-machine installer needs administrator approval, so the test refuses it; test that one by hand.

## Not verified yet

The page and engine are covered by scripted tests, and a real zip build runs in them. The Windows tools have not yet been run on a real Windows computer from this page.
