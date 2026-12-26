"""Build editable mechanical subassemblies, using metres. Not OEM CAD.
Run with Blender -b --factory-startup -t 3 -P blender/rig.py"""
import bpy, bmesh, math
from mathutils import Vector,Matrix
from math import pi,sin,cos
from pathlib import Path
base=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
bpy.context.preferences.filepaths.save_version=0
def mat(n,h,metal=.55,rough=.39,exact_srgb=False):
    m=bpy.data.materials.new(n);m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    def linear(byte):
        c=byte/255
        if not exact_srgb:return c**2.2
        return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    c=[linear(v) for v in bytes.fromhex(h)]+[1]
    m.diffuse_color=c
    for key,v in [('Base Color',c),('Metallic',metal),('Roughness',rough)]:b.inputs[key].default_value=v
    return m
steel=mat('Shot blasted','8596a5',.77,.46)
zinc=mat('Zinc','c8d2dc',.78,.32)
light=mat('Ceramic','e4e7e7',.4,.3)
coal=mat('Blackened','2b343d',.45,.45)
track=mat('Forged','4f5961',.68,.53)
rub=mat('Rubber','141d26',.09,.67)
body_paint=mat('BodyPaint','f6b817',.36,.31,exact_srgb=True)
gold=mat('Signal','fcae38',.29,.32)
glass=mat('Tempered','224357',.6,.122)
def v(p):return Vector((p[0],-p[2],p[1]))
def start(name,parent=None):
    global obj,buckets
    obj=bpy.data.objects.new(name,None);scene.collection.objects.link(obj)
    obj.parent=parent;obj['componentId']=name
    buckets={}
    return obj
def buf(m,r):
    if (m,r) not in buckets:buckets[(m,r)]=bmesh.new()
    return buckets[m,r]
def end():
    for (m,r),bm in buckets.items():
        if r:
            bmesh.ops.bevel(bm,geom=list(bm.edges),offset=r,segments=2,affect='EDGES',clamp_overlap=True)
        bm.normal_update()
        me=bpy.data.meshes.new(obj.name+'_'+m.name)
        bm.to_mesh(me);bm.free();me.update()
        ob=bpy.data.objects.new(me.name,me)
        scene.collection.objects.link(ob)
        ob.parent=obj;ob.data.materials.append(m)
def box(m,x,y,z,w,h,d,r=0,angle=0,tilt=0):
    a=Matrix.Translation(v((x,y,z)))@Matrix.Rotation(angle,4,'Y')@Matrix.Rotation(tilt,4,'X')@Matrix.Diagonal((w,d,h,1))
    bmesh.ops.create_cube(buf(m,r),size=1,matrix=a)
def bar(m,a,b,r,d=0,n=12):
    a,b=v(a),v(b);u=b-a
    q=Matrix.Translation((a+b)/2)@u.to_track_quat('Z','Y').to_matrix().to_4x4()
    if d: bmesh.ops.create_cube(buf(m,0),size=1,matrix=q@Matrix.Diagonal((r,d,u.length,1)))
    else:bmesh.ops.create_cone(buf(m,0),cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r,depth=u.length,matrix=q)
def rod(m,x,y,z,r,l,ax=2,n=18):
    a=[x,y,z];b=a.copy()
    a[ax]-=l/2;b[ax]+=l/2;bar(m,a,b,r,n=n)
def hose(m,r,*nodes):
    for a,b in zip(nodes,nodes[1:]):bar(m,a,b,r,n=8)
def ring(m,x,y,z,R,r,n):
    for j in range(n):
        a=2*pi*j/n;rod(m,x+cos(a)*R,y+sin(a)*R,z,r,r*1.6,2,6)
S=(-1,1)
root=start('RotaryRig')
start('Tracks',root)
box(coal,0,.78,0,3.98,.62,2.8,.08)
for s in S:
    z=1.46*s
    box(track,0,.64,z,4.47,.65,.67,.064)
    for j in range(-5,6):
        x=j*.461;y=.62 if abs(j)==5 else .389
        R=.505 if abs(j)==5 else .209
        rod(coal,x,y,z,R,.74);rod(steel,x,y,z+.39*s,R*.76,.08)
        rod(track,x,y,z+.44*s,R*.62,.065)
        rod(zinc,x,y,z+.478*s,R*.28,.032)
        if abs(j)==5:ring(zinc,x,y,z+.478*s,.257,.031,10)
    for j in range(-3,4):rod(coal,j*.66,.975,z,.116,.665)
    for k in S:
        for j in range(19):
            x=(j-9)*.2425
            box(track,x,.62+k*.566,z,.229,.096,.985)
            box(steel,x,.62+k*.627,z,.069,.032,.99)
            box(coal,x,.62+k*.493,z,.157,.08,.52)
        for j in range(8):
            a=(j+.5)*pi/8
            x=k*(2.304+.566*sin(a));y=.62+.566*cos(a)
            box(track,x,y,z,.211,.096,.985,0,-k*a)
            box(steel,x+k*.06*sin(a),y+.06*cos(a),z,.07,.032,.99,0,-k*a)
for y,r,h,m in [(1.15,1.46,.18,steel),(1.32,1.39,.2,coal),(1.48,1.46,.13,zinc)]:rod(m,0,y,0,r,h,1,48)
for j in range(36):rod(track,1.335*cos(j*pi/18),1.56,1.335*sin(j*pi/18),.047,.12,1,6)
end()
start('House',root)
box(coal,-.69,1.72,0,6.02,.37,3.59,.1)
box(body_paint,-3.45,2.26,0,1.08,1.47,3.86,.21)
box(body_paint,-2.03,2.51,0,2.44,1.46,3.36,.09)
box(track,-1.59,3.235,-.22,2.58,.29,2.55,.052)
for s in S:
    box(coal,-1.96,2.54,1.697*s,1.72,.93,.06,.025)
    for j in range(10):box(steel,-1.96,2.16+.083*j,1.745*s,1.61,.026,.055)
    for i in range(3):box(gold,-3.75+.18*i,2.09,s*1.935,.076,.398,.016,0,-.4)
    for j in range(6):box(zinc,-3.02+j*.45,1.66,1.82*s,.34,.06,.03)
    hose(zinc,.027,(-3.4,3.04,s*1.18),(-3.4,3.92,s*1.18),(-1,3.92,s*1.18),(-1,3.37,s*1.18))
    for i in range(3):bar(zinc,(-3+i*.81,3.31,s*1.18),(-3+i*.81,3.92,s*1.18),.021)
for s in S:
    # Cooler screen, hinges, fan shroud and punched access steps.
    for j in range(4):
        for x in [-2.882,-1.068]:rod(zinc,x,2.105+j*.27,1.7*s,.02,.048,2,6)
        box(coal,-2.01,3.243,s*(1.306+.089*j),1.686,.03,.042)
    for j in range(2):
        box(track,-.933,2.191+.661*j,1.709*s,.107,.159,.056,.012)
        box(coal,-3.465,2.638+j*.112,1.944*s,.763,.068,.016)
    box(coal,-1.951,2.026,s*1.744,1.727,.046,.08)
    for j in range(12):
        box(coal,-2.48+j*.12,3.398,s*.69,.054,.062,.599)
    for x in [-3.2,-1.15]:
        rod(zinc,x,3.378,1.084*s,.098,.086,1)
rod(coal,-2.28,3.6,-.89,.104,.77,1)
rod(zinc,-2.28,4,-.89,.126,.06,1)
# Cab, pillars, door, running board and headlamps.
box(light,1.1,2.15,1.22,2.03,.65,1.4,.094)
box(glass,1.13,3.18,1.22,1.97,1.61,1.35,.135)
box(light,1.09,4.033,1.22,2.17,.16,1.53,.051)
box(coal,1.095,3.93,1.22,2.07,.1,1.44)
for x in [.175,.762,2.05]:box(coal,x,3.17,1.91,.078,1.69,.072)
for x in [.18,2.04]:box(light,x,3.17,1.939,.082,1.69,.064)
box(coal,1.14,2.48,1.93,1.98,.063,.046)
box(coal,.65,2.285,1.942,.235,.059,.049)
for z in [.64,1.81]:box(gold,2.148,4.059,z,.13,.133,.26,.02)
for j in range(3):box(track,1.18,1.339+.171*j,2.15-j*.071,1.53,.067,.254)
hose(coal,.033,(1.93,3.83,1.93),(2.28,3.86,2.2),(2.28,3.47,2.2))
box(rub,2.28,3.49,2.2,.097,.36,.224,.029)
box(zinc,2.224,3.49,2.2,.014,.31,.19)
for x in [.253,1.98]:
    for y in [2.04,2.36,3.8]:rod(track,x,y,1.969,.018,.016,2,6)
    box(track,x,2.18,1.941,.018,.511,.018)
for y in [2.662,3.687]:box(track,.79,y,1.959,.113,.188,.05,.017)
for i in range(5):box(track,.393+i*.105,2.133,1.941,.048,.143,.032)
for i in range(4):box(coal,1.75,2.043+i*.049,1.942,.36,.028,.025)
for j in range(3):
    for i in range(12):box(steel,.52+.117*i,1.384+.171*j,2.15-j*.071,.041,.025,.209)
for z in [.61,1.79]:
    bar(coal,(2.131,2.3,z),(2.131,4,z),.042)
    box(coal,2.17,4.014,z,.136,.168,.276,.029)
    box(light,2.243,4.012,z,.013,.129,.214)
bar(rub,(2.148,2.51,.78),(2.148,3.634,1.284),.018)
bar(coal,(2.163,2.843,1.125),(2.163,3.789,1.346),.022)
for x in (.279,1.888):
    box(track,x,4.151,1.182,.101,.074,1.452)
for j in range(9):bar(steel,(.279,4.188,.53+.161*j),(1.888,4.188,.53+.161*j),.023)
rod(track,.35,4.299,1.912,.106,.104,1)
rod(gold,.35,4.429,1.912,.077,.173,1)
bar(coal,(2.082,1.951,1.988),(2.082,2.784,1.988),.028)
for s in S:
    rod(rub,-.29,2.435,.416*s,.55,.675)
    for z in [.079,.748]:rod(body_paint,-.29,2.435,z*s,.62,.071)
    for j in range(9):rod(track,-.29,2.435,(.12+j*.072)*s,.562,.031)
end()
start('Linkage',root)
for s in S:
    z=.419*s
    for i in range(2):
        a=(.665+i*.793,2.18,z);b=(2.779,5.58-i*1.63,z)
        bar(body_paint,a,b,.31,.37)
        for x,y,_ in (a,b):
            rod(body_paint,x,y,z,.267,.456);rod(zinc,x,y,z+.253*s,.139,.086)
            rod(track,x,y,z+.297*s,.087,.024)
    a=(.027,2.058,s*.689);b=(1.585,4.312,s*.689);c=(2.86,6.158,s*.689)
    bar(body_paint,a,b,.136);bar(zinc,b,c,.088)
    rod(track,*c,.173,.346)
    for k in range(3):
        hose(rub,.034,(.18,2.12,z),(.62,3.4+k*.13,z),(1.62,5.56+k*.1,z),(2.79,6.53+k*.08,z))
end()
# The front panel of the middle mast is provided parametrically in Three.js.
for name,lo,hi in [('Lower',.7,5.65),('Middle',5.65,10.45),('Upper',10.45,14.75)]:
    start(name,root)
    mid=(lo+hi)/2;H=hi-lo
    box(body_paint,3.119,mid,-.06,.5,H-.068,.55,.014)
    for s in S:
        box(track,3.418,mid,s*.302,.139,H,.105,.008)
        box(zinc,3.493,mid,s*.302,.034,H,.125)
        box(body_paint,2.86,mid,s*.304,.067,H,.10)
    for j in range(8):
        for x in [2.86,3.411]:
            rod(zinc,x,lo+.234+j*(H-.468)/7,.367,.026,.036,2,6)
    for y in [lo+.057,hi-.057]:
        box(coal,3.116,y,0,.619,.098,.824,.01)
        for s in S:
            for x in [2.918,3.09,3.241,3.36]:rod(zinc,x,y,s*.427,.033,.06,2,6)
    for i in range(10):
        y=lo+.28+(H-.56)*i/9
        bar(steel,(2.771,y,-.26),(2.771,y,.26),.028)
        if name!='Middle':box(body_paint,3.105,y,.261,.47,.075,.118)
    box(steel,2.779,mid,-.268,.046,H,.04)
    box(steel,2.779,mid,.268,.046,H,.04)
    end()
start('Crown',root)
for s in S:
    bar(body_paint,(2.84,14.6,s*.318),(3.13,15.5,s*.318),.234,.152)
    bar(body_paint,(3.13,15.5,s*.318),(4.29,14.93,s*.318),.242,.125)
    bar(body_paint,(3.315,14.6,s*.318),(4.29,14.93,s*.318),.163,.114)
for x,y,r in [(3.11,15.43,.388),(4.249,15.012,.304)]:
    rod(track,x,y,0,r,.59)
    for s in S:
        rod(steel,x,y,s*.211,r*1.08,.063)
        rod(zinc,x,y,s*.396,.127,.126)
        ring(coal,x,y,s*.462,.087,.012,6)
end()
start('Drive',root)
box(track,3.593,4.231,0,.34,2.16,1.12,.055)
for y in [3.565,4.611]:
    box(body_paint,3.859,y,0,1.221,.367,1.259,.046)
    rod(body_paint,4.266,y,0,.677,.408,1,32)
    rod(coal,4.266,y+.228,0,.621,.071,1,28)
    for i in range(16):rod(zinc,4.266+cos(i*pi/8)*.526,y+.275,sin(i*pi/8)*.526,.041,.059,1,6)
for s in S:
    for y,r,m in [(4.216,.25,body_paint),(4.536,.27,coal),(4.921,.211,track),(5.16,.173,steel)]:
        rod(m,3.94,y,.59*s,r,.33,1)
    for j in range(4):
        a=3.0-.078*j
        hose(rub,.029,(a,7.42,.449*s),(a+.019,6.89,.68*s),(a+.22,5.32,.85*s),(3.716,5.219,.72*s),(3.951,5.109,.65*s))
end()
start('Kelly',root)
for y,r,h,m in [(7.84,.192,11.122,steel),(1.794,.157,1.729,zinc),(13.408,.223,.239,body_paint),(2.074,.324,.216,coal),(1.83,.36,.222,body_paint),(.879,.603,1.398,track),(1.58,.616,.108,steel),(.235,.63,.109,zinc)]:
    rod(m,4.263,y,0,r,h,1,32)
for i in range(10):
    a=i*pi/5
    rod(coal,4.263+.543*cos(a),.127,.543*sin(a),.068,.207,1,6)
    box(steel,4.263+.6*cos(a),.903,.6*sin(a),.053,.927,.058)
for s in S:box(zinc,4.266,8.644,.194*s,.058,8.92,.036)
end()
start('Ropes',root)
for s in S:
    hose(rub,.025,(-.35,2.67,s*.39),(2.73,15.52,s*.119),(2.91,15.767,s*.119),(3.24,15.79,s*.119),(4.349,15.287,s*.119),(4.501,15.111,s*.119),(4.477,13.814,s*.082),(4.266,13.421,0))
end()
red=mat('Vermilion','bd3525',.36,.31)
start('Fixture')
box(coal,0,.752,0,6.24,.293,1.912,.028)
for i in range(-13,14):box(steel,i*.224,.929,0,.216,.056,1.871)
for s in S:
    box(red,0,.721,s*.964,6.091,.108,.042)
    for x in [-2.758,-1.394,0,1.394,2.758]:
        box(track,x,.362,s*.73,.23,.724,.239,.016)
        box(steel,x,.044,s*.73,.467,.079,.418)
        for a in S:
            rod(zinc,x+a*.153,.099,s*.81,.036,.043,1,6)
            rod(zinc,x+a*.14,.723,s*.997,.039,.038,2,6)
        box(coal,x,1.054,s*.643,.25,.206,.389)
        box(gold,x,1.21,s*.637,.179,.149,.452,.014)
        rod(zinc,x,1.214,s*.416,.059,.181)
        rod(rub,x,1.214,s*.33,.08,.04)
        rod(track,x,1.209,s*.862,.075,.085)
    bar(steel,(-2.886,.273,s*.719),(2.886,.273,s*.719),.093,.086)
end()
def skin(m,bands,n=16):
    """Elliptic loft (height, half width, half depth, z offset)."""
    b=buf(m,0);prev=None
    for y,w,d,z in bands:
        row=[b.verts.new(v((w*cos(k*2*pi/n),y,z+d*sin(k*2*pi/n)))) for k in range(n)]
        if prev:
            for k in range(n):
                f=b.faces.new([prev[k-1],prev[k],row[k],row[k-1]])
                f.smooth=True
        else:b.faces.new(row)
        prev=row
    b.faces.new(list(reversed(prev)))
    bmesh.ops.recalc_face_normals(b,faces=list(b.faces))
def oval(m,x,y,z,w,h,d):
    b=buf(m,0)
    vs=bmesh.ops.create_uvsphere(b,u_segments=16,v_segments=10,radius=1,matrix=Matrix.Translation(v((x,y,z)))@Matrix.Diagonal((w,d,h,1)))['verts']
    for vert in vs:
        for f in vert.link_faces:f.smooth=True
def segment(n,par,p,angle=0):
    o=start(n,par);o.location=v(p);o.rotation_euler.x=angle
    return o
# Low-cost floor model. The inspection and welding close-ups use the articulated
# version in src/rig/humanoid.js. The face looks down -Z in station coordinates.
op=start('Operator')
op['kind']='humanoid'
end()
start('Chassis',op)
skin(coal,[(.85,.134,.087,0),(.955,.157,.107,0),(1.1,.103,.078,0),(1.41,.167,.09,-.048)])
skin(light,[(1.114,.112,.081,-.023),(1.174,.136,.11,-.029),(1.326,.192,.131,-.057),(1.385,.178,.10,-.064),(1.437,.103,.079,-.076)])
rod(coal,0,1.468,-.088,.06,.118,1)
for s in S:
    x=s*.119
    # Closed ankle, black motor and pearl composite fairings.
    box(rub,x,.036,-.043,.126,.068,.262,.017)
    bar(coal,(x,.062,0),(x,.924,0),.06)
    for y,r in [(.465,.073),(.882,.075)]:oval(coal,x,y,0,r,r,r)
    bar(light,(x,.13,0),(x,.42,0),.063)
    bar(light,(x,.533,0),(x,.827,0),.082)
    rod(zinc,x+s*.062,.465,0,.043,.026,0)
    oval(coal,s*.203,1.334,-.06,.088,.088,.09)
    rod(light,s*.273,1.334,-.06,.061,.029,0)
    a=(s*.228,1.318,-.06);b=(s*.246,1.044,-.204);c=(s*.126,1.118,-.481)
    bar(coal,a,b,.058)
    oval(rub,*b,.063,.065,.064)
    bar(light,b,c,.052)
    oval(coal,*c,.048,.06,.079)
    box(light,s*.068,1.254,.061,.032,.124,.022,.004)
end()
head=segment('Optical pod',op,(0,1.587,-.113),-.315)
skin(rub,[(-.119,.054,.069,-.024),(-.058,.091,.107,-.008),(.047,.1,.114,0),(.096,.083,.094,0),(.131,.045,.058,0),(.138,.012,.017,0)])
skin(light,[(-.094,.055,.049,.044),(-.028,.098,.072,.05),(.063,.10,.082,.036),(.118,.068,.073,.01),(.142,.029,.037,.001)])
for s in S:rod(coal,s*.102,-.008,.015,.031,.012,0)
end()
# Make an editable reference panel and two actual bores for the studio view.
def sample_plate():
    bpy.ops.mesh.primitive_cube_add(size=1,location=v((3.11,8.05,.316)))
    ref=bpy.context.object
    ref.name='SP-01 • 4800 × 500 × 16'
    ref.dimensions=(.5,.016,4.8)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    ref.data.materials.append(gold)
    ref.parent=scene.objects['Middle']
    for h in (5.77,10.33):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.025,depth=.064,location=v((3.11,h,.316)),rotation=(pi/2,0,0))
        hole=bpy.context.object
        op=ref.modifiers.new('Ø50','BOOLEAN')
        op.object=hole;op.operation='DIFFERENCE'
        bpy.context.view_layer.objects.active=ref
        bpy.ops.object.modifier_apply(modifier=op.name)
        bpy.data.objects.remove(hole,do_unlink=True)
    return ref
ref=sample_plate()
scene.objects['Fixture'].location=v((-6.8,0,3.1))
scene.objects['Operator'].location=v((-6.8,0,4.375))
# The GLB contains mechanical assets only. Three.js supplies the variable panel.
start('Studio')
box(track,0,-.075,0,240,.097,240)
for s in S:
    box(steel,-6.8,1.203,3.1+s*.24,4.8,.45,.016)
    box(zinc,-6.8,1.014,3.1+s*.209,4.8,.045,.04)
box(steel,-6.8,.981,3.1,4.8,.02,.5)
end()
studio=scene.objects['Studio']
scene.render.engine='CYCLES'
scene.cycles.samples=18
scene.cycles.max_bounces=3
scene.cycles.use_denoising=True
scene.render.resolution_percentage=100
scene.render.resolution_x=1312;scene.render.resolution_y=988
scene.world=bpy.data.worlds.new('Studio light')
scene.world.color=(.18,.229,.309)
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
bpy.ops.object.camera_add(location=(16,-29,14))
cam=bpy.context.object
cam.rotation_euler=(Vector((-2.17,0,7.15))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=24.8
cam.parent=studio
scene.camera=cam
for x,y,z,w,r,c in [(5,-8,16,3000,7,(.94,.96,1)),(-9,2,13,4100,7,(.67,.82,1)),(6,5,8,2400,8,(1,.81,.53)),(-6,-6,7,1500,7,(1,.94,.86))]:
    bpy.ops.object.light_add(type='AREA', location=(x,y,z))
    l=bpy.context.object
    l.data.energy=w;l.data.size=r;l.data.color=c
    l.rotation_euler=(Vector((0,0,6))-l.location).to_track_quat('-Z','Y').to_euler()
    l.parent=studio
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=ref
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.region_3d.view_perspective='CAMERA'
        a.spaces.active.overlay.show_overlays=False
        a.spaces.active.shading.color_type='MATERIAL'
scene.render.filepath='//RotaryRig.png'
bpy.ops.wm.save_as_mainfile(filepath=str(base/'blender'/'RotaryRig.blend'),compress=True)
for ob in [*studio.children_recursive,studio,ref]:
    bpy.data.objects.remove(ob,do_unlink=True)
for name in ['Fixture','Operator']:scene.objects[name].location=(0,0,0)
bpy.ops.export_scene.gltf(filepath=str(base/'public'/'rig'/'mast.glb'),export_format='GLB',export_extras=True,export_animations=False,export_yup=True)
