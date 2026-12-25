# Lines up the sentences: when each one starts, and the pause after it.
import json,sys
v=sys.argv[1]; I=json.load(open(f'v2/voice/{v}.json')); gap=dict(dream=.4,gpt=.3,claude=.15,gemini=.35,switch=.5,copy=.3,**{'pass':.35},talk=.45,great=.75,real=.55,dm=2.6); t=.4
for l in I: l['t']=round(t,3); t+=l['dur']+gap[l['name']]
json.dump(dict(voice=v,lines=I,end=round(t,2)),open('v2/timing.json','w')); open('v2/timing.js','w').write('const TM='+json.dumps(dict(lines=I,end=round(t,2)))+';'); print(round(t,2),[(l['name'],l['t']) for l in I])
