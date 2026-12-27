# When every line is spoken and where each shot starts. Everything else reads this.
import json
I=json.load(open('/home/user/account-desk-promo2/voice/af_heart.json')); by={l['name']:l for l in I}
GAP=dict(hook=.3,count=.35,where=.25,out=.45,stop=.75,one=.95,meet=.4,switch=.75,live=.45,clip=.55,ask=.75,look=2.1,sleep=.75,free=.35); t=.55; T={}
for n,g in GAP.items(): T[n]=round(t,3); t+=by[n]['dur']+g
END=round(t,3)
w=lambda n,i:T[n]+by[n]['words'][i][1]; done=lambda n:T[n]+by[n]['dur']
FPS=24
SH=dict(storm=0,close=T['where']-.12,freeze=T['stop']-.3,stop=T['stop']+.05,suck=w('one',7)-.05,wide=done('one')+.55,morning=T['sleep']-.35)
def total(kind): return END+by[kind]['dur']+2.4
if __name__=='__main__': print(T,END,{k:round(v,2) for k,v in SH.items()},[total(k) for k in('youtube','short','instagram')])
