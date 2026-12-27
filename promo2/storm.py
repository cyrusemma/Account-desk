# The storm of browser windows. sim: let Blender's physics drop 43 of them, and remember every pose.
import sys,json,math,random,time; sys.path.insert(0,'/home/user/account-desk-promo2'); from room import *; import numpy as np, timeline as TL
from mathutils import Quaternion
FPS=24; N_=43; LEAD=1.0
def sheet_mesh(w,h,th=.0026,r=.009):
    pts=[]
    for cx,cy,a0 in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)): pts+=[(cx+r*math.cos(math.radians(a0+a)),cy+r*math.sin(math.radians(a0+a))) for a in range(0,91,15)]
    n=len(pts); me=D.meshes.new('sheet'); me.from_pydata([(x,y,th/2) for x,y in pts]+[(x,y,-th/2) for x,y in pts],[],[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)])
    uv=me.uv_layers.new()
    for p in me.polygons:
        for li in p.loop_indices: v=me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv=(v.x/w+.5,v.y/h+.5)
        p.material_index=0 if p.index<2 else 1
    return me
def sheets(fmt):
    w,h=(.25,.175) if fmt=='h' else (.2,.14); edge=mat('edge',(.7,.72,.75),.3); M=[]
    for i in range(14):
        m=picture(f's{i}',R+f'tex/w{i}.png',.2,.3); m.cycles.emission_sampling='NONE'; M.append(m)
    out=[]
    for i in range(N_):
        me=sheet_mesh(w,h); o=obj(f'S{i}',me,M[(i*5+3)%14]); me.materials.append(edge); o.rotation_mode='QUATERNION'; out.append(o)
    return out
def sim(fmt):
    build(fmt,None); sc=bpy.context.scene; S=sheets(fmt); rnd=random.Random(12); v=1.15
    bpy.ops.rigidbody.world_add(); sc.rigidbody_world.collection=D.collections.new('rb'); sc.gravity=(0,0,-2.6); sc.rigidbody_world.point_cache.frame_end=400; sc.rigidbody_world.substeps_per_frame=12
    def rb(o,kind,shape):
        sc.rigidbody_world.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.rigid_body.type=kind; o.rigid_body.collision_shape=shape; o.rigid_body.use_margin=True; o.rigid_body.collision_margin=.0008; return o.rigid_body
    for o in list(sc.collection.objects):
        if o.name.split('.')[0] in('desk','mon','foot','kbd','bk','mat','mug','pot','shade'): x=rb(o,'PASSIVE','BOX' if o.name.split('.')[0] in('desk','mon','foot','kbd','bk','mat') else 'CONVEX_HULL'); x.friction=.6
    for i,o in enumerate(S):
        ti=i/25*6.0+rnd.uniform(-.1,.1) if i<25 else 5.9+(i-25)/18*1.75; X=(.58 if fmt=='h' else .3); y=rnd.uniform(-.42,.12) if i%4 else rnd.uniform(-.75,-.5); x=rnd.uniform(-X,X)
        if fmt=='h' and i in(2,): x,y=-.22,-.8
        o.location=(x,y,.1+v*ti+.35); o.rotation_quaternion=Quaternion((1,0,0),rnd.uniform(-.4,1.35))@Quaternion((0,1,0),rnd.uniform(-.7,.7))@Quaternion((0,0,1),rnd.uniform(-.7,.7))
        b=rb(o,'ACTIVE','BOX'); b.mass=.05; b.linear_damping=.88; b.angular_damping=.55; b.friction=.5; b.restitution=.12
    bpy.ops.object.effector_add(type='TURBULENCE',location=(0,0,.6)); f=bpy.context.object.field; f.strength=.55; f.size=.35; f.noise=1; f.flow=0
    P=np.zeros((330,N_,7))
    for k in range(330):
        sc.frame_set(k+1); dg=bpy.context.evaluated_depsgraph_get()
        for i,o in enumerate(S): m=o.evaluated_get(dg).matrix_world; q=m.to_quaternion(); P[k,i]=(*m.translation,*q)
    np.save(R+f'out/sim-{fmt}.npy',P); print('SIM',fmt,P[0,:3,2],P[140,:,2].round(2),P[260,:,2].round(2))
def smooth_(a): a=max(0,min(1,a)); return a*a*(3-2*a)
def play(fmt,frames,spp,scale=1,out=None,res=None):
    P=np.load(R+f'out/sim-{fmt}.npy'); C=build(fmt,R+f'tex/busy-{fmt}.png'); S=sheets(fmt); cam=camera(*WIDE[fmt],(.08,.18,.3),2.2); w,h=res or ((1280,720) if fmt=='h' else (720,1280)); setup(int(w*scale),int(h*scale),spp,.25); sc=bpy.context.scene; sc.cycles.adaptive_threshold=.1
    for o in D.objects:
        if o.lightgroup=='dawn': o.hide_render=True
    ctr=(C[0]+C[1]+C[2]+C[3])/4; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=96
    t_f=TL.SH['freeze']; t_s=TL.SH['stop']; t_k=TL.SH['suck']; t_w=TL.SH['wide']; loc,to,lens=WIDE[fmt]; J=5.9 # the storm picks up here after the close-up
    def pose(k,t):
        # t is video time. Returns position, turn and size of window k.
        if t<TL.SH['close']+.2: s=(t+LEAD)*FPS
        else: s=(J+LEAD+min(t,t_s)-t_f)*FPS
        s=max(0,min(328.9,s)); a=int(s); u=s-a; p=P[a,k,:3]*(1-u)+P[a+1,k,:3]*u; q=Quaternion(P[a,k,3:]).slerp(Quaternion(P[a+1,k,3:]),u); z=1
        if t>t_s and t<t_k+.2: p=p+np.array([0,0,.004*math.sin(t*1.7+k)]) if p[2]>.12 else p
        if t>t_k:
            r=math.hypot(p[0]-ctr.x,p[1]-ctr.y)+p[2]*.35; st=t_k+min(.42,.26*r)+.12*((k*7)%10)/10; e=max(0,min(1,(t-st)/(t_w-.06-st))); e3=e**2.4; tgt=np.array(ctr)+np.array([0,-.03,0]); a_=2.6*e3*(1 if k%2 else -1); d=(p-tgt)*(1-e3); d=np.array([d[0]*math.cos(a_)-d[2]*math.sin(a_),d[1]-.32*math.sin(math.pi*min(1,e**1.4)),d[0]*math.sin(a_)+d[2]*math.cos(a_)]); p=tgt+d; p[2]=max(p[2],.02); q=q.slerp(Quaternion((1,0,0),math.radians(90)),smooth_(e*1.5)); z=max(.02,1-.93*e**5)
            if e>=1: z=0
        return p,q,z
    def cams(t):
        L,T=Vector(loc),Vector(to); n=lambda f,o: math.sin(t*f+o)*.6+math.sin(t*f*2.3+o*3)*.4
        if t<TL.SH['close']+.2: k=t/TL.SH['close']; off=Vector((-.05+.09*k,-.16+.26*k,.06-.05*k))
        else:
            k=smooth_((t-t_s)/(t_k-t_s)); side=.42 if fmt=='h' else .3; e=smooth_((t-t_k)/(t_w-t_k)); off=Vector((-side+2*side*k,.1-.05*abs(2*k-1),.02+.08*math.sin(math.pi*k)))*(1-e)+Vector((0,.0,0))*e
        return L+off+Vector((n(1.3,0),0,n(1.7,2)))*.0035,T+Vector((n(1.1,4),0,n(1.5,1)))*.003
    for f in frames:
        t=f/FPS; mb=not(t_s<t<t_k) ; sc.render.use_motion_blur=mb; sc.render.motion_blur_shutter=.45
        for j,dt in((0,0),(1,.5)):   # two keys, so moving windows blur like on a real camera
            for i,o in enumerate(S):
                p,q,z=pose(i,t+dt/FPS); o.location=p; o.rotation_quaternion=q; o.scale=(z,)*3
                for d in('location','rotation_quaternion','scale'): o.keyframe_insert(d,frame=f+dt)
            l,tt=cams(t+dt/FPS); aim(cam,l,tt,(.06,.1,.3)); cam.keyframe_insert('location',frame=f+dt); cam.keyframe_insert('rotation_euler',frame=f+dt)
        sc.frame_set(f); sc.cycles.seed=f; fn=out or R+f'out/storm-{fmt}/{f:04d}.jpg'
        if out: fn=out%f
        sc.render.filepath=fn; t0=time.time(); bpy.ops.render.render(write_still=True); print('FRAME',f,round(time.time()-t0,1),flush=True)
if __name__=='__main__':
    fmt=sys.argv[2]
    if sys.argv[1]=='sim': sim(fmt)
    elif sys.argv[1]=='test': play(fmt,[int(x) for x in sys.argv[3].split(',')],5,.45,R+'out/s'+fmt+'%04d.jpg')
    else:
        S=TL.SH; fr=[f for f in range(0,int(S['wide']*FPS)+2) if f/FPS<S['close']+.05 or f/FPS>=S['freeze']-.05]; fr=[f for f in fr if not os.path.exists(R+f'out/storm-{fmt}/{f:04d}.jpg')]; os.makedirs(R+f'out/storm-{fmt}',exist_ok=True); print(len(fr),'frames'); play(fmt,fr,int(sys.argv[3]))
