# Voice, music and effects for the spoken version. The music steps back whenever the voice speaks.
import numpy as np, json, wave, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly
SR=48000; EV={e['name']:e['t'] for e in json.load(open('v2/events.json'))}; TM=json.load(open('v2/timing.json')); LEN=TM['end']; N=int(LEN*SR); rng=np.random.default_rng(7)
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
voc=np.zeros(N)
for l in TM['lines']:
    a,sr=sf.read(f"v2/voice/{TM['voice']}-{l['name']}.wav"); a=resample_poly(a,2,1); i=int(l['t']*SR); voc[i:i+len(a)]+=a[:N-i]
voc=filt(voc,75,'high'); voc=voc+.22*filt(voc,3200,'high'); e=np.sqrt(np.convolve(voc**2,np.ones(1200)/1200,'same'))+1e-4; g=np.minimum(1,(.11/e)**.45); g=np.convolve(g,np.ones(2400)/2400,'same'); voc=voc*g; voc/=np.abs(voc).max()
CH=[([57,60,64,67],33),([53,57,60,64],29),([48,55,60,64],36),([55,59,62,67],31)]
R=EV['real']; arp=[0,2,1,3,2,1,3,2]
for bar in range(-14,6):
    t0=R+bar*2
    if t0<-2 or t0>=EV['end']-3.2: continue
    ch,bs=CH[(bar+2)%4]; big=bar>=0; groove=t0>=EV['wGpt']-1; hush=bar==-1
    put(mus,pad(ch,2.05),t0,1.2 if not big else 1.0)
    for i in range(8):
        t=t0+i*.25+(.018 if i%2 else 0); n=ch[arp[i]%4]+12; put(mus,pluck(n+(12 if big and i%4==3 else 0)),t,.26,(-.35 if i%2 else .35)); put(mus,pluck(n),t+.375,.07,(.6 if i%2 else -.6))
    if groove and not hush:
        for b in range(4):
            t=t0+b*.5
            if big or b in(0,2):
                put(mus,kick(),t,.75 if big else .5); a=int(t*SR); m=int(.3*SR); k=1-.5*np.exp(-np.arange(m)/SR/.09)
                if 0<=a<N: q=min(N,a+m); duck[a:q]=np.minimum(duck[a:q],k[:q-a])
            if b%2: put(mus,clap(),t,.42 if big else .25)
            put(mus,hat(.03),t+.25,.26,.2); put(mus,hat(.012),t+.125,.12,-.3)
        for b,l in((0,.4),(.75,.22),(1.25,.2),(1.5,.36)):
            x=T(l); y=np.tanh(1.7*np.sin(2*np.pi*hz(bs)*x)+.5*np.sin(4*np.pi*hz(bs)*x))*np.minimum(x/.004,1)*np.minimum((l-x)/.03,1); put(mus,y,t0+b,.32)
last=EV['card']; mus[int((last+.4)*SR):]*=np.exp(-np.arange(max(0,N-int((last+.4)*SR)))/SR/.5)[:,None]; mus*=duck[:,None]
z=min(3.0,LEN-last-.4); p=pad([48,55,60,64,67,72],z); p*=np.exp(-T(z)/1.3)[:len(p),None]; put(mus,p,last+.4,1.6)
for i,m in enumerate([72,76,79,84]): put(mus,pluck(m,1.4),last+.4+i*.125,.26,(-1)**i*.4)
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
P=lambda x,n,g,o=0,pan=0: put(sfx,x,EV[n]+o,g,pan)
P(whoosh(.9,250,6000,.7),'pull',.4,-.35); P(hit(),'box',.4); P(pop(420),'box',.4)
for i in range(3): P(pop(460+70*i),f'row{i}',.42); P(pop(560+80*i),'slot',.42,i*.12)
for w in('wGpt','wClaude','wGemini','wSwitch','wCopy','wPass','wTalk'): P(whoosh(.6,300,3600,.45),w,.2,-.25)
for i in range(1,5): P(tick(),f'hop{i}',.55); P(whoosh(.35,500,4200,.4),f'hop{i}',.2)
P(pop(520),'answer',.42); P(tick(),'copy',.5); P(pop(700),'copy',.42,.06); P(whoosh(.6,350,5000,.5),'hand',.28,-.2); P(pop(440),'landC',.5); P(whoosh(.6,350,5000,.5),'wPass',.24,.05); P(pop(500),'landG',.5)
for i in range(3): P(pop([420,380,470][i]),f't{i}',.28); P(pop([420,380,470][i]),f't{i}',.22,1.26); P(whoosh(.45,350,4500,.5),'carry',.22,.05+i*.42)
for i,m in enumerate([72,76,79,84,88,91]): P(pluck(m,.9),'great',.34,.05+i*.07,(-1)**i*.5)
P(whoosh(.7,500,8000,.3),'great',.25); P(whoosh(.8,250,6000,.8),'real',.36,-.6); P(hit(),'real',.6); P(pop(560),'windows',.45); P(hit(),'free',.45); P(pop(760),'free',.5)
P(whoosh(.6,300,4000,.5),'dm',.28,-.3); P(pop(620),'send',.5); P(pop(480),'reply',.5); P(pop(560),'card',.45); P(pluck(84,1.),'card',.22)
v=np.abs(voc); w=int(.12*SR); lvl=np.convolve(v,np.ones(w)/w,'same'); talk=np.convolve(np.minimum(1,lvl/.035),np.ones(int(.18*SR))/int(.18*SR),'same')
m=mus/np.abs(mus).max()*.42*(1-.52*talk)[:,None]; f=sfx/np.abs(sfx).max()*.30*(1-.25*talk)[:,None]
out=np.tanh((voc[:,None]*.80+m+f)*1.25); q=int(.7*SR); out[-q:]*=np.linspace(1,0,q)[:,None]; out=out/np.abs(out).max()*.88
sf.write('v2/mix.wav',out,SR); sf.write('v2/voice-only.wav',voc*.8,SR)
r=lambda y,s:20*np.log10(np.sqrt((y[s]**2).mean())+1e-9); s=talk>.8; print('while speaking: voice %.1f, music %.1f, effects %.1f dB'%(r(voc*.8,s),r(m,s),r(f,s)))
