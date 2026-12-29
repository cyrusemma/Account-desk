# Puts the lines one after another and works out when each word is said.
import json
v=json.load(open('voice/v.json')); t=.35; o={}
for n,x in v.items():
    ws=x['text'].split(); L=[len(w)+1.5+(3 if w[-1] in ',.?' else 0) for w in ws]; s=sum(L)-3; c=0; r=[]
    for w,l in zip(ws,L): r.append([w,round(t+.05+c/s*x['dur'],3)]); c+=l
    o[n]=dict(at=round(t,3),end=round(t+x['dur'],3),words=r); t+=x['dur']+{'p':.28,'s':.6,'i':.3,'m':.35,'e':.35}[n[0]]
total=round(o['e2']['end']+2.6,2); open('lines.js','w').write('window.LINES='+json.dumps(o)+';window.TOTAL='+str(total)); json.dump(dict(lines=o,total=total),open('tl.json','w')); print(total,{n:x['at'] for n,x in o.items()})
