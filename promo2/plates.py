# Still pictures of the room for the scenes with the app. Each light is rendered alone, so the edit can fade lamp, screen, city and morning.
import sys; sys.path.insert(0,'/home/user/account-desk-promo2'); from storm import *; from bpy_extras.object_utils import world_to_camera_view as wtc
CLOSE={'h':((-.12,-.64,.36),(.08,.2,.295),39),'v':((-.05,-.55,.45),(.05,.2,.35),48)}; OV=1.12
def run(fmt,cam,messy,groups):
    C=build(fmt,None); loc,to,lens=(WIDE if cam=='wide' else CLOSE)[fmt]; w,h=(1920,1080) if fmt=='h' else (1080,1920); c=camera(loc,to,lens/OV,(.06,.19,.3),2.2 if cam=='wide' else 2.8); W,H=int(w*OV/2)*2,int(h*OV/2)*2; sc=bpy.context.scene
    if messy:
        P=np.load(R+f'out/sim-{fmt}.npy')[int((TL.SH['close']+LEAD)*FPS)]
        for i,o in enumerate(sheets(fmt)):
            o.location=P[i,:3]; o.rotation_quaternion=Quaternion(P[i,3:]); o.hide_render=bool(P[i,2]>.1)
    sm=D.objects['screen'].data.materials[0]; I=bsdf(sm).inputs; I['Emission Color'].default_value=(1,1,1,1); I['Emission Strength'].default_value=1.15
    setup(W,H,26); sc.cycles.adaptive_threshold=.03; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; sc.render.image_settings.color_mode='RGB'
    bpy.context.view_layer.update(); name=f'{cam}{"-mess" if messy else ""}-{fmt}'
    json.dump([[q.x*W,(1-q.y)*H] for q in (wtc(sc,c,p) for p in C)],open(R+f'plates/{name}.json','w'))
    ob=[o for o in D.objects if o.type!='CAMERA']; dawn=[o for o in ob if o.lightgroup=='dawn']; bg=sc.world.node_tree.nodes['Background']; keep={o.name:o.hide_render for o in ob}
    for g in groups:
        if os.path.exists(R+f'plates/{name}-{g}.exr'): continue
        want=g.split('+')
        for o in ob: o.hide_render=keep[o.name] or bool(o.lightgroup in('lamp','city','dawn') and o.type=='LIGHT' and o.lightgroup not in want) or (o.lightgroup in('city','dawn') and o.type=='MESH' and o.lightgroup not in want)
        D.materials['bulb'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=60 if 'lamp' in want else 0
        I['Emission Strength'].default_value=1.15 if 'screen' in want else 0; bg.inputs[1].default_value=1 if 'city' in want else 0
        for m in D.materials:
            if m.name.startswith('s') and m.name[1:].isdigit(): bsdf(m).inputs['Emission Strength'].default_value=.2 if 'city' in want else 0
        sc.render.filepath=R+f'plates/{name}-{g}.exr'; t0=time.time(); bpy.ops.render.render(write_still=True); print('PLATE',name,g,round(time.time()-t0),flush=True)
for fmt in 'hv':
    run(fmt,'wide',False,['lamp','city','screen','dawn']); run(fmt,'close',False,['lamp','city','screen','dawn']); run(fmt,'close',True,['lamp+city','screen'])
