# The story, line by line. The three endings are for YouTube, the Short and Instagram.
import json, soundfile as sf
from kokoro_onnx import Kokoro
L=[("hook","It's 2 a.m., and your tabs are winning.",1.0),
("count","Forty-three tabs. Four A.I. accounts.",1.04),
("where","The answer you need is in one of them. You just don't know which.",1.04),
("out","And now you're signed out. Again.",1.0),
("stop","Stop.",.92),
("one","What if all of this, was just one window?",.96),
("meet","This is Account Desk. Every Claude, ChatGPT and Gemini account you have. Signed in, side by side.",1.04),
("switch","One click, and you're in another account.",1.05),
("live","This one is still writing. That one is ready. You can see it, without opening either.",1.04),
("clip","Copy an answer from ChatGPT, and hand it to Claude. It's like your AIs finally talk to each other.",1.06),
("ask","Or just ask, right from the dashboard. It types your question in. You press Enter.",1.05),
("look","And it can look however you want.",1.03),
("sleep","So close the forty-three tabs, and go to sleep.",.97),
("free","Account Desk. It's free, and it runs on Windows.",1.0),
("youtube","The link is in the description.",1.0),("short","The link is on my channel.",1.0),("instagram","DM me, and I'll send you the link.",1.0)]
k=Kokoro('/home/user/dl/kokoro/m.onnx','/home/user/dl/kokoro/v.bin'); v='af_heart'; info=[]
for n,s,sp in L:
    a,sr=k.create(s,voice=v,speed=sp,lang='en-us'); info.append(dict(name=n,text=s,dur=len(a)/sr)); sf.write(f'{v}-{n}.wav',a,sr)
json.dump(info,open(f'{v}.json','w')); print(sum(i['dur'] for i in info))
