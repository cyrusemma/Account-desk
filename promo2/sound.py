# Voice, music and effects, all made here from scratch. Storm: rain, pings and tension. Stop: near silence. Then a warm beat, and morning.
import numpy as np, sys, math, soundfile as sf, timeline as TL
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
KIND=sys.argv[1]; SR=48000; LEN=TL.total(KIND); N=int(LEN*SR); rng=np.random.default_rng(7); T,SH,w=TL.T,TL.SH,TL.w
src=open('/home/user/account-desk-promo/sound2.py').read(); a=src.index('def filt('); b=src.index('voc=np.zeros(N)'); ns=dict(np=np,SR=SR,N=N,rng=rng,butter=butter,sosfilt=sosfilt); exec(src[a:b],ns); a=src.index('def whoosh('); b=src.index('P=lambda'); exec(src[a:b],ns)
filt,TT,put,hz,kick,clap,hat,pluck,pad,whoosh,pop,tick,hit=[ns[k] for k in('filt','T','put','hz','kick','clap','hat','pluck','pad','whoosh','pop','tick','hit')]
mus=np.zeros((N,2)); sfx=np.zeros((N,2)); amb=np.zeros((N,2)); voc=np.zeros(N); duck=np.ones(N); tt=np.arange(N)/SR
ir=rng.standard_normal((int(2.2*SR),2))*np.exp(-np.arange(int(2.2*SR))/SR/.42)[:,None]; ir=filt(ir,[250,5200],'band'); ir/=np.sqrt((ir**2).sum(0)); rev=lambda x,g:x+g*np.stack([fftconvolve(x[:,c],ir[:,c])[:len(x)] for c in(0,1)],1)
for n in list(TL.GAP)+[KIND]:
    x,sr=sf.read(f'voice/af_heart-{n}.wav'); x=resample_poly(x,2,1); i=int((T[n] if n in T else TL.END)*SR); voc[i:i+len(x)]+=x[:N-i]
voc=filt(voc,75,'high'); voc=voc+.22*filt(voc,3200,'high'); e=np.sqrt(np.convolve(voc**2,np.ones(1200)/1200,'same'))+1e-4; g=np.convolve(np.minimum(1,(.11/e)**.45),np.ones(2400)/2400,'same'); voc*=g; voc/=np.abs(voc).max()
stop,suck,drop,mor,free=SH['stop'],SH['suck'],SH['wide'],SH['morning'],T['free']
env=lambda pts:np.interp(tt,[p[0] for p in pts],[p[1] for p in pts])
# Rain on the window, and the odd drop
r=np.stack([filt(rng.standard_normal(N),[700,9000],'band')*.5+filt(rng.standard_normal(N),[200,900],'band')*.35 for _ in(0,1)],1); r*=(1+.25*np.convolve(rng.standard_normal(N//4800+2),np.ones(5)/5,'same').repeat(4800)[:N])[:,None]
amb+=r*env([(0,.055),(stop-.02,.06),(stop+.05,.018),(suck,.02),(drop,.03),(drop+3,.02),(mor,.02),(mor+2.5,0),(LEN,0)])[:,None]
# Tension: a low drone, a pulse that hurries, a rising cluster, and pings
d=sum(np.sin(2*np.pi*f*tt+p)*g_ for f,p,g_ in((55,0,1),(55.4,1,.8),(82.4,2,.4),(110.3,0,.28))); put(mus,np.tanh(d*.8)*env([(0,.10),(6,.16),(stop-.02,.24),(stop,0),(LEN,0)]),0)
ph=np.cumsum(env([(0,220),(5.9,233),(stop,466),(LEN,466)]))/SR; cl=sum(np.sin(2*np.pi*ph*k+k) /k for k in(1,1.06,1.5,2.02,3.03)); put(mus,filt(cl,2600,'low')*env([(0,0),(4,.012),(9.4,.045),(stop-.02,.12),(stop,0),(LEN,0)]),0)
t=.0; gap=.62
while t<stop-.1:
    x=TT(.22); put(mus,np.sin(2*np.pi*(52*x+2.2*(1-np.exp(-x/.03))))*np.exp(-x/.075),t,.55); put(mus,np.sin(2*np.pi*(48*x+1.6*(1-np.exp(-x/.03))))*np.exp(-x/.07),t+gap*.32,.32); put(sfx,tick(),t,.10,.3); t+=gap; gap=max(.30,gap*.965)
def ping(m): x=TT(.7); f=hz(m); return (np.sin(2*np.pi*f*x)+.4*np.sin(2*np.pi*f*2.01*x)+.15*np.sin(2*np.pi*f*5.4*x)*np.exp(-x/.02))*np.exp(-x/.13)*np.minimum(x/.002,1)
t=.02
while t<stop-.08:
    k=t/stop; m=int(rng.choice([76,79,81,83,88])); pa=rng.uniform(-.8,.8); put(sfx,ping(m),t,.10+.10*k,pa); put(sfx,ping(m+5),t+.09,.08+.08*k,pa); t+=rng.uniform(.5,1.)*(1.05-.88*k)
# Every window that really lands on the desk makes its own slap of paper
P=np.load('out/sim-h.npy'); 
def slap(): x=TT(.16); return filt(rng.standard_normal(len(x)),[500,5200],'band')*np.exp(-x/.018)*.7+np.sin(2*np.pi*140*x)*np.exp(-x/.02)*.6
def flutter(d=.5): n=int(d*SR); u=np.arange(n)/n; return filt(rng.standard_normal(n),[900,6000],'band')*np.sin(np.pi*u)**2*(.55+.45*np.sin(2*np.pi*(9+5*u)*u*d*2))
for i in range(43):
    z=P[:,i,2]; L=np.where(z<.09)[0]
    if len(L):
        s=L[0]/24-1.0
        if s>SH['close']+.1: s=SH['close']+.3+(s-SH['close'])*1.05
        if -.05<s<stop-.1: q=.7 if s<SH['close'] else .3; put(sfx,slap(),max(0,s),.5*q,rng.uniform(-.7,.7)); put(sfx,flutter(),max(0,s-.5),.16*q,rng.uniform(-.7,.7))
x=hit(); put(sfx,x,0.02,.75); put(sfx,whoosh(.8,250,5000,.2),0,.4)
# Tabs flicking past, then the bad news
s=SH['close']; u=s-.3; i=0
while u<T['out']-.12:
    put(sfx,tick(),u,.30,rng.uniform(-.5,.5)); u+=max(.13,.46-i*.03); i+=1
x=TT(.5); bz=np.sign(np.sin(2*np.pi*155*x))*.4+np.sign(np.sin(2*np.pi*207*x))*.25; bz=filt(bz,1500,'low')*((x<.13)|((x>.18)&(x<.42)))*np.minimum(1,(.5-x)/.05); put(sfx,bz,T['out']-.12,.30); put(sfx,hit(),T['out']-.12,.6)
n=int(1.3*SR); put(sfx,filt(rng.standard_normal(n),[1500,9000],'band')*(np.arange(n)/n)**3,stop-1.3,.22)
# Stop. Air, a slow heart, and one held note
put(sfx,hit(),stop,.8); x=TT(suck-stop+.6); sh=sum(np.sin(2*np.pi*hz(m)*x+m)*.25 for m in(76,83,88))*np.minimum(x/.8,1)*np.minimum(1,(x[-1]-x)/.4); put(mus,sh,stop+.1,.035)
for k in np.arange(stop+.75,suck-.1,.95): y=TT(.25); put(sfx,np.sin(2*np.pi*(44*y+1.5*(1-np.exp(-y/.03))))*np.exp(-y/.08),k,.42); put(sfx,np.sin(2*np.pi*(41*y+1.2*(1-np.exp(-y/.03))))*np.exp(-y/.07),k+.24,.26)
put(sfx,whoosh(drop-suck+.1,180,9000,.9),suck,1.0); n=int((drop-suck)*SR); u=np.arange(n)/n; put(sfx,np.sin(2*np.pi*np.cumsum(60+500*u**3)/SR)*u**2,suck,.26); put(sfx,hit(),drop,1.0); put(sfx,hit(),drop+.02,.5)
for i,m in enumerate([57,64,69,72,76,81,84,88]): put(sfx,pluck(m,1.4),drop+i*.035,.24,(-1)**i*.5)
# The beat
CH=[([57,60,64,67],33),([53,57,60,64],29),([48,55,60,64],36),([55,59,62,67],31)]; arp=[0,2,1,3,2,1,3,2]
for bar in range(0,22):
    t0=drop+bar*2; ch,bs=CH[bar%4]
    if t0>TL.END+.6: break
    calm=t0>mor-1.2 and t0<free-1.0; first=bar<2
    put(mus,pad(ch,2.05),t0,1.15 if not calm else 1.35)
    for i in range(8):
        t=t0+i*.25+(.018 if i%2 else 0); m=ch[arp[i]%4]+12; g=.24 if not calm else .15; put(mus,pluck(m+(12 if i%4==3 else 0)),t,g,(-.35 if i%2 else .35)); put(mus,pluck(m),t+.375,g*.28,(.6 if i%2 else -.6))
    if calm: continue
    for b in range(4):
        t=t0+b*.5
        if not first or b in(0,2):
            put(mus,kick(),t,.72); q=int(t*SR); m=int(.3*SR); k=1-.5*np.exp(-np.arange(m)/SR/.09); e_=min(N,q+m); duck[q:e_]=np.minimum(duck[q:e_],k[:e_-q])
        if b%2 and not first: put(mus,clap(),t,.36)
        put(mus,hat(.03),t+.25,.22,.2); put(mus,hat(.012),t+.125,.10,-.3)
    for b,l in((0,.4),(.75,.22),(1.25,.2),(1.5,.36)): x=TT(l); y=np.tanh(1.7*np.sin(2*np.pi*hz(bs)*x)+.5*np.sin(4*np.pi*hz(bs)*x))*np.minimum(x/.004,1)*np.minimum((l-x)/.03,1); put(mus,y,t0+b,.32)
last=TL.END+.3; i=int(last*SR); mus[i:]*=np.exp(-np.arange(N-i)/SR/.45)[:,None]; mus*=duck[:,None]; z=LEN-last; p=pad([48,55,60,64,67,72],z); p*=np.exp(-TT(z)/1.5)[:len(p),None]; put(mus,p,last,1.4)
for i,m in enumerate([72,76,79,84]): put(mus,pluck(m,1.4),last+i*.125,.24,(-1)**i*.4)
# The app: clicks, pops, typing, themes
click=lambda t,g=.5:(put(sfx,tick(),t,g),put(sfx,tick(),t+.07,g*.45))
for t in(w('switch',1),w('switch',4)+.55,T['clip']-.3,w('clip',6)+.1): click(t); put(sfx,whoosh(.45,350,4500,.4),t-.05,.22,-.2)
for i,t in enumerate((w('meet',6),w('meet',7)+.05,w('meet',9))): put(sfx,pop(480+80*i),t,.34); put(sfx,pluck([69,72,76][i]+12,.8),t,.20)
put(sfx,pop(420),w('live',1),.25); 
for i in range(4): put(sfx,tick(),T['live']+.35+i*.13,.12)
for i,m in enumerate((84,91)): put(sfx,pluck(m,.9),w('live',7)-.12+i*.09,.28)
cp=w('clip',4)+.25; click(cp-.1,.35); put(sfx,pop(700),cp,.45); ps=w('clip',8)+.35; click(ps-.25,.4); put(sfx,pop(500),ps+.2,.42); put(sfx,whoosh(.4,500,5000,.4),ps+.93,.24)
for i,m in enumerate([72,76,79,84,88]): put(sfx,pluck(m,.9),w('clip',14)+i*.07,.18,(-1)**i*.5)
click(T['ask']+.3,.35); ty=w('ask',2)
for i in range(34): put(sfx,tick(),ty+i/30+rng.uniform(-.008,.008),.13+.06*rng.random(),rng.uniform(-.3,.3))
click(w('ask',7)); put(sfx,pop(520),w('ask',7)+.4,.35); put(sfx,tick(),TL.done('ask')+.03,.7); put(sfx,hit(),TL.done('ask')+.03,.25); put(sfx,whoosh(.4,500,5000,.4),TL.done('ask')+.05,.26)
for i,t in enumerate((T['look']-.25,T['look']+.62,T['look']+1.45,T['look']+2.25)): put(sfx,whoosh(.5,300,5500,.4),t-.12,.34,(-1)**i*.4); put(sfx,pluck([76,79,83,88][i],1.),t,.22)
# Morning birds, and the lamp goes off
for k in range(26):
    t=mor+.7+rng.random()*(LEN-mor-1.6); f=rng.uniform(2700,4300); d=rng.uniform(.05,.12); pa=rng.uniform(-.9,.9)
    for j in range(rng.integers(2,5)): x=TT(d); put(amb,np.sin(2*np.pi*(f*x+f*.16*d/(2*np.pi)*np.sin(2*np.pi*x/d*1.5)*3))*np.sin(np.pi*x/d)**2,t+j*d*1.35,.035,pa)
lo=w('sleep',8)+.1; put(sfx,tick(),lo,1.0); put(sfx,pop(180),lo,.4); put(sfx,hit(),free-.05,.45); put(sfx,pop(520),w('free',0)-.05,.4); put(sfx,pop(640),w('free',3)-.05,.4); put(sfx,pop(780),TL.END-.05,.55); put(sfx,pluck(88,1.),TL.END,.22)
mus=rev(mus,.16); sfx=rev(sfx,.22); v2=rev(np.stack([voc,voc],1),.05)
lv=np.convolve(np.abs(voc),np.ones(int(.12*SR))/int(.12*SR),'same'); talk=np.convolve(np.minimum(1,lv/.035),np.ones(int(.18*SR))/int(.18*SR),'same')
m=mus/np.abs(mus).max()*.46*(1-.5*talk)[:,None]; f=np.tanh(sfx*1.4)*.36*(1-.35*talk)[:,None]
o=np.tanh((v2*.80+m+f+amb*1.0)*1.2); q=int(.6*SR); o[-q:]*=np.linspace(1,0,q)[:,None]; o=o/np.abs(o).max()*.9; sf.write(f'out/mix-{KIND}.wav',o,SR)
s=talk>.8; R=lambda y:20*np.log10(np.sqrt((y[s]**2).mean())+1e-9); print(KIND,round(LEN,2),'voice %.1f music %.1f effects %.1f'%(R(v2*.8),R(m),R(f)))
for a_,b_ in((0,6),(6,11.5),(12.4,14.7),(16,24),(47,50)): y=o[int(a_*SR):int(b_*SR)]; print((a_,b_),round(20*np.log10(np.sqrt((y**2).mean())),1),end=' ')
