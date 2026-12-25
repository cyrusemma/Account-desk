// Runs the real app against a small fake website, so no real account is touched.
// Needs: npm install, then npm i --no-save playwright, then npm test
const assert=require('assert');
const {_electron}=require('playwright'),http=require('http'),fs=require('fs');const path=require('path'),os=require('os');const ROOT=path.join(__dirname,'..');const S=fs.mkdtempSync(path.join(os.tmpdir(),'desk-'))+path.sep;
const {fanSpots,cleanSite,cleanLast,belongs,cleanBrief}=require('../lib.js');
for(const [u,x] of [['https://claude.ai/chat/1',1],['https://claude.ai.evil.com/',0],['https://evilclaude.ai/',0],['http://claude.ai/',0],['https://claude.ai@evil.com/',0],['javascript:1',0]])if(belongs(u,'claude')!=!!x)throw Error('belongs is wrong for '+u);
assert.equal(belongs('https://chatgpt.com/c/1','chatgpt'),true);assert.equal(belongs('https://chatgpt.com/c/1','claude'),false);assert.equal(belongs('https://claude.ai/chat/1','chatgpt'),false);
assert.deepEqual(cleanBrief({items:['/c/67aaaaaa-1','/g/g-p-abc-trip/c/67bbbbbb','/g/g-p-abc-trip/project','/codex/tasks/task_e_123','/settings'].map(p=>({title:'x',url:'https://chatgpt.com'+p}))},'chatgpt').items.map(i=>i.kind),['chat','chat','project','code']);
for(const [t,x] of [['notion.so','https://notion.so/'],['https://www.kimi.com/chat','https://www.kimi.com/chat'],['http://a.com',''],['javascript:1',''],['localhost',''],['file:///etc/passwd',''],['https://me@a.com',''],['192.168.1.1',''],['',''],['a.com:81','']])assert.equal(cleanSite(t),x,t);
assert.equal(belongs('https://app.notion.so/x','other','https://www.notion.so/'),true);assert.equal(belongs('https://evilnotion.so/','other','https://notion.so/'),false);assert.equal(belongs('https://x.com/','other',''),false);
assert.deepEqual(cleanBrief({items:['/app/0123456789abcdef','/gem/coding-partner','/app','/settings'].map(p=>({title:'x',url:'https://gemini.google.com'+p}))},'gemini').items.map(i=>i.kind),['chat','project']);
assert.equal(cleanLast({title:'Trip plan - Claude',url:'https://claude.ai/chat/12345678',at:1},'claude').title,'Trip plan');assert.equal(cleanLast({title:'New chat',url:'https://claude.ai/chat/12345678'},'claude'),null);assert.equal(cleanLast({title:'Trip',url:'https://evil.com/chat/12345678'},'claude'),null);
// Tucked-away bubbles must never overlap or leave their view, however many accounts there are.
for(let n=1;n<=12;n++)for(let c=0;c<=n;c++)for(const [w,h] of [[720,440],[1280,780]]){const f=fanSpots(Array.from({length:n},(_,i)=>i<c?'claude':['chatgpt','gemini','other'][i%3]),w,h);assert.equal(f.spots.length,n+3);assert.ok(f.width<=w&&f.height<=h);
f.spots.forEach((p,i)=>{assert.ok(p.x-p.d/2>=0&&p.y-p.d/2>=0&&p.x+p.d/2<=f.width&&p.y+p.d/2<=f.height,`bubble ${i} of ${n} is outside`);f.spots.slice(0,i).forEach(o=>assert.ok(Math.hypot(p.x-o.x,p.y-o.y)>=(p.d+o.d)/2,`bubbles touch with ${c} and ${n-c}`))})}
const GPT=http.createServer((q,r)=>{if(q.url==='/api/auth/session'){r.setHeader('content-type','application/json');return r.end(JSON.stringify({user:{name:'Person Three',email:'three@example.com'},accessToken:'SECRET-TOKEN'}))}
if(q.url==='/mark.svg'){r.setHeader('content-type','image/svg+xml');return r.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>')}
r.setHeader('content-type','text/html');r.end('<link rel="icon" href="/mark.svg"><p id=w>gpt</p><nav><a href="/c/12345678">Trip ideas</a></nav>')}).listen(8124);
const GEM=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end('<title>Google Gemini</title><p id=w>gem</p><a aria-label="Google Account: Person Four  \n(four@example.com)" href="#">x</a><bard-sidenav><a href="/app/0123456789abcdef">Recipe ideas</a></bard-sidenav>')}).listen(8125);
const OTH=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end('<title>My board</title><p id=w>other</p>')}).listen(8126);
const srv=http.createServer((q,r)=>{const c=q.headers.cookie||'';if(q.url.startsWith('/api/')){const w=c.match(/who=(\w+)/);if(!w||q.url!=='/api/bootstrap'){r.statusCode=403;return r.end('{}')}r.setHeader('content-type','application/json');return r.end(JSON.stringify({account:{email_address:w[1]+'@example.com',full_name:w[1]=='one'?'Person One':''}}))}const m=q.url.match(/login=(\w+)/);const who=m?m[1]:c.replace('who=','');if(m)r.setHeader('set-cookie','who='+m[1]+'; Max-Age=99999');r.setHeader('content-type','text/html');r.end('<title>x</title><body style="font:30px sans-serif;padding:60px"><p id=w>cookie:['+c+']</p>test page, not Claude<nav>'+(who?'<a href="/chat/aaaaaaaa">Plan for '+who+'</a> <a href="/chat/aaaaaaaa">twice</a> <a href="/code/session_123456">Fix &lt;b&gt;bug</a> <a href="https://evil.com/chat/cccccccc">bad</a> <a href="/settings">no</a>':'')+'</nav><script>document.title=typeof window.desk+typeof require</script>')}).listen(8123,async()=>{
fs.rmSync(S+'ud',{recursive:true,force:true,maxRetries:10,retryDelay:300});
const start=()=>_electron.launch({executablePath:require('electron'),args:['--no-sandbox','--user-data-dir='+S+'ud',ROOT],env:{...process.env,DESK_HOME:'http://localhost:8123/',DESK_HOME_CHATGPT:'http://localhost:8124/',DESK_HOME_GEMINI:'http://localhost:8125/app',DESK_HOME_OTHER:'http://localhost:8126/'}});
const find=async(a,f)=>{for(let i=0;i<50;i++){for(const w of a.windows())if(f(w.url()))return w;await new Promise(r=>setTimeout(r,100))}throw Error('nowin '+a.windows().map(w=>w.url()))};
const views=a=>a.evaluate(({webContents})=>Promise.all(webContents.getAllWebContents().filter(w=>w.getURL().startsWith('http')).map(async w=>[await w.executeJavaScript('document.getElementById("w").textContent+document.title')])));
let a=await start();let u=await find(a,x=>x.includes('ui.html'));const W=t=>u.waitForTimeout(t);
u.on('pageerror',e=>{throw e});await W(800);
const link=async l=>{await u.click('#open');await u.fill('#u',l);await u.click('#l .pri');await W(500)};
await link('https://evil.com/');assert.equal(await u.innerText('#lerr'),'That is not a claude.ai link, and this is a Claude account.');await u.click('#l .x');

const list=async(t,...want)=>{const got=await u.evaluate(()=>s.accounts.map(a=>a.label+' / '+where(a)));assert.deepEqual(got,want,t);console.log('ok  ',t)};
await W(1300);await list('first run:','My account / Not signed in yet');
await link('http://localhost:8123/?login=one');await W(1700);await list('signed in:','Person One / one@example.com');
await u.click('#add');await u.click('[data-s=claude]');await W(1800);await list('added:','Person One / one@example.com','New account / Not signed in yet');
await link('http://localhost:8123/?login=two');await W(1700);await list('second signed in:','Person One / one@example.com','two@example.com / two@example.com');
await u.click('#edit');await u.fill('#n','Herbert');await u.click('#f .pri');await W(200);await list('renamed:','Person One / one@example.com','Herbert / two@example.com');

await u.click('#edit');await u.fill('#b','AB');await u.click('#sw [aria-label=Mint]');await u.click('#pt [data-p=waves]');await u.click('#f .pri');await W(200);
await u.locator('#list button').nth(0).click();await W(300);await u.click('#edit');await u.setInputFiles('#file',path.join(__dirname,'photo.png'));await W(500);await u.click('#f .pri');await W(300);await u.mouse.move(600,400);
await u.click('#edit');await u.click('#sw [aria-label=Rose]');await u.click('#f .x');assert.equal(await u.evaluate(()=>[document.body.style.getPropertyValue('--c'),document.getElementById('pat').dataset.p].join()),'#ffd23f,photo');
await u.locator('#list button').nth(1).click();await W(200);
await W(3700);await u.click('#dbtn');await W(500);const cards=await u.locator('.card').allInnerTexts();assert.equal(cards.length,2);
assert.match(cards[0],/Person One[\s\S]*Fix <b>bug[\s\S]*Plan for one/);assert.match(cards[1],/Herbert[\s\S]*Plan for two/);assert.doesNotMatch(cards.join(),/bad|twice|Plan for one[\s\S]*Plan for one/);
await u.locator('.card').nth(1).getByText('Plan for two').click();await W(400);assert.equal(await u.innerText('#name'),'Herbert');assert.equal(await u.isVisible('#dash'),false);
assert.ok(a.windows().some(w=>w.url().endsWith('/chat/aaaaaaaa')));assert.match(await u.locator('#list button').nth(1).innerText(),/Plan for two/);console.log('ok   dashboard shows a brief for each account');
await u.click('#lk');for(const n of [1,2,3]){await u.locator('#th button').nth(n).click();await W(150);assert.equal(await u.evaluate(()=>document.body.dataset.theme),['bold','glass','night','retro'][n])}
await u.locator('#th button').nth(0).click();await W(150);await u.uncheck('#bu');await W(150);assert.equal(await u.locator('#walk').isHidden(),true);await u.check('#bu');await u.uncheck('#mo');await W(150);assert.equal(await u.evaluate(()=>document.body.classList.contains('motion')),false);await u.check('#mo');
assert.equal(await u.isVisible('#set'),true);await u.click('#tone');await u.evaluate(()=>desk.look({tint:'#000000'}));await W(150);const dark=await u.evaluate(()=>s.look.tint);assert.notEqual(dark,'#000000');assert.equal(await u.evaluate(()=>document.body.style.getPropertyValue('--c')),dark);await u.click('#tacc');
// A thin sidebar must never let words run into each other, and never show Windows' wide scroll bar.
for(const w of [264,230,200]){await u.evaluate(w=>desk.width(w,true),w);await W(200);assert.equal(await u.evaluate(()=>document.querySelector('aside').offsetWidth),w);
assert.deepEqual(await u.evaluate(()=>[...document.querySelectorAll('.bar button')].filter(b=>{const r=b.getBoundingClientRect();return [...b.querySelectorAll('span')].some(e=>{const c=e.getBoundingClientRect();return c.width>1&&(c.left<r.left||c.right>r.right)})}).map(b=>b.id)),[],'words spill at '+w);assert.ok(await u.evaluate(()=>{const e=document.getElementById('scroll');return e.offsetWidth-e.clientWidth})<=6)}
await u.evaluate(()=>desk.width(264,true));
// A white logo gets a dark tile, a coloured one does not. Clear glass picks white text for a dark picture.
const tile=c=>u.evaluate(async c=>(await judge('data:image/svg+xml;base64,'+btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><circle cx="4" cy="4" r="3" fill="${c}"/></svg>`))).pale,c);assert.deepEqual([await tile('#fff'),await tile('#d97757'),await tile('#000')],[true,false,false]);
await u.locator('#th button').nth(1).click();await u.click('#clear');await W(200);const flat=c=>u.evaluate(async c=>{const k=document.createElement('canvas');k.width=k.height=8;const x=k.getContext('2d');x.fillStyle=c;x.fillRect(0,0,8,8);tone(k.toDataURL());await new Promise(r=>setTimeout(r,200));return document.body.className.includes('dim')},c);assert.deepEqual([await flat('#111'),await flat('#eee')],[true,false]);
await u.click('#frost');await W(150);assert.equal(await u.evaluate(()=>document.body.classList.contains('clear')),false);await u.locator('#th button').nth(0).click();await W(150);
await u.locator('[data-side=icons]').click();await W(200);assert.equal(await u.evaluate(()=>document.querySelector('aside').offsetWidth),64);await u.locator('[data-side=wide]').click();await u.click('#ck');await W(200);assert.match(await u.innerText('#chk'),/installed app/);await u.evaluate(()=>desk.side('icons'));await W(150);assert.equal(await u.isVisible('#set h1'),true);assert.equal(await u.locator('#al .t').first().isVisible(),true);await u.evaluate(()=>desk.side('wide'));await W(150);
await u.locator('#al button').nth(1).click();await W(300);assert.equal(await u.isVisible('#f'),true);await u.click('#f .x');assert.equal(await u.isVisible('#set'),false);
await u.hover('#start');await W(700);assert.match(await u.innerText('#help'),/start page/);await u.mouse.move(600,300);console.log('ok   settings and themes');
const px=()=>a.evaluate(({BaseWindow})=>BaseWindow.getAllWindows()[0].contentView.children.slice(1).filter(v=>v.getVisible()).map(v=>v.getBounds().x));
for(const how of ['dust','pixels','fade','glide','none']){await u.evaluate(h=>desk.look({swoosh:h}),how);for(const n of [0,1]){await u.locator('#list button').nth(n).click();await W(1500);assert.deepEqual(await px(),[264],how);assert.equal(await u.innerText('#name'),['Person One','Herbert'][n])}}
await u.evaluate(()=>desk.look({swoosh:'dust'}));for(const n of [0,1,0,1,0,1]){await u.locator('#list button').nth(n).click();await W(120)}await W(2000);assert.deepEqual(await px(),[264]);console.log('ok   every way of switching ends on the right page, even in a hurry');
const names=()=>u.locator('#list b').allTextContents(),side=()=>u.evaluate(()=>document.querySelector('aside').offsetWidth);
await u.locator('#list li').nth(1).dragTo(u.locator('#list li').nth(0),{targetPosition:{x:60,y:5}});await W(300);assert.deepEqual(await names(),['Herbert','Person One']);
await u.locator('#list button').nth(0).focus();await u.keyboard.press('Alt+ArrowDown');await W(300);assert.deepEqual(await names(),['Person One','Herbert']);console.log('ok   accounts can be rearranged');
const pull=async x=>{const w=await side();await u.mouse.move(w-3,300);await u.mouse.down();await u.mouse.move(w+(x-w)/2,300);await u.mouse.move(x,300);await u.mouse.up();await W(300)};
await pull(350);assert.equal(await side(),350);await pull(70);assert.equal(await side(),64);await pull(300);assert.equal(await side(),300);
await u.locator('#grip').dblclick();await W(200);assert.equal(await side(),64);await u.click('#wide');await W(200);assert.equal(await side(),300);console.log('ok   sidebar can be pulled');
await u.click('#add');await u.click('[data-s=chatgpt]');await W(4600);assert.deepEqual((await names()),['Person One','Herbert','Person Three']);
assert.equal(await u.locator('#list li:has(button)').nth(2).locator('img.m').count(),1);assert.equal(await u.locator('#list li:has(button)').nth(0).locator('img.m').count(),0);
assert.deepEqual(await u.locator('#list .sec').allInnerTexts(),['Claude','ChatGPT']);
await u.click('#add');await u.click('[data-s=claude]');await W(500);assert.deepEqual(await names(),['Person One','Herbert','New account','Person Three']);await u.locator('#list button').nth(2).focus();await u.keyboard.press('Alt+ArrowDown');await W(200);assert.deepEqual(await names(),['Person One','Herbert','New account','Person Three']);
await a.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})});await u.click('#edit');await u.click('#del');await W(500);await u.locator('#list button').nth(2).click();await W(300);
await link('https://claude.ai/chat/12345678');assert.match(await u.innerText('#lerr'),/not a chatgpt.com link/);await u.click('#l .x');
await u.click('#dbtn');await W(500);assert.match(await u.locator('.card').nth(2).innerText(),/ChatGPT, three@example.com[\s\S]*Trip ideas/);
assert.doesNotMatch(fs.readFileSync(S+'ud/accounts.json','utf8'),/SECRET/);await a.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})});await u.click('#dbtn');await W(400);await u.click('#edit');await u.click('#del');await W(500);
await u.locator('#list button').nth(1).click();await W(300);console.log('ok   ChatGPT accounts work beside Claude');
await u.click('#add');await u.fill('#site','not a site');await u.click('#s .pri');await W(200);assert.match(await u.innerText('#serr'),/website address/);await u.fill('#site','example.com');await u.click('#s .pri');await W(300);
await u.click('#add');await u.click('[data-s=gemini]');await W(4300);assert.deepEqual(await u.locator('#list .sec').allInnerTexts(),['Claude','Gemini','Other websites']);assert.deepEqual(await names(),['Person One','Herbert','Person Four','example.com']);
await u.click('#dbtn');await W(500);assert.match(await u.locator('.card').nth(2).innerText(),/Gemini, four@example.com[\s\S]*Recipe ideas/);assert.match(await u.locator('.card').nth(3).innerText(),/Last open[\s\S]*My board/);await u.click('#dbtn');
await a.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})});for(const n of [3,2]){await u.locator('#list button').nth(n).click();await W(300);await u.click('#edit');await u.click('#del');await W(400)}
await u.locator('#list button').nth(1).click();await W(300);console.log('ok   Gemini and other websites work too');
// Copy in one account, keep it, and paste it with another clip into the other account.
const inPage=(js)=>a.evaluate(({BaseWindow},js)=>BaseWindow.getAllWindows()[0].contentView.children.slice(1).find(v=>v.getVisible()&&v.webContents.getURL().startsWith('http')).webContents.executeJavaScript(js),js);
const press=k=>a.evaluate(({BaseWindow},k)=>{const w=BaseWindow.getAllWindows()[0].contentView.children.slice(1).find(v=>v.getVisible()&&v.webContents.getURL().startsWith('http')).webContents;w.focus();for(const type of ['keyDown','keyUp'])w.sendInputEvent({type,keyCode:k,modifiers:['control']})},k);
const copy=async text=>{await a.evaluate(({clipboard},t)=>clipboard.writeText(t),text);await press('C');await W(900)};
const note=await find(a,x=>x.includes('note.html'));
await u.locator('#list button').nth(0).click();await W(1300);await copy('First idea');assert.match(await note.innerText('#n'),/Copied from Person One[\s\S]*First idea/);assert.equal(await u.evaluate(()=>s.clips.length),0);await note.click('#k');await W(200);assert.equal(await u.evaluate(()=>s.clips.length),1);
await u.evaluate(()=>desk.look({clips:'auto'}));await copy('Second idea');assert.equal(await u.evaluate(()=>s.clips.length),2);await u.evaluate(()=>desk.look({clips:'off'}));await copy('Not this');assert.equal(await u.evaluate(()=>s.clips.length),2);await u.evaluate(()=>desk.look({clips:'ask'}));
await u.locator('#list button').nth(1).click();await W(1300);await u.click('#cb');await W(300);const cl=u.locator('#cl li');assert.equal(await cl.count(),2);assert.match(await cl.nth(1).innerText(),/Person One[\s\S]*First idea/);
await inPage("document.body.insertAdjacentHTML('beforeend','<textarea id=box style=\"width:300px;height:90px\"></textarea>');0");await cl.nth(1).locator('.tx').click();await cl.nth(0).locator('.tx').click();assert.equal(await u.innerText('#cp'),'Paste 2 clips into Herbert');await u.click('#cp');await W(500);
assert.equal(await inPage("document.getElementById('box').value"),'First idea\n\nSecond idea');await cl.nth(0).getByText('Delete').click();await W(200);assert.equal(await cl.count(),1);await u.click('#cz');await u.click('#cz');await W(200);assert.equal(await cl.count(),0);await u.click('#cx');await W(200);console.log('ok   clips are kept only when asked, and paste into another account');
// Tuck the sidebar away. The mouse position is faked, so a real pointer on the test computer cannot interfere.
// Windows can have animations turned off, and then resting must not choose. Check both, whatever this computer uses.
const reduce=v=>a.evaluate(({systemPreferences},v)=>{const was=systemPreferences.getAnimationSettings().prefersReducedMotion;systemPreferences.getAnimationSettings=()=>({prefersReducedMotion:v});return was},v);
console.log('     this computer asks for less motion:',await reduce(false));
const mouseAt=(x,y)=>a.evaluate(({screen,BaseWindow},[x,y])=>{const b=BaseWindow.getAllWindows()[0].getContentBounds();screen.getCursorScreenPoint=()=>({x:b.x+x,y:b.y+y})},[x,y]);
const fan=await find(a,x=>x.includes('fan.html')),isOpen=()=>fan.evaluate(()=>document.body.classList.contains('open')),current=()=>u.innerText('#tn');
await u.click('#tuck');await W(300);assert.deepEqual(await px(),[0]);assert.equal(await u.locator('aside').isHidden(),true);assert.equal(await u.locator('#nest i').count(),2);assert.equal(await isOpen(),false);
await mouseAt(30,20);await u.hover('#nest');await W(900);assert.equal(await isOpen(),true);
const other=(await current())==='Herbert'?'Person One':'Herbert';await fan.evaluate(n=>[...document.querySelectorAll('.b')].find(b=>b.textContent.includes(n)).click(),other);await W(500);assert.equal(await current(),other);assert.equal(await isOpen(),false);
await u.click('#nest');await W(900);assert.equal(await isOpen(),true);
const restOn=async()=>{const p=await fan.evaluate(()=>{const r=document.querySelector('.b[data-id]:not([aria-current]) .f').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});await mouseAt(p[0],p[1]+40);await fan.mouse.move(p[0]+9,p[1]);await fan.mouse.move(...p);await W(1700)};
await restOn();assert.notEqual(await current(),other,'resting on a bubble opens it');assert.equal(await isOpen(),false);
await reduce(true);const still=await current();await mouseAt(30,20);await u.click('#nest');await W(500);await restOn();assert.equal(await current(),still,'with less motion, resting does nothing');await fan.click('.b[data-id]:not([aria-current])');await W(500);assert.notEqual(await current(),still);await u.click('#nest');await W(500);await fan.click('.b[data-id]:not([aria-current])');await W(500);assert.equal(await current(),still);await reduce(false);await mouseAt(30,20);
await u.click('#nest');await W(400);await mouseAt(30,20);await W(200);await mouseAt(900,600);await W(800);assert.equal(await isOpen(),false);
await u.click('#nest');await W(400);await fan.click('[aria-label="Show sidebar"]',{force:true});await W(400);assert.equal(await side(),300);console.log('ok   accounts tuck away and spring out');
await u.click('#slp');await W(200);assert.match(await u.innerText('#msg'),/asleep/);await u.click('#act');await W(300);
await a.close();a=await start();u=await find(a,x=>x.includes('ui.html'));await u.waitForTimeout(1500);assert.equal(await u.evaluate(()=>document.querySelector('aside').offsetWidth),300);await list('restart:','Person One / one@example.com','Herbert / two@example.com');assert.equal(await u.evaluate(()=>[document.body.style.getPropertyValue('--c'),document.getElementById('pat').dataset.p].join()),'#8fe0c0,waves');
for(const n of [0,1]){await u.locator('#list button').nth(n).click();await u.waitForTimeout(400)}assert.deepEqual((await views(a)).flat().sort(),['cookie:[who=one]undefinedundefined','cookie:[who=two]undefinedundefined']);console.log('ok   logins stay separate');
await a.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})});await u.click('#edit');await u.click('#del');await u.waitForTimeout(500);await list('removed:','Person One / one@example.com');
await a.close();
fs.rmSync(S+'ud',{recursive:true,force:true,maxRetries:10,retryDelay:300});fs.mkdirSync(S+'ud/Partitions/acc1',{recursive:true});fs.writeFileSync(S+'ud/accounts.json',JSON.stringify({accounts:['acc1','acc2'].map(id=>({id,name:'Old'})),active:'acc1'}));
a=await start();u=await find(a,x=>x.includes('ui.html'));await u.waitForTimeout(800);await list('from v1:','My account / Not signed in yet');
await a.close();srv.close();console.log('All checks passed');process.exit()});
process.on('unhandledRejection',e=>{console.error(e);process.exit(1)});
