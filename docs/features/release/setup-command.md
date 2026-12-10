# Setup command

One command sets up the desktop application from a checkout on Windows 10 or 11 (x64):

```bat
setup.bat
```

It fetches the pinned build tools with `download-dependencies.bat`, including Node.js, then asks a few questions, builds, and starts the application.

## The questions

| Step | Choices | Default |
| --- | --- | --- |
| What to build | the application, or the application and its installer | the application |
| File hosting server | not now, or set it up now (needs Docker) | not now |
| Start the application | start it when the build finishes, or only build it | start it |

Type a choice number, press Enter to keep the value shown, or type **b** to go back one step. The questions end on a review screen: Enter confirms, a step number changes that answer, and **q** quits without changing anything.

- `setup.bat --plain` asks the same questions as plain prompts, and can read answers piped in.
- `setup.bat --yes` asks nothing. It uses the flags given, then the answers saved last time, then the defaults. Flags: `--build app|installer`, `--hosting skip|setup`, `--start yes|no`.

## What it runs

1. `build.bat /s`.
2. `build-installer.bat /s`, when the installer was chosen.
3. The [file hosting setup](../batch-j/file-hosting-setup.md), when chosen. It asks its own questions and keeps its own secrets in owner-only files.
4. The built application at `out\material-file-encryptor-win32-x64\MaterialFileEncryptor.exe`. Setup checks that the application is still running a few seconds after it starts, then prints its path and process id.

The first step that fails stops setup with that step's exit code. Your answers are saved in `setup.local.json` (ignored by Git), so the next run starts from them. Setup asks for no passwords or keys; the application's own first-run guide covers language, appearance and drives.

## Not verified yet

- The scripted tests check the questions, the saved answers, the order of the commands, failure handling and the start check with stand-ins for the builds and the application.
- No run of `setup.bat` on a fresh Windows PC has been recorded yet.
