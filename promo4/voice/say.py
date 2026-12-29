import json, soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('/home/user/dl/kokoro/m.onnx','/home/user/dl/kokoro/v.bin'); L=json.load(open('lines.json')); o={}
for n,s in L.items():
    a,sr=k.create(s.replace('ChatGPT','Chat G P T'),voice='af_heart',speed=1.07,lang='en-us'); sf.write(n+'.wav',a,sr); o[n]=dict(text=s,dur=len(a)/sr)
json.dump(o,open('v.json','w')); print({n:round(x['dur'],2) for n,x in o.items()})
