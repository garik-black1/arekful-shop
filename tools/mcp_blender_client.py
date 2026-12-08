"""Tiny MCP stdio client for the local Blender MCP server.

Usage:
  python tools/mcp_blender_client.py probe
  python tools/mcp_blender_client.py tools
  python tools/mcp_blender_client.py call execute_blender_code '{"code":"..."}'
  python tools/mcp_blender_client.py call render_preview '{"filepath":"..."}'
"""
from __future__ import annotations

import json
import queue
import subprocess
import sys
import threading
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent.parent
SERVER = ROOT / "tools" / "blender_mcp_server.py"


class Client:
    def __init__(self):
        self.proc = subprocess.Popen(
            [sys.executable, str(SERVER)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        self.q = queue.Queue()
        self.log = []
        self._id = 0
        threading.Thread(target=self._pump, daemon=True).start()
        threading.Thread(target=self._err, daemon=True).start()

    def _pump(self):
        for raw in self.proc.stdout:
            line = raw.decode("utf-8", "replace").strip()
            if line:
                self.q.put(line)

    def _err(self):
        for raw in self.proc.stderr:
            self.log.append(raw.decode("utf-8", "replace").rstrip())

    def send(self, method, params=None, notify=False):
        msg = {"jsonrpc": "2.0", "method": method}
        if params is not None:
            msg["params"] = params
        if not notify:
            self._id += 1
            msg["id"] = self._id
        self.proc.stdin.write((json.dumps(msg, ensure_ascii=True) + "\n").encode("utf-8"))
        self.proc.stdin.flush()
        return msg.get("id")

    def wait(self, rid, timeout=900):
        import time
        deadline = time.time() + timeout
        while time.time() < deadline:
            try:
                line = self.q.get(timeout=max(0.1, deadline - time.time()))
            except queue.Empty:
                break
            obj = json.loads(line)
            if obj.get("id") == rid:
                return obj
        return None

    def init(self):
        rid = self.send("initialize", {
            "protocolVersion": "2025-06-18",
            "capabilities": {},
            "clientInfo": {"name": "dsh", "version": "1.0"},
        })
        res = self.wait(rid, 30)
        self.send("notifications/initialized", notify=True)
        return res

    def tools(self):
        rid = self.send("tools/list", {})
        return self.wait(rid, 30)

    def call(self, name, args=None, timeout=1200):
        rid = self.send("tools/call", {"name": name, "arguments": args or {}})
        return self.wait(rid, timeout)

    def close(self):
        try:
            self.proc.stdin.close()
        except Exception:
            pass
        try:
            self.proc.terminate()
        except Exception:
            pass


def dump(label, obj):
    print(f"\n===== {label} =====")
    print(json.dumps(obj, indent=2, ensure_ascii=False)[:8000])


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "probe"
    c = Client()
    try:
        dump("initialize", c.init())
        if cmd in ("probe", "tools"):
            dump("tools/list", c.tools())
        if cmd == "run":
            code = Path(sys.argv[2]).read_text(encoding="utf-8")
            res = c.call("execute_blender_code", {"code": code}, timeout=1800)
            dump("execute_blender_code", res)
            if res and res.get("result", {}).get("isError"):
                print("IS_ERROR: true")
        if cmd == "call":
            name = sys.argv[2]
            args = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
            res = c.call(name, args)
            dump(f"tools/call {name}", res)
            if res and res.get("result", {}).get("isError"):
                print("IS_ERROR: true")
    finally:
        c.close()


if __name__ == "__main__":
    main()
