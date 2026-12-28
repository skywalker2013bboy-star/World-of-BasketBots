import bpy
import bmesh
import math
import os
from mathutils import Vector, Matrix

OUT_DIR = "/workspace/gamescientists/games/world-of-basketbots/web-rebuild/assets"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.04, roughness=0.35, alpha=1.0, unlit=False, backface_cull=False):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    if unlit:
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (color[0], color[1], color[2], 1.0)
        em.inputs["Strength"].default_value = 1.0
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    else:
        bsdf = nt.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (color[0], color[1], color[2], 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
            if hasattr(mat, "blend_method"):
                mat.blend_method = "BLEND"
    mat.use_backface_culling = backface_cull
    return mat


def set_smooth(obj):
    if obj.type == "MESH" and obj.data:
        for p in obj.data.polygons:
            p.use_smooth = True


def add_empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(e)
    e.location = loc
    if parent:
        e.parent = parent
    return e


def add_inverted_outline(src_obj, name, thickness, mat_outline, parent):
    mesh_copy = src_obj.data.copy()
    obj = bpy.data.objects.new(name, mesh_copy)
    bpy.context.collection.objects.link(obj)
    obj.location = src_obj.location.copy()
    obj.rotation_euler = src_obj.rotation_euler.copy()
    obj.scale = src_obj.scale.copy()
    obj.parent = parent

    bm = bmesh.new()
    bm.from_mesh(mesh_copy)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * thickness
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(mesh_copy)
    bm.free()

    mesh_copy.materials.clear()
    mesh_copy.materials.append(mat_outline)
    set_smooth(obj)
    return obj


def add_sphere(name, radius, loc, mat, parent=None, segs=32, rings=20, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    set_smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def add_capsule(name, radius, length, loc, rot=(0, 0, 0), mat=None, parent=None, segs=16):
    """Creates a smooth capsule centered at loc with total straight shaft length + hemisphere caps."""
    bm = bmesh.new()
    # Shaft + hemispherical ends via UV sphere split and stretched
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=12, radius=radius)
    half_len = length * 0.5
    for v in bm.verts:
        if v.co.z > 0.0001:
            v.co.z += half_len
        elif v.co.z < -0.0001:
            v.co.z -= half_len
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_materials="EXPORT",
        export_normals=True,
        export_texcoords=True,
    )
    print("Exported:", filepath, os.path.getsize(filepath), "bytes")


# =============================================================================
# 1. STICKMAN BOT (Matches Johnny's reference: oversized white cel head + bold
#    black outline, centered horizontal black eye slit, chunky plush scarf with
#    forked trailing tail, glossy jet-black tube body/limbs, rounded pill feet,
#    and iconic white black-outlined spherical dominant hand!)
#    Blender Z-up -> glTF exports Y-up (+Z becomes +Y, -Y becomes +Z forward).
#    So in Blender: feet at Z=0, facing -Y (front), right is +X, left is -X.
# =============================================================================
def build_stickman():
    clear_scene()

    mat_head = make_mat("HeadMat", (0.97, 0.98, 1.0), metallic=0.02, roughness=0.28)
    mat_eye = make_mat("EyeMat", (0.015, 0.018, 0.025), unlit=True)
    mat_outline = make_mat("OutlineMat", (0.015, 0.018, 0.025), unlit=True, backface_cull=True)
    mat_body = make_mat("BodyMat", (0.035, 0.04, 0.05), metallic=0.18, roughness=0.22)
    mat_scarf = make_mat("ScarfMat", (0.14, 0.58, 0.98), metallic=0.02, roughness=0.42)
    mat_hand = make_mat("HandWhiteMat", (0.97, 0.98, 1.0), metallic=0.02, roughness=0.28)

    root = add_empty("StickmanRoot", (0, 0, 0))

    # Pelvis / Hips pivot at Z = 0.78
    hips = add_empty("Hips", (0, 0, 0.78), parent=root)

    # Torso: sleek jet-black tube rising from hips (Z=0) to shoulders (Z=0.46)
    torso = add_empty("Torso", (0, 0, 0.0), parent=hips)
    add_capsule("TorsoMesh", radius=0.052, length=0.42, loc=(0, 0, 0.23), mat=mat_body, parent=torso)

    # Neck & Head pivot at top of torso (Z=0.48 relative to torso => world Z=1.26)
    head_grp = add_empty("Head", (0, 0, 0.50), parent=torso)
    # Oversized smooth white sphere (radius 0.34, center at Z=+0.34 above neck pivot -> world Z=1.60)
    head_sphere = add_sphere("HeadSphere", radius=0.34, loc=(0, 0, 0.34), mat=mat_head, parent=head_grp, segs=36, rings=24)
    add_inverted_outline(head_sphere, "HeadOutline", 0.030, mat_outline, parent=head_grp)

    # Centered horizontal rounded black eye slit on front (-Y) of head
    # Curved slightly around sphere surface
    eye_slit = add_capsule(
        "EyeSlit",
        radius=0.024,
        length=0.28,
        loc=(0, -0.335, 0.34),
        rot=(0, math.pi / 2.0, 0),
        mat=mat_eye,
        parent=head_grp,
        segs=16,
    )

    # Chunky plush wrapped scarf around neck (Z=0.49 relative to torso)
    scarf_grp = add_empty("Scarf", (0, 0, 0.49), parent=torso)
    # Main collar torus (plump, slightly flattened vertically)
    bpy.ops.mesh.primitive_torus_add(
        major_segments=32, minor_segments=16,
        major_radius=0.175, minor_radius=0.085,
        location=(0, -0.01, 0.03)
    )
    collar = bpy.context.active_object
    collar.name = "ScarfCollar"
    collar.scale = (1.12, 1.05, 1.18)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    collar.data.materials.append(mat_scarf)
    set_smooth(collar)
    collar.parent = scarf_grp
    add_inverted_outline(collar, "ScarfCollarOutline", 0.020, mat_outline, parent=scarf_grp)

    # Forked/notched trailing scarf tail sweeping down-right (+X, +Y back-right)
    bm = bmesh.new()
    # Build a sculpted flat-plush ribbon with a notched bottom tip
    pts = [
        # (x_left, x_right, y_off, z_off)
        (0.06, 0.23, 0.04, 0.01),
        (0.11, 0.30, 0.09, -0.14),
        (0.16, 0.36, 0.14, -0.29),
        (0.14, 0.38, 0.15, -0.43),
    ]
    rings_verts = []
    thickness_y = 0.036
    for (xl, xr, yo, zo) in pts:
        xm = (xl + xr) * 0.5
        v0 = bm.verts.new((xl, yo - thickness_y, zo))
        v1 = bm.verts.new((xm, yo - thickness_y * 1.25, zo))
        v2 = bm.verts.new((xr, yo - thickness_y, zo))
        v3 = bm.verts.new((xr, yo + thickness_y, zo))
        v4 = bm.verts.new((xm, yo + thickness_y * 1.25, zo))
        v5 = bm.verts.new((xl, yo + thickness_y, zo))
        rings_verts.append([v0, v1, v2, v3, v4, v5])

    for i in range(len(rings_verts) - 1):
        rA = rings_verts[i]
        rB = rings_verts[i + 1]
        for j in range(6):
            jn = (j + 1) % 6
            bm.faces.new((rA[j], rA[jn], rB[jn], rB[j]))

    # Notched bottom tip (two pointed tips + recessed center notch!)
    last = rings_verts[-1]
    xl, xr, yo, zo = pts[-1]
    xm = (xl + xr) * 0.5
    tip_l = bm.verts.new((xl + 0.01, yo, zo - 0.09))
    tip_m = bm.verts.new((xm, yo, zo - 0.015))
    tip_r = bm.verts.new((xr + 0.03, yo, zo - 0.08))
    bm.faces.new((last[0], last[1], tip_m, tip_l))
    bm.faces.new((last[1], last[2], tip_r, tip_m))
    bm.faces.new((last[2], last[3], tip_r))
    bm.faces.new((last[3], last[4], tip_m, tip_r))
    bm.faces.new((last[4], last[5], tip_l, tip_m))
    bm.faces.new((last[5], last[0], tip_l))

    # Top cap
    first = rings_verts[0]
    bm.faces.new((first[5], first[4], first[3], first[2], first[1], first[0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    tail_mesh = bpy.data.meshes.new("ScarfTailMesh")
    bm.to_mesh(tail_mesh)
    bm.free()
    tail_obj = bpy.data.objects.new("ScarfTail", tail_mesh)
    bpy.context.collection.objects.link(tail_obj)
    tail_obj.data.materials.append(mat_scarf)
    set_smooth(tail_obj)
    tail_obj.parent = scarf_grp
    add_inverted_outline(tail_obj, "ScarfTailOutline", 0.018, mat_outline, parent=scarf_grp)

    # Arms pivoted at shoulders (Z = 0.44 relative to torso)
    # LeftArm at -X = -0.09
    l_arm = add_empty("LeftArm", (-0.09, 0, 0.44), parent=torso)
    add_capsule("LeftArmMesh", radius=0.044, length=0.46, loc=(-0.05, 0, -0.25), rot=(0, 0.16, 0), mat=mat_body, parent=l_arm)
    l_hand = add_empty("LeftHand", (-0.10, 0, -0.50), parent=l_arm)

    # RightArm at +X = +0.09 (dominant dribbling/shooting arm with iconic white black-outlined orb hand!)
    r_arm = add_empty("RightArm", (0.09, 0, 0.44), parent=torso)
    add_capsule("RightArmMesh", radius=0.044, length=0.44, loc=(0.05, 0, -0.24), rot=(0, -0.16, 0), mat=mat_body, parent=r_arm)
    r_hand = add_empty("RightHand", (0.10, 0, -0.49), parent=r_arm)
    r_hand_orb = add_sphere("RightHandOrb", radius=0.088, loc=(0, 0, 0), mat=mat_hand, parent=r_hand, segs=24, rings=16)
    add_inverted_outline(r_hand_orb, "RightHandOrbOutline", 0.018, mat_outline, parent=r_hand)

    # Legs pivoted at hips (Z = 0 relative to hips -> world Z = 0.78)
    l_leg = add_empty("LeftLeg", (-0.055, 0, 0.0), parent=hips)
    add_capsule("LeftLegMesh", radius=0.046, length=0.66, loc=(-0.04, 0, -0.37), rot=(0, 0.08, 0), mat=mat_body, parent=l_leg)
    # Rounded pill foot pointing forward (-Y) at bottom of leg (Z = -0.73 relative to hips -> world Z = 0.05)
    add_capsule("LeftFoot", radius=0.048, length=0.14, loc=(-0.07, -0.055, -0.73), rot=(math.pi / 2.0, 0, 0), mat=mat_body, parent=l_leg)

    r_leg = add_empty("RightLeg", (0.055, 0, 0.0), parent=hips)
    add_capsule("RightLegMesh", radius=0.046, length=0.66, loc=(0.04, 0, -0.37), rot=(0, -0.08, 0), mat=mat_body, parent=r_leg)
    add_capsule("RightFoot", radius=0.048, length=0.14, loc=(0.07, -0.055, -0.73), rot=(math.pi / 2.0, 0, 0), mat=mat_body, parent=r_leg)

    export_glb(os.path.join(OUT_DIR, "stickman.glb"))


# =============================================================================
# 2. BASKETBALL (Vibrant cel orange sphere + bold 3D black seam ribs + crisp
#    inverted-hull outline so spin rotation is unmistakably visible!)
# =============================================================================
def build_basketball():
    clear_scene()
    R = 0.145

    mat_ball = make_mat("BallOrangeMat", (0.97, 0.44, 0.08), metallic=0.02, roughness=0.45)
    mat_seam = make_mat("BallSeamMat", (0.02, 0.02, 0.028), unlit=True)
    mat_outline = make_mat("BallOutlineMat", (0.015, 0.018, 0.025), unlit=True, backface_cull=True)

    root = add_empty("BasketballRoot", (0, 0, 0))
    sphere = add_sphere("BallSphere", radius=R, loc=(0, 0, 0), mat=mat_ball, parent=root, segs=36, rings=24)
    add_inverted_outline(sphere, "BallOutline", 0.013, mat_outline, parent=root)

    # 3D Seam Toruses slightly proud of surface so they read crisply from every angle!
    seam_r = 0.0085
    # Equator seam (XY plane)
    bpy.ops.mesh.primitive_torus_add(major_segments=40, minor_segments=10, major_radius=R + 0.001, minor_radius=seam_r, location=(0, 0, 0))
    s1 = bpy.context.active_object
    s1.name = "SeamEquator"
    s1.data.materials.append(mat_seam)
    set_smooth(s1)
    s1.parent = root

    # Meridian seam (XZ plane)
    bpy.ops.mesh.primitive_torus_add(major_segments=40, minor_segments=10, major_radius=R + 0.001, minor_radius=seam_r, location=(0, 0, 0), rotation=(math.pi / 2.0, 0, 0))
    s2 = bpy.context.active_object
    s2.name = "SeamMeridian"
    s2.data.materials.append(mat_seam)
    set_smooth(s2)
    s2.parent = root

    # Two curved side-panel seams (offset along X and angled)
    for sign, nm in ((-1, "SeamSideL"), (1, "SeamSideR")):
        bpy.ops.mesh.primitive_torus_add(
            major_segments=36, minor_segments=10,
            major_radius=R * 0.78, minor_radius=seam_r,
            location=(sign * R * 0.62, 0, 0),
            rotation=(0, math.pi / 2.0, 0)
        )
        sc = bpy.context.active_object
        sc.name = nm
        sc.data.materials.append(mat_seam)
        set_smooth(sc)
        sc.parent = root

    export_glb(os.path.join(OUT_DIR, "basketball.glb"))


# =============================================================================
# 3. PRO BASKETBALL HOOP (Stanchion, padded pole, clear glass backboard with
#    white shooter's box, orange breakaway rim. Rim center at (0, -1.25, 3.05)
#    in Blender Z-up => (0, 3.05, +1.25) in glTF Y-up!)
# =============================================================================
def build_hoop():
    clear_scene()

    mat_pole = make_mat("PoleMat", (0.12, 0.14, 0.19), metallic=0.4, roughness=0.35)
    mat_pad = make_mat("PadMat", (0.09, 0.11, 0.16), metallic=0.05, roughness=0.6)
    mat_glass = make_mat("GlassMat", (0.85, 0.94, 1.0), metallic=0.05, roughness=0.1, alpha=0.28)
    mat_white = make_mat("BoardLineMat", (0.98, 0.99, 1.0), unlit=True)
    mat_rim = make_mat("RimMat", (0.98, 0.28, 0.06), metallic=0.35, roughness=0.28)
    mat_outline = make_mat("HoopOutlineMat", (0.015, 0.018, 0.025), unlit=True, backface_cull=True)

    root = add_empty("HoopRoot", (0, 0, 0))

    # Base & main vertical stanchion at Y = +0.55 (behind baseline)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.72, 0.45))
    base = bpy.context.active_object
    base.name = "StanchionBase"
    base.scale = (0.72, 0.95, 0.90)
    bpy.ops.object.transform_apply(scale=True)
    base.data.materials.append(mat_pad)
    base.parent = root

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.55, 2.05))
    post = bpy.context.active_object
    post.name = "StanchionPost"
    post.scale = (0.24, 0.24, 3.2)
    bpy.ops.object.transform_apply(scale=True)
    post.data.materials.append(mat_pole)
    post.parent = root

    # Angled extension boom reaching forward toward backboard at Y = -0.82
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.14, 3.28), rotation=(-0.18, 0, 0))
    arm = bpy.context.active_object
    arm.name = "StanchionArm"
    arm.scale = (0.20, 1.48, 0.20)
    bpy.ops.object.transform_apply(scale=True)
    arm.data.materials.append(mat_pole)
    arm.parent = root

    # Backboard (1.82m wide x 1.08m tall, centered at Y=-0.88, Z=3.36)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.88, 3.36))
    board = bpy.context.active_object
    board.name = "BackboardGlass"
    board.scale = (1.82, 0.045, 1.08)
    bpy.ops.object.transform_apply(scale=True)
    board.data.materials.append(mat_glass)
    board.parent = root

    # Backboard outer white frame bars
    frame_bars = [
        ("FrameTop", (0, -0.88, 3.90), (1.86, 0.065, 0.05)),
        ("FrameBot", (0, -0.88, 2.82), (1.86, 0.065, 0.05)),
        ("FrameL", (-0.91, -0.88, 3.36), (0.05, 0.065, 1.12)),
        ("FrameR", (0.91, -0.88, 3.36), (0.05, 0.065, 1.12)),
        # Inner shooter's square
        ("SqTop", (0, -0.908, 3.55), (0.60, 0.015, 0.032)),
        ("SqBot", (0, -0.908, 3.09), (0.60, 0.015, 0.032)),
        ("SqL", (-0.285, -0.908, 3.32), (0.032, 0.015, 0.48)),
        ("SqR", (0.285, -0.908, 3.32), (0.032, 0.015, 0.48)),
    ]
    for nm, loc, sc in frame_bars:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        b = bpy.context.active_object
        b.name = nm
        b.scale = sc
        bpy.ops.object.transform_apply(scale=True)
        b.data.materials.append(mat_white)
        b.parent = root

    # Rim bracket & orange breakaway rim (center at Y = -1.25, Z = 3.05, radius = 0.245)
    rim_grp = add_empty("RimGroup", (0, -1.25, 3.05), parent=root)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.28, -0.02))
    brk = bpy.context.active_object
    brk.name = "RimBracket"
    brk.scale = (0.14, 0.18, 0.10)
    bpy.ops.object.transform_apply(scale=True)
    brk.data.materials.append(mat_rim)
    brk.parent = rim_grp

    bpy.ops.mesh.primitive_torus_add(
        major_segments=32, minor_segments=12,
        major_radius=0.255, minor_radius=0.018,
        location=(0, 0, 0)
    )
    rim = bpy.context.active_object
    rim.name = "RimTorus"
    rim.data.materials.append(mat_rim)
    set_smooth(rim)
    rim.parent = rim_grp
    add_inverted_outline(rim, "RimOutline", 0.008, mat_outline, parent=rim_grp)

    export_glb(os.path.join(OUT_DIR, "hoop.glb"))


if __name__ == "__main__":
    if os.environ.get("BB_POWER_PROPS") == "1":
        build_power_props()
        print("POWER PROPS BUILT")
    else:
        build_stickman()
        build_basketball()
        build_hoop()
        print("ALL GLB ASSETS BUILT SUCCESSFULLY!")

# =============================================================================
# POWER PROPS (cel-shaded): court crack + debris, shockwave ring, teleport portal,
# ghost trail silhouette, stadium light rig.
# =============================================================================
def _mat(name, color, alpha=1.0):
    return make_mat(name, color, alpha=alpha)

def build_power_props():
    clear_scene()
    outline = make_mat("PropOutline", (0.035, 0.05, 0.09, 1.0), unlit=True)
    crack_mat = make_mat("CrackDark", (0.05, 0.04, 0.04, 1.0), roughness=0.9)
    debris_mat = make_mat("DebrisWood", (0.55, 0.32, 0.14, 1.0), roughness=0.7)
    root = add_empty("CourtCrack")
    import random
    random.seed(7)
    for i in range(9):
        ang = i * math.tau / 9 + random.uniform(-0.15, 0.15)
        length = random.uniform(1.3, 2.6)
        bpy.ops.mesh.primitive_cube_add(size=1)
        seg = bpy.context.active_object
        seg.name = f"CrackSeg{i}"
        seg.scale = (0.10 + random.uniform(0, 0.06), length, 0.035)
        seg.location = (math.cos(ang) * length * 0.55, math.sin(ang) * length * 0.55, 0.02)
        seg.rotation_euler = (0, 0, ang + math.pi / 2)
        seg.data.materials.append(crack_mat)
        seg.parent = root
        bpy.ops.mesh.primitive_cube_add(size=1)
        chunk = bpy.context.active_object
        chunk.name = f"Debris{i}"
        s = random.uniform(0.16, 0.32)
        chunk.scale = (s, s * 0.8, s * 0.55)
        chunk.location = (math.cos(ang) * (length + 0.35), math.sin(ang) * (length + 0.35), s * 0.3)
        chunk.rotation_euler = (random.uniform(-0.5, 0.5), random.uniform(-0.5, 0.5), ang)
        chunk.data.materials.append(debris_mat)
        add_inverted_outline(chunk, f"DebrisOutline{i}", 0.025, outline, parent=chunk)
        chunk.parent = root
    export_glb(os.path.join(OUT_DIR, "court_crack.glb"))

    clear_scene()
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.09, major_segments=48, minor_segments=10)
    ring = bpy.context.active_object
    ring.name = "ShockwaveRing"
    ring.data.materials.append(make_mat("ShockGold", (0.99, 0.85, 0.2, 1.0), unlit=True))
    set_smooth(ring)
    export_glb(os.path.join(OUT_DIR, "shockwave_ring.glb"))

    clear_scene()
    portal = add_empty("TeleportPortal")
    for i, (rad, col) in enumerate([(1.0, (0.45, 0.4, 0.98, 1)), (0.78, (0.7, 0.66, 1.0, 1)), (0.55, (0.3, 0.85, 1.0, 1))]):
        bpy.ops.mesh.primitive_torus_add(major_radius=rad, minor_radius=0.07 - i * 0.012, major_segments=40, minor_segments=8)
        t = bpy.context.active_object
        t.name = f"PortalRing{i}"
        t.rotation_euler = (math.pi / 2, 0, 0)
        t.location = (0, 0, 1.25)
        t.data.materials.append(make_mat(f"Portal{i}", col, unlit=True))
        set_smooth(t)
        t.parent = portal
    for i in range(6):
        a = i * math.tau / 6
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.09, depth=0.42)
        sp = bpy.context.active_object
        sp.name = f"PortalSpark{i}"
        sp.location = (math.cos(a) * 1.15, 0, 1.25 + math.sin(a) * 1.15)
        sp.rotation_euler = (0, a, 0)
        sp.data.materials.append(make_mat("PortalSpark", (0.85, 0.95, 1.0, 1), unlit=True))
        sp.parent = portal
    export_glb(os.path.join(OUT_DIR, "teleport_portal.glb"))

    clear_scene()
    trail = add_empty("GhostTrail")
    ghost_mat = make_mat("GhostBody", (0.72, 0.66, 0.98, 0.45), alpha=0.45)
    add_sphere("GhostHead", 0.46, (0, 0, 2.25), ghost_mat, parent=trail)
    add_capsule("GhostBody", 0.13, 0.7, (0, 0, 1.35), mat=ghost_mat, parent=trail)
    add_capsule("GhostLegL", 0.08, 0.7, (-0.16, 0, 0.5), mat=ghost_mat, parent=trail)
    add_capsule("GhostLegR", 0.08, 0.7, (0.16, 0, 0.5), mat=ghost_mat, parent=trail)
    export_glb(os.path.join(OUT_DIR, "ghost_trail.glb"))

    clear_scene()
    rig = add_empty("StadiumLightRig")
    steel = make_mat("RigSteel", (0.12, 0.16, 0.24, 1), metallic=0.6, roughness=0.4)
    lamp = make_mat("RigLamp", (1.0, 0.98, 0.9, 1), unlit=True)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.22, depth=14, vertices=10)
    pole = bpy.context.active_object
    pole.name = "RigPole"
    pole.location = (0, 0, 7)
    pole.data.materials.append(steel)
    pole.parent = rig
    bpy.ops.mesh.primitive_cube_add(size=1)
    head = bpy.context.active_object
    head.name = "RigHead"
    head.scale = (3.2, 0.5, 1.6)
    head.location = (0, 0, 14.2)
    head.data.materials.append(steel)
    head.parent = rig
    for ix in range(4):
        for iz in range(2):
            bpy.ops.mesh.primitive_cube_add(size=1)
            l = bpy.context.active_object
            l.name = f"RigLamp{ix}{iz}"
            l.scale = (0.6, 0.12, 0.55)
            l.location = (-1.15 + ix * 0.77, -0.3, 13.8 + iz * 0.75)
            l.data.materials.append(lamp)
            l.parent = rig
    export_glb(os.path.join(OUT_DIR, "stadium_light_rig.glb"))

