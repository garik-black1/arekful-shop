"""Minimal MCP stdio server for Blender (no external dependencies).

Speaks MCP JSON-RPC over stdin/stdout and forwards commands to
tools/blender_bridge.py running inside Blender on 127.0.0.1:9876.

Tools:
  - get_scene_info
  - execute_blender_code
  - render_preview
  - save_blend
"""
from __future__ import annotations

import json
import os
import socket
import sys

HOST = "127.0.0.1"
PORT = 9876
PROTOCOL = "2025-06-18"


def log(*args):
    print(*args, file=sys.stderr, flush=True)


class BridgeError(RuntimeError):
    pass


def bridge(cmd: str, params: dict | None = None, timeout: float = 300.0) -> dict:
    try:
        with socket.create_connection((HOST, PORT), timeout=8) as sock:
            sock.settimeout(timeout)
            payload = json.dumps({"id": 1, "cmd": cmd, "params": params or {}})
            sock.sendall((payload + "\n").encode("utf-8"))
            data = b""
            while b"\n" not in data:
                chunk = sock.recv(65536)
                if not chunk:
                    break
                data += chunk
            if b"\n" not in data:
                raise BridgeError("Blender closed the connection")
            reply = json.loads(data.split(b"\n", 1)[0].decode("utf-8"))
            if not reply.get("ok"):
                raise BridgeError(json.dumps(reply.get("result"), ensure_ascii=False))
            return reply.get("result") or {}
    except OSError as exc:
        raise BridgeError(
            "Blender bridge is not available on 127.0.0.1:9876. "
            "Start Blender with tools/blender_bridge.py."
        ) from exc


TOOLS = [
    {
        "name": "get_scene_info",
        "description": "Return the current Blender scene: objects, meshes, materials, shape keys, frames.",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False},
    },
    {
        "name": "execute_blender_code",
        "description": "Execute Python code inside Blender with bpy available. Use for modeling, materials, animation and export.",
        "inputSchema": {
            "type": "object",
            "properties": {"code": {"type": "string", "description": "Python code to execute in Blender."}},
            "required": ["code"],
            "additionalProperties": False,
        },
    },
    {
        "name": "render_preview",
        "description": "Render the current camera to a PNG file.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "filepath": {"type": "string"},
                "width": {"type": "integer", "default": 800},
                "height": {"type": "integer", "default": 800},
                "samples": {"type": "integer", "default": 64},
                "transparent": {"type": "boolean", "default": True},
            },
            "required": ["filepath"],
            "additionalProperties": False,
        },
    },
    {
        "name": "save_blend",
        "description": "Save the current Blender project to a .blend file.",
        "inputSchema": {
            "type": "object",
            "properties": {"filepath": {"type": "string"}},
            "required": ["filepath"],
            "additionalProperties": False,
        },
    },
]


def text_result(payload) -> dict:
    text = payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False, indent=2)
    return {"content": [{"type": "text", "text": text}]}


def handle_call(name: str, args: dict) -> dict:
    if name == "get_scene_info":
        return text_result(bridge("scene_info"))
    if name == "execute_blender_code":
        code = args.get("code", "")
        if not code:
            raise BridgeError("code is required")
        return text_result(bridge("exec", {"code": code}, timeout=600))
    if name == "render_preview":
        params = {
            "filepath": os.path.abspath(os.path.expanduser(args["filepath"])),
            "width": int(args.get("width", 800)),
            "height": int(args.get("height", 800)),
            "samples": int(args.get("samples", 64)),
            "transparent": bool(args.get("transparent", True)),
        }
        return text_result(bridge("render", params, timeout=1200))
    if name == "save_blend":
        path = os.path.abspath(os.path.expanduser(args["filepath"]))
        return text_result(bridge("save", {"filepath": path}, timeout=120))
    raise BridgeError(f"unknown tool: {name}")


def reply(rid, result=None, error=None):
    msg = {"jsonrpc": "2.0", "id": rid}
    if error is not None:
        msg["error"] = error
    else:
        msg["result"] = result
    sys.stdout.write(json.dumps(msg, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def main() -> None:
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            reply(None, error={"code": -32700, "message": "parse error"})
            continue

        method = msg.get("method")
        rid = msg.get("id")
        params = msg.get("params") or {}

        if method == "initialize":
            reply(
                rid,
                {
                    "protocolVersion": PROTOCOL,
                    "capabilities": {"tools": {"listChanged": False}},
                    "serverInfo": {"name": "blender-mcp", "version": "1.0.0"},
                },
            )
        elif method == "notifications/initialized":
            continue
        elif method == "ping":
            reply(rid, {})
        elif method == "tools/list":
            reply(rid, {"tools": TOOLS})
        elif method == "tools/call":
            try:
                result = handle_call(params.get("name"), params.get("arguments") or {})
                reply(rid, result)
            except Exception as exc:
                log("tool error:", exc)
                reply(rid, {"content": [{"type": "text", "text": f"ERROR: {exc}"}], "isError": True})
        else:
            reply(rid, error={"code": -32601, "message": f"method not found: {method}"})


if __name__ == "__main__":
    main()
