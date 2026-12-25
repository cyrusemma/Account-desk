# The voiceover, line by line, so that every picture can be timed to its own sentence.
import sys, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
L=[("dream","Imagine all your AI chats, in one place."),
("gpt","Every ChatGPT account. Even the ones on different emails. All in one section."),
("claude","Your Claude accounts, together."),("gemini","Your Gemini accounts, together."),
("switch","And you just switch. One click, and you're there."),
("copy","Got a great answer in ChatGPT? Copy it, and hand it to Claude."),("pass","Then pass it on to Gemini."),
("talk","It's like your AIs can finally talk to each other. You just carry the message."),
("great","Wouldn't that be great?"),
("real","Well, it's real. It's called Account Desk. It runs on Windows, and it's free."),
("dm","So just DM me, and I'll send you the link.")]
k=Kokoro('/home/user/dl/kokoro/m.onnx','/home/user/dl/kokoro/v.bin')
for v in sys.argv[1:]:
    out=[];t=0;info=[]
    for n,s in L:
        a,sr=k.create(s,voice=v,speed=1.08,lang='en-us'); info.append(dict(name=n,text=s,dur=len(a)/sr)); sf.write(f'{v}-{n}.wav',a,sr); out+=[a,np.zeros(int(.3*sr))]
    sf.write(f'{v}.wav',np.concatenate(out),sr); print(v,round(sum(len(o) for o in out)/sr,1),[round(i['dur'],2) for i in info])
    json.dump(info,open(f'{v}.json','w'))
