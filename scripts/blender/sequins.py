# 六边形亮片的法线贴图：在 Blender 里摆一片真的六边形小片（每片有一圈倒角、各自歪一点），从正上方渲染它们的朝向。
# 贴图左右、上下都能无缝接上（8 列 × 8 行），网页里的着色器（src/site/sequins.js）拿它来算每一片怎么反光。
# 用法：blender -b --python scripts/blender/sequins.py   → public/assets/fx/hex-normal.png
import bpy, bmesh, math, os, random
from mathutils import Matrix, Vector
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NX, NY = 8, 8; PW, PH = NX * 1.0, NY * math.sqrt(3) / 2          # 一个周期的宽和高（列距 1，行距 √3/2，隔行错开半格）
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
sc.render.resolution_x = 1024; sc.render.resolution_y = round(1024 * PH / PW); sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'
sc.view_settings.view_transform = 'Raw'; sc.render.film_transparent = False
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
m = bpy.data.materials.new('n'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
geo = nt.nodes.new('ShaderNodeNewGeometry'); ma = nt.nodes.new('ShaderNodeVectorMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = (0.5, 0.5, 0.5); ma.inputs[2].default_value = (0.5, 0.5, 0.5)
em = nt.nodes.new('ShaderNodeEmission'); out = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(geo.outputs['Normal'], ma.inputs[0]); nt.links.new(ma.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], out.inputs[0])
bm = bmesh.new(); R = 0.5 / math.cos(math.radians(30)) * 0.93
for j in range(-2, NY + 2):
    for i in range(-2, NX + 2):
        rnd = random.Random((i % NX) * 131 + (j % NY) * 17 + 5)   # 朝向按周期取，贴图才接得上
        tx, ty = math.radians(rnd.uniform(-13, 13)), math.radians(rnd.uniform(-13, 13))
        M = Matrix.Translation((i + (0.5 if j % 2 else 0.0), j * math.sqrt(3) / 2, 0)) @ Matrix.Rotation(tx, 4, 'X') @ Matrix.Rotation(ty, 4, 'Y')
        bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=R, radius2=R * 0.8, depth=0.07, matrix=M)
me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); me.materials.append(m)
ob = bpy.data.objects.new('s', me); sc.collection.objects.link(ob)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = PW; cam.location = (PW / 2 - 0.0, PH / 2 - 0.0, 5); sc.collection.objects.link(cam); sc.camera = cam
os.makedirs(os.path.join(ROOT, 'public/assets/fx'), exist_ok=True)
sc.render.filepath = os.path.join(ROOT, 'public/assets/fx/hex-normal.png'); bpy.ops.render.render(write_still=True); print('DONE')
