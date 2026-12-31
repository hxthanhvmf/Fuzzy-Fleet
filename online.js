/* Hải Chiến Mù © 2026 hxthanh */
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,signInAnonymously} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getDatabase,ref,get,set,onValue,onDisconnect,push,query,limitToLast,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';
const app=initializeApp({apiKey:"AIzaSyC_I2-tY345fHv8e8U8mHjeSdsir-usFHg",authDomain:"fuzzy-fleet.firebaseapp.com",databaseURL:"https://fuzzy-fleet-default-rtdb.asia-southeast1.firebasedatabase.app",projectId:"fuzzy-fleet",storageBucket:"fuzzy-fleet.firebasestorage.app",messagingSenderId:"421812594187",appId:"1:421812594187:web:b89e19f8997e1e2962490e"});
const auth=getAuth(app),db=getDatabase(app),KEY='fuzzy-fleet';
let O=null,uid,shared=false,busy=false;   // O: phòng đang chơi
const at=p=>ref(db,'rooms/'+O.code+(p?'/'+p:''));
const store={get(){try{return JSON.parse(localStorage.getItem(KEY))}catch{return null}},set(v){try{v?localStorage.setItem(KEY,JSON.stringify(v)):localStorage.removeItem(KEY)}catch{}}};
const login=async()=>uid||(uid=(await signInAnonymously(auth)).user.uid);
const sha=async t=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const fleetStr=f=>f.map((p,s)=>P[s].indexOf(p)).join(',');
const fleetOf=str=>str.split(',').map((i,s)=>P[s][+i]);
const list=str=>str?str.split(',').map(Number):[];
const hidden=()=>[0,1,2,3].map(()=>({cells:[-1],lo:0,hi:0}));
const rand=(n,abc)=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>abc[b%abc.length]).join('');

/* ---- giao diện: hồ sơ và phòng chờ ---- */
const ME='fuzzy-fleet-me';
let my={name:'',g:'nam'};try{my={...my,...JSON.parse(localStorage.getItem(ME))}}catch{}
const saveMe=()=>{try{localStorage.setItem(ME,JSON.stringify(my))}catch{}};
const myName=()=>my.name.trim()||(my.g==='nu'?'Bạn nữ':'Bạn nam');
function avatar(g){const e=document.createElement('span');e.className='ava';e.setAttribute('role','img');e.setAttribute('aria-label',g==='nu'?'nữ':'nam');
  e.innerHTML=g==='nu'
  ?'<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#f4a9c4"/><path d="M7 27C6 12 9 5 16 5s10 7 9 22z" fill="#4a2c1d"/><circle cx="16" cy="15" r="6.5" fill="#f6d0b1"/><path d="M9.5 14c4 0 8-2 9-5 1 3 3 4 4 4-1-9-12-9-13 1z" fill="#4a2c1d"/><path d="M8 29c1-9 15-9 16 0z" fill="#b83b6e"/></svg>'
  :'<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#9fcbea"/><circle cx="16" cy="15" r="7" fill="#f2c6a0"/><path d="M9 14c-1-11 15-11 14 0-2-5-10-3-14 0z" fill="#1f2a30"/><path d="M7 29c1-10 17-10 18 0z" fill="#14607a"/></svg>';
  return e}
const BOTS=['Lan','Minh','Trọng','Hương','Tuấn','Mai'].map(n=>({name:n,g:['Lan','Hương','Mai'].includes(n)?'nu':'nam'})).sort(()=>Math.random()-.5).slice(0,2);
let bot=null,tab='friend',lobby={},busyLogin=false;

document.head.insertAdjacentHTML('beforeend',`<style>.ava{display:inline-block;width:24px;height:24px;vertical-align:middle;margin-right:6px}.ava svg{width:100%;height:100%}
#side{max-height:calc(100dvh - 60px);overflow-y:auto}#side>*{flex-shrink:0}@media (orientation:portrait){#side{max-height:none}}
.inp{font:600 15px 'Be Vietnam Pro',system-ui;padding:6px 8px;border:1px solid var(--line);border-radius:4px;background:var(--card);color:var(--fg);min-width:0}
#rooms{display:flex;flex-direction:column;gap:6px;margin:8px 0}#rooms button{display:flex;align-items:center;text-align:left}#rooms small{margin-left:auto;color:var(--mute)}</style>`);
const tabs=document.createElement('div');tabs.className='row';tabs.innerHTML='<button id="tFriend">Phòng chờ</button><button id="tChat">Chat</button><button id="tBot">Đấu Bot</button>';
const box=document.createElement('div');box.innerHTML=`<div class="row" style="margin:8px 0"><input id="nick" class="inp" maxlength="14" placeholder="Nickname của bạn" autocomplete="off" style="flex:1">
<button id="gNam">Nam</button><button id="gNu">Nữ</button></div>
<p id="stats" class="mute" style="margin:0 0 8px"></p>
<div class="row"><button id="quick">Ghép nhanh</button><button id="mk">Tạo phòng</button><button id="hpMode">Phòng: HP riêng</button><button id="back" hidden>Vào lại ván cũ</button></div>
<div id="rooms"></div>
<div class="row"><input id="code" class="inp" maxlength="5" placeholder="Mã phòng" autocapitalize="characters" autocomplete="off" style="width:124px;text-transform:uppercase"><button id="join">Vào phòng</button></div>`;
$('setup').prepend(tabs);$('levels').after(box);
const leave=document.createElement('button');leave.textContent='Rời phòng';leave.hidden=true;$('go').parentNode.appendChild(leave);
leave.onclick=async()=>{store.set(null);try{if(O?.host)await set(ref(db,'lobby/'+O.code),null)}catch{}location.reload()};
$('tFriend').onclick=()=>{tab='friend';draw()};
const chat=document.createElement('div');chat.innerHTML=`<div id="msgs" aria-live="polite"></div><div class="row"><input id="say" class="inp" maxlength="120" placeholder="Nhắn gì đó…" autocomplete="off" style="flex:1"><button id="send">Gửi</button><button id="dare">Thách đấu</button></div>`;
box.after(chat);
document.head.insertAdjacentHTML('beforeend',`<style>#msgs{height:170px;overflow-y:auto;border:1px solid var(--line);border-radius:4px;background:var(--card);padding:6px 8px;margin:8px 0;overflow-wrap:anywhere}#msgs div{margin:3px 0}#msgs b{margin-right:6px}#msgs .ava{width:18px;height:18px}#msgs button{padding:3px 10px;margin-left:6px}</style>`);
let chats=[],seen='',unread=false;
function drawChat(){
  const el=$('msgs'),end=el.scrollHeight-el.scrollTop-el.clientHeight<30;el.textContent=chats.length?'':'Chưa có tin nhắn. Chào mọi người đi!';
  for(const [,m] of chats){const row=document.createElement('div'),who=document.createElement('b');who.textContent=String(m.name).slice(0,14);row.append(avatar(m.g),who);
    if(m.room){row.append('thách đấu!');const b=document.createElement('button'),open=!!lobby[m.room];
      b.textContent=m.uid===uid?(open?'Đang chờ':'Đã đóng'):open?'Nhận':'Đã đóng';b.disabled=!open||m.uid===uid||!!O;b.onclick=()=>joinRoom(m.room);row.append(b)}
    else row.append(String(m.text).slice(0,120));
    el.append(row)}
  if(end)el.scrollTop=el.scrollHeight}
const post_=m=>set(push(ref(db,'chat')),{uid,name:myName(),g:my.g,t:serverTimestamp(),...m}).catch(()=>say('Chưa gửi được. Kiểm tra luật bảo mật mới trên Firebase.'));
async function sendChat(){const text=$('say').value.trim();if(!text)return;try{await login()}catch{return say('Chưa kết nối được.')}$('say').value='';post_({text})}
$('send').onclick=sendChat;$('say').onkeydown=e=>{if(e.key==='Enter')sendChat()};
$('dare').onclick=()=>run(async()=>{await createRoom();await post_({room:O.code})});
$('tChat').onclick=()=>{tab='chat';unread=false;draw();$('msgs').scrollTop=$('msgs').scrollHeight};$('tBot').onclick=()=>{tab='bot';draw()};
$('nick').value=my.name;$('nick').oninput=()=>{my.name=$('nick').value;saveMe()};
$('gNam').onclick=()=>{my.g='nam';saveMe();draw()};$('gNu').onclick=()=>{my.g='nu';saveMe();draw()};
$('hpMode').onclick=()=>{shared=!shared;$('hpMode').textContent='Phòng: HP '+(shared?'chung':'riêng')};
if(store.get()){$('back').hidden=false;$('back').textContent='Vào lại phòng '+store.get().code}

const STATS='fuzzy-fleet-stats';
let st={w:0,d:0,l:0,streak:0,best:0,fast:0};try{st={...st,...JSON.parse(localStorage.getItem(STATS))}}catch{}
function record(){
  if(S.phase!=='over'||S.counted)return;S.counted=true;
  const e=hpOf(S.foe,S.mine),me=hpOf(S.me,S.bot);
  if(!e&&!me){st.d++;st.streak=0}else if(!e){st.w++;st.best=Math.max(st.best,++st.streak);st.fast=st.fast?Math.min(st.fast,S.mine.length):S.mine.length}else{st.l++;st.streak=0}
  try{localStorage.setItem(STATS,JSON.stringify(st))}catch{}}
function drawStats(){
  const n=st.w+st.d+st.l;
  $('stats').textContent=n?`${n} ván · Thắng ${st.w} · Hoà ${st.d} · Thua ${st.l} · Tỉ lệ thắng ${Math.round(100*st.w/n)}% · Chuỗi thắng ${st.streak} (kỷ lục ${st.best})${st.fast?' · Thắng nhanh nhất: '+st.fast+' loạt':''}`:'Chưa có ván nào. Thành tích được lưu trên máy này.'}
function drawRooms(){
  const el=$('rooms');el.textContent='';
  const add=(p,tag,fn)=>{const b=document.createElement('button');b.append(avatar(p.g),String(p.name).slice(0,14));const s=document.createElement('small');s.textContent=tag;b.append(s);b.onclick=fn;el.append(b)};
  for(const [code,p] of Object.entries(lobby))if(p&&p.uid!==uid)add(p,'đang chờ · HP '+(p.per?'riêng':'chung'),()=>joinRoom(code));
  for(const p of BOTS)add(p,'đang chờ · HP riêng',()=>{if(busy||O)return;bot=p;level=1;go0()})}
(async()=>{try{await login();onValue(query(ref(db,'chat'),limitToLast(30)),s=>{chats=Object.entries(s.val()||{}).sort((a,b)=>a[0]<b[0]?-1:1);
  const last=chats.at(-1)?.[0]||'';if(seen&&last!==seen&&tab!=='chat'&&chats.at(-1)[1].uid!==uid){unread=true;play('tap')}seen=last||'-';drawChat();draw();
  for(const [k,m] of chats)if(Date.now()-m.t>864e5)set(ref(db,'chat/'+k),null).catch(()=>{})},()=>{$('msgs').textContent='Chưa đọc được kênh chat.'});
onValue(ref(db,'lobby'),s=>{lobby=s.val()||{};drawRooms();drawChat()},()=>say('Chưa đọc được phòng chờ. Kiểm tra luật bảo mật mới trên Firebase.'))}catch(e){console.error(e)}})();

/* ---- vào phòng ---- */
async function run(fn){if(busy||O)return;busy=true;try{await login();await fn()}catch(e){O=null;say('Không kết nối được: '+(e.code||e.message));console.error(e)}busy=false}
const newSecret=async()=>{const salt=rand(24,'abcdefghijklmnopqrstuvwxyz0123456789'),fleet=fleetStr(S.me);return{salt,fleet,hash:await sha(fleet+salt)}};
async function createRoom(){
  const code=rand(5,'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'),k=await newSecret();O={code};
  await set(at(),{host:uid,per:!shared,commit:{[uid]:k.hash},names:{[uid]:{name:myName(),g:my.g}}});enter({code,fleet:k.fleet,salt:k.salt})}
async function tryJoin(code){
  O={code};let room;try{room=(await get(at())).val()}catch{room=null}
  if(!room||room.host===uid||(room.guest&&room.guest!==uid)){O=null;return false}
  const k=await newSecret();
  try{await set(at('guest'),uid)}catch{O=null;return false}
  await set(at('names/'+uid),{name:myName(),g:my.g});await set(at('commit/'+uid),k.hash);enter({code,fleet:k.fleet,salt:k.salt});return true}
const joinRoom=code=>run(async()=>{if(!await tryJoin(code))say('Phòng đã đủ người hoặc không còn.')});
$('mk').onclick=()=>run(createRoom);
$('join').onclick=()=>{const code=$('code').value.trim().toUpperCase();if(!/^[A-Z0-9]{5}$/.test(code))return say('Mã phòng gồm 5 ký tự.');joinRoom(code)};
$('quick').onclick=()=>run(async()=>{
  for(const [code,p] of Object.entries(lobby))if(p&&p.uid!==uid&&await tryJoin(code))return;
  await createRoom()});
$('back').onclick=()=>run(async()=>{const v=store.get();O={code:v.code};const room=(await get(at())).val();
  if(!room||(room.host!==uid&&room.guest!==uid)){store.set(null);O=null;$('back').hidden=true;return say('Ván cũ không còn.')}enter(v)});

function enter(v){
  store.set(v);O={...v,done:-1,sent:new Set(),deadline:0,turn:0,room:null};
  S.me=fleetOf(v.fleet);S.foe=hidden();S.mine=[];S.bot=[];S.aim.clear();S.marks={};S.phase='setup';
  onValue(at(),s=>{O.room=s.val();sync()},e=>say('Mất quyền đọc phòng: '+e.code));
  onValue(ref(db,'.info/connected'),s=>{if(s.val()){const r=at('online/'+uid);onDisconnect(r).remove().then(()=>set(r,true)).catch(()=>{});O.listed=false;if(O.room)post()}});
  draw()}
function post(){
  const r=O.room;if(!r||r.host!==uid)return;O.host=true;const l=ref(db,'lobby/'+O.code);
  if(r.guest){if(O.listed!=='gone'){O.listed='gone';set(l,null).catch(()=>{})}}
  else if(!O.listed){O.listed=true;onDisconnect(l).remove().then(()=>set(l,{uid,name:r.names?.[uid]?.name||myName(),g:r.names?.[uid]?.g||my.g,per:r.per})).catch(()=>{})}}
function write(path,val){if(O.sent.has(path))return;O.sent.add(path);set(at(path),val).catch(e=>{O.sent.delete(path);say('Gửi không được: '+e.code)})}

/* ---- dựng lại toàn bộ ván từ dữ liệu phòng ---- */
function sync(){
  const r=O.room;if(!r)return say('Phòng không còn.');
  post();const opp=r.host===uid?r.guest:r.host;level=r.per?0:2;
  if(!opp||!r.commit?.[opp]||!r.commit?.[uid]){say('Mã phòng: '+O.code+'. Bạn bè thấy phòng của bạn trong Phòng chờ.');return draw()}
  O.opp=opp;const mine=[],theirs=[],foe=hidden(),theirCells=[];let n=0,cur;
  for(;;n++){
    cur=r.turns?.['t'+(n+1)];const a=cur?.salvo?.[uid],b=cur?.salvo?.[opp];
    if(a===undefined||b===undefined)break;
    theirCells.push(...list(b));
    if(!cur.result?.[uid]){ // tự chấm loạt của đối thủ trên tàu mình
      const q=salvoRec(list(b),S.me),f=new Set(theirCells);
      write(`turns/t${n+1}/result/${uid}`,{h:q.n,per:q.per.join(','),sunk:S.me.map((p,s)=>hits(p,f)?s+':'+P[s].indexOf(p):'').filter(Boolean).join(',')})}
    const res=cur.result?.[opp];if(!res||!cur.result?.[uid])break;
    const q=salvoRec(list(a),[]);q.n=res.h;q.per=list(res.per);mine.push(q);theirs.push(salvoRec(list(b),S.me));
    for(const k of (res.sunk||'').split(',').filter(Boolean)){const [s,i]=k.split(':').map(Number);foe[s]=P[s][i]}
  }
  const first=O.done<0,fresh=!first&&n>O.done,before=[sunkOf(S.foe,S.mine),sunkOf(S.me,S.bot)];
  S.mine=mine;S.bot=theirs;S.foe=foe;O.done=n;
  const e=n?hpOf(foe,mine):14,me=n?hpOf(S.me,theirs):14,over=!e||!me;
  if(fresh){const q=mine[n-1],t=theirs[n-1],w=x=>r.per&&x.n?' ('+which(x)+')':'';
    let msg=`Loạt ${n}: bạn trúng ${q.n}${w(q)}, địch trúng ${t.n}${w(t)}.`;
    const news=(i,f,H)=>sunkOf(f,H).map((p,s)=>p&&!before[i][s]?L[s]:0).filter(Boolean),a=news(0,foe,mine),m=news(1,S.me,theirs);
    if(a.length)msg+=` Bạn đánh chìm tàu ${a.join(' và ')} ô!`;if(m.length)msg+=` Bạn mất tàu ${m.join(' và ')} ô.`;
    if(over)msg+=!e&&!me?' HOÀ.':!e?' BẠN THẮNG!':' ĐỐI THỦ THẮNG.';
    say(msg);S.aim.clear();S.flash=null;play(q.n?'boom':'splash',.6);if(t.n)play('hurt',1);if(a.length||m.length)play('sink',1.4);if(over)play(!e&&!me?'draw':!e?'win':'lose',2)}
  if(over){S.phase='over';S.mode='fire';O.deadline=0;store.set(null);write('reveal/'+uid,{fleet:O.fleet,salt:O.salt});verify(r,opp);return draw()}
  if(S.phase!=='play'){S.phase='play';S.mode='fire';if(!n)say('Đối thủ đã vào. Chọn 3 ô rồi bấm Bắn, bạn có 30 giây.')}
  const sent=cur?.salvo?.[uid];
  if(sent!==undefined){S.mode='busy';S.aim=new Set(list(sent));O.deadline=0}
  else{if(S.mode==='busy'){S.mode='fire';S.aim.clear()}if(O.turn!==n+1){O.turn=n+1;O.deadline=Date.now()+30000}}
  draw()}
async function verify(r,opp){
  const v=r.reveal?.[opp];if(!v||O.checked)return;O.checked=true;
  let ok=await sha(v.fleet+v.salt)===r.commit[opp];const f=fleetOf(v.fleet),cells=f.flatMap(p=>p?p.cells:[]);
  ok=ok&&f.length===4&&f.every(Boolean)&&new Set(cells).size===14&&S.mine.every(q=>{const t=salvoRec(q.cells,f);return t.n===q.n&&t.per.join()===q.per.join()});
  if(ok)S.foe=f;say($('msg').textContent+(ok?' Bàn của đối thủ khớp với niêm phong.':' CẢNH BÁO: bàn đối thủ khai không khớp!'));draw()}

/* ---- bắn ---- */
function send(){
  const free=64-firedOf(S.mine).size,used=firedOf(S.mine);
  while(S.aim.size<Math.min(3,free)){const x=R(64);if(!used.has(x))S.aim.add(x)}
  O.deadline=0;S.mode='busy';play('fire');write(`turns/t${O.turn}/salvo/${uid}`,[...S.aim].join(','));draw()}
const go0=$('go').onclick;
$('go').onclick=()=>{if(!O){if(S.phase==='over')bot=null;return go0()}if(S.phase==='over'){store.set(null);return location.reload()}if(S.phase==='play'&&S.mode!=='busy')send()};
const draw0=draw;
function rename(el,name){const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);for(let t;(t=w.nextNode());){const v=t.nodeValue.replace(/Bot|BOT|ĐỐI THỦ|Địch|địch(?! khai)/g,()=>name);if(v!==t.nodeValue)t.nodeValue=v}}
function title(el,p,text){el.textContent='';el.append(avatar(p.g),text)}
window.draw=function(){
  draw0();record();drawStats();
  const setup=S.phase==='setup';
  tabs.hidden=!!O;box.hidden=!!O||tab==='bot';[...box.children].forEach((c,i)=>c.hidden=tab==='chat'&&i>0);
  chat.hidden=!O&&tab!=='chat';$('dare').hidden=!!O;
  $('tChat').setAttribute('aria-pressed',tab==='chat');$('tChat').textContent=unread?'Chat ●':'Chat';$('levels').hidden=!!O||tab!=='bot';
  $('tFriend').setAttribute('aria-pressed',tab==='friend');$('tBot').setAttribute('aria-pressed',tab==='bot');
  $('gNam').setAttribute('aria-pressed',my.g==='nam');$('gNu').setAttribute('aria-pressed',my.g==='nu');
  if(!O){$('go').hidden=setup&&tab!=='bot';if(setup){$('go').textContent='Đấu Bot';drawRooms();return}}
  else{
    $('go').hidden=false;leave.hidden=false;$('rot').hidden=$('rand').hidden=true;
    if(setup){$('setup').hidden=false;$('rooms').textContent='';$('ships').hidden=true;$('go').textContent='Đang chờ đối thủ…';$('go').disabled=true;$('own').querySelectorAll('button').forEach(b=>b.disabled=true)}
    if(S.phase==='play'){const sec=Math.max(0,Math.ceil((O.deadline-Date.now())/1000)),away=!O.room?.online?.[O.opp];
      $('go').textContent=S.mode==='busy'?(away?'Đối thủ mất kết nối…':'Chờ đối thủ bắn…'):$('go').textContent+' · '+sec+'s'}}
  const foe=O?O.room?.names?.[O.opp]:bot;
  if(!setup&&foe){const name=String(foe.name).slice(0,14);['msg','go','hp','log'].forEach(i=>rename($(i),name));title($('t1'),foe,'Biển của '+name);title($('t2'),my,myName())}
  else if(!setup)rename($('log'),'địch')};
setInterval(()=>{if(!O||S.phase!=='play'||S.mode==='busy'||!O.deadline)return;if(Date.now()>=O.deadline)send();else draw()},500);
draw();
say('Chạm một tàu rồi chạm ô để dời, sau đó chọn đối thủ.');
