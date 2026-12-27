# The room, built in Blender: a desk at night by a rainy window. h = wide frame, v = tall frame.
import bpy, math, random, base64, os, re
from mathutils import Vector, Matrix
R='/home/user/account-desk-promo2/'
D=bpy.data
def clear(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,col=(.5,.5,.5),rough=.5,metal=0,emit=None,es=1,coat=0,trans=0,alpha=1):
    m=D.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; I=b.inputs
    I['Base Color'].default_value=(*col,1); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal; I['Coat Weight'].default_value=coat; I['Transmission Weight'].default_value=trans
    if emit: I['Emission Color'].default_value=(*emit,1); I['Emission Strength'].default_value=es
    return m
def N(m,t,**k):
    n=m.node_tree.nodes.new(t)
    for a,v in k.items():
        if a in n.inputs: n.inputs[a].default_value=v
        else: setattr(n,a,v)
    return n
def L(m,a,b): m.node_tree.links.new(a,b)
def bsdf(m): return m.node_tree.nodes['Principled BSDF']
def obj(name,me,m,loc=(0,0,0),rot=(0,0,0)):
    o=D.objects.new(name,me); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=rot
    if m: me.materials.append(m)
    return o
def smooth(o,ang=40): 
    for p in o.data.polygons: p.use_smooth=True
    bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.shade_auto_smooth(angle=math.radians(ang)); o.select_set(False)
def box(name,s,loc,m,rot=(0,0,0),bev=.004,seg=3):
    x,y,z=[v/2 for v in s]; me=D.meshes.new(name); me.from_pydata([(a*x,b*y,c*z) for a in(-1,1) for b in(-1,1) for c in(-1,1)],[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); o=obj(name,me,m,loc,rot)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.harden_normals=False; [setattr(p,'use_smooth',True) for p in me.polygons]; o.modifiers.new('w','WEIGHTED_NORMAL')
    return o
def lathe(name,prof,m,loc,n=64):
    vs=[];fs=[]
    for r,z in prof: vs+=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for i in range(n)]
    for j in range(len(prof)-1): fs+=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for i in range(n)]
    me=D.meshes.new(name); me.from_pydata(vs,[],fs); o=obj(name,me,m,loc); smooth(o,50); return o
def tube(name,pts,r,m,loc=(0,0,0),cyc=False,res=6):
    c=D.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=res; s=c.splines.new('NURBS'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    s.use_endpoint_u=True; s.order_u=3; s.use_cyclic_u=cyc; o=obj(name,c,None,loc); c.materials.append(m); return o
def wood(name,a,b,scale=1,rough=.34,axis=(1,9,9)):
    m=mat(name,rough=rough,coat=.18); tc=N(m,'ShaderNodeTexCoord'); mp=N(m,'ShaderNodeMapping'); mp.inputs['Scale'].default_value=[scale*v for v in axis]; L(m,tc.outputs['Object'],mp.inputs['Vector'])
    w=N(m,'ShaderNodeTexNoise',Scale=2.2,Detail=4,Roughness=.62,Distortion=1.6); L(m,mp.outputs[0],w.inputs['Vector'])
    f=N(m,'ShaderNodeTexNoise',Scale=26,Detail=3,Roughness=.7); mp2=N(m,'ShaderNodeMapping'); mp2.inputs['Scale'].default_value=[scale*axis[0]*.5,scale*axis[1]*2.4,scale*axis[2]*2]; L(m,tc.outputs['Object'],mp2.inputs['Vector']); L(m,mp2.outputs[0],f.inputs['Vector'])
    r=N(m,'ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.7; r.color_ramp.elements[0].color=(*a,1); r.color_ramp.elements[1].color=(*b,1); L(m,w.outputs[0],r.inputs[0])
    mx=N(m,'ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); mx.inputs[0].default_value=.55; r2=N(m,'ShaderNodeValToRGB'); r2.color_ramp.elements[0].position=.38; r2.color_ramp.elements[0].color=(.35,.3,.27,1); r2.color_ramp.elements[1].position=.56; L(m,f.outputs[0],r2.inputs[0]); L(m,r.outputs[0],mx.inputs[6]); L(m,r2.outputs[0],mx.inputs[7]); L(m,mx.outputs[2],bsdf(m).inputs['Base Color'])
    bp=N(m,'ShaderNodeBump',Strength=.22,Distance=.0012); L(m,f.outputs[0],bp.inputs['Height']); L(m,bp.outputs[0],bsdf(m).inputs['Normal'])
    sm=N(m,'ShaderNodeTexNoise',Scale=7,Detail=5); mr=N(m,'ShaderNodeMapRange'); mr.inputs[3].default_value=rough-.1; mr.inputs[4].default_value=rough+.2; L(m,tc.outputs['Object'],sm.inputs['Vector']); L(m,sm.outputs[0],mr.inputs[0]); L(m,mr.outputs[0],bsdf(m).inputs['Roughness']); return m
def picture(name,path,emit=0,rough=.35):
    m=mat(name,rough=rough,coat=.25); t=N(m,'ShaderNodeTexImage'); t.image=D.images.load(path,check_existing=True); t.extension='EXTEND'; L(m,t.outputs[0],bsdf(m).inputs['Base Color']); L(m,t.outputs[0],bsdf(m).inputs['Emission Color']); bsdf(m).inputs['Emission Strength'].default_value=emit; return m
def light(kind,name,loc,to,e,col,size=.2,group=None):
    l=D.lights.new(name,kind); l.energy=e; l.color=col
    if kind=='AREA': l.size=size
    else: l.shadow_soft_size=size
    o=D.objects.new(name,l); bpy.context.scene.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if group: o.lightgroup=group
    return o
def build(fmt,screen):
    """screen: picture on the monitor, or None for a dark one. Returns the monitor's four corners."""
    clear(); random.seed(4); sc=bpy.context.scene; tall=fmt=='v'
    desk=wood('desk',(.05,.021,.009),(.24,.115,.05),1.1); box('desk',(2.3,.86,.045) if not tall else (2.3,1.7,.045),(0,0 if not tall else -.42,-.0225),desk,bev=.006)
    wall=mat('wall',(.07,.085,.1),.92); n=N(wall,'ShaderNodeTexNoise',Scale=9,Detail=5,Roughness=.72); r=N(wall,'ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(.042,.055,.07,1); r.color_ramp.elements[1].color=(.115,.135,.155,1); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72; tc=N(wall,'ShaderNodeTexCoord'); L(wall,tc.outputs['Object'],n.inputs['Vector']); L(wall,n.outputs[0],r.inputs[0]); L(wall,r.outputs[0],bsdf(wall).inputs['Base Color'])
    n2=N(wall,'ShaderNodeTexNoise',Scale=38,Detail=4,Roughness=.65); L(wall,tc.outputs['Object'],n2.inputs['Vector']); b=N(wall,'ShaderNodeBump',Strength=.55,Distance=.006); L(wall,n2.outputs[0],b.inputs['Height']); L(wall,b.outputs[0],bsdf(wall).inputs['Normal'])
    # wall with a window opening on the left
    wx0,wx1,wz0,wz1=(-1.02,-.36,.3,1.5) if not tall else (-.86,-.24,.5,1.7); Y=.56
    for x0,x1,z0,z1 in((-4,wx0,-1,4),(wx1,4,-1,4),(wx0,wx1,-1,wz0),(wx0,wx1,wz1,4)): box('w',(x1-x0,.1,z1-z0),((x0+x1)/2,Y+.05,(z0+z1)/2),wall,bev=0)
    fr=mat('frame',(.03,.028,.026),.4); 
    for x in(wx0,wx1,(wx0+wx1)/2): box('f',(.032,.07,wz1-wz0+.03),(x,Y,(wz0+wz1)/2),fr)
    for z in(wz0,wz1,(wz0+wz1)/2): box('f',(wx1-wx0+.03,.07,.032),((wx0+wx1)/2,Y,z),fr)
    sill=box('sill',(wx1-wx0+.12,.13,.03),((wx0+wx1)/2,Y-.03,wz0-.03),wood('sillw',(.03,.014,.007),(.11,.055,.027)))
    gl=mat('glass',(1,1,1),.02,trans=1); v=N(gl,'ShaderNodeTexVoronoi',Scale=55,Randomness=1); rr=N(gl,'ShaderNodeValToRGB'); rr.color_ramp.elements[0].color=(1,1,1,1); rr.color_ramp.elements[1].color=(0,0,0,1); rr.color_ramp.elements[1].position=.3; tg=N(gl,'ShaderNodeTexCoord'); mg=N(gl,'ShaderNodeMapping'); mg.inputs['Scale'].default_value=(1,1,.62); L(gl,tg.outputs['Object'],mg.inputs[0]); L(gl,mg.outputs[0],v.inputs['Vector']); L(gl,v.outputs['Distance'],rr.inputs[0]); bg=N(gl,'ShaderNodeBump',Strength=.9,Distance=.004); L(gl,rr.outputs[0],bg.inputs['Height']); L(gl,bg.outputs[0],bsdf(gl).inputs['Normal'])
    g=box('glass',(wx1-wx0,.006,wz1-wz0),((wx0+wx1)/2,Y+.01,(wz0+wz1)/2),gl,bev=0); g.visible_shadow=False
    # the city behind the glass: small bright windows, far enough to melt into round lights
    rnd=random.Random(9)
    for i in range(150):
        c=rnd.choice([(1,.62,.25),(1,.75,.45),(.55,.75,1),(1,.35,.2),(.4,.9,1)]); m=mat('c',(0,0,0),1,emit=c,es=rnd.uniform(8,42)); s=rnd.uniform(.02,.055); m.cycles.emission_sampling='NONE'; o=box('city',(s,.01,s),(rnd.uniform(-7,2),7+rnd.uniform(0,3),rnd.uniform(-2.2,3.4)),m,bev=0); o.lightgroup='city'
    # monitor
    sw,sh=(.62,.3875) if not tall else (.44,.528); bz=.012; cz=.115+sh/2; mb=mat('plastic',(.018,.018,.02),.38); tilt=math.radians(-4); M=Matrix.Translation((.08 if not tall else .05,.2,cz))@Matrix.Rotation(tilt,4,'X')
    o=box('mon',(sw+2*bz,.022,sh+2*bz),(0,0,0),mb,bev=.006); o.matrix_world=M
    o=box('monb',(sw*.55,.03,sh*.5),(0,0,0),mb,bev=.012); o.matrix_world=M@Matrix.Translation((0,.022,0))
    al=mat('alu',(.55,.56,.58),.28,1); box('neck',(.05,.014,cz),(M.translation.x,.245,cz/2),al); box('foot',(.24,.18,.008),(M.translation.x,.215,.004),al,bev=.004)
    me=D.meshes.new('scr'); a,b=sw/2,sh/2; C=[(-a,-.0118,-b),(a,-.0118,-b),(a,-.0118,b),(-a,-.0118,b)]; me.from_pydata(C,[],[(0,1,2,3)]); uv=me.uv_layers.new()
    for i,q in enumerate(((0,0),(1,0),(1,1),(0,1))): uv.data[i].uv=q
    sm=mat('screen',(.004,.004,.005),.16)
    if screen:
        t=N(sm,'ShaderNodeTexImage'); t.image=D.images.load(screen); L(sm,t.outputs[0],bsdf(sm).inputs['Emission Color']); bsdf(sm).inputs['Emission Strength'].default_value=1.15
    s=obj('screen',me,sm); s.matrix_world=M; s.lightgroup='screen'; corners=[M@Vector(c) for c in C]
    # keyboard, mouse, mat
    felt=mat('felt',(.035,.037,.045),.95); fn=N(felt,'ShaderNodeTexNoise',Scale=900,Detail=2); fb=N(felt,'ShaderNodeBump',Strength=.5,Distance=.0008); L(felt,fn.outputs[0],fb.inputs['Height']); L(felt,fb.outputs[0],bsdf(felt).inputs['Normal']); mx=M.translation.x
    box('mat',(.78 if not tall else .6,.27,.004),(mx+.03,-.13,.002),felt,bev=.0015)
    kb=mat('kb',(.05,.05,.055),.42); kc=mat('key',(.16,.16,.17),.5); ka=mat('keya',(.75,.28,.08),.5); kw=.36
    box('kbd',(kw,.125,.016),(mx-.06,-.13,.012),kb,bev=.005); u=(kw-.016)/15
    for row in range(5):
        x=0; wid=[[1]*13+[2],[1.5]+[1]*12+[1.5],[1.75]+[1]*11+[2.25],[2.25]+[1]*10+[2.75],[1.25,1.25,1.25,6.25,1.25,1.25,1.25,1.25]][row]
        for i,w in enumerate(wid): box('k',(w*u-.0028,.0195,.009),(mx-.06-kw/2+.008+(x+w/2)*u,-.13+.046-row*.0228,.0235),ka if (row,i) in((0,0),(2,len(wid)-1)) else kc,bev=.0025,seg=2); x+=w
    import bmesh; bmh=bmesh.new(); bmesh.ops.create_uvsphere(bmh,u_segments=48,v_segments=24,radius=1); me=D.meshes.new('mouse'); bmh.to_mesh(me); bmh.free(); mo=obj('mouse',me,mat('mouse',(.55,.55,.56),.3,coat=.3),(mx+.24 if not tall else mx+.2,-.13,.012)); mo.scale=(.03,.052,.022); smooth(mo,80)
    # mug with coffee
    cer=mat('ceramic',(.72,.3,.13),.22,coat=.5); q=(-.36,-.06,0) if not tall else (-.27,-.02,0); lathe('mug',[(0,.002),(.034,.002),(.038,.006),(.041,.09),(.0415,.094),(.039,.095),(.0365,.09),(.034,.012),(0,.01)],cer,q); lathe('coffee',[(0,.078),(.0364,.078)],mat('cof',(.028,.01,.004),.06),q)
    tube('handle',[(q[0]-.038,q[1],.078),(q[0]-.066,q[1],.08),(q[0]-.072,q[1],.05),(q[0]-.062,q[1],.022),(q[0]-.037,q[1],.022)],.006,cer)
    # lamp
    bl=mat('black',(.022,.022,.024),.33,coat=.3); br=mat('brass',(.75,.5,.2),.25,1); lx,ly=(.66,.2) if not tall else (.4,.3); H=.5 if not tall else .72
    lathe('lb',[(0,.018),(.07,.018),(.078,.012),(.08,0)],bl,(lx,ly,0)); tube('arm',[(lx,ly,.015),(lx,ly,H*.55),(lx+.01,ly,H),(lx-.1,ly-.05,H+.06),(lx-.17,ly-.08,H+.02)],.0065,br)
    sh_=lathe('shade',[(.012,.06),(.03,.058),(.075,.0),(.082,-.03),(.08,-.03),(.072,0),(.028,.054),(.012,.056)],bl,(lx-.18,ly-.085,H)); sh_.rotation_euler=(0,math.radians(12),0)
    bu=lathe('bulb',[(0,-.022),(.018,-.014),(.024,.005),(.014,.03),(0,.035)],mat('bulb',(1,1,1),1,emit=(1,.6,.28),es=60),(lx-.18,ly-.085,H)); bu.lightgroup='lamp'
    sp=light('SPOT','lampl',(lx-.18,ly-.085,H-.01),(lx-.24,ly-.13,0),30,(1,.6,.3),.03,'lamp'); sp.data.spot_size=math.radians(128); sp.data.spot_blend=.7; light('POINT','spill',(lx-.2,ly-.1,H-.05),(0,0,0),2.6,(1,.55,.26),.05,'lamp')
    # books, plant, sticky notes, notebook
    bx,by=(.62,-.09) if not tall else (.36,.02)
    for i,(w,d,h,c) in enumerate([(.17,.24,.03,(.35,.06,.05)),(.16,.22,.024,(.06,.16,.2)),(.15,.21,.034,(.6,.45,.2))]):
        z=sum([.03,.024,.034][:i])+h/2; a=(.12,-.08,.2)[i]; box('bk',(w,d,h),(bx,by,z),mat('bkc',c,.65),(0,0,a),bev=.003); box('pg',(w-.008,d-.01,h-.007),(bx-.006*math.cos(a),by,z),mat('page',(.75,.68,.55),.9),(0,0,a),bev=0)
    px,py=(-.62,.24) if not tall else (-.37,.36); pot=mat('pot',(.42,.17,.09),.8); lathe('pot',[(0,0),(.048,0),(.062,.09),(.068,.09),(.068,.105),(.06,.105),(.056,.085),(0,.083)],pot,(px,py,0)); leaf=mat('leaf',(.035,.13,.045),.42,coat=.2); rl=random.Random(3)
    for i in range(26):
        an=i*2.4; le=rl.uniform(.13,.27); ri=rl.uniform(.35,1.15); vs=[];fs=[]
        for j in range(9):
            t=j/8; r=le*t*math.cos(ri*(1-t*.5)); z=.09+le*t*math.sin(ri*(1.1-t*.75)); w=.021*math.sin(math.pi*min(1,t*.92+.06))
            for sgn in(-1,0,1): vs.append((px+math.cos(an)*r-math.sin(an)*w*sgn,py+math.sin(an)*r+math.cos(an)*w*sgn,z+(.006 if sgn else 0)))
            if j: k=j*3; fs+=[(k-3,k-2,k+1,k),(k-2,k-1,k+2,k+1)]
        me=D.meshes.new('leaf'); me.from_pydata(vs,[],fs); o=obj('leaf',me,leaf); [setattr(p,'use_smooth',True) for p in me.polygons]
    for i,(x,z,c,a) in enumerate([(.47,.62,(.95,.75,.12),.05),(.56,.6,(.95,.42,.5),-.09),(.49,.52,(.35,.72,.85),-.04)]):
        if tall: x-=.17; z+=.22
        box('note',(.074,.0012,.074),(x,Y-.004,z),mat('noteM',c,.9),(math.radians(5),a,0),bev=0)
    # lights: lamp, screen glow comes from the screen itself, moonlight, and the morning
    light('AREA','night',(-1.6,-1.2,2.2),(0,.3,.3),17,(.34,.5,1),1.6,'city')
    light('AREA','sun',(-2.6,2.6,2.2),(.2,-.1,.1),900,(1,.62,.34),.35,'dawn'); light('AREA','sky',(-.7,1.25,1.0),(0,-.1,.1),26,(1,.76,.58),1.0,'dawn'); light('AREA','fill',(-.2,-2.2,1.7),(0,.2,.2),24,(1,.8,.66),2.4,'dawn')
    back=box('dawnsky',(16,.02,9),(-3,11,1),mat('dsky',(0,0,0),1,emit=(1,.55,.3),es=1.6),bev=0); back.lightgroup='dawn'
    w=D.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.008,.012,.022,1); w.lightgroup='city'
    return corners
def camera(loc,to,lens,focus,f=2.0):
    c=D.cameras.new('cam'); o=D.objects.new('cam',c); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o; c.lens=lens; c.sensor_width=36; c.sensor_fit='HORIZONTAL'; c.dof.use_dof=True; c.dof.aperture_fstop=f; c.dof.aperture_blades=0; aim(o,loc,to,focus); return o
def aim(o,loc,to,focus=None):
    o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.data.dof.focus_distance=(Vector(focus or to)-Vector(loc)).length
def setup(w,h,spp,exposure=0):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.05; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=3; c.transmission_bounces=4; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=4; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'; s.view_settings.exposure=exposure; s.render.use_persistent_data=True; s.render.fps=24
WIDE={'h':((-.02,-1.3,.5),(.03,.15,.27),33),'v':((.03,-1.22,.74),(.05,.12,.33),62)}
