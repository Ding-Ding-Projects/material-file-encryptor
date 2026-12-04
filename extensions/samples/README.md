# Sample extensions

Runnable samples for the extension contract described in
[docs/features/batch-f/extension-support.md](../../docs/features/batch-f/extension-support.md).

| Folder | Runtime | What it shows |
| --- | --- | --- |
| `com.example.hello-node` | `node` (bundled with the app) | The smallest answer to the `drive.unlocked` hook, with a notification. |
| `com.example.word-count-python` | `python` | A file action for `.txt` and `.md` files that counts words. |
| `com.example.file-info-powershell` | `powershell` | A Windows PowerShell file action that saves a small report beside the file. |

To try one, open **Extensions** in the app, choose **Add from folder**, pick the sample folder and allow the permissions it
asks for. You can also run a sample by hand: pipe one request line into it and read the answer line.

```sh
echo '{"protocol":"mfe-extension/1","requestId":"r1","event":"drive.unlocked","context":{"drive":{"name":"Work"}},"permissions":["drive.info","notify"],"language":"en"}' | node com.example.hello-node/main.cjs
```
