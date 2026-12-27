// Real pictures of the real app, with made-up accounts and made-up chats.
const {_electron}=require('playwright'),http=require('http'),{execSync}=require('child_process'),fs=require('fs');
const S='/tmp/claude-0/s/341890383732/scratchpad/',OUT=__dirname+'/';
const src=fs.readFileSync(S+'clips.js','utf8'),st=JSON.parse(eval(src.match(/accounts\.json',("(?:[^"\\]|\\.)*")/)[1]));
const G='data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" rx="4" fill="#3b6ef5"/><text x="10" y="15" font-size="13" font-weight="700" text-anchor="middle" fill="#fff" font-family="sans-serif">G</text></svg>').toString('base64');
st.accounts=[['a1','Work','claude','#ffd23f','dots','Launch email draft'],['a2','Personal','claude','#ff8a75','stripes','Weekly meal plan'],['a3','Study','chatgpt','#7cc6ff','waves','Trip budget'],['a4','Ideas','gemini','#c9a7ff','dots','Video ideas']].map(([id,name,service,color,pattern,note])=>({id,name,service,color,pattern,note,email:name.toLowerCase()+'@example.com'}));
st.icons.gemini=G;st.active='a3';st.look={theme:'bold',motion:true,buddy:true,clips:'ask'};
const chat=(q,a,c)=>`<style>body{height:100vh;font:19px/1.5 Inter,sans-serif;margin:0;color:#1d1b18;background:#fff}main{max-width:620px;margin:0 auto;padding:44px 28px}.q{background:${c};border-radius:18px;padding:14px 20px;margin:0 0 26px auto;width:max-content;max-width:80%}p{margin:0 0 16px}#box{position:absolute;left:28px;right:28px;bottom:26px;height:150px;box-sizing:border-box;border:2px solid #cfc9bf;border-radius:20px;padding:18px 20px;font:inherit;resize:none;outline:none}</style><main><div class=q>${q}</div>${a.map(p=>'<p>'+p+'</p>').join('')}</main><textarea id=box placeholder="Write a message"></textarea>`;
const pages={a1:chat('Help me launch my shop',['Happy to. What do you have so far?'],'#f3ede2'),a3:chat('Give me a tagline for my shop',['Here is one I like:','<b>Small shop. Big Saturday energy.</b>','It is short, warm, and easy to remember.'],'#e9eef5'),a2:chat('Plan my meals',['Sure. Any foods you avoid?'],'#f3ede2'),a4:chat('Ideas for a short video',['Start with the finished product, then show how it is made.'],'#eceafa')};
http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end('<meta charset=utf-8><title>Chat</title>'+chat('Hello',['Hi!'],'#eee'))}).listen(8300,async()=>{
fs.rmSync(S+'um',{recursive:true,force:true});fs.mkdirSync(S+'um');fs.writeFileSync(S+'um/accounts.json',JSON.stringify(st));
const H='http://localhost:8300/',a=await _electron.launch({executablePath:'/home/user/account-desk/node_modules/electron/dist/electron',args:['--no-sandbox','--force-device-scale-factor=2','--user-data-dir='+S+'um','/home/user/account-desk'],env:{...process.env,DESK_HOME:H,DESK_HOME_CHATGPT:H,DESK_HOME_GEMINI:H}});
await new Promise(r=>setTimeout(r,3500));const u=a.windows().find(w=>w.url().includes('ui.html')),w=ms=>u.waitForTimeout(ms);
await a.evaluate(({BaseWindow})=>{const b=BaseWindow.getAllWindows()[0];b.setBounds({x:0,y:0,width:980,height:1000})});
const shot=n=>execSync('import -window root '+OUT+n+'.png');
const js=c=>a.evaluate(({BaseWindow},c)=>BaseWindow.getAllWindows()[0].contentView.children.slice(1).find(v=>v.getVisible()&&v.webContents.getURL().startsWith('http')).webContents.executeJavaScript(c),c);
const go=async id=>{await u.evaluate(i=>desk.go(i),id);await w(1700);await js(`document.body.innerHTML=${JSON.stringify(pages[id])};0`);await w(300)};
for(const id of ['a1','a2','a4','a3']){await go(id);shot('app-'+id)}
const T='Small shop. Big Saturday energy.';
await js("getSelection().selectAllChildren(document.querySelector('b'));0");shot('select');
await a.evaluate(({clipboard,BaseWindow},t)=>{clipboard.writeText(t);const w=BaseWindow.getAllWindows()[0].contentView.children.slice(1).find(v=>v.getVisible()&&v.webContents.getURL().startsWith('http')).webContents;w.focus();for(const type of ['keyDown','keyUp'])w.sendInputEvent({type,keyCode:'C',modifiers:['control']})},T);await w(1000);shot('keep');
await a.windows().find(w=>w.url().includes('note.html')).click('#k');await w(1700);
await u.click('#cb');await go('a1');await w(300);shot('clips');await u.locator('#cl .do button').first().click();await w(700);shot('pasted');await a.evaluate(({BaseWindow})=>BaseWindow.getAllWindows()[0].contentView.children.map(v=>v.getVisible()&&v.webContents.getURL().startsWith('http')&&v.getBounds()).filter(Boolean)).then(b=>console.log('page',JSON.stringify(b)));
console.log(JSON.stringify(await u.evaluate(()=>[...document.querySelectorAll('#list button,#list .sec,#cl li,#cl .do button')].map(e=>{const r=e.getBoundingClientRect();return [e.innerText.slice(0,12),...[r.x,r.y,r.width,r.height].map(v=>Math.round(v*2))]}))));
await go('a4');await u.locator('#cl .do button').first().click();await w(700);shot('gemini');await go('a1');await js("document.getElementById('box').value='Small shop. Big Saturday energy.';0");
await u.click('#cx');
for(const t of ['glass','night','retro']){await u.evaluate(t=>desk.look({theme:t}),t);await w(1800);shot('theme-'+t)}
await a.close();process.exit()});
