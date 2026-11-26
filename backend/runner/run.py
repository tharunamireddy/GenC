"""Container entry point. Read one request, then run the selected toolchain."""
import json
import os
from pathlib import Path
import subprocess
import sys

request = json.load(sys.stdin)
language = request["language"]
filename = {"java": "Main.java", "python": "main.py", "javascript": "main.js"}[language]
Path(filename).write_text(request["code"], encoding="utf-8")
java_flags = ["-Xmx96m", "-XX:ActiveProcessorCount=1", "-XX:+UseSerialGC", "-XX:-UsePerfData", "-Djava.io.tmpdir=/work"]
if language == "java":
    compiler = ["javac", *["-J" + flag for flag in java_flags], "-encoding", "UTF-8", filename]
    try:
        compiled = subprocess.run(compiler, stdin=subprocess.DEVNULL, timeout=8)
    except subprocess.TimeoutExpired:
        print("Compilation timed out.", file=sys.stderr)
        sys.exit(124)
    if compiled.returncode:
        sys.exit(65)
    command = ["java", *java_flags, "-cp", "/work", "Main"]
elif language == "python":
    command = ["python3", "-B", "-u", filename]
else:
    command = ["node", "--max-old-space-size=96", filename]

Path("stdin").write_bytes(request["input"].encode("utf-8"))
with open("stdin", "rb") as stream:
    os.dup2(stream.fileno(), 0)
limit = "3s" if request["strict"] else "6s"
os.execvp("timeout", ["timeout", "--kill-after=1s", limit, *command])
