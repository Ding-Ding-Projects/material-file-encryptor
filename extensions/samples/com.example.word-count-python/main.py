"""Sample file action: counts words in a text file. One JSON request in, one JSON answer out."""
import json
import sys

request = json.loads(sys.stdin.readline())
answer = {"protocol": "mfe-extension/1", "requestId": request["requestId"], "ok": True}
try:
    with open(request["context"]["file"]["path"], encoding="utf-8", errors="replace") as handle:
        text = handle.read()
    answer["message"] = f"{len(text.split())} words, {text.count(chr(10)) + 1} lines, {len(text)} characters."
except OSError as error:
    answer["ok"] = False
    answer["error"] = f"The file could not be read: {error.strerror}"
sys.stdout.write(json.dumps(answer) + "\n")
