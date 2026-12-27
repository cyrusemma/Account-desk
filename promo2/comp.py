# The edit: puts the app on the monitor, moves the camera, fades the lights, and adds words, dust and grain.
# comp.py FORMAT KIND from to   (frames)  or  comp.py FORMAT KIND test 1.0,2.5
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import OpenEXR, sys, json, math, glob, numpy as np, cv2, PyOpenColorIO as O, functools, timeline as TL
from PIL import Image, ImageDraw, ImageFont
cv2.setNumThreads(1); R='/home/user/account-desk-promo2/'; FPS=24; T,SH,by,w=TL.T,TL.SH,TL.by,TL.w
FM,KIND=sys.argv[1],sys.argv[2]; V=FM=='v'; W,H=(1080,1920) if V else (1920,1080); UW,UH=(1408,1690) if V else (2048,1280); TOTAL=TL.total(KIND)
cfg=O.Config.CreateFromFile(glob.glob('/tmp/claude-0/s/341890383732/scratchpad/bv/lib/python3.13/site-packages/bpy/*/datafiles/colormanagement/config.ocio')[0])
def view():
    g=O.GroupTransform(); g.appendTransform(O.LookTransform(src='Linear Rec.709',dst='Linear Rec.709',looks='AgX - Medium High Contrast')) if 0 else None
    d=O.LegacyViewingPipeline(); d.setDisplayViewTransform(O.DisplayViewTransform(src='Linear Rec.709',display='sRGB',view='AgX')); d.setLooksOverrideEnabled(True); d.setLooksOverride('AgX - Medium High Contrast'); return d.getProcessor(cfg).getDefaultCPUProcessor()
VP=view()
def tone(x): x=np.ascontiguousarray(x,np.float32); VP.apply(O.PackedImageDesc(x,x.shape[1],x.shape[0],3)); return np.clip(x,0,1)
cl=lambda v:max(0.,min(1.,v)); io=lambda k:(lambda k:k*k*k*(k*(k*6-15)+10))(cl(k)); pr=lambda t,a,b:cl((t-a)/(b-a)); mix=lambda a,b,k:a+(b-a)*k; out=lambda k:1-(1-cl(k))**4
@functools.lru_cache(None)
def plate(n,g):
    ch=OpenEXR.File(R+f'plates/{n}-{FM}-{g}.exr').channels(); return (ch['RGB'].pixels[...,:3] if 'RGB' in ch else np.stack([ch[c].pixels for c in 'RGB'],-1)).astype(np.float32)
@functools.lru_cache(None)
def corners(n): return np.float32(json.load(open(R+f'plates/{n}-{FM}.json')))   # bottom left, bottom right, top right, top left
@functools.lru_cache(None)
def smask(n): p=plate(n,'screen'); m=np.zeros(p.shape[:2],np.float32); cv2.fillConvexPoly(m,(corners(n)*16).astype(np.int32),1,cv2.LINE_AA,4); return cv2.dilate(m,np.ones((3,3)))[...,None]
cache={}
def lit(n,**k):
    key=(n,)+tuple((g,tuple(np.round(np.atleast_1d(v),3))) for g,v in k.items())
    if cache.get('k')==key: return cache['v']
    x=0
    for g,v in k.items():
        if np.max(v)>0: p=plate(n,g.replace('_','+')); x=x+(p*(1-smask(n)) if g=='screen' else p)*np.float32(v)
    r=tone(x*2**.25); cache.update(k=key,v=r); return r
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def uiframe(t):
    f=int(round(t*FPS)); d=('tabs-' if t<SH['freeze'] else 'app-')+FM; L=sorted_frames(d); f=min(max(f,L[0]),L[-1]); return cv2.cvtColor(cv2.imread(R+f'out/{d}/{f:04d}.jpg'),cv2.COLOR_BGR2RGB)
@functools.lru_cache(None)
def sorted_frames(d): return sorted(int(os.path.basename(x)[:4]) for x in glob.glob(R+f'out/{d}/*.jpg'))
# Camera on the close shot: (time, zoom, where to look on the app screen). It eases from one to the next.
X=lambda h,v:v if V else h
KEYS=[(SH['close'],1.0,.5,.5,0),(T['out']-.12,1.12,.5,.42,0),(T['out']+.1,X(1.32,1.22),.5,.5,.22),(SH['freeze'],X(1.45,1.32),.5,.5,0),
 (SH['wide'],1.0,.5,.5,0),(w('meet',5),1.0,.5,.5,0),(T['switch']-.35,X(1.13,1.08),X(.56,.6),.48,0),(T['switch']+.25,X(1.42,1.3),X(.3,.34),.42,.6),(T['live']-.1,X(1.36,1.28),X(.34,.38),.46,0),
 (T['live']+.55,X(2.5,2.35),X(.13,.17),X(.345,.225),.65),(w('live',6)-.05,X(2.6,2.45),X(.13,.17),X(.345,.225),0),(w('live',6)+.6,X(2.5,2.35),X(.13,.17),X(.64,.235),.62),(w('live',10)-.1,X(2.6,2.45),X(.13,.17),X(.64,.235),0),(w('live',10)+.75,1.06,.5,.5,.8),
 (T['clip']-.35,1.1,.5,.5,0),(T['clip']+.4,X(1.4,1.25),X(.42,.5),X(.3,.3),.7),(w('clip',4)+.1,X(1.42,1.26),X(.46,.5),.32,0),(w('clip',4)+.7,X(1.36,1.22),X(.72,.68),.33,.55),(w('clip',6),X(1.38,1.24),X(.72,.68),.33,0),(w('clip',8)+.6,X(1.18,1.14),X(.5,.55),X(.72,.76),.7),(w('clip',10)-.2,X(1.2,1.16),X(.5,.55),.72,0),(w('clip',10)+.6,X(1.34,1.2),X(.56,.6),.36,.8),
 (T['ask']-.4,X(1.42,1.26),X(.56,.6),.36,0),(T['ask']+.35,1.12,.52,.6,.65),(w('ask',2)+.1,X(1.45,1.3),X(.52,.55),X(.8,.66),.6),(w('ask',7)+.1,X(1.5,1.32),X(.54,.55),X(.8,.66),0),(TL.done('ask')-.1,X(1.46,1.32),X(.54,.6),X(.82,.66),0),(TL.done('ask')+.45,X(1.4,1.25),X(.56,.6),.34,.55),
 (T['look']-.28,X(1.42,1.27),X(.56,.6),.34,0),(T['look']+.1,1.0,.5,.5,.4),(SH['morning'],1.07,.5,.5,0)]
def cam(t):
    a=KEYS[0]
    for b in KEYS[1:]:
        if t<b[0]:
            d=b[4] or (b[0]-a[0]); k=(io if b[4] else (lambda k:k))(pr(t,b[0]-d,b[0])); z=math.exp(mix(math.log(a[1]),math.log(b[1]),k)); return z,mix(a[2],b[2],k),mix(a[3],b[3],k)
        a=b
    return a[1:4]
def quad(n): c=corners(n); return np.float32([c[3],c[2],c[1],c[0]])  # tl tr br bl
def scene(n,img,ui,z,u,v,t,blur=0,reflect=1):
    """Look at point (u,v) of the monitor with zoom z. The app is drawn straight into the final picture, so it stays sharp."""
    Hs=cv2.getPerspectiveTransform(np.float32([[0,0],[1,0],[1,1],[0,1]]),quad(n)); q=Hs@np.array([u,v,1]); q=q[:2]/q[2]; ph,pw=img.shape[:2]; mid=np.array([pw/2,ph/2]) ; f=cl((z-1)/.35) if z>1 else 0; q=mid*(1-f)+q*f if n!='wide' or z<=1 else q
    hw,hh=W/2/z,H/2/z; nx=math.sin(t*.9)*.6+math.sin(t*2.1+1)*.4; ny=math.sin(t*.75+2)*.6+math.sin(t*1.9)*.4; an=math.radians(.12*math.sin(t*.6)); s=z*1.004
    q=np.array([min(max(q[0],hw-(60 if z>1.3 else 0)),pw-hw),min(max(q[1],hh),ph-hh)]) if z<1.3 else q
    A=np.float32([[s*math.cos(an),-s*math.sin(an),0],[s*math.sin(an),s*math.cos(an),0],[0,0,1]]); p=A[:2,:2]@q; A[0,2]=W/2-p[0]+nx*3.2; A[1,2]=H/2-p[1]+ny*3.2
    if z>1.02: img=cv2.GaussianBlur(img,(0,0),(z-1)*4.5+.01)
    bg=cv2.warpPerspective(img,A,(W,H),flags=cv2.INTER_CUBIC if z>1 else cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
    if ui is not None:
        uh,uw=ui.shape[:2]; M=A@cv2.getPerspectiveTransform(np.float32([[0,0],[uw,0],[uw,uh],[0,uh]]),quad(n)); src=ui; sc=abs(np.linalg.det(M[:2,:2]))**.5
        if sc<.6: src=cv2.GaussianBlur(ui,(0,0),.42/sc)
        g=cv2.warpPerspective(src,M,(W,H),flags=cv2.INTER_LINEAR if sc<1 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)/255; m=cv2.warpPerspective(np.full((uh,uw),255,np.uint8),M,(W,H),flags=cv2.INTER_LINEAR).astype(np.float32)[...,None]/255
        bg=bg*(1-m)+(1-(1-g*1.0)*(1-bg*.35*reflect))*m
        glow=cv2.GaussianBlur(cv2.resize(g*m,(W//8,H//8),interpolation=cv2.INTER_AREA),(0,0),W/8*.035); bg=bg+cv2.resize(glow,(W,H))*(1-m)*.10
    return bg
def F(p,s): return ImageFont.truetype(R+f'assets/Inter-{p}.otf',s)
YEL,WH=(255,210,63),(255,255,255)
# The words on screen, in short phrases. A star marks the word that lights up.
CAP=dict(hook='It’s 2 a.m.,/and your tabs/are *winning.',count='*43 tabs./*Four AI accounts.',where='The answer you need/is in one of them./You just don’t/know *which.',out='And now you’re/*signed *out./*Again.',one='What if all of this/was just/*one *window?',meet='This is/*Account *Desk./Every *Claude,/*ChatGPT/and *Gemini/account you have./*Signed *in,/side by side.',switch='*One *click,/and you’re in/another account.',live='This one is/*still *writing./That one is *ready./You can see it/without opening either.',clip='*Copy an answer/from ChatGPT,/and hand it/to *Claude./It’s like your AIs/finally *talk/to each other.',ask='Or just *ask,/right from the/dashboard./It types your/question in./You press *Enter.',look='And it can look/however *you *want.',sleep='So close the/43 tabs,/and *go *to *sleep.')
PH=[]
for n,s in CAP.items():
    l=by[n]; ws=l['words']; toks=[p.split(' ') for p in s.split('/')]; tot=sum(map(len,toks)); i=0
    if n=='count': st=[0,2,3]
    for ptoks in toks:
        a=[]
        for x in ptoks: a.append((x.lstrip('*'),x.startswith('*'),T[n]+ws[min(len(ws)-1,round(i*len(ws)/tot)) if tot!=len(ws) else i][1])); i+=1
        PH.append([n,a])
for i,p in enumerate(PH): p.append(p[1][0][2]-.06); p.append(min(PH[i+1][1][0][2]-.06,TL.done(p[0])+.32) if i+1<len(PH) else TL.done(p[0])+.35)
def words(img,t):
    for n,ws,a,b in PH:
        if not a<=t<b: continue
        S=(104 if n in('hook','count','one','out') else 92) if V else (100 if n in('hook','count','one','out') else 70); f=F('Bold',S); sp=f.getlength(' ')*.85; L=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(L)
        rows=[[]]; wd=0
        for x in ws:
            m=f.getlength(x[0])*.985
            if wd+m>W*.86 and rows[-1]: rows.append([]); wd=0
            rows[-1].append((*x,m)); wd+=m+sp
        y=(300 if V else H*.90)-(len(rows)-1)*S*.56; q=1-pr(t,b-.1,b)
        for r in rows:
            xx=(W-sum(k[3]+sp for k in r)+sp)/2+(W*.30 if not V and n=='live' and a<w('live',10)-.1 else 0)
            for s,hot,tt,m in r:
                k=out(pr(t,tt-.06,tt+.12)); e=out(pr(t,a,a+.15)); d.text((xx,y+(1-e)*18),s,font=f,fill=(*(YEL if hot and k>.3 else WH),int(255*e*q*(.42+.58*k))),anchor='lm')
                xx+=m+sp
            y+=S*1.12
        paint(img,L)
BAND=((np.clip((np.arange(H)/H-.74)/.2,0,1) if not V else np.clip((.235-np.arange(H)/H)/.12,0,1))[:,None,None]**1.3).astype(np.float32)
def band(img,k): img*=1-BAND*.62*k
def paint(img,L,shadow=.75,spread=None):
    a=np.asarray(L,np.float32)/255; al=a[...,3:]; ys,xs=np.where(al[...,0]>0)
    if not len(ys): return
    p=110; y0,y1,x0,x1=max(0,ys.min()-p),min(H,ys.max()+p),max(0,xs.min()-p),min(W,xs.max()+p); a=a[y0:y1,x0:x1]; al=al[y0:y1,x0:x1]
    sm=cv2.resize(al,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA); b=np.maximum(cv2.GaussianBlur(sm,(0,0),7)*1.5,cv2.GaussianBlur(sm,(0,0),2)); b=cv2.resize(b,(x1-x0,y1-y0)).clip(0,1)[...,None]
    r=img[y0:y1,x0:x1]; r*=1-b*shadow; r*=1-al; r+=a[...,:3]*al
def big(img,s,t,a,b,size):
    if not a<=t<b: return
    k=out(pr(t,a,a+.16)); f=F('Bold',int(size*(1.35-.35*k))); L=Image.new('RGBA',(W,H)); ImageDraw.Draw(L).text((W/2,H*(.2 if V else .5)),s,font=f,fill=(255,255,255,int(255*k*(1-pr(t,b-.12,b)))),anchor='mm'); paint(img,L,.55)
@functools.lru_cache(None)
def icon(s): return Image.open(R+'assets/icon.png').convert('RGBA').resize((s,s),Image.LANCZOS)
def card(img,t):
    a=T['free']-.1; k=io(pr(t,a-.1,a+.6))
    if k<=0: return img
    s=cv2.resize(img,(W//4,H//4),interpolation=cv2.INTER_AREA); s=cv2.resize(cv2.GaussianBlur(s,(0,0),3.6),(W,H),interpolation=cv2.INTER_CUBIC); img=img*(1-k)+(s*.50+np.float32([.012,.014,.02]))*k
    L=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(L); cy=H*(.36 if V else .33); I=230 if V else 190; n=out(pr(t,a+.05,a+.5)); ic=icon(int(I*(.7+.3*n))); 
    if n>0: m=ic.copy(); m.putalpha(m.getchannel('A').point(lambda v:int(v*n))); L.alpha_composite(m,(int(W/2-ic.width/2),int(cy-ic.height/2-(1-n)*30)))
    def line(s,y,size,at,col=WH,fam='Bold',al=1.):
        q=out(pr(t,at,at+.4)); 
        if q>0: d.text((W/2,y+(1-q)*26),s,font=F(fam,size),fill=(*col,int(255*q*al)),anchor='mm')
    y=cy+I/2+(110 if V else 85); line('Account Desk',y,132 if V else 124,w('free',0)-.05); y+=(128 if V else 108); line('Free for Windows',y,66 if V else 56,w('free',3)-.05,YEL)
    y+=(210 if V else 165); at=TL.END-.08; q=out(pr(t,at,at+.4)); txt={'youtube':'Link in the description','short':'Link on my channel','instagram':'DM me for the link'}[KIND]
    if q>0:
        f=F('Bold',58 if V else 52); tw=f.getlength(txt); ph,pw=(126,tw+190) if V else (112,tw+176); pu=1+.018*math.sin((t-at)*5)*(t>at+.5); pw*=pu*(.85+.15*q); ph_=ph*pu; x0=W/2-pw/2
        d.rounded_rectangle((x0,y-ph_/2,x0+pw,y+ph_/2),ph_/2,fill=(*YEL,int(255*q))); d.text((W/2-34,y),txt,font=f,fill=(20,18,16,int(255*q)),anchor='mm'); cx=W/2+tw/2+18; bob=5*math.sin((t-at)*6); c=(20,18,16,int(255*q))
        if KIND=='youtube': d.line((cx,y-22+bob,cx,y+18+bob),fill=c,width=8); d.line((cx-16,y+3+bob,cx,y+20+bob,cx+16,y+3+bob),fill=c,width=8,joint='curve')
        elif KIND=='short': d.line((cx-20+bob,y,cx+18+bob,y),fill=c,width=8); d.line((cx+2+bob,y-17,cx+20+bob,y,cx+2+bob,y+17),fill=c,width=8,joint='curve')
        else: d.polygon([(cx-22+bob,y-20),(cx+26+bob,y),(cx-22+bob,y+20),(cx-13+bob,y+3),(cx+4+bob,y),(cx-13+bob,y-3)],fill=c)
    if KIND!='instagram': line('github.com/cyrusemma/Account-desk',y+(130 if V else 104),40 if V else 34,at+.35,WH,'SemiBold')
    line('Unofficial. Not made by Anthropic, OpenAI or Google.',H*(.8 if V else .945),30 if V else 25,a+.6,WH,'SemiBold',.72); paint(img,L,.4); return img
rg=np.random.default_rng(5); DU=rg.random((70,6)); GR=[cv2.GaussianBlur(rg.standard_normal((H+64,W+64)).astype(np.float32),(0,0),.75) for _ in range(5)]
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); VG=(1-.30*np.clip(((xx/W-.5)**2*(1.5 if not V else 1.1)+(yy/H-.5)**2*1.3)*1.7,0,1)**1.25)[...,None]
def frame(f):
    t=f/FPS; morning=pr(t,SH['morning']+.1,SH['morning']+2.6)
    storm=t<SH['close'] or SH['freeze']<=t<SH['wide']
    if storm:
        img=cv2.cvtColor(cv2.imread(R+f'out/storm-{FM}/{f:04d}.jpg'),cv2.COLOR_BGR2RGB); img=cv2.resize(img,(W,H),interpolation=cv2.INTER_LANCZOS4).astype(np.float32)/255; b=cv2.GaussianBlur(img,(0,0),1.6); img=np.clip(img+(img-b)*.55,0,1); z=1
        if SH['stop']<=t<SH['suck']: k=out(pr(t,SH['stop'],SH['stop']+.15))*(1-pr(t,SH['suck']-.5,SH['suck'])); g=img.mean(2,keepdims=True); img=img*(1-.55*k)+(g*np.float32([.86,.97,1.16]))*.55*k
    else:
        ui=uiframe(t)
        if t<SH['freeze']: rd=out(pr(t,T['out']-.1,T['out']+.12))*(.72+.28*math.cos((t-T['out'])*9)); ui=(ui*(np.float32([.86,.87,.9])*(1-rd)+np.float32([.95,.70,.68])*rd)).astype(np.uint8)
        c=lin((cv2.resize(ui,(8,8),interpolation=cv2.INTER_AREA)/255.).mean((0,1))); fl=1+.02*math.sin(t*31)*math.sin(t*7)
        if t<SH['freeze']:
            z,u,v=cam(t); z*=1+.05*(1-pr(t,T['out'],T['out']+.2))*(t>=T['out']-.05); img=scene('close-mess',lit('close-mess',lamp_city=1.5,screen=c),ui,z,u,v,t)
        else:
            up=out(pr(t,SH['wide'],SH['wide']+.5)); lampoff=pr(t,w('sleep',8)+.1,w('sleep',8)+.22) if t>T['sleep'] else 0; m=io(morning); L=dict(lamp=round(1.7*(1-lampoff)*(1-.35*m),2),city=round(2.1-1.6*m,2),screen=c*2.2*up*(1-.3*m),dawn=round(2.3*m,2))
            a0,a1=w('meet',3)+.1,w('meet',5); b0,b1=SH['morning']-.05,SH['morning']+.8; k=io(pr(t,a0,a1)) if t<30 else 1-io(pr(t,b0,b1)); rat=np.linalg.norm(quad('close')[1]-quad('close')[0])/np.linalg.norm(quad('wide')[1]-quad('wide')[0]); al=pr(k,.45,.8); z,u,v=cam(t); base=1+.035*pr(t,SH['wide'],a0) if t<30 else 1.0+.05*(1-pr(t,b1,58.)); r0=None
            if al<1:
                zz=base*(rat*z/base)**k; img=scene('wide',lit('wide',**L),ui if t>=SH['wide'] else None,zz,u,v,t)
            if al>0:
                im2=scene('close',lit('close',**L),ui,z*(base/(rat*z))**(1-k) if k<1 else z,u,v,t); img=im2 if al>=1 else img*(1-al)+im2*al
    # a flash when the last window lands
    fl=pr(t,SH['wide']-.16,SH['wide'])*(1-pr(t,SH['wide'],SH['wide']+.55))**2 if t<20 else 0
    if fl>0:
        cx,cy=(W*.53,H*.43); d=np.exp(-(((xx-cx)/(W*.5))**2+((yy-cy)/(H*.45))**2)*1.3)[...,None]; img=img+d*np.float32([1.,.93,.78])*fl*1.5
    # bloom, dust in the lamp light, dark corners, film grain
    s=cv2.resize(img,(W//8,H//8),interpolation=cv2.INTER_AREA); s=np.clip(s-.62,0,1); img=img+cv2.resize(cv2.GaussianBlur(s,(0,0),W/8*.03),(W,H))*.42
    A=(.30*(1-.2*morning)); still=t if not SH['stop']<t<SH['suck'] else SH['stop']+(t-SH['stop'])*.12
    for px,py,ps,sp,p1,b in DU:
        x=((px+.012*still*(sp-.3)+.02*math.sin(still*.5+p1*9))%1)*W; y=((py-.018*still*(.3+sp)+.02*math.sin(still*.4+p1*5))%1)*H; rr=1.2+ps**3*6; I=A*(.25+.75*b)*(.6+.4*math.sin(t*1.3+p1*20))/(1+rr*.28); r=int(rr*3)+2; x0,y0=int(x)-r,int(y)-r
        if x0<0 or y0<0 or x0+2*r>=W or y0+2*r>=H: continue
        g=np.arange(2*r)-r; e=np.exp(-(g[None]**2+g[:,None]**2)/(2*rr*rr)); img[y0:y0+2*r,x0:x0+2*r]+=e[...,None]*I*np.float32([1,.82,.6])
    img=np.clip(img,0,None)**(.86 if storm else .92)*VG; img=card(img,t); 
    bk=max(.8*pr(t,.3,.8)*(1-pr(t,T['stop']-.3,T['stop'])),.8*pr(t,T['one']-.4,T['one'])*(1-pr(t,SH['suck'],SH['suck']+.6)),pr(t,T['meet']-.5,T['meet']+.1)*(1-pr(t,T['look']+1.75,T['look']+2.1)),pr(t,T['sleep']-.4,T['sleep'])*(1-pr(t,T['free']-.6,T['free']-.1)))
    if bk>0: band(img,bk)
    if t<T['free']: words(img,t); big(img,'Stop.',t,T['stop']-.02,SH['suck']-1.9 if 0 else T['one']-.12,330 if V else 300)
    if t<.12: img=img*(.35+.65*t/.12)
    if t>TOTAL-.5: img=img*(1-pr(t,TOTAL-.5,TOTAL-.04))
    r=np.random.default_rng(f); i,j=r.integers(0,64,2); g=GR[f%5][i:i+H,j:j+W,None]; lum=img.mean(2,keepdims=True); img=img+g*.021*(1.15-lum.clip(0,1)*.7)
    return (np.clip(img,0,1)*255+.5).astype(np.uint8)
if __name__=='__main__':
    if sys.argv[3]=='test':
        for x in sys.argv[4].split(','): cv2.imwrite(R+f'out/c-{FM}-{float(x):05.2f}.jpg',cv2.cvtColor(frame(round(float(x)*FPS)),cv2.COLOR_RGB2BGR),[1,92])
    else:
        import subprocess; a,b=int(sys.argv[3]),int(sys.argv[4]); o=sys.argv[5]; p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-crf','16','-preset','fast','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709',o],stdin=subprocess.PIPE)
        for f in range(a,b): p.stdin.write(frame(f).tobytes())
        p.stdin.close(); p.wait(); print('part',o)
