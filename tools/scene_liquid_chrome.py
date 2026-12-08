"""Restored liquid-chrome ribbon (previous hero) — built through MCP."""
from __future__ import annotations

import math

import bmesh
import bpy
from mathutils import Vector

PI = math.pi
ROOT = "C:/Users/Эдем/OneDrive/Документы/deepseek-harness/default-workspace/arekful-shop"
GLB = ROOT + "/assets/models/liquid-chrome.glb"


def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.materials,
                 bpy.data.lights, bpy.data.cameras):
        for block in list(coll):
            if block.users == 0:
                coll.remove(block)
    for w in list(bpy.data.worlds):
        bpy.data.worlds.remove(w)


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


clear_scene()
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 56
scene.cycles.use_denoising = True
scene.render.resolution_x = 760
scene.render.resolution_y = 760
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.fps = 24
scene.frame_start = 1
scene.frame_end = 120
scene.view_settings.look = "AgX - Medium High Contrast"


def chrome_material():
    mat = bpy.data.materials.new("Chrome")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.9, 0.92, 0.96, 1)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.035
    bsdf.inputs["IOR"].default_value = 1.45
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.35
        bsdf.inputs["Coat Roughness"].default_value = 0.02
    return mat


def emissive(name, color, strength):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def center_curve(t):
    return Vector((
        1.45 * math.sin(t) + 0.34 * math.sin(3 * t + 0.35),
        0.95 * math.sin(2 * t + 0.3) + 0.22 * math.cos(3 * t),
        0.82 * math.cos(t) + 0.28 * math.sin(2 * t + 1.0),
    ))


def ribbon_mesh(name, rings=180, segs=26):
    verts, faces = [], []
    eps = 0.002
    for i in range(rings):
        t = 2 * PI * i / rings
        c = center_curve(t)
        tangent = (center_curve(t + eps) - center_curve(t - eps)).normalized()
        up = Vector((0, 0, 1))
        if abs(tangent.dot(up)) > 0.92:
            up = Vector((1, 0, 0))
        n = (up - tangent * tangent.dot(up)).normalized()
        b = tangent.cross(n).normalized()
        phi = 1.9 * t + 0.4
        d1 = n * math.cos(phi) + b * math.sin(phi)
        d2 = -n * math.sin(phi) + b * math.cos(phi)
        width = 0.56 + 0.13 * math.sin(3 * t + 0.4)
        thick = 0.27 + 0.05 * math.cos(2 * t)
        for j in range(segs):
            th = 2 * PI * j / segs
            p = c + d1 * (width * math.cos(th)) + d2 * (thick * math.sin(th))
            verts.append((p.x, p.y, p.z))
    for i in range(rings):
        ni = (i + 1) % rings
        for j in range(segs):
            nj = (j + 1) % segs
            faces.append((i * segs + j, ni * segs + j, ni * segs + nj, i * segs + nj))

    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


body = ribbon_mesh("LiquidChrome")
bpy.context.view_layer.objects.active = body
body.select_set(True)
bpy.ops.object.shade_smooth()

sub = body.modifiers.new("Subsurf", "SUBSURF")
sub.levels = 2
sub.render_levels = 2
bpy.ops.object.modifier_apply(modifier=sub.name)

bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

rem = body.modifiers.new("Remesh", "REMESH")
rem.mode = "VOXEL"
rem.voxel_size = 0.024
rem.use_smooth_shade = True
bpy.ops.object.modifier_apply(modifier=rem.name)

sm = body.modifiers.new("Smooth", "SMOOTH")
sm.factor = 0.85
sm.iterations = 20
bpy.ops.object.modifier_apply(modifier=sm.name)

dec = body.modifiers.new("Decimate", "DECIMATE")
dec.ratio = 0.3
bpy.ops.object.modifier_apply(modifier=dec.name)
bpy.ops.object.shade_smooth()

bpy.context.view_layer.update()
bb = [body.matrix_world @ Vector(c) for c in body.bound_box]
center = sum(bb, Vector()) / 8
body.location -= center
bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
s = 2.25 / max(body.dimensions)
body.scale = (s, s, s)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
print("BODY", len(body.data.vertices), len(body.data.polygons))

# Капли.
drops = []
drop_names = []
for i, (loc, rad, fuse) in enumerate([
    ((0.95, 0.55, 0.5), 0.13, True),
    ((-0.9, -0.55, 0.35), 0.09, True),
    ((0.35, -1.0, -0.35), 0.075, False),
    ((-0.15, 1.02, -0.2), 0.1, False),
    ((1.2, -0.15, 0.1), 0.06, False),
]):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=rad, location=loc)
    d = bpy.context.object
    d.name = f"Droplet{i+1}"
    drops.append(d)
    drop_names.append(d.name)
    if fuse:
        bpy.context.view_layer.objects.active = body
        body.select_set(True)
        d.select_set(True)
        bpy.ops.object.join()
        body = bpy.context.object
        body.name = "LiquidChrome"

float_names = [n for n in drop_names if n in bpy.data.objects]
float_drops = [bpy.data.objects[n] for n in float_names]

mat = chrome_material()
body.data.materials.append(mat)
for d in float_drops:
    d.data.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    d.select_set(True)
    bpy.context.view_layer.objects.active = d
    bpy.ops.object.shade_smooth()

# Живая деформация: два shape key.
body.shape_key_add(name="Basis", from_mix=False)


def add_wave(name, phase, amp):
    kb = body.shape_key_add(name=name, from_mix=False)
    for v in body.data.vertices:
        co = v.co
        n = v.normal
        d = (
            math.sin(3.0 * co.x + 2.2 * co.y + phase) * 0.55
            + math.cos(4.1 * co.z - 1.7 * co.y + phase) * 0.45
            + math.sin(6.0 * (co.x + co.z) + phase * 1.4) * 0.2
        ) * amp
        kb.data[v.index].co = co + n * d
    return kb


wa = add_wave("FlowA", 0.0, 0.075)
wb = add_wave("FlowB", 2.3, 0.06)
for frame, a, b in [(1, 0.0, 0.2), (30, 0.9, 0.0), (60, 0.25, 0.8),
                    (90, 0.6, 0.35), (120, 0.0, 0.2)]:
    scene.frame_set(frame)
    wa.value = a
    wb.value = b
    wa.keyframe_insert("value", frame=frame)
    wb.keyframe_insert("value", frame=frame)
print("KEYS", [k.name for k in body.data.shape_keys.key_blocks])

# Орбиты.
orbit_mat = emissive("OrbitGreen", (0.55, 1.0, 0.0), 8.0)
for i, (sx, sy, tilt, zrot) in enumerate([
    (2.15, 1.15, 70, 10), (2.45, 1.5, 74, -30), (1.95, 0.95, 60, 52),
]):
    bpy.ops.curve.primitive_bezier_circle_add(radius=1.0, location=(0, 0, 0))
    ring = bpy.context.object
    ring.name = f"Orbit{i+1}"
    ring.scale = (sx, sy, 1)
    ring.rotation_euler = (math.radians(tilt), 0, math.radians(zrot))
    ring.data.bevel_depth = 0.006
    ring.data.bevel_resolution = 3
    ring.data.materials.append(orbit_mat)
    for k in range(3):
        ang = k * 2 * PI / 3 + i * 0.8
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.038,
                                             location=(math.cos(ang) * sx, math.sin(ang) * sy, 0))
        sat = bpy.context.object
        sat.name = f"Sat{i+1}_{k+1}"
        sat.data.materials.append(mat)
        sat.parent = ring
        bpy.ops.object.shade_smooth()

# Студийное окружение.
world = bpy.data.worlds.new("StudioWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
env = world.node_tree.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(ROOT + "/assets/models/hdri/studio_small_03_1k.hdr", check_existing=True)
world.node_tree.links.new(env.outputs["Color"], bg.inputs["Color"])
bg.inputs[1].default_value = 1.15

white = emissive("StudioWhite", (1, 1, 1), 6.0)
green = emissive("StudioGreen", (0.35, 1.0, 0.0), 4.0)
black = bpy.data.materials.new("StudioBlack")
black.use_nodes = True
black.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.005, 0.005, 0.005, 1)


def plane(name, loc, size, material, aspect=1.0):
    bpy.ops.mesh.primitive_plane_add(size=size, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.scale.y = aspect
    ob.data.materials.append(material)
    ob.rotation_euler = (Vector((0, 0, 0)) - ob.location).to_track_quat("Z", "Y").to_euler()
    ob.visible_camera = False
    return ob


plane("SoftboxTop", (-1.8, 2.6, 3.2), 4.6, white, 0.5)
plane("SoftboxLeft", (-4.2, 0.2, 1.6), 3.4, white, 1.4)
plane("SoftboxBack", (0.0, 0.0, -4.2), 5.0, white, 1.0)
plane("GreenRight", (4.4, 0.8, 0.6), 2.6, green, 1.8)
plane("GreenBack", (0.8, -4.2, 1.0), 3.0, green, 1.2)

bpy.ops.mesh.primitive_plane_add(size=10, location=(0, -2.4, 0))
floor = bpy.context.object
floor.name = "BlackFloor"
floor.rotation_euler = (math.radians(90), 0, 0)
floor.data.materials.append(black)
floor.visible_camera = False


def area(name, loc, energy, color, size, size_y):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = "RECTANGLE"
    data.size = size
    data.size_y = size_y
    ob = bpy.data.objects.new(name, data)
    scene.collection.objects.link(ob)
    ob.location = loc
    look_at(ob, (0, 0, 0))
    return ob


area("Key", (2.8, 2.4, 4.0), 300, (1, 0.98, 0.95), 4, 2.5)
area("GreenL", (-3.2, 1.0, 2.0), 220, (0.5, 1, 0), 4, 2.5)
area("Rim", (-1.5, 2.8, -2.0), 180, (0.3, 0.8, 1), 3, 2)

target = bpy.data.objects.new("Target", None)
scene.collection.objects.link(target)
cam_data = bpy.data.cameras.new("Camera")
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
cam.location = (0, 0, 6.2)
cam.data.lens = 70
cam.data.sensor_width = 36
con = cam.constraints.new("TRACK_TO")
con.target = target
con.track_axis = "TRACK_NEGATIVE_Z"
con.up_axis = "UP_Y"
scene.camera = cam

# Экспорт GLB.
for ob in [body] + float_drops:
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
for d in float_drops:
    d.select_set(True)
bpy.context.view_layer.objects.active = body

bpy.ops.export_scene.gltf(
    filepath=GLB,
    export_format="GLB",
    use_selection=True,
    export_apply=False,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_morph=True,
    export_morph_normal=True,
    export_yup=True,
    export_cameras=False,
    export_lights=False,
)

print("CHROME_OK", {
    "vertices": len(body.data.vertices),
    "polygons": len(body.data.polygons),
    "shape_keys": [k.name for k in body.data.shape_keys.key_blocks],
    "glb": GLB,
})
