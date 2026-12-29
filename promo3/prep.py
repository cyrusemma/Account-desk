# When each word is spoken (by its length), so the words on screen follow the voice.
import json
v=json.load(open('voice/v.json')); at=dict(hook=.35,ask=3.95,reply=7.75,you=13.15,away=17.1,all=21.55,end=24.7); o={}
for n,t in at.items():
    ws=v[n]['text'].split(); L=[len(w)+1.5+(3 if w[-1] in ',.?' else 0) for w in ws]; s=sum(L)-(3 if ws[-1][-1] in ',.?' else 0); c=0; r=[]
    for w,l in zip(ws,L): r.append([w,round(t+.05+c/s*v[n]['dur'],3)]); c+=l
    o[n]=dict(at=t,end=t+v[n]['dur'],words=r)
open('lines.js','w').write('window.LINES='+json.dumps(o)); json.dump(dict(at=at,total=29.2),open('tl.json','w')); print({n:round(x['end'],2) for n,x in o.items()})
