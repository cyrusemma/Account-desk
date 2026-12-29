// node render.js tall|wide stills t t   |   node render.js tall|wide video part parts
const {chromium}=require('playwright'),fs=require('fs');const [kind,mode,...ts]=process.argv.slice(2),wide=kind==='wide',sz=wide?{width:1920,height:1080}:{width:1080,height:1920},FPS=30;
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']}),TOTAL=JSON.parse(fs.readFileSync('tl.json')).total;
const p=await b.newPage({viewport:sz});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('file://'+__dirname+'/ad.html'+(wide?'?wide':''));await p.evaluate(()=>ready);const dir=`f-${kind}-${mode}`;fs.mkdirSync(dir,{recursive:true});
const n=Math.round(TOTAL*FPS),jobs=mode==='video'?Array.from({length:n},(_,i)=>i).filter(i=>i>=n*ts[0]/ts[1]&&i<n*(+ts[0]+1)/ts[1]).map(i=>[i/FPS,`${dir}/${String(i).padStart(4,'0')}.jpg`]):ts.map(t=>[+t,`${dir}/${t.padStart(6,'0')}.jpg`]);
for(const [t,f] of jobs){await p.evaluate(async t=>{renderAt(t);await Promise.all([...document.images].filter(i=>!i.complete).map(i=>i.decode().catch(()=>{})))},t);await p.screenshot({path:f,type:'jpeg',quality:mode==='video'?95:80})}await b.close()})();
