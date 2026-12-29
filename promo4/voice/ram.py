# The word is "ram", not three letters. Same length as before, so no other line moves.
import json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('/home/user/dl/kokoro/m.onnx','/home/user/dl/kokoro/v.bin'); d=json.load(open('v.json'))['s6']; n=int(d['dur']*24000)
for sp in(1.07,1.03,1.0,.97,.94):
    a,sr=k.create(d['text'].replace('RAM','ram'),voice='af_heart',speed=sp,lang='en-us')
    if len(a)>n: break
    best=a
sf.write('s6.wav',np.pad(best,(0,n-len(best))),sr); print(d['dur'],len(best)/sr)
