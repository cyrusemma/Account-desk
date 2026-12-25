// One frozen moment of the app's own Dust effect, laid over the next account.
const {chromium}=require('playwright'),fs=require('fs'),{execSync}=require('child_process');
(async()=>{const X=524,Y=80,W=1960-X,H=2000-Y;execSync(`convert app-a3.png -crop ${W}x${H}+${X}+${Y} +repage pg.png`);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:W/2,height:H/2},deviceScaleFactor:2});
await p.setContent('<style>body{margin:0;background:transparent}canvas,img{position:absolute;inset:0;width:100%;height:100%}[hidden]{display:none}</style><canvas id=c></canvas><img id=i hidden>');
await p.evaluate(async([js,img])=>{let go,n=0;window.desk={onSwoosh:f=>go=f,fx(){}};const raf=requestAnimationFrame.bind(window);performance.now=()=>0;window.requestAnimationFrame=f=>raf(()=>{if(n++<3)f(380)});(0,eval)('(()=>{'+js.replace('preserveDrawingBuffer: false','preserveDrawingBuffer: true')+'})()');await go({img,color:'#ffb300',how:'dust'});await new Promise(r=>setTimeout(r,1500))},[fs.readFileSync('/home/user/account-desk/fx.js','utf8'),'data:image/png;base64,'+fs.readFileSync('pg.png').toString('base64')]);
await p.screenshot({path:'d.png',omitBackground:true});await b.close();execSync(`convert app-a1.png d.png -geometry +${X}+${Y} -composite dust.png && rm d.png pg.png`)})()
