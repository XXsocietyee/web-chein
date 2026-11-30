# 在 Blender 里给每座浮岛烘一张光照贴图（Cycles）。夜里的光：一束偏冷的月光从左上方来，天空给一点很暗的蓝，
# 所以楼和楼之间有真正的软阴影，天井和窄巷更暗。只烘光，不烘颜色；颜色和亮着的窗在网页里的着色器里画。
# 用法：blender -b --python scripts/maps/bake-islands-blender.py -- [贴图边长，默认 1024] [采样数，默认 96]
import bpy, bmesh, json, os, sys, math
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, 'scripts/maps/cache')
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SIZE = int(argv[0]) if argv else 1024
SAMPLES = int(argv[1]) if len(argv) > 1 else 96
ONLY = [int(x) for x in argv[2].split(',')] if len(argv) > 2 else None
meta = json.load(open(os.path.join(CACHE, 'isle_meta.json')))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.30, 0.42, 0.75, 1); bg.inputs[1].default_value = 0.55   # 很暗的蓝色天光
sun = bpy.data.lights.new('moon', 'SUN'); sun.energy = 3.2; sun.color = (0.86, 0.92, 1.0); sun.angle = math.radians(9)                # 光源有一点大小，影子边缘是软的
so = bpy.data.objects.new('moon', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(52), 0, math.radians(-38))

for i, c in enumerate(meta):
    if ONLY and i not in ONLY: continue
    A = np.load(os.path.join(CACHE, f'isle_{i}.npy')); n = len(A)
    # 网页里 y 朝上；Blender 里 z 朝上
    P = np.stack([A[:, 0], -A[:, 2], A[:, 1]], axis=1).astype(np.float64)
    me = bpy.data.meshes.new(f'isle{i}')
    me.from_pydata(P.tolist(), [], [(k, k + 1, k + 2) for k in range(0, n, 3)])
    me.update()
    ob = bpy.data.objects.new(f'isle{i}', me); sc.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    # 把重合的顶点并起来（面的顺序、每个面里顶点的顺序都不变），这样展开贴图时相连的墙、屋顶会是完整的一块
    bm = bmesh.new(); bm.from_mesh(me); nf = len(bm.faces)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.02)
    merged = len(bm.faces) == nf
    if merged: bm.to_mesh(me)
    bm.free(); me.update()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.004, area_weight=0.0, correct_aspect=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new(f'light{i}', SIZE, SIZE, alpha=False, float_buffer=False)
    mat = bpy.data.materials.new(f'm{i}'); mat.use_nodes = True
    nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1); bsdf.inputs['Roughness'].default_value = 1.0
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img; nt.nodes.active = tex
    me.materials.append(mat)
    sc.render.bake.margin = 6; sc.render.bake.use_pass_direct = True; sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False
    bpy.ops.object.bake(type='DIFFUSE')
    img.filepath_raw = os.path.join(CACHE, f'isle_{i}_light.png'); img.file_format = 'PNG'; img.save()
    uv = np.zeros((len(me.loops), 2), dtype=np.float32); me.uv_layers.active.data.foreach_get('uv', uv.ravel())
    # 每个面三个角，顺序和写进去时一样
    order = np.array([l.vertex_index for l in me.loops]) if not merged else None
    assert len(me.polygons) == n // 3 and len(me.loops) == n, (len(me.polygons), len(me.loops), n)
    np.save(os.path.join(CACHE, f'isle_{i}_uv2.npy'), uv)
    print('BAKED', i, c['zh'], 'verts', n, 'merged', merged, flush=True)
    ob.select_set(False); ob.hide_render = True; ob.hide_set(True)
