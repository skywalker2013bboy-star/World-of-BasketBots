import bpy
import bmesh
import math
import os
import shutil
from mathutils import Vector

BASE_DIR = "/workspace/gamescientists/games/world-of-basketbots"
EXPORT_DIR = os.path.join(BASE_DIR, "blender", "exports")
UNITY_MODELS_DIR = os.path.join(BASE_DIR, "unity-src", "Assets", "Models")
PREVIEW_DIR = os.path.join(BASE_DIR, "previews")
BLENDER_PREVIEW_DIR = os.path.join(BASE_DIR, "blender", "previews")

for d in (EXPORT_DIR, UNITY_MODELS_DIR, PREVIEW_DIR, BLENDER_PREVIEW_DIR):
    os.makedirs(d, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.05, roughness=0.35, emission=None, emission_strength=0.0, alpha=1.0, cel=False, outline=False):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    out = nt.nodes.get("Material Output")

    if outline:
        # Pure unlit ink-black inverted-hull cel outline with backface culling
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = (0.015, 0.018, 0.024, 1.0)
        em.inputs["Strength"].default_value = 1.0
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
        mat.use_backface_culling = True
        return mat

    bsdf.inputs["Base Color"].default_value = (color[0], color[1], color[2], 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (emission[0], emission[1], emission[2], 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"

    if cel:
        # Crisp 2-tone cel shading in EEVEE while keeping Principled Base Color intact for FBX export
        s2rgb = nt.nodes.new("ShaderNodeShaderToRGB")
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.interpolation = "CONSTANT"
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (color[0] * 0.68, color[1] * 0.70, color[2] * 0.76, 1.0)
        ramp.color_ramp.elements[1].position = 0.34
        ramp.color_ramp.elements[1].color = (min(1.0, color[0] * 1.04), min(1.0, color[1] * 1.04), min(1.0, color[2] * 1.04), 1.0)
        nt.links.new(bsdf.outputs["BSDF"], s2rgb.inputs["Shader"])
        nt.links.new(s2rgb.outputs["Color"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], out.inputs["Surface"])

    return mat


def set_smooth(obj):
    if obj.type == "MESH" and obj.data:
        for poly in obj.data.polygons:
            poly.use_smooth = True


def add_inverted_outline(src_obj, name, thickness, mat_outline, parent):
    """Creates a clean inverted-hull cel outline mesh (flipped normals + backface culling) that works in BOTH Blender & Unity URP!"""
    outline_mesh = src_obj.data.copy()
    outline_obj = bpy.data.objects.new(name, outline_mesh)
    bpy.context.collection.objects.link(outline_obj)
    outline_obj.location = src_obj.location.copy()
    outline_obj.rotation_euler = src_obj.rotation_euler.copy()
    outline_obj.scale = src_obj.scale.copy()
    outline_obj.parent = parent

    # Push vertices outward along smooth normals and flip face winding!
    bm = bmesh.new()
    bm.from_mesh(outline_mesh)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * thickness
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(outline_mesh)
    bm.free()

    outline_mesh.materials.clear()
    outline_mesh.materials.append(mat_outline)
    set_smooth(outline_obj)
    return outline_obj


def add_sphere(name, radius, loc, mat, parent=None, segs=36, rings=24, scale=(1, 1, 1)):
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


def add_cylinder(name, radius, length, loc, rot=(0, 0, 0), mat=None, parent=None, verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=length, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def add_box(name, size, loc, rot=(0, 0, 0), mat=None, parent=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0.0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def add_torus(name, major_r, minor_r, loc, rot=(0, 0, 0), mat=None, parent=None, major_seg=40, minor_seg=18, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=major_seg,
        minor_segments=minor_seg,
        location=loc,
        rotation=rot,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def add_empty(name, loc, parent=None):
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    empty.location = loc
    if parent:
        empty.parent = parent
    return empty


def build_rounded_eye_slit(name, head_radius, mat, parent):
    """Single clean black horizontal bar/slit with rounded capsule ends hugging the front (-Y in Blender -> +Z in Unity) of the white sphere."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    # Curved pill-shaped slit across center of face
    segs = 28
    half_angle = math.radians(34.0)
    max_half_h = 0.028
    r_inner = head_radius - 0.004
    r_outer = head_radius + 0.007

    verts = []
    faces = []
    for i in range(segs + 1):
        u = -1.0 + 2.0 * (i / segs)  # -1..+1
        a = u * half_angle
        # Smooth rounded capsule taper at ends (|u| > 0.78)
        abs_u = abs(u)
        if abs_u > 0.78:
            t = min(1.0, (abs_u - 0.78) / 0.22)
            hh = max(0.003, max_half_h * math.sqrt(max(0.0, 1.0 - t * t)))
        else:
            hh = max_half_h

        sa, ca = math.sin(a), -math.cos(a)
        verts.append((sa * r_inner, ca * r_inner, -hh))
        verts.append((sa * r_outer, ca * r_outer, -hh))
        verts.append((sa * r_outer, ca * r_outer,  hh))
        verts.append((sa * r_inner, ca * r_inner,  hh))

    for i in range(segs):
        b0 = i * 4
        b1 = (i + 1) * 4
        faces.append((b0 + 1, b1 + 1, b1 + 2, b0 + 2))
        faces.append((b0 + 2, b1 + 2, b1 + 3, b0 + 3))
        faces.append((b0 + 0, b0 + 1, b1 + 1, b1 + 0))
        faces.append((b0 + 3, b1 + 3, b1 + 0, b0 + 0))

    faces.append((0, 3, 2, 1))
    e = segs * 4
    faces.append((e + 0, e + 1, e + 2, e + 3))

    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj.data.materials.append(mat)
    set_smooth(obj)
    obj.location = (0.0, 0.0, 0.005)
    obj.parent = parent
    return obj


def build_notched_scarf_tail(name, mat, parent):
    """Plush flowing scarf tail draping down to the side with an iconic notched/forked tip."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    # Build a smooth thick ribbon curving out-right & down with a V-notch fork at the tip
    bm = bmesh.new()
    # Spine points (x, y, z) relative to ScarfJoint (draping to side-right & slightly back-front)
    spine = [
        (0.11,  0.02, -0.02, 0.055, 0.024),
        (0.18,  0.05, -0.10, 0.068, 0.024),
        (0.24,  0.08, -0.20, 0.078, 0.022),
        (0.29,  0.10, -0.31, 0.086, 0.020),
        (0.33,  0.11, -0.40, 0.092, 0.018),
    ]
    rings = []
    for (cx, cy, cz, hw, ht) in spine:
        # 6-point rounded cross section around spine
        ring = [
            bm.verts.new((cx - hw, cy, cz - ht * 0.5)),
            bm.verts.new((cx,      cy - ht, cz)),
            bm.verts.new((cx + hw, cy, cz - ht * 0.5)),
            bm.verts.new((cx + hw, cy, cz + ht * 0.5)),
            bm.verts.new((cx,      cy + ht, cz)),
            bm.verts.new((cx - hw, cy, cz + ht * 0.5)),
        ]
        rings.append(ring)

    # Connect rings
    for r in range(len(rings) - 1):
        a, b = rings[r], rings[r + 1]
        for k in range(6):
            kn = (k + 1) % 6
            bm.faces.new((a[k], a[kn], b[kn], b[k]))

    # Cap top
    bm.faces.new(list(reversed(rings[0])))

    # Notched / forked tip (left prong + right prong with crisp V-notch in the middle!)
    last = rings[-1]
    cx, cy, cz, hw, ht = spine[-1]
    notch = bm.verts.new((cx + 0.01, cy + 0.005, cz - 0.015))
    tip_l = bm.verts.new((cx - hw * 0.85, cy + 0.02, cz - 0.115))
    tip_r = bm.verts.new((cx + hw * 0.95, cy + 0.02, cz - 0.125))

    # Left prong faces
    bm.faces.new((last[0], last[1], notch, tip_l))
    bm.faces.new((last[5], last[0], tip_l))
    bm.faces.new((last[4], last[5], tip_l, notch))
    # Right prong faces
    bm.faces.new((last[1], last[2], tip_r, notch))
    bm.faces.new((last[2], last[3], tip_r))
    bm.faces.new((last[3], last[4], notch, tip_r))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.data.materials.append(mat)
    set_smooth(obj)
    obj.parent = parent
    return obj


def build_stickman_bot(prefix="", offset=(0, 0, 0), scarf_col=(0.15, 0.56, 1.0), pose=None):
    """
    Cel-shaded 3D Stickman Bot matching Johnny's exact visual reference:
    - Large oversized smooth white spherical head (~1/3 of total 1.66m height -> radius 0.285m)
      with bold black inverted-hull cel outline
    - Single clean black horizontal bar/slit with rounded ends right across center of white face
    - Chunky plush wrapped collar scarf + flowing notched/forked tail draping to side, with bold black outline
    - Ultra-sleek glossy jet-black thin tube stick torso, thin stick arms, thin stick legs + cute rounded black pill feet
    - Upright +Y in Unity, feet flush at Z=0.0 (Y=0.0 in Unity), facing -Y in Blender (+Z in Unity)
    """
    m_head = make_mat(f"{prefix}Mat_HeadWhite", (0.98, 0.985, 1.0), metallic=0.0, roughness=0.22, cel=True)
    m_eye = make_mat(f"{prefix}Mat_EyeBlack", (0.02, 0.022, 0.028), metallic=0.08, roughness=0.18)
    m_stick = make_mat(f"{prefix}Mat_StickBody", (0.035, 0.04, 0.052), metallic=0.18, roughness=0.16)
    m_scarf = make_mat(f"{prefix}Mat_Scarf", scarf_col, metallic=0.0, roughness=0.45, cel=True)
    m_outline = make_mat(f"{prefix}Mat_CelOutline", (0.015, 0.018, 0.024), outline=True)

    root = add_empty(f"{prefix}StickmanRoot", offset)

    # Iconic slim reference proportions (total height = 1.66m, head diameter = 0.57m = ~34% of height!):
    # Feet bottom = 0.00 -> ankle = 0.035 -> knee = 0.34 -> pelvis = 0.65
    # Slim stick torso = 0.65 to 1.08 (length 0.43)
    # Chunky plush scarf collar around Z = 1.09
    # Oversized white spherical head centered at Z = 1.375 (radius 0.285 -> top at 1.66m!)
    pelvis = add_empty(f"{prefix}Pelvis", (0.0, 0.0, 0.65), parent=root)
    add_sphere(f"{prefix}PelvisCap", 0.034, (0.0, 0.0, 0.0), m_stick, parent=pelvis, segs=18, rings=12, scale=(1.45, 0.95, 0.95))

    torso = add_empty(f"{prefix}Torso", (0.0, 0.0, 0.0), parent=pelvis)
    # Ultra-sleek thin black tube stick torso
    add_cylinder(f"{prefix}SpineStick", 0.028, 0.44, (0.0, 0.0, 0.22), mat=m_stick, parent=torso, verts=20)
    add_sphere(f"{prefix}ChestCap", 0.030, (0.0, 0.0, 0.43), m_stick, parent=torso, segs=18, rings=12)

    # Chunky plush wrapped scarf collar + flowing notched tail + bold black cel outlines!
    scarf_joint = add_empty(f"{prefix}ScarfJoint", (0.0, 0.0, 0.44), parent=torso)
    wrap_main = add_torus(
        f"{prefix}ScarfWrap",
        major_r=0.115,
        minor_r=0.062,
        loc=(0.0, 0.0, 0.01),
        rot=(math.radians(6), math.radians(-4), 0),
        mat=m_scarf,
        parent=scarf_joint,
        major_seg=36,
        minor_seg=16,
        scale=(1.12, 1.05, 0.88),
    )
    add_inverted_outline(wrap_main, f"{prefix}ScarfWrapOutline", 0.013, m_outline, scarf_joint)

    tail = build_notched_scarf_tail(f"{prefix}ScarfTail", m_scarf, scarf_joint)
    add_inverted_outline(tail, f"{prefix}ScarfTailOutline", 0.011, m_outline, scarf_joint)

    # Oversized Smooth White Spherical Head + Bold Black Inverted-Hull Outline + Rounded Black Eye Slit
    head = add_empty(f"{prefix}Head", (0.0, 0.0, 0.725), parent=torso)
    head_r = 0.285
    head_sphere = add_sphere(f"{prefix}HeadSphere", head_r, (0.0, 0.0, 0.0), m_head, parent=head, segs=40, rings=28)
    add_inverted_outline(head_sphere, f"{prefix}HeadOutline", 0.018, m_outline, head)
    build_rounded_eye_slit(f"{prefix}FaceLine", head_r, m_eye, parent=head)

    # Ultra-sleek thin glossy black stick arms (smooth rounded ends, no clunky gray bolts!)
    add_cylinder(f"{prefix}ShoulderBridge", 0.020, 0.13, (0.0, 0.0, 0.39), rot=(0, math.radians(90), 0), mat=m_stick, parent=torso, verts=16)
    for side, sx in (("L", -0.065), ("R", 0.065)):
        sh = add_empty(f"{prefix}Shoulder{side}", (sx, 0.0, 0.39), parent=torso)
        add_sphere(f"{prefix}ShoulderCap{side}", 0.023, (0.0, 0.0, 0.0), m_stick, parent=sh, segs=16, rings=12)
        # Clean seamless upper arm angled smoothly outward from Shoulder to Elbow
        out_x = -0.062 if side == "L" else 0.062
        rot_y = math.radians(15.5) if side == "L" else math.radians(-15.5)
        add_cylinder(f"{prefix}UpperArm{side}", 0.021, 0.235, (out_x * 0.5, 0.0, -0.11), rot=(0, rot_y, 0), mat=m_stick, parent=sh, verts=18)

        el = add_empty(f"{prefix}Elbow{side}", (out_x, 0.0, -0.22), parent=sh)
        add_sphere(f"{prefix}ElbowCap{side}", 0.021, (0.0, 0.0, 0.0), m_stick, parent=el, segs=16, rings=12)
        add_cylinder(f"{prefix}LowerArm{side}", 0.020, 0.22, (0.0, 0.0, -0.11), mat=m_stick, parent=el, verts=18)
        # Cute sleek rounded black hand tip
        add_sphere(f"{prefix}Hand{side}", 0.032, (0.0, 0.0, -0.225), m_stick, parent=el, segs=18, rings=14)

    # Ultra-sleek thin glossy black stick legs + cute rounded black pill-shaped feet (flush at Z=0.0!)
    for side, sx in (("L", -0.068), ("R", 0.068)):
        hip = add_empty(f"{prefix}Hip{side}", (sx, 0.0, 0.0), parent=pelvis)
        add_sphere(f"{prefix}HipCap{side}", 0.024, (0.0, 0.0, 0.0), m_stick, parent=hip, segs=16, rings=12)
        add_cylinder(f"{prefix}UpperLeg{side}", 0.022, 0.31, (0.0, 0.0, -0.155), mat=m_stick, parent=hip, verts=18)

        knee = add_empty(f"{prefix}Knee{side}", (0.0, 0.0, -0.31), parent=hip)
        add_sphere(f"{prefix}KneeCap{side}", 0.022, (0.0, 0.0, 0.0), m_stick, parent=knee, segs=16, rings=12)
        add_cylinder(f"{prefix}LowerLeg{side}", 0.021, 0.305, (0.0, 0.0, -0.1525), mat=m_stick, parent=knee, verts=18)
        # Cute rounded black pill-shaped foot flush at Z=0.0 (hip=0.65, knee=-0.31 -> 0.34; foot center at -0.305 -> 0.035; radius 0.035 -> bottom=0.000!)
        add_sphere(
            f"{prefix}Foot{side}",
            radius=0.038,
            loc=(0.0, -0.035, -0.308),
            mat=m_stick,
            parent=knee,
            segs=20,
            rings=14,
            scale=(0.88, 1.68, 0.84),
        )

    # Preview-only poses (FBX export uses pose=None!)
    if pose == "spin":
        sh_r = bpy.data.objects[f"{prefix}ShoulderR"]
        el_r = bpy.data.objects[f"{prefix}ElbowR"]
        sh_l = bpy.data.objects[f"{prefix}ShoulderL"]
        el_l = bpy.data.objects[f"{prefix}ElbowL"]
        sh_r.rotation_euler = (math.radians(138), math.radians(-22), 0)
        el_r.rotation_euler = (math.radians(12), 0, 0)
        sh_l.rotation_euler = (math.radians(16), math.radians(18), 0)
        el_l.rotation_euler = (math.radians(34), 0, 0)
    elif pose == "dribble":
        sh_r = bpy.data.objects[f"{prefix}ShoulderR"]
        el_r = bpy.data.objects[f"{prefix}ElbowR"]
        sh_l = bpy.data.objects[f"{prefix}ShoulderL"]
        el_l = bpy.data.objects[f"{prefix}ElbowL"]
        sh_r.rotation_euler = (math.radians(44), math.radians(-14), 0)
        el_r.rotation_euler = (math.radians(48), 0, 0)
        sh_l.rotation_euler = (math.radians(-16), math.radians(16), 0)
        el_l.rotation_euler = (math.radians(36), 0, 0)

    return root


def build_basketball(name="Basketball", loc=(0, 0, 0), radius=0.145):
    m_orange = make_mat("Mat_BallOrange", (0.96, 0.40, 0.06), metallic=0.04, roughness=0.38, cel=True)
    m_seam = make_mat("Mat_BallSeam", (0.03, 0.03, 0.04), metallic=0.08, roughness=0.45)
    m_outline = make_mat("Mat_BallOutline", (0.015, 0.018, 0.024), outline=True)

    root = add_empty(name, loc)
    core = add_sphere(f"{name}_Core", radius, (0, 0, 0), m_orange, parent=root, segs=36, rings=24)
    add_inverted_outline(core, f"{name}_Outline", 0.010, m_outline, root)

    sr = 0.0065
    add_torus(f"{name}_SeamEq", radius + 0.001, sr, (0, 0, 0), rot=(0, 0, 0), mat=m_seam, parent=root, major_seg=44, minor_seg=10)
    add_torus(f"{name}_SeamMer", radius + 0.001, sr, (0, 0, 0), rot=(math.radians(90), 0, 0), mat=m_seam, parent=root, major_seg=44, minor_seg=10)
    rib_offset = radius * 0.56
    rib_r = math.sqrt(max(0.001, radius * radius - rib_offset * rib_offset)) + 0.001
    add_torus(f"{name}_SeamRibL", rib_r, sr, (-rib_offset, 0, 0), rot=(0, math.radians(90), 0), mat=m_seam, parent=root, major_seg=36, minor_seg=10)
    add_torus(f"{name}_SeamRibR", rib_r, sr, ( rib_offset, 0, 0), rot=(0, math.radians(90), 0), mat=m_seam, parent=root, major_seg=36, minor_seg=10)
    return root


def build_hoop(side_name, x_sign, parent):
    m_pole = make_mat("Mat_ArenaDark", (0.10, 0.12, 0.17), metallic=0.55, roughness=0.32)
    m_glass = make_mat("Mat_BackboardGlass", (0.85, 0.93, 1.0), metallic=0.1, roughness=0.08, alpha=0.30)
    m_line = make_mat("Mat_CourtLines", (0.98, 0.99, 1.0), metallic=0.02, roughness=0.25)
    m_rim = make_mat("Mat_RimOrange", (0.98, 0.28, 0.04), metallic=0.45, roughness=0.25)
    m_net = make_mat("Mat_NetWhite", (0.96, 0.97, 1.0), metallic=0.0, roughness=0.6)

    hoop = add_empty(f"Hoop{side_name}", (0, 0, 0), parent=parent)
    base_x = x_sign * 14.2
    board_x = x_sign * 11.45
    rim_x = x_sign * 10.95
    rim_z = 3.05

    add_box(f"StanchionBase{side_name}", (1.1, 1.1, 1.15), (base_x, 0, 0.575), mat=m_pole, parent=hoop, bevel=0.06)
    add_box(f"StanchionPost{side_name}", (0.28, 0.28, 3.6), (base_x, 0, 1.8), mat=m_pole, parent=hoop, bevel=0.03)
    boom_len = abs(base_x - board_x)
    add_box(f"StanchionBoom{side_name}", (boom_len, 0.20, 0.20), ((base_x + board_x) * 0.5, 0, 3.45), mat=m_pole, parent=hoop, bevel=0.02)

    board_z = 3.38
    add_box(f"BackboardGlass{side_name}", (0.05, 1.83, 1.12), (board_x, 0, board_z), mat=m_glass, parent=hoop)
    fw = 0.055
    add_box(f"BoardTop{side_name}", (0.065, 1.88, fw), (board_x, 0, board_z + 0.56), mat=m_line, parent=hoop)
    add_box(f"BoardBot{side_name}", (0.065, 1.88, fw), (board_x, 0, board_z - 0.56), mat=m_line, parent=hoop)
    add_box(f"BoardSideL{side_name}", (0.065, fw, 1.16), (board_x, -0.92, board_z), mat=m_line, parent=hoop)
    add_box(f"BoardSideR{side_name}", (0.065, fw, 1.16), (board_x,  0.92, board_z), mat=m_line, parent=hoop)

    sq_x = board_x - x_sign * 0.032
    add_box(f"SqTop{side_name}", (0.015, 0.62, 0.04), (sq_x, 0, rim_z + 0.45), mat=m_line, parent=hoop)
    add_box(f"SqBot{side_name}", (0.015, 0.62, 0.04), (sq_x, 0, rim_z + 0.02), mat=m_line, parent=hoop)
    add_box(f"SqL{side_name}", (0.015, 0.04, 0.45), (sq_x, -0.30, rim_z + 0.235), mat=m_line, parent=hoop)
    add_box(f"SqR{side_name}", (0.015, 0.04, 0.45), (sq_x,  0.30, rim_z + 0.235), mat=m_line, parent=hoop)

    rim_empty = add_empty(f"Rim{side_name}", (rim_x, 0.0, rim_z), parent=hoop)
    add_box(f"RimBracket{side_name}", (0.24, 0.14, 0.08), (x_sign * 0.34, 0, -0.02), mat=m_rim, parent=rim_empty)
    add_torus(f"RimRing{side_name}", major_r=0.25, minor_r=0.022, loc=(0, 0, 0), mat=m_rim, parent=rim_empty, major_seg=36, minor_seg=12)

    net_parent = add_empty(f"Net{side_name}", (0, 0, 0), parent=rim_empty)
    n_cords = 12
    for i in range(n_cords):
        ang = (2.0 * math.pi * i) / n_cords
        ang2 = (2.0 * math.pi * (i + 0.5)) / n_cords
        top_p = Vector((math.cos(ang) * 0.235, math.sin(ang) * 0.235, -0.01))
        bot_p = Vector((math.cos(ang2) * 0.145, math.sin(ang2) * 0.145, -0.44))
        mid = (top_p + bot_p) * 0.5
        vec = bot_p - top_p
        rot_q = Vector((0, 0, 1)).rotation_difference(vec.normalized()).to_euler()
        add_cylinder(f"NetCord{side_name}_{i}", 0.0085, vec.length, mid, rot=rot_q, mat=m_net, parent=net_parent, verts=8)
    add_torus(f"NetRingMid{side_name}", major_r=0.185, minor_r=0.008, loc=(0, 0, -0.22), mat=m_net, parent=net_parent, major_seg=24, minor_seg=8)
    add_torus(f"NetRingBot{side_name}", major_r=0.145, minor_r=0.009, loc=(0, 0, -0.43), mat=m_net, parent=net_parent, major_seg=24, minor_seg=8)


def add_arc_line(name, cx, cy, radius, start_deg, end_deg, width, mat, parent, segs=32, z=0.008):
    for i in range(segs):
        a0 = math.radians(start_deg + (end_deg - start_deg) * (i / segs))
        a1 = math.radians(start_deg + (end_deg - start_deg) * ((i + 1) / segs))
        p0 = Vector((cx + math.cos(a0) * radius, cy + math.sin(a0) * radius, z))
        p1 = Vector((cx + math.cos(a1) * radius, cy + math.sin(a1) * radius, z))
        mid = (p0 + p1) * 0.5
        seg_len = (p1 - p0).length + width * 0.35
        ang = math.atan2(p1.y - p0.y, p1.x - p0.x)
        add_box(f"{name}_{i}", (seg_len, width, 0.008), mid, rot=(0, 0, ang), mat=mat, parent=parent)


def build_court_arena():
    m_wood = make_mat("Mat_CourtWood", (0.76, 0.57, 0.36), metallic=0.04, roughness=0.22)
    m_apron = make_mat("Mat_ArenaApron", (0.07, 0.09, 0.14), metallic=0.15, roughness=0.45)
    m_paint = make_mat("Mat_CourtPaint", (0.12, 0.24, 0.48), metallic=0.08, roughness=0.26)
    m_center = make_mat("Mat_CenterLogo", (0.09, 0.18, 0.38), metallic=0.14, roughness=0.20)
    m_line = make_mat("Mat_CourtLines", (0.98, 0.99, 1.0), metallic=0.02, roughness=0.25)
    m_stand = make_mat("Mat_ArenaStand", (0.09, 0.11, 0.17), metallic=0.15, roughness=0.65)
    m_led_cyan = make_mat("Mat_ArenaLEDCyan", (0.18, 0.85, 1.0), metallic=0.0, roughness=0.2, emission=(0.18, 0.85, 1.0), emission_strength=2.2)
    m_led_amber = make_mat("Mat_ArenaLEDAmber", (1.0, 0.55, 0.14), metallic=0.0, roughness=0.2, emission=(1.0, 0.55, 0.14), emission_strength=2.0)

    root = add_empty("BasketballCourtRoot", (0, 0, 0))
    add_box("ArenaApron", (42.0, 28.0, 0.20), (0, 0, -0.105), mat=m_apron, parent=root)
    add_box("CourtFloor", (26.0, 15.0, 0.06), (0, 0, -0.03), mat=m_wood, parent=root)
    add_box("PaintL", (5.2, 4.8, 0.008), (-10.4, 0, 0.003), mat=m_paint, parent=root)
    add_box("PaintR", (5.2, 4.8, 0.008), ( 10.4, 0, 0.003), mat=m_paint, parent=root)
    add_cylinder("CenterDisc", 2.15, 0.008, (0, 0, 0.003), mat=m_center, parent=root, verts=48)

    lw = 0.09
    add_box("LineTop", (26.1, lw, 0.01), (0,  7.5, 0.005), mat=m_line, parent=root)
    add_box("LineBot", (26.1, lw, 0.01), (0, -7.5, 0.005), mat=m_line, parent=root)
    add_box("LineLeft", (lw, 15.1, 0.01), (-13.0, 0, 0.005), mat=m_line, parent=root)
    add_box("LineRight", (lw, 15.1, 0.01), ( 13.0, 0, 0.005), mat=m_line, parent=root)
    add_box("LineHalf", (lw, 15.0, 0.01), (0, 0, 0.006), mat=m_line, parent=root)
    add_arc_line("CenterRing", 0, 0, 2.20, 0, 360, lw, m_line, root, segs=40)

    for sx, tag in ((-1, "L"), (1, "R")):
        add_box(f"KeyTop{tag}", (5.2, lw, 0.01), (sx * 10.4,  2.4, 0.006), mat=m_line, parent=root)
        add_box(f"KeyBot{tag}", (5.2, lw, 0.01), (sx * 10.4, -2.4, 0.006), mat=m_line, parent=root)
        add_box(f"KeyFront{tag}", (lw, 4.88, 0.01), (sx * 7.8, 0, 0.006), mat=m_line, parent=root)
        add_arc_line(f"FTCircle{tag}", sx * 7.8, 0, 1.8, 0, 360, lw, m_line, root, segs=28)
        if sx == -1:
            add_arc_line("ThreeArcL", -10.95, 0, 6.45, -72, 72, lw, m_line, root, segs=32)
        else:
            add_arc_line("ThreeArcR",  10.95, 0, 6.45, 108, 252, lw, m_line, root, segs=32)

    build_hoop("L", -1, root)
    build_hoop("R",  1, root)

    for tier in range(4):
        y_pos = 10.8 + tier * 1.85
        z_pos = 0.7 + tier * 1.15
        add_box(f"StandNorth_{tier}", (40.0, 1.8, 1.15), (0, y_pos, z_pos), mat=m_stand, parent=root)
    add_box("ArenaLEDRibbon_N", (38.0, 0.14, 0.42), (0, 9.85, 1.75), mat=m_led_cyan, parent=root)
    add_box("ArenaLEDRibbon_N2", (38.0, 0.14, 0.18), (0, 12.6, 3.65), mat=m_led_amber, parent=root)

    for sx, tag in ((-1, "W"), (1, "E")):
        add_box(f"EndWall_{tag}", (1.6, 22.0, 5.2), (sx * 19.5, 2.0, 2.6), mat=m_stand, parent=root)
        add_box(f"EndLED_{tag}", (0.16, 17.0, 0.34), (sx * 18.6, 0.0, 2.1), mat=m_led_amber if sx > 0 else m_led_cyan, parent=root)

    return root


def export_fbx(filename):
    for dst_dir in (EXPORT_DIR, UNITY_MODELS_DIR):
        out_path = os.path.join(dst_dir, filename)
        bpy.ops.export_scene.fbx(
            filepath=out_path,
            use_selection=False,
            apply_scale_options="FBX_SCALE_ALL",
            axis_forward="-Z",
            axis_up="Y",
            bake_space_transform=False,
        )
    print(f"Exported {filename}")


# 1. Export StickmanBot.fbx
clear_scene()
build_stickman_bot(prefix="", offset=(0, 0, 0), scarf_col=(0.14, 0.56, 1.0))
export_fbx("StickmanBot.fbx")

# 2. Export Basketball.fbx
clear_scene()
build_basketball("Basketball", loc=(0, 0, 0), radius=0.145)
export_fbx("Basketball.fbx")

# 3. Export BasketballCourt.fbx
clear_scene()
build_court_arena()
export_fbx("BasketballCourt.fbx")


def configure_render(res_x, res_y, filepath, bg_col=(0.06, 0.09, 0.15, 1.0), bg_str=0.9):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.filepath = filepath
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = bg_col
    world.node_tree.nodes["Background"].inputs[1].default_value = bg_str
    return scene


# 4. Render Preview 1: Cel-shaded 3D Stickman Bot close-up matching Johnny's reference!
clear_scene()
m_studio = make_mat("StudioFloor", (0.88, 0.90, 0.94), metallic=0.0, roughness=0.55)
add_box("StudioFloor", (14.0, 14.0, 0.1), (0, 0, -0.05), mat=m_studio)

build_stickman_bot("Hero_", offset=(0.0, 0.0, 0.0), scarf_col=(0.14, 0.56, 1.0), pose="spin")
build_stickman_bot("Left_", offset=(-1.15, 0.25, 0.0), scarf_col=(0.96, 0.22, 0.26), pose=None)
build_stickman_bot("Right_", offset=(1.15, 0.25, 0.0), scarf_col=(1.0, 0.76, 0.10), pose="dribble")

# Basketball spinning right above Hero's raised right hand!
build_basketball("SpinBall", loc=(0.30, -0.32, 1.56), radius=0.145)
build_basketball("DribbleBall", loc=(1.36, -0.30, 0.36), radius=0.145)

bpy.ops.object.light_add(type="SUN", location=(-3.0, -4.0, 6.0))
sun = bpy.context.active_object
sun.data.energy = 3.2
sun.rotation_euler = (Vector((0, 0, 1.0)) - sun.location).to_track_quat("-Z", "Y").to_euler()

bpy.ops.object.light_add(type="AREA", location=(3.0, -3.5, 3.0))
fill = bpy.context.active_object
fill.data.energy = 120
fill.rotation_euler = (Vector((0, 0, 1.0)) - fill.location).to_track_quat("-Z", "Y").to_euler()

bpy.ops.object.camera_add(location=(0.0, -4.65, 1.18))
cam = bpy.context.active_object
cam.data.lens = 44
cam.rotation_euler = (Vector((0.0, 0.0, 0.92)) - cam.location).to_track_quat("-Z", "Y").to_euler()

closeup_path = os.path.join(PREVIEW_DIR, "preview_stickman_closeup.png")
scene = configure_render(1280, 720, closeup_path, bg_col=(0.86, 0.89, 0.94, 1.0), bg_str=1.0)
scene.camera = cam
bpy.ops.render.render(write_still=True)
shutil.copy2(closeup_path, os.path.join(BLENDER_PREVIEW_DIR, "preview_stickman.png"))
print("Rendered", closeup_path)

# 5. Render Preview 2: 5v5 Court & Ambient Arena overview with 10 cel-shaded bots!
clear_scene()
build_court_arena()

team1_scarves = [
    (0.12, 0.56, 1.00),
    (0.06, 0.86, 0.94),
    (0.18, 0.86, 0.48),
    (0.48, 0.36, 1.00),
    (0.55, 0.90, 1.00),
]
team2_scarves = [
    (0.98, 0.20, 0.24),
    (1.00, 0.54, 0.10),
    (1.00, 0.82, 0.12),
    (0.98, 0.28, 0.68),
    (1.00, 0.42, 0.38),
]
blue_pos = [(-1.8, 0.0), (-4.6, 3.2), (-4.6, -3.2), (-8.4, 2.2), (-8.4, -2.2)]
red_pos  = [( 1.8, 0.0), ( 4.6, 3.2), ( 4.6, -3.2), ( 8.4, 2.2), ( 8.4, -2.2)]

for i, (px, py) in enumerate(blue_pos):
    r = build_stickman_bot(f"T1_{i}_", offset=(px, py, 0), scarf_col=team1_scarves[i], pose="dribble" if i == 0 else None)
    r.rotation_euler = (0, 0, math.radians(90))
for i, (px, py) in enumerate(red_pos):
    r = build_stickman_bot(f"T2_{i}_", offset=(px, py, 0), scarf_col=team2_scarves[i])
    r.rotation_euler = (0, 0, math.radians(-90))

build_basketball("CourtBall", loc=(-1.25, 0.0, 1.15), radius=0.145)

bpy.ops.object.light_add(type="SUN", location=(0, -10, 18), rotation=(0.62, 0.14, 0.18))
bpy.context.active_object.data.energy = 3.2
bpy.ops.object.light_add(type="AREA", location=(0, 0, 12))
top_light = bpy.context.active_object
top_light.data.energy = 1200
top_light.data.size = 14.0

bpy.ops.object.camera_add(location=(0.0, -22.5, 12.6))
cam2 = bpy.context.active_object
cam2.data.lens = 28
cam2.rotation_euler = (Vector((0.0, 0.6, 1.1)) - cam2.location).to_track_quat("-Z", "Y").to_euler()

court_path = os.path.join(PREVIEW_DIR, "preview_court_5v5.png")
scene = configure_render(1280, 720, court_path, bg_col=(0.03, 0.05, 0.10, 1.0), bg_str=0.65)
scene.camera = cam2
bpy.ops.render.render(write_still=True)
shutil.copy2(court_path, os.path.join(BLENDER_PREVIEW_DIR, "preview_court.png"))
print("Rendered", court_path)
