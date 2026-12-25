// The app's own Dust effect (fx.js), one picture per frame: the page of `from` blows away.
const {chromium}=require('playwright'),fs=require('fs'),{execSync}=require('child_process'),N=54;
const one=async(b,name,from,right,color)=>{const X=524,Y=80,W=right-X,H=2000-Y;execSync(`convert ${from} -crop ${W}x${H}+${X}+${Y} +repage /tmp/${name}.png`);fs.mkdirSync('seq',{recursive:true});
const p=await b.newPage({viewport:{width:W/2,height:H/2}});await p.setContent('<style>body{margin:0;background:transparent}canvas,img{position:absolute;inset:0;width:100%;height:100%}[hidden]{display:none}</style><canvas id=c></canvas><img id=i hidden>');
await p.evaluate(async([js,img,color])=>{let go;const q=[];window.desk={onSwoosh:f=>go=f,fx(){}};performance.now=()=>0;window.requestAnimationFrame=f=>q.push(f);(0,eval)('(()=>{'+js.replace('preserveDrawingBuffer: false','preserveDrawingBuffer: true')+'})()');window.devicePixelRatio=1.5;await go({img,color,how:'dust'});q.shift()();q.shift()();window.at=t=>{const f=q.shift();f&&f(t)}},[fs.readFileSync('/home/user/account-desk/fx.js','utf8'),'data:image/png;base64,'+fs.readFileSync(`/tmp/${name}.png`).toString('base64'),color]);
for(let i=0;i<N;i++){const d=await p.evaluate(k=>{at(k*1000);return document.getElementById('c').toDataURL('image/webp',.92).split(',')[1]},i/N);fs.writeFileSync(`seq/${name}-${i}.webp`,Buffer.from(d,'base64'))}console.log(name,W,H)};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await one(b,'d1','app-a3.png',1960,'#ffb300');await one(b,'d2','app-a1.png',1960,'#3ea6f5');await one(b,'d3','pasted.png',+process.argv[2],'#a874ff');
const p=await b.newPage({viewport:{width:440,height:250},deviceScaleFactor:2});await p.goto('file://'+__dirname+'/art.html');for(let i=0;i<150;i++){await p.evaluate(t=>at(t),4+i/30);await p.screenshot({path:`seq/art-${i}.webp`.replace('webp','jpg'),type:'jpeg',quality:95})}
await b.close()})()
