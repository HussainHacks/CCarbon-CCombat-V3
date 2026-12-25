"""Generate the three Veylburn hard-surface chassis. Run in a fresh background Blender."""
import bpy
from pathlib import Path
from math import sin, cos, pi
out=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
palette={'Lacquer':(.85,.085,.015),'Satin':(.045,.057,.079),'Glass':(.014,.05,.085),
         'Alloy':(.41,.49,.55),'Porcelain':(.84,.87,.79),'Intake':(.008,.014,.02)}
materials=[]
for name,c in palette.items():
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*c,1)
    m.metallic=.65 if name in ('Lacquer','Alloy') else .13
    m.roughness=.19 if name in ('Glass','Lacquer') else .49
    materials.append(m)

def loft(mat,sections,profile=None):
    # Forward is -Y in Blender, +Z after glTF conversion.
    if profile is None:
        profile=[(-.78,0),(.78,0),(1,.23),(1,.62),(.87,.89),(.55,.98),(0,1),(-.55,.98),(-.87,.89),(-1,.62),(-1,.23)]
    prev=None
    for z,x,w,base,top in sections:
        ring=[]
        for u,v in profile:
            ring.append(len(verts))
            verts.append((x+u*w,-z,base+(top-base)*v))
        if prev is None:
            faces.append((mat,ring[::-1]))
        else:
            for i in range(len(ring)):
                j=(i+1)%len(ring)
                faces.append((mat,[prev[i],prev[j],ring[j],ring[i]]))
        prev=ring
    faces.append((mat,prev))

blade=[(-1,0),(1,0),(.77,1),(-.77,1)]
for k,name in enumerate(['Kestrel','Needle','Heavy']):
    verts,faces=[],[]
    roof=[1.07,.87,1.24][k]
    waist=[1.42,1.18,1.58][k]
    nose=[1.06,.71,1.38][k]
    cabin=[.96,.79,1.12][k]
    loft('Satin',[(-2.76,0,1.13,-.64,-.39),(-2.26,0,1.43,-.78,-.07),
                  (0,0,waist,-.74,.03),(2.3,0,1.39,-.68,-.21),(2.81,0,nose,-.51,-.37)])
    loft('Lacquer',[(-2.65,0,1.24,-.34,.19),(-2.43,0,1.46,-.37,.32),(-1.72,0,1.52,-.35,.38),
                    (-.6,0,waist,-.49,.37),(.54,0,waist,-.41,.34),(1.69,0,1.51,-.31,.25),
                    (2.37,0,1.4,-.43,.04),(2.74,0,nose,-.38,-.17)])
    loft('Glass',[(-2.02,0,1.04,.27,.37),(-1.15,0,cabin+.05,.3,roof-.25),(-.67,0,cabin,.32,roof-.03),
                  (-.37,0,cabin,.32,roof),(.28,0,cabin,.3,roof-.04),(.66,0,cabin+.04,.31,roof-.15),
                  (1.62,0,1.1,.22,.3)])
    loft('Lacquer',[(-.94,0,cabin*.71,roof-.19,roof-.13),(-.53,0,cabin*.83,roof-.09,roof+.04),
                    (.23,0,cabin*.8,roof-.1,roof+.02),(.6,0,cabin*.68,roof-.2,roof-.1)])
    for s in [-1,1]:
        # Rear flying buttress, split shoulder, rocker, side duct and racing inlay.
        loft('Lacquer',[(-2.49,s*1.21,.15,.13,.31),(-1.82,s*1.15,.22,.23,.49),
                        (-1.24,s*.94,.176,.33,roof-.25),(-.57,s*cabin*.76,.076,roof-.18,roof+.008)])
        loft('Satin',[(-1,s*1.41,.13,-.64,-.23),(-.7,s*(waist+.04),.13,-.68,.17),
                      (.62,s*(waist+.04),.14,-.63,-.26),(1,s*1.41,.08,-.6,-.2)],blade)
        loft('Alloy',[(-1,s*1.42,.12,-.59,-.48),(-.7,s*(waist+.1),.13,-.55,-.42),
                      (.7,s*(waist+.09),.09,-.56,-.49)],blade)
        for j in [-1,1]:
            z=j*1.57
            loft('Lacquer',[(z+u,s*x,w,b,t+(.09 if k==2 else 0)) for u,x,w,b,t in [
              (-.98,1.29,.18,-.14,.12),(-.71,1.34,.33,-.16,.35),(-.37,1.38,.40,.01,.49),
              (.03,1.39,.41,.13,.54),(.39,1.38,.39,.04,.48),(.73,1.35,.32,-.12,.29),(.96,1.29,.16,-.16,.07)]])
            if k==2:
                loft('Satin',[(z-.58,s*1.56,.16,.23,.51),(z,s*1.58,.19,.39,.66),(z+.57,s*1.56,.16,.21,.48)],blade)
        loft('Porcelain' if k!=2 else 'Alloy',[(1.48,s*.52,.068,.25,.31),(1.87,s*.56,.093,.2,.24),
                   (2.31,s*.62,.11,.06,.096),(2.69,s*.7,.09,-.19,-.11)],blade)
        for i in range(4):
            z=-2.47+.13*i
            loft('Intake',[(z,s*.81,.24,.265+i*.013,.34+i*.025),(z+.075,s*.81,.24,.27+i*.013,.352+i*.025)],blade)
        if k==1:
            loft('Lacquer',[(-2.52,s*1.42,.065,.19,.87),(-1.84,s*1.38,.087,.33,.53)],blade)
    mesh=bpy.data.meshes.new(name+' hull')
    mesh.from_pydata(verts,[],[f for _,f in faces])
    mesh.update()
    for mat in materials: mesh.materials.append(mat)
    for poly,(key,_) in zip(mesh.polygons,faces): poly.material_index=list(palette).index(key)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bevel=obj.modifiers.new('Machined edges','BEVEL')
    bevel.width=.027
    bevel.segments=1
    bevel.angle_limit=.68
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    obj.select_set(False)
bpy.ops.export_scene.gltf(filepath=str(out/'expanded'/'fleet.glb'),export_format='GLB',export_yup=True,
                          export_normals=False,export_texcoords=False,export_animations=False)
# Offset only the editable source for comfortable side-by-side inspection.
for i,name in enumerate(['Kestrel','Needle','Heavy']):
    bpy.data.objects[name].location.x=(i-1)*4.6
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Fleet.blend'))
