# Voice, music and effects, all made here from scratch, placed on the same times as the picture.
import numpy as np, json, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
SR=48000; TL=json.load(open('tl.json')); LEN=TL['total']; N=int(LEN*SR); rng=np.random.default_rng(5); T={n:x['at'] for n,x in TL['lines'].items()}
src=open('../pv/promo/sound2.py').read(); a=src.index('def filt('); b=src.index('voc=np.zeros(N)'); ns=dict(np=np,SR=SR,N=N,rng=rng,butter=butter,sosfilt=sosfilt); exec(src[a:b],ns); c=src.index('def whoosh('); d=src.index('\n',src.index('def hit(')); exec(src[c:d],ns)
filt,TT,put,hz,kick,clap,hat,pluck,pad,whoosh,pop,tick,hit=[ns[k] for k in('filt','T','put','hz','kick','clap','hat','pluck','pad','whoosh','pop','tick','hit')]
mus=np.zeros((N,2)); sfx=np.zeros((N,2)); voc=np.zeros(N)
for n,t in T.items():
    x,sr=sf.read(f'voice/{n}.wav'); x=resample_poly(x,2,1); i=int(t*SR); voc[i:i+len(x)]+=x[:N-i]
voc=filt(voc,75,'high'); voc+=.22*filt(voc,3200,'high'); voc/=np.abs(voc).max()

# Problems are quiet and a little muffled. Every "So now" brings the beat back.
L=TL['lines']; at=lambda n:L[n]['at']; w=lambda n,i:L[n]['words'][i][1]; END=at('e1')-.3; ks=list(L)
sol=[(at(n)-.05,L[ks[ks.index(n)+1]]['at']-.4) for n in ks if n[0]=='s']; sol[-1]=(at('s7')-.05,END); on=lambda t:any(a<=t<b for a,b in sol)
soft=np.zeros((N,2)); CH=[([57,60,64,67],33),([53,57,60,64],29),([48,55,60,64],36),([55,59,62,67],31)]; arp=[0,2,1,3,2,1,3,2]
for bar in range(int(END//2)+1):
    t0=bar*2.; ch,bs=CH[bar%4]; put(soft,pad(ch,2.05),t0,1.1)
    for i in range(8):
        t=t0+i*.25
        if t<END: put(soft,pluck(ch[arp[i]%4]+12+(12 if i%4==3 else 0)),t,.22 if on(t) else .15,(-.35 if i%2 else .35))
    for b in range(4):
        t=t0+b*.5
        if on(t): put(mus,kick(),t,.7); (b%2 and put(mus,clap(),t,.34))
        if on(t+.25): put(mus,hat(.03),t+.25,.2,.2)
        if not on(t) and t<END and b%2==0: put(sfx,tick(),t,.10,.3)
    for d,l in((0,.4),(.75,.22),(1.25,.2),(1.5,.36)):
        if on(t0+d): x=TT(l); put(mus,np.tanh(1.7*np.sin(2*np.pi*hz(bs)*x)+.5*np.sin(4*np.pi*hz(bs)*x))*np.minimum(x/.004,1)*np.minimum((l-x)/.03,1),t0+d,.3)
g=np.zeros(N)
for a_,b_ in sol: g[int(a_*SR):int(b_*SR)]=1
g=np.convolve(g,np.ones(int(.2*SR))/int(.2*SR),'same')[:,None]; low=filt(soft,900,'low'); mus+=soft*g+low*(1-g)*1.05
e=np.interp(np.arange(N)/SR,[0,END,END+.4,LEN],[1,1,0,0])[:,None]; mus*=e
z=LEN-END; p=pad([48,55,60,64,67,72],z); put(mus,p*np.exp(-TT(z)/3)[:len(p),None],END+.1,1.4)
for i,m in enumerate([72,76,79,84,88]): put(mus,pluck(m,1.4),END+.3+i*.125,.24,(-1)**i*.4)
for i,m in enumerate([76,79,84]): put(mus,pluck(m,1.2),at('e2')+i*.12,.24,(-1)**i*.4)
click=lambda t,g=.5:(put(sfx,tick(),t,g),put(sfx,tick(),t+.07,g*.4)); bell=lambda t,ms,g=.24:[put(sfx,pluck(m,1.),t+i*.08,g,(-1)**i*.4) for i,m in enumerate(ms)]
for n in ks:
    if n[0]=='s': put(sfx,whoosh(.55,200,7000,.85),at(n)-.5,.42); put(sfx,hit(),at(n)+.02,.5); put(sfx,pop(520),at(n),.5); bell(at(n)+.05,(76,83))
    if n[0] in 'pm' : put(sfx,whoosh(.5,300,3500,.4),at(n)-.42,.24)
for i in range(4): put(sfx,pop(440+70*i),.15+i*.22,.4,(-1)**i*.4)
for t in(w('p1',2),w('p1',4)+.1,w('p1',4)+.65): click(t,.6); put(sfx,whoosh(.3,400,3500,.4),t,.2)
for i,t in enumerate((w('s1',5),w('s1',6),w('s1',8))): click(t,.35); put(sfx,pop(560+80*i),t,.4)
x=w('p2',10); d=.62; i=0
while x<L['p2']['end']+.4: put(sfx,whoosh(d*.8,500,4000,.5),x,.2,(-1)**i*.5); put(sfx,tick(),x+d*.8,.5,(-1)**(i+1)*.5); x+=d; d=max(.24,d*.85); i+=1
for t in(at('s2')+.2,w('s2',2)-.1,w('s2',4)+.1): put(sfx,pop(600),t,.35)
click(w('s2',11)-.1); t=w('s2',13)+.2; put(sfx,tick(),t,1.); put(sfx,hit(),t,.5); put(sfx,pop(260),t,.45)
for i in range(28): put(sfx,tick(),at('p3')+i*.115,.13,rng.uniform(-.3,.3))
for i,m in enumerate((76,83,88)): put(sfx,pluck(m,1.2),w('s3',8)+.05+i*.1,.34)
put(sfx,pop(300),w('p4',4),.4)
for i,t in enumerate((w('s4',3),w('s4',6),w('s4',9))): put(sfx,pop(520+90*i),t,.4); put(sfx,pluck((79,83,88)[i],.8),t,.2)
for i in range(26): put(sfx,tick(),at('p5')+.3+3.2*(i/26)**.7,.2,.4)
t=w('s5',4)+.15; put(sfx,tick(),t-.04,.9); put(sfx,tick(),t+.02,.9); put(sfx,whoosh(.45,400,6000,.5),w('s5',6)-.15,.35); bell(w('s5',6)+.4,(84,88))
for i in range(9): put(sfx,pop(300+35*i),at('p6')-.05+i*.2,.36,(-1)**i*.3)
x=TT(1.1); put(sfx,np.sin(2*np.pi*(520*x-150*x*x))*np.sin(np.pi*x/1.1)**2,w('s6',8)-.1,.18)
for i in range(4): put(sfx,pop(260),at('p7')+.3+i*.5,.25)
click(w('s7',7)-.35); put(sfx,whoosh(.5,300,5000,.5),w('s7',8)-.35,.35)
for i in range(4): put(sfx,pop(520+80*i),w('s7',8)+.45+i*.13,.4,(-1)**i*.4)
for i in range(29): put(sfx,tick(),w('m1',4)-.3+i/28*1.05,.16,rng.uniform(-.3,.3))
click(at('m2')+.1); 
for i,t in enumerate((at('m3')-.2,at('m3')+.6,at('m3')+1.25)): put(sfx,whoosh(.45,300,5500,.4),t,.3,(-1)**i*.4); put(sfx,pluck((76,79,83)[i],1.),t+.1,.2)
put(sfx,pop(780),at('e2'),.5)
ir=rng.standard_normal((int(1.8*SR),2))*np.exp(-np.arange(int(1.8*SR))/SR/.4)[:,None]; ir=filt(ir,[250,5200],'band'); ir/=np.sqrt((ir**2).sum(0)); rev=lambda x,g:x+g*np.stack([fftconvolve(x[:,c],ir[:,c])[:N] for c in(0,1)],1)
mus=rev(mus,.14); sfx=rev(sfx,.18); v2=rev(np.stack([voc,voc],1),.04)
box=lambda x,d:np.convolve(x,np.ones(int(d*SR))/int(d*SR),'same'); talk=box(np.minimum(1,box(np.abs(voc),.12)/.035),.18)
m=mus/np.abs(mus).max()*.46*(1-.5*talk)[:,None]; f=np.tanh(sfx*1.4)*.36*(1-.3*talk)[:,None]; o=np.tanh((v2*.8+m+f)*1.2); q=int(.7*SR); o[-q:]*=np.linspace(1,0,q)[:,None]; sf.write('mix.wav',o/np.abs(o).max()*.9,SR)
s=talk>.8; R=lambda y:20*np.log10(np.sqrt((y[s]**2).mean())); print('voice %.1f music %.1f effects %.1f'%(R(v2*.8),R(m),R(f)))
