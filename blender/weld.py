"""Separate near-field asset for the mast welding pass. Metres, local Y up.
blender -b --factory-startup -t 4 -P blender/weld.py
"""
from pathlib import Path

# Share the workshop's metre convention, materials and bmesh builders.
exec(Path(__file__).with_name('rig.py').read_text().partition("root=start('RotaryRig')")[0])
from mathutils.bvhtree import BVHTree

red=mat('Bakelite','a43429',.17,.37)
gold=mat('Safety stripe','dfa234',.23,.44)
steel=mat('Dark mill scale','626568',.72,.43)
zinc=mat('Bright edges','b8b7b2',.85,.27)
coal=mat('Machine base','34383b',.51,.52)
black=mat('Oil recess','131417',.26,.63)
shell=mat('Warm enamel','d4d4cd',.31,.35)
def fastener(x,y,z,r=.021):
    rod(black,x,y,z,r*1.38,r*.23,1,12)
    rod(zinc,x,y+r*.48,z,r,r*.84,1,6)
    rod(coal,x,y+r*.92,z,r*.49,r*.1,1,6)

bed=start('WeldBed')
for s in S:
    z=s*.625
    box(coal,0,.324,z,6.08,.35,.235,.012)
    for y in [.156,.49]:box(steel,0,y,z,6.15,.045,.33,.004)
    box(steel,0,.858,z,6.18,.175,.288,.009)
    box(zinc,0,.95,z,6.17,.029,.269)
    for j in range(-16,17):
        a=j*.18
        rod(black,a,.966,z,.024,.002,1,14)
        rod(coal,a,.967,z,.014,.003,1,12)
    for i in range(-2,3):
        x=i*1.378
        box(coal,x,.076,z,.305,.152,.29,.005)
        box(steel,x,.029,z,.465,.054,.413,.004)
        for e in S:
            for h in S:fastener(x+.187*e,.057,z+.151*h,.024)
        box(coal,x,.631,z,.237,.258,.209,.005)
        box(gold,x,.738,z,.261,.06,.265,.003)
        box(coal,x,.777,z,.304,.025,.284)
        box(steel,x,.869,.0,.234,.174,1.439,.006)
        box(zinc,x,.959,0,.22,.012,1.42)
        for k in S:
            rod(coal,x+.071*k,.857,z+s*.145,.028,.025,2,6)
        # Lateral hydraulic stops and guides below the torch envelope.
        box(coal,x,1.04,s*.55,.195,.15,.289,.008)
        box(steel,x,1.125,s*.54,.171,.035,.323,.006)
        rod(track,x,1.156,s*.47,.072,.339)
        rod(zinc,x,1.156,s*.316,.044,.114)
        rod(black,x,1.156,s*.266,.069,.028)
        for k in S:fastener(x+.062*k,1.144,s*.66,.016)
        rod(coal,x,1.16,s*.647,.054,.031,2,6)
        rod(zinc,x,1.16,s*.674,.032,.024,2,6)
        if i<2:
            hose(rub,.027,(x,.65,z+s*.14),(x+.072,.589,z+s*.187),(x+.18,.553,z+s*.194),(x+1.22,.553,z+s*.194),(x+1.31,.589,z+s*.187),(x+1.378,.65,z+s*.14))
            for k in range(4):rod(steel,x+.23+.279*k,.553,z+s*.194,.031,.021,0)
    for j in [-1.94,-.69,.69,1.94]:
        box(coal,j,.41,0,.16,.152,1.218,.005)
        box(steel,j,.921,0,.126,.084,1.036)
    for j in range(2):
        box(gold,s*3.079,.833,.621*(-1)**j,.032,.05,.232)
# Toggle clamps on the far edge, offset from the front weld.
for i,x in enumerate([-1.99,-.82,.82,1.99]):
    box(coal,x,1.156,-.48,.107,.387,.129,.006)
    box(steel,x,1.355,-.462,.152,.045,.205,.004)
    for sign in S:
        fastener(x+.053*sign,1.38,-.529,.014)
        box(zinc,x+sign*.036,1.44,-.44,.019,.13,.077,.003)
    rod(coal,x,1.477,-.44,.036,.12,0)
    bar(steel,(x,1.49,-.44),(x,1.53,-.121),.058,.044)
    rod(zinc,x,1.511,-.14,.014,.132,1)
    rod(steel,x,1.56,-.14,.029,.026,1,6)
    rod(black,x,1.453,-.14,.037,.022,1)
    bar(zinc,(x,1.475,-.44),(x-.08,1.584,-.53),.023)
    bar(red,(x-.065,1.572,-.518),(x-.195,1.69,-.604),.031)
# Rail-mounted base for the robot. The robot body rides on its own carriage.
for s in S:
    box(coal,0,.11,-2.15+s*.45,5.95,.21,.21,.01)
    box(zinc,0,.233,-2.15+s*.45,5.96,.039,.106,.003)
    for j in range(-6,7):fastener(j*.45,.22,-2.15+s*.527,.016)
for i in range(-3,4):box(steel,.9*i,.05,-2.15,.25,.097,1.4)
end()

start('Shuttle')
box(coal,0,.20,0,3.39,.244,.887,.047)
box(shell,0,.367,0,3.617,.193,.995,.036)
box(coal,0,.494,0,3.23,.081,.903,.009)
for s in S:
    for x in [-1.25,1.25]:
        rod(rub,x,.14,s*.426,.14,.087,2,20)
        rod(steel,x,.14,s*.479,.094,.02)
        rod(coal,x,.14,s*.496,.053,.016,2,6)
    box(gold,0,.365,.497*s,2.23,.057,.007)
    box(black,s*1.804,.366,0,.026,.094,.822,.009)
    for e in S:box(light,1.82*s,.368,e*.332,.014,.047,.141)
    box(steel,s*1.087,.568,0,.12,.068,.66)
    for e in S:box(gold,s*1.087,.629,e*.258,.112,.132,.04,.004)
for s in S:
    box(steel,0,.804,s*.203,4.26,.401,.018)
    box(steel,0,.804+s*.206,0,4.26,.016,.426)
end()

# Ambient visibility baked into vertex colors, with close-range and oblique
# skylight samples. No runtime screen-space passes. Separate moving groups.
for parent in [bed,bpy.data.objects['Shuttle']]:
    vv=[];ff=[]
    for o in parent.children:
        k=len(vv)
        vv.extend(v.co.copy() for v in o.data.vertices)
        ff.extend([i+k for i in f.vertices] for f in o.data.polygons)
    tree=BVHTree.FromPolygons(vv,ff)
    rays=[Vector((cos(a)*sin(t),sin(a)*sin(t),cos(t))) for t,n in [(.27,3),(.82,5),(1.31,7)] for a in [2*pi*k/n+t for k in range(n)]]
    for o in parent.children:
        me=o.data
        ao=me.color_attributes.new(name='Occlusion',type='FLOAT_COLOR',domain='POINT')
        me.color_attributes.active_color=ao
        for j,vt in enumerate(me.vertices):
            pos=vt.co+vt.normal*.002
            rot=vt.normal.to_track_quat('Z','Y')
            total=0.
            for ray in rays:
                rd=rot@ray
                d=tree.ray_cast(pos,rd,.49)[3]
                total+=(.22+.78*min(1.,d/.49) if d!=None else 1.)*(.92+.08*rd.z)
            value=.15+.85*total/len(rays)
            ao.data[j].color=(value,value,value,1)
bpy.ops.export_scene.gltf(filepath=str(base/'public'/'rig'/'weld.glb'),export_format='GLB',export_extras=True,export_animations=False,export_yup=True,export_vertex_color='ACTIVE')
