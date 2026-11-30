# 悬在空中的城（合作页的背景）：在 Blender 里搭好、用 Cycles 渲染成一段 72 帧的穿行镜头。
# 学的是参考片子的“感觉”：楼很密、很高、离镜头很近，一簇一簇悬着、歪着，远处沉进蓝色的雾里；没有照搬它的任何画面。
# 楼面用的是站里已有的 CC0 楼面贴图（public/assets/city3d/facades-*.webp，ambientCG），傍晚的光，窗是亮的。
# 用法：blender -b --python scripts/blender/skycity.py -- <输出目录> [起始帧 结束帧] [采样数] [宽]
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Euler, Matrix
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/skycity'; F0 = int(argv[1]) if len(argv) > 1 else 1; F1 = int(argv[2]) if len(argv) > 2 else 72
SAMPLES = int(argv[3]) if len(argv) > 3 else 40; W = int(argv[4]) if len(argv) > 4 else 1280
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 3
sc.render.resolution_x = W; sc.render.resolution_y = round(W * 9 / 16); sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92
sc.frame_start = 1; sc.frame_end = 72
HAZE = (0.06, 0.105, 0.2)                                       # 远处的雾：深蓝

# ── 天：傍晚。头顶深蓝，地平线一带偏暖 ──
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); bgn = nt.nodes.new('ShaderNodeBackground'); outw = nt.nodes.new('ShaderNodeOutputWorld')
mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; mp.inputs[2].default_value = 1
nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mp.inputs[0]); nt.links.new(mp.outputs[0], ramp.inputs[0])
cr = ramp.color_ramp; cr.elements[0].position = 0.0; cr.elements[0].color = (0.06, 0.1, 0.2, 1); cr.elements[1].position = 1.0; cr.elements[1].color = (0.03, 0.07, 0.2, 1)
for pos, col in ((0.36, (0.1, 0.17, 0.31, 1)), (0.47, (0.62, 0.42, 0.36, 1)), (0.55, (0.26, 0.38, 0.62, 1)), (0.75, (0.07, 0.14, 0.34, 1))): e = cr.elements.new(pos); e.color = col
bgn.inputs[1].default_value = 1.5; nt.links.new(ramp.outputs[0], bgn.inputs[0]); nt.links.new(bgn.outputs[0], outw.inputs[0])
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3.5; sun.data.color = (1.0, 0.72, 0.5); sun.data.angle = math.radians(3); sun.rotation_euler = (math.radians(78), 0, math.radians(-55)); sc.collection.objects.link(sun)

# ── 材质：楼面（8 种，贴图集里的 8 格）、屋顶、岩体。都在最后按离镜头的远近混进雾色 ──
def with_haze(nt, shader_out):
    cam = nt.nodes.new('ShaderNodeCameraData'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 70; mr.inputs[2].default_value = 950; mr.interpolation_type = 'SMOOTHSTEP'
    em = nt.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value = (*HAZE, 1); em.inputs[1].default_value = 1.0
    mix = nt.nodes.new('ShaderNodeMixShader'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(cam.outputs['View Distance'], mr.inputs[0]); nt.links.new(mr.outputs[0], mix.inputs[0]); nt.links.new(shader_out, mix.inputs[1]); nt.links.new(em.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs[0])
img_c = bpy.data.images.load(os.path.join(ROOT, 'public/assets/city3d/facades-color.webp')); img_e = bpy.data.images.load(os.path.join(ROOT, 'public/assets/city3d/facades-emission.webp'))
def facade(tile):
    m = bpy.data.materials.new(f'facade{tile}'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    uv = nt.nodes.new('ShaderNodeUVMap'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs[0], sp.inputs[0])
    def fr(sock, scale, off):
        f = nt.nodes.new('ShaderNodeMath'); f.operation = 'FRACT'; nt.links.new(sock, f.inputs[0])
        a = nt.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = scale; a.inputs[2].default_value = off; nt.links.new(f.outputs[0], a.inputs[0]); return a.outputs[0]
    cb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(fr(sp.outputs['X'], 0.25, (tile % 4) * 0.25), cb.inputs[0]); nt.links.new(fr(sp.outputs['Y'], 0.5, 0.5 - (tile // 4) * 0.5), cb.inputs[1])
    tcn = nt.nodes.new('ShaderNodeTexImage'); tcn.image = img_c; ten = nt.nodes.new('ShaderNodeTexImage'); ten.image = img_e
    nt.links.new(cb.outputs[0], tcn.inputs[0]); nt.links.new(cb.outputs[0], ten.inputs[0])
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); bsdf.inputs['Roughness'].default_value = 0.75
    hsv = nt.nodes.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = 0.85; hsv.inputs['Value'].default_value = 1.5; nt.links.new(tcn.outputs[0], hsv.inputs['Color']); nt.links.new(hsv.outputs[0], bsdf.inputs['Base Color'])
    warm = nt.nodes.new('ShaderNodeMixRGB'); warm.blend_type = 'MULTIPLY'; warm.inputs[0].default_value = 1; warm.inputs[2].default_value = (1.0, 0.74, 0.42, 1); nt.links.new(ten.outputs[0], warm.inputs[1])
    nt.links.new(warm.outputs[0], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 1.6
    with_haze(nt, bsdf.outputs[0]); return m
def plain(name, col, rough=0.9, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); bsdf.inputs['Base Color'].default_value = (*col, 1); bsdf.inputs['Roughness'].default_value = rough
    if emit: bsdf.inputs['Emission Color'].default_value = (*emit[0], 1); bsdf.inputs['Emission Strength'].default_value = emit[1]
    with_haze(nt, bsdf.outputs[0]); return m
MATS = [facade(i) for i in range(8)] + [plain('roof', (0.07, 0.07, 0.075)), plain('rock', (0.05, 0.045, 0.04)), plain('sign_a', (0.02, 0.02, 0.02), 0.5, ((1.0, 0.62, 0.2), 9)), plain('sign_b', (0.02, 0.02, 0.02), 0.5, ((1.0, 0.25, 0.12), 9)), plain('sign_c', (0.02, 0.02, 0.02), 0.5, ((0.25, 0.9, 0.7), 7)), plain('metal', (0.12, 0.12, 0.13), 0.5)]
ROOF, ROCK, SIGN, METAL = 8, 9, 10, 13
TILE = 19.0                                                     # 贴图一格在现实里多宽（米）

def box(bm, uvl, cx, cy, z0, w, d, h, mat, top=ROOF, rot=0.0):
    c, s = math.cos(rot), math.sin(rot)
    P = lambda x, y, z: bm.verts.new((cx + x * c - y * s, cy + x * s + y * c, z))
    v = [P(-w / 2, -d / 2, z0), P(w / 2, -d / 2, z0), P(w / 2, d / 2, z0), P(-w / 2, d / 2, z0), P(-w / 2, -d / 2, z0 + h), P(w / 2, -d / 2, z0 + h), P(w / 2, d / 2, z0 + h), P(-w / 2, d / 2, z0 + h)]
    u0 = random.random() * 4
    for i, (a, b, L) in enumerate(((0, 1, w), (1, 2, d), (2, 3, w), (3, 0, d))):
        f = bm.faces.new((v[a], v[b], v[b + 4], v[a + 4])); f.material_index = mat
        for lp, (uu, vv) in zip(f.loops, ((u0, 0), (u0 + L / TILE, 0), (u0 + L / TILE, h / TILE), (u0, h / TILE))): lp[uvl].uv = (uu, vv + z0 / TILE)
        u0 += L / TILE
    for idx in ((4, 5, 6, 7), (3, 2, 1, 0)): f = bm.faces.new([v[i] for i in idx]); f.material_index = top
def cluster(seed, R, n, hmax):
    rnd = random.Random(seed); bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); placed = []
    for _ in range(n * 6):
        if len(placed) >= n: break
        a = rnd.random() * math.tau; r = R * math.sqrt(rnd.random()); x, y = r * math.cos(a), r * math.sin(a)
        w, d = rnd.uniform(16, 34), rnd.uniform(16, 34)
        if any(abs(x - px) < (w + pw) / 2 + 3 and abs(y - py) < (d + pd) / 2 + 3 for px, py, pw, pd in placed): continue
        placed.append((x, y, w, d))
        h = rnd.uniform(0.35, 1.0) * hmax * (1.15 - 0.6 * r / R); mat = rnd.randrange(8); rot = rnd.choice((0, 0, 0.08, -0.06))
        box(bm, uvl, x, y, 0, w, d, h, mat, rot=rot)
        z = h
        if rnd.random() < 0.6: hh = h * rnd.uniform(0.15, 0.4); box(bm, uvl, x + rnd.uniform(-2, 2), y + rnd.uniform(-2, 2), z, w * 0.7, d * 0.7, hh, mat, rot=rot); z += hh    # 退台
        box(bm, uvl, x, y, h - 0.6, w + 1.6, d + 1.6, 1.2, ROOF)                                                           # 檐口
        for _ in range(rnd.randrange(1, 4)): box(bm, uvl, x + rnd.uniform(-w, w) * 0.25, y + rnd.uniform(-d, d) * 0.25, z, rnd.uniform(3, 6), rnd.uniform(3, 6), rnd.uniform(2.5, 6), METAL, METAL)   # 水箱、机房
        if rnd.random() < 0.5: box(bm, uvl, x, y, z, 0.5, 0.5, rnd.uniform(10, 26), METAL, METAL)                         # 天线
        if rnd.random() < 0.55:                                                                                             # 竖着的灯牌，挂在楼的一角
            sh = rnd.uniform(14, 34); box(bm, uvl, x + w / 2 + 1.2, y - d / 2 + rnd.uniform(2, d - 2), rnd.uniform(8, max(9, h - sh - 6)), 0.8, 3.2, sh, SIGN + rnd.randrange(3), SIGN + rnd.randrange(3))
        box(bm, uvl, x, y, -h * rnd.uniform(0.12, 0.3), w * 0.86, d * 0.86, h * 0.3, mat)                                    # 往下挂着的一截
    me = bpy.data.meshes.new(f'c{seed}'); bm.to_mesh(me); bm.free()
    for m in MATS: me.materials.append(m)
    ob = bpy.data.objects.new(f'c{seed}', me); sc.collection.objects.link(ob)
    # 底下的岩体：一个压扁、往下收的球，表面起伏
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1); rock = bpy.context.active_object; rock.scale = (R * 1.22, R * 1.22, R * 0.7); rock.location = (0, 0, -R * 0.7)   # 顶上正好到地面，往下收成一个钝尖
    tex = bpy.data.textures.new(f't{seed}', 'CLOUDS'); tex.noise_scale = 0.35; tex.noise_depth = 3; md = rock.modifiers.new('d', 'DISPLACE'); md.texture = tex; md.strength = 0.42
    rock.data.materials.append(MATS[ROCK]); rock.parent = ob
    return ob

# ── 镜头的路：一条往前、往下的通道，左右轻轻摆 ──
def path(u):                                                   # u：0–1
    return Vector((28 * math.sin(u * math.pi * 2.2), -160 + 940 * u, 130 - 470 * u))
# ── 摆：一簇一簇排在通道两侧（还有几簇在上面、下面），都朝通道这边歪过来，楼顶探到镜头旁边 ──
rnd = random.Random(5); k = 0
for i in range(15):
    u = 0.06 + i * 0.066; c = path(u); side = -1 if i % 2 else 1
    R = rnd.uniform(62, 88); lat = R + rnd.uniform(58, 86); up = rnd.uniform(-150, 30)
    ob = cluster(100 + i, R, rnd.randrange(15, 22), rnd.uniform(150, 215))
    ob.location = (c.x + side * lat, c.y + rnd.uniform(-25, 25), c.z + up)
    ob.rotation_euler = Euler((math.radians(rnd.uniform(-22, 22)), math.radians(-side * rnd.uniform(14, 30)), math.radians(rnd.uniform(0, 360))), 'ZYX')
# 远处再放几簇大的，只是剪影，给画面纵深
for i in range(7):
    ob = cluster(300 + i, 120, 24, 260); a = rnd.uniform(-1, 1)
    ob.location = (a * 520, 500 + i * 130 + rnd.uniform(-60, 60), -180 - i * 45 + rnd.uniform(-120, 120)); ob.rotation_euler = Euler((math.radians(rnd.uniform(-35, 35)), math.radians(rnd.uniform(-35, 35)), rnd.uniform(0, 6.28)))

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.lens = 22; cam.data.clip_end = 4000; sc.collection.objects.link(cam); sc.camera = cam
for f in range(1, 73):
    u = (f - 1) / 71 * 0.86; pos = path(u); look = path(u + 0.1) + Vector((0, 0, 18))
    q = (look - pos).to_track_quat('-Z', 'Y'); roll = math.radians(11 * math.sin(u * 7.0))
    cam.location = pos; cam.rotation_euler = (q.to_matrix().to_4x4() @ Matrix.Rotation(roll, 4, 'Z')).to_euler()
    cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f)
os.makedirs(OUT, exist_ok=True)
for f in range(F0, F1 + 1):
    sc.frame_set(f); sc.render.filepath = os.path.join(OUT, f'{f:04d}.jpg'); bpy.ops.render.render(write_still=True); print('FRAME', f, flush=True)
