# Voice, music and effects, all made here from scratch, placed on the same times as the picture.
import numpy as np, json, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
SR=48000; TL=json.load(open('tl.json')); LEN=TL['total']; N=int(LEN*SR); rng=np.random.default_rng(5); T=TL['at']
src=open('../pv/promo/sound2.py').read(); a=src.index('def filt('); b=src.index('voc=np.zeros(N)'); ns=dict(np=np,SR=SR,N=N,rng=rng,butter=butter,sosfilt=sosfilt); exec(src[a:b],ns); c=src.index('def whoosh('); d=src.index('\n',src.index('def hit(')); exec(src[c:d],ns)
filt,TT,put,hz,kick,clap,hat,pluck,pad,whoosh,pop,tick,hit=[ns[k] for k in('filt','T','put','hz','kick','clap','hat','pluck','pad','whoosh','pop','tick','hit')]
mus=np.zeros((N,2)); sfx=np.zeros((N,2)); voc=np.zeros(N)
for n,t in T.items():
    x,sr=sf.read(f'voice/{n}.wav'); x=resample_poly(x,2,1); i=int(t*SR); voc[i:i+len(x)]+=x[:N-i]
voc=filt(voc,75,'high'); voc+=.22*filt(voc,3200,'high'); voc/=np.abs(voc).max()
# Music: light at first, the beat arrives with the window, a breath for the review, then full to the end. 120 a minute.
CH=[([57,60,64,67],33),([53,57,60,64],29),([48,55,60,64],36),([55,59,62,67],31)]; arp=[0,2,1,3,2,1,3,2]; END=24.0
for bar in range(12):
    t0=bar*2.; ch,bs=CH[bar%4]; light=bar<2 or bar==6; put(mus,pad(ch,2.05),t0,1.1)
    for i in range(8): t=t0+i*.25; put(mus,pluck(ch[arp[i]%4]+12+(12 if i%4==3 else 0)),t,.22,(-.35 if i%2 else .35))
    if light: continue
    for b in range(4):
        put(mus,kick(),t0+b*.5,.7); put(mus,hat(.03),t0+b*.5+.25,.2,.2)
        if b%2: put(mus,clap(),t0+b*.5,.34)
    for d,l in((0,.4),(.75,.22),(1.25,.2),(1.5,.36)): x=TT(l); put(mus,np.tanh(1.7*np.sin(2*np.pi*hz(bs)*x)+.5*np.sin(4*np.pi*hz(bs)*x))*np.minimum(x/.004,1)*np.minimum((l-x)/.03,1),t0+d,.3)
z=LEN-END; p=pad([48,55,60,64,67,72],z); put(mus,p*np.exp(-TT(z)/2.2)[:len(p),None],END,1.4)
for i,m in enumerate([72,76,79,84,88]): put(mus,pluck(m,1.4),END+i*.125,.24,(-1)**i*.4)
click=lambda t,g=.5:(put(sfx,tick(),t,g),put(sfx,tick(),t+.07,g*.4))
put(sfx,pop(480),.02,.4,-.4); put(sfx,pop(600),.25,.4,.4); put(sfx,pop(700),.9,.45,-.4); put(sfx,pop(860),2.0,.45,.4)
put(sfx,whoosh(.8,250,5000,.5),3.45,.5); 
for t,m in((4.75,76),(5.25,83)): click(t); put(sfx,pop(560),t,.4); put(sfx,pluck(m,.8),t,.2)
for i in range(47): put(sfx,tick(),5.55+i/47*1.35+rng.uniform(-.008,.008),.13+.06*rng.random(),rng.uniform(-.3,.3))
click(7.35); 
for t,m in((7.45,72),(7.9,76),(9.6,83)): put(sfx,whoosh(.35,400,5000,.4),t-.05,.22); put(sfx,pop(540),t+.1,.35); put(sfx,pluck(m,.9),t+.1,.2)
put(sfx,whoosh(.6,300,4500,.5),12.85,.35); click(14.35); put(sfx,whoosh(.35,400,5000,.4),14.75,.2)
put(sfx,tick(),15.55,1.0); put(sfx,hit(),15.55,.6); put(sfx,pop(260),15.55,.45); put(sfx,tick(),15.68,.4)
put(sfx,whoosh(.7,250,4500,.4),16.0,.35); put(sfx,whoosh(.6,300,6000,.7),17.05,.35); put(sfx,pop(420),17.7,.3)
for i,m in enumerate((76,83,88)): put(sfx,pluck(m,1.1),18.6+i*.1,.32)
click(21.05); put(sfx,whoosh(.5,300,6000,.4),21.05,.4)
for i,t in enumerate((21.95,22.55,23.15)): click(t,.35); put(sfx,pop(520+90*i),t,.35); put(sfx,pluck((76,79,83)[i]+12,.8),t,.18,(-1)**i*.4)
put(sfx,whoosh(.8,250,5000,.6),23.95,.5); put(sfx,hit(),24.7,.5); put(sfx,pop(780),26.4,.35); put(sfx,pluck(88,1.),26.4,.2)
ir=rng.standard_normal((int(1.8*SR),2))*np.exp(-np.arange(int(1.8*SR))/SR/.4)[:,None]; ir=filt(ir,[250,5200],'band'); ir/=np.sqrt((ir**2).sum(0)); rev=lambda x,g:x+g*np.stack([fftconvolve(x[:,c],ir[:,c])[:N] for c in(0,1)],1)
mus=rev(mus,.14); sfx=rev(sfx,.18); v2=rev(np.stack([voc,voc],1),.04)
box=lambda x,d:np.convolve(x,np.ones(int(d*SR))/int(d*SR),'same'); talk=box(np.minimum(1,box(np.abs(voc),.12)/.035),.18)
m=mus/np.abs(mus).max()*.46*(1-.5*talk)[:,None]; f=np.tanh(sfx*1.4)*.36*(1-.3*talk)[:,None]; o=np.tanh((v2*.8+m+f)*1.2); q=int(.7*SR); o[-q:]*=np.linspace(1,0,q)[:,None]; sf.write('mix.wav',o/np.abs(o).max()*.9,SR)
s=talk>.8; R=lambda y:20*np.log10(np.sqrt((y[s]**2).mean())); print('voice %.1f music %.1f effects %.1f'%(R(v2*.8),R(m),R(f)))
