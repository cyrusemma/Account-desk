# Finds when each word is spoken, for the captions, and shows what a speech recogniser hears.
import sys, json, glob, re, difflib, numpy as np, soundfile as sf, sherpa_onnx
D=glob.glob('/home/user/dl/asr/*')[0]+'/'
r=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=D+'encoder-epoch-30-avg-1.int8.onnx',decoder=D+'decoder-epoch-30-avg-1.onnx',joiner=D+'joiner-epoch-30-avg-1.int8.onnx',tokens=D+'tokens.txt',num_threads=4)
v=sys.argv[1]; I=json.load(open(v+'.json')); n=lambda w:re.sub(r'[^a-z]','',w.lower())
for l in I:
    a,sr=sf.read(f"{v}-{l['name']}.wav",dtype='float32'); pad=int(.3*sr); a=np.concatenate([np.zeros(pad,'float32'),a,np.zeros(pad,'float32')]); s=r.create_stream(); s.accept_waveform(sr,a); r.decode_stream(s); H=[]
    for tk,t in zip(s.result.tokens,s.result.timestamps):
        if tk[0] in ' ▁' or not H: H.append([tk.strip(' ▁'),max(0,t-.3)])
        else: H[-1][0]+=tk
    W=l['text'].split(); T=[None]*len(W); m=difflib.SequenceMatcher(None,[n(w) for w in W],[n(h[0]) for h in H])
    for b in m.get_matching_blocks():
        for i in range(b.size): T[b.a+i]=H[b.b+i][1]
    if T[0] is None: T[0]=0.
    known=[i for i,t in enumerate(T) if t is not None]+[len(W)]; T.append(l['dur'])
    for a0,b0 in zip(known,known[1:]):
        for i in range(a0+1,b0): T[i]=T[a0]+(T[b0]-T[a0])*(i-a0)/(b0-a0)
    l['words']=[[w,round(float(t),2)] for w,t in zip(W,T)]; print(l['name'],'|',' '.join(h[0] for h in H).lower(),'|',[w[1] for w in l['words']])
json.dump(I,open(v+'.json','w'))
