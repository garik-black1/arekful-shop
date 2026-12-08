"""Blender-side bridge for the local MCP server.

Runs inside Blender (GUI or background). Opens a localhost TCP socket and
executes JSON commands on Blender's main thread through bpy.app.timers.

Protocol (newline-delimited JSON):
  -> {"id": 1, "cmd": "exec", "params": {"code": "..."}}
  <- {"id": 1, "ok": true, "result": {...}}

Start:
  blender --factory-startup --python tools/blender_bridge.py
"""
from __future__ import annotations

import contextlib
import io
import json
import queue
import socket
import threading
import traceback

import bpy

HOST = "127.0.0.1"
PORT = 9876
_queue: "queue.Queue[tuple[socket.socket, dict]]" = queue.Queue()


def _send(conn: socket.socket, payload: dict) -> None:
    try:
        conn.sendall((json.dumps(payload, ensure_ascii=False) + "\n").encode("utf-8"))
    except OSError:
        pass


def _scene_info() -> dict:
    objs = []
    for ob in bpy.context.scene.objects:
        info = {
            "name": ob.name,
            "type": ob.type,
            "location": [round(v, 4) for v in ob.location],
            "rotation": [round(v, 4) for v in ob.rotation_euler],
            "scale": [round(v, 4) for v in ob.scale],
        }
        if ob.type == "MESH":
            info["vertices"] = len(ob.data.vertices)
            info["polygons"] = len(ob.data.polygons)
            info["materials"] = [m.name for m in ob.data.materials if m]
            info["shape_keys"] = (
                [k.name for k in ob.data.shape_keys.key_blocks]
                if ob.data.shape_keys
                else []
            )
        objs.append(info)
    scene = bpy.context.scene
    return {
        "blender": bpy.app.version_string,
        "scene": scene.name,
        "frame_start": scene.frame_start,
        "frame_end": scene.frame_end,
        "fps": scene.render.fps,
        "engine": scene.render.engine,
        "camera": scene.camera.name if scene.camera else None,
        "objects": objs,
        "file": bpy.data.filepath,
    }


def _execute(code: str) -> dict:
    buf = io.StringIO()
    scope = {
        "bpy": bpy,
        "mathutils": __import__("mathutils"),
        "math": __import__("math"),
        "random": __import__("random"),
        "result": None,
    }
    try:
        with contextlib.redirect_stdout(buf):
            exec(compile(code, "<mcp>", "exec"), scope)
        return {"stdout": buf.getvalue()[-12000:], "result": scope.get("result")}
    except Exception:
        return {
            "stdout": buf.getvalue()[-12000:],
            "error": traceback.format_exc()[-12000:],
        }


def _handle(cmd: dict) -> dict:
    name = cmd.get("cmd")
    params = cmd.get("params") or {}

    if name == "ping":
        return {"pong": True, "blender": bpy.app.version_string}
    if name == "scene_info":
        return _scene_info()
    if name == "exec":
        return _execute(params.get("code", ""))
    if name == "render":
        scene = bpy.context.scene
        scene.render.filepath = params.get("filepath", "//render.png")
        scene.render.image_settings.file_format = "PNG"
        if params.get("width"):
            scene.render.resolution_x = int(params["width"])
        if params.get("height"):
            scene.render.resolution_y = int(params["height"])
        if params.get("samples") and scene.render.engine == "CYCLES":
            scene.cycles.samples = int(params["samples"])
        scene.render.film_transparent = bool(params.get("transparent", True))
        bpy.ops.render.render(write_still=True)
        return {"rendered": scene.render.filepath}
    if name == "save":
        path = params.get("filepath", "//scene.blend")
        bpy.ops.wm.save_as_mainfile(filepath=path)
        return {"saved": bpy.data.filepath}
    return {"error": f"unknown command {name}"}


def _tick():
    while True:
        try:
            conn, cmd = _queue.get_nowait()
        except queue.Empty:
            break
        try:
            result = _handle(cmd)
            _send(conn, {"id": cmd.get("id"), "ok": "error" not in result, "result": result})
        except Exception:
            _send(conn, {"id": cmd.get("id"), "ok": False, "result": {"error": traceback.format_exc()}})
    return 0.05


def _client(conn: socket.socket) -> None:
    buf = b""
    with conn:
        while True:
            try:
                chunk = conn.recv(65536)
            except OSError:
                return
            if not chunk:
                return
            buf += chunk
            while b"\n" in buf:
                line, buf = buf.split(b"\n", 1)
                line = line.strip()
                if not line:
                    continue
                try:
                    cmd = json.loads(line.decode("utf-8"))
                except Exception as exc:
                    _send(conn, {"id": None, "ok": False, "result": {"error": str(exc)}})
                    continue
                _queue.put((conn, cmd))


def _serve() -> None:
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind((HOST, PORT))
    srv.listen(8)
    print(f"[bridge] listening on {HOST}:{PORT}")
    while True:
        conn, _ = srv.accept()
        threading.Thread(target=_client, args=(conn,), daemon=True).start()


if not bpy.app.timers.is_registered(_tick):
    bpy.app.timers.register(_tick, first_interval=0.01, persistent=True)

threading.Thread(target=_serve, daemon=True).start()
print("[bridge] ready")
