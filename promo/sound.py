# An original soundtrack, made from nothing but maths: 120 BPM music plus sound effects placed on the film's own beats.
import numpy as np, json, wave
from scipy.signal import butter, sosfilt
SR=48000; EV={e['name']:e['t'] for e in json.load(open('out/events.json'))}; LEN=32.5; N=int(LEN*SR); rng=np.random.default_rng(7)
def filt(x,f,k): return sosfilt(butter(2,np.array(f)/(SR/2),k,output='sos'),x,axis=0)
def T(d): return np.arange(int(d*SR))/SR
mus=np.zeros((N,2)); duck=np.ones(N); sfx=np.zeros((N,2))
def put(b,x,t,g=1,pan=0):
    i=int(t*SR)
    if x.ndim==1: x=np.stack([x*np.sqrt((1-pan)/2),x*np.sqrt((1+pan)/2)],1)*1.414
    if i<0: x=x[-i:]; i=0
    n=min(len(x),N-i)
    if n>0: b[i:i+n]+=x[:n]*g
hz=lambda m:440*2**((m-69)/12)
def saw(f,d,det=0): t=T(d); return sum(np.sin(2*np.pi*f*(1+det)*k*t)/k for k in range(1,9))*.5
def kick(): t=T(.32); return np.sin(2*np.pi*(46*t+ (150-46)*.035*(1-np.exp(-t/.035))))*np.exp(-t/.13)*np.minimum(t/.001,1)
def clap(): t=T(.22); x=filt(rng.standard_normal(len(t)),[900,6500],'band'); e=np.exp(-t/.06)+sum(np.where(t>o,np.exp(-(t-o)/.008),0) for o in(0,.011,.022)); return x*e*.4
def hat(d): t=T(d*4); return filt(rng.standard_normal(len(t)),7500,'high')*np.exp(-t/d)*.5
def pluck(m,d=.5):
    t=T(d); f=hz(m); return (np.sin(2*np.pi*f*t+1.6*np.exp(-t/.05)*np.sin(2*np.pi*f*3.0*t))*.8+.25*np.sin(4*np.pi*f*t))*np.exp(-t/.16)*np.minimum(t/.002,1)
def pad(ms,d):
    L=np.zeros((int(d*SR),2))
    for m in ms:
        L[:,0]+=saw(hz(m),d,-.0025); L[:,1]+=saw(hz(m),d,.0025)
    e=np.minimum(np.minimum(T(d)/.12,1),np.maximum(0,(d-T(d))/.12).clip(0,1)); return filt(L,1500,'low')*e[:,None]*.13
CH=[([57,60,64,67],33),([53,57,60,64],29),([48,55,60,64],36),([55,59,62,67],31)]   # Am7  Fmaj7  C  G, one bar each
D0=EV['open']                                                                    # the beat drops as the app opens
arp=[0,2,1,3,2,1,3,2]
for bar in range(-2,13):
    t0=D0+bar*2; ch,bs=CH[(bar)%4]; full=bar>=0; calm=6<=bar<7                    # a breath while the clip is carried across
    if t0>=28.5: break
    put(mus,pad(ch,2.05),t0,1.15 if full else .9)
    for i in range(8):
        t=t0+i*.25+(.018 if i%2 else 0); n=ch[arp[i]%4]+12
        put(mus,pluck(n+(12 if bar>=10 and i%4==3 else 0)),t,.30 if full else .24,(-.35 if i%2 else .35))
        put(mus,pluck(n),t+.375,.09,(.6 if i%2 else -.6))
    if full:
        for b in range(4):
            t=t0+b*.5
            if t<28.45 and not calm:
                put(mus,kick(),t,.85); a=int(t*SR); m=int(.3*SR); k=1-.62*np.exp(-np.arange(m)/SR/.09); e=min(N,a+m); duck[a:e]=np.minimum(duck[a:e],k[:e-a])
            if b%2: put(mus,clap(),t,.5)
            put(mus,hat(.035),t+.25,.34,.2); put(mus,hat(.012),t+.125,.16,-.3); put(mus,hat(.012),t+.375,.18,-.2)
        for b,l in((0,.4),(.75,.22),(1.25,.2),(1.5,.36)):
            x=T(l); y=np.tanh(1.7*np.sin(2*np.pi*hz(bs)*x)+.5*np.sin(4*np.pi*hz(bs)*x))*np.minimum(x/.004,1)*np.minimum((l-x)/.03,1); put(mus,y,t0+b,.36)
E=EV['end']; mus[int(E*SR):]*=np.exp(-np.arange(N-int(E*SR))/SR/.12)[:,None]
last=pad([48,55,60,64,67,72],LEN-E); last*=np.exp(-T(LEN-E)/1.7)[:len(last),None]; mus*=duck[:,None]; put(mus,last,E,2.0); put(mus,kick(),E,.8)
for i,m in enumerate([72,76,79,84,88]): put(mus,pluck(m,1.6),E+i*.125,.3,(-1)**i*.4)
s=int(D0*SR); mus[:s]=filt(mus[:s],np.array(2600),'low')
# Sound effects
def whoosh(d,lo,hi,peak=.5):
    n=int(d*SR); u=np.arange(n)/n; x=rng.standard_normal(n); o=np.zeros(n); K=10
    for k in range(K):
        f=lo*(hi/lo)**(k/(K-1)); w=np.exp(-((np.log(f/lo)/np.log(hi/lo)-np.sin(np.pi*np.minimum(1,u/(2*peak) if peak else u))*.9)**2)/.04); o+=filt(x,[f*.75,min(f*1.3,20000)],'band')*w
    e=np.where(u<peak,(u/peak)**2,((1-u)/(1-peak))**1.6); return o*e/np.abs(o*e).max()
def pop(f=560): t=T(.16); return np.sin(2*np.pi*(f*.45*t+f*.9*.03*(1-np.exp(-t/.03))))*np.exp(-t/.035)*np.minimum(t/.001,1)
def tick(): t=T(.05); return (filt(rng.standard_normal(len(t)),[2200,9000],'band')*np.exp(-t/.004)+.5*np.sin(2*np.pi*1500*t)*np.exp(-t/.007))
def dusty(d=1.5):
    n=int(d*SR); u=np.arange(n)/n; g=np.zeros(n); 
    for a in rng.integers(0,n-600,1500): 
        if rng.random()<np.sin(np.pi*(a/n)**.7): g[a:a+300]+=rng.standard_normal(300)*np.exp(-np.arange(300)/50)*rng.random()
    x=filt(g,3500,'high'); air=filt(rng.standard_normal(n),[1500,7000],'band')*np.sin(np.pi*u**.6)**2; x=x/np.abs(x).max()*.7+air/np.abs(air).max()*.5; p=np.linspace(.8,-.8,n); return np.stack([x*np.sqrt((1-p)/2),x*np.sqrt((1+p)/2)],1)*1.3
def hit(): t=T(.9); return np.sin(2*np.pi*(44*t+3.2*(1-np.exp(-t/.05))))*np.exp(-t/.24)
P=lambda x,n,g,o=0,pan=0,pk=0: put(sfx,x,EV[n]+o-pk,g,pan)
for i in range(4): P(pop(420+60*i),f'tab{i}',.42,0,(-.4,.4)[i%2]); P(whoosh(.35,500,5000),f'tab{i}',.10,-.2)
P(whoosh(.9,250,7000,.85),'open',.42,-.77); P(hit(),'open',.6)
for i in range(3): P(pluck(76+[0,3,7][i],.7),f'name{i}',.30); P(tick(),f'name{i}',.16)
for c in('click1','click2','keep','clickPaste'): P(tick(),c,.55); P(tick(),c,.3,.07)
for w in('wipe1','wipe2','gemini'): P(dusty(),w,.40); P(whoosh(.8,250,4500,.3),w,.18)
P(whoosh(.8,900,2600,.6),'select',.05); P(tick(),'ctrlc',.5); P(tick(),'ctrlc',.45,.1); P(pop(640),'pop',.5); P(pop(900),'pop',.25,.08)
P(whoosh(.9,300,6000,.5),'fly',.32); P(pop(480),'land',.5,.3); P(pop(700),'drop',.45,.05)
for i in range(4): P(whoosh(.6,300,3800,.5),f'face{i}',.24,-.3,(-.4,.4)[i%2])
P(whoosh(.8,300,5000,.5),'install',.26,-.3); P(hit(),'install',.35)
for i in range(3): P(pop([480,560,680][i]),f'step{i}',.48)
P(whoosh(.9,300,8000,.8),'end',.36,-.7); P(hit(),'end',.55)
for i in range(11): P(tick(),'type',.10+.03*rng.random(),i*.113)
P(pluck(84,1.2),'typed',.28); P(pluck(91,1.2),'typed',.2,.1)
rms=lambda x:np.sqrt((x**2).mean()); m=mus/np.abs(mus).max()*.62; f=sfx/np.abs(sfx).max()*.6
out=np.tanh((m+f)*1.35); fade=int(.5*SR); out[-fade:]*=np.linspace(1,0,fade)[:,None]; out=out/np.abs(out).max()*.88
def save(p,x):
    w=wave.open(p,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype(np.int16).tobytes()); w.close()
save('out/soundtrack.wav',out); save('out/effects only.wav',f)
