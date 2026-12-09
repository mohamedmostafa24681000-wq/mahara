'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
try{for(const l of fs.readFileSync(path.join(__dirname,'.env'),'utf8').split('\n')){const m=/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l);if(m&&!(m[1] in process.env))process.env[m[1]]=m[2]}}catch{}
const E=process.env,PORT=+E.PORT||3000,TRACKS=['prog','english','mkt','data','biz','mech'];
const DBF=E.DB_FILE||path.join(__dirname,'mehara.db');
const BK=require('./backup.js');let backupOk=true;
const RESTORE_FAILED=()=>BK.enabled()&&!backupOk;
if(BK.enabled()){try{require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'backup.js'),'restore'],{stdio:'inherit',timeout:60000});try{BK.markRestored(fs.existsSync(DBF))}catch{}}catch(e){backupOk=false;try{BK.markRestoreFailed(e&&e.message)}catch{};console.error('[backup] restore failed, saving disabled so the old snapshot is not overwritten')}}
const db=new DatabaseSync(DBF);
try{db.exec('PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;PRAGMA busy_timeout=5000;PRAGMA foreign_keys=OFF;')}catch(e){console.error('[db] pragma',String(e.message).slice(0,120))}
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,hash TEXT,salt TEXT,domain TEXT DEFAULT 'both',created INTEGER);
CREATE TABLE IF NOT EXISTS sessions(th TEXT PRIMARY KEY,uid INTEGER,exp INTEGER);
CREATE TABLE IF NOT EXISTS results(id INTEGER PRIMARY KEY,uid INTEGER,kind TEXT,data TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS enroll(uid INTEGER,cid INTEGER,PRIMARY KEY(uid,cid));
CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY AUTOINCREMENT,type TEXT,data TEXT);
CREATE TABLE IF NOT EXISTS apps(uid INTEGER,oid INTEGER,status TEXT DEFAULT 'applied',created INTEGER,PRIMARY KEY(uid,oid));`);
try{db.exec("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'")}catch{}
try{db.exec("ALTER TABLE users ADD COLUMN track TEXT")}catch{}
try{db.exec("ALTER TABLE users ADD COLUMN photo TEXT")}catch{}
db.exec(`CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY AUTOINCREMENT,uid INTEGER,track TEXT,title TEXT,body TEXT,created INTEGER,pin INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS replies(id INTEGER PRIMARY KEY AUTOINCREMENT,pid INTEGER,uid INTEGER,body TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS plikes(pid INTEGER,uid INTEGER,PRIMARY KEY(pid,uid));
CREATE INDEX IF NOT EXISTS posts_track ON posts(track,id);
CREATE INDEX IF NOT EXISTS replies_pid ON replies(pid,id);`);
db.exec(`CREATE TABLE IF NOT EXISTS points(id INTEGER PRIMARY KEY AUTOINCREMENT,uid INTEGER,kind TEXT,ref TEXT,value INTEGER,created INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS points_uniq ON points(uid,kind,ref);
CREATE INDEX IF NOT EXISTS points_uid ON points(uid,kind);`);
db.exec(`CREATE TABLE IF NOT EXISTS challenges(id INTEGER PRIMARY KEY AUTOINCREMENT,week TEXT,track TEXT,title TEXT,body TEXT,created INTEGER,UNIQUE(week,track));
CREATE TABLE IF NOT EXISTS chsubs(id INTEGER PRIMARY KEY AUTOINCREMENT,cid INTEGER,uid INTEGER,body TEXT,created INTEGER,UNIQUE(cid,uid));
CREATE TABLE IF NOT EXISTS chvotes(cid INTEGER,voter INTEGER,sub INTEGER,created INTEGER,PRIMARY KEY(cid,voter));`);
db.exec(`CREATE TABLE IF NOT EXISTS notifs(id INTEGER PRIMARY KEY AUTOINCREMENT,uid INTEGER,kind TEXT,ref TEXT,actor INTEGER,created INTEGER,seen INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS notifs_uid ON notifs(uid,seen);
CREATE TABLE IF NOT EXISTS leaders(track TEXT PRIMARY KEY,uid INTEGER,created INTEGER);`);
db.exec(`CREATE INDEX IF NOT EXISTS chvotes_sub ON chvotes(sub);
CREATE INDEX IF NOT EXISTS notifs_uid_seen ON notifs(uid,seen,id);`);
const load=f=>JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8'));
const ASSETV=f=>{try{return crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname,f))).digest('hex').slice(0,10)}catch{return '0000000000'}};
const CSSH=ASSETV('style.css'),APPH=ASSETV('app.js');
function ensureCourses(){try{const have=new Set(db.prepare("SELECT json_extract(data,'$.u') u FROM items WHERE type='course'").all().map(r=>r.u));let n=0;
 for(const c of load('courses.json'))if(!have.has(c.u)){addItem('course',{...c,ai:c.t==='english'?'speak':undefined});n++}
 if(n)console.log('[seed] added',n,'courses')}catch(e){console.error('[seed]',String(e.message).slice(0,120))}}
const items=type=>db.prepare('SELECT id,data FROM items WHERE type=? ORDER BY id').all(type).map(r=>({id:r.id,...JSON.parse(r.data)}));
const addItem=(type,d)=>Number(db.prepare('INSERT INTO items(type,data) VALUES(?,?)').run(type,JSON.stringify(d)).lastInsertRowid);
if(!db.prepare("SELECT 1 FROM items WHERE type='company'").get()){
 const first={};for(const c of load('companies.json')){const id=addItem('company',c);if(!first[c.t])first[c.t]=id}
 for(const c of load('courses.json'))addItem('course',{...c,ai:c.t==='english'?'speak':undefined});
}
// ---------- opportunities: opps.json is the source of truth (watcher-managed) ----------
const OPPF=path.join(__dirname,'opps.json');
const sha1s=b=>crypto.createHash('sha1').update(b).digest('hex');
function readOpps(){const j=JSON.parse(fs.readFileSync(OPPF,'utf8'));if(!Array.isArray(j.rows))throw new Error('opps.json rows');return j}
let OPPH='';
function applyOpps(rows,{prune=true}={}){
 const byKey=new Map();
 for(const r of items('opp'))byKey.set(String(r.id||''),{id:r.id,row:r});
 const seen=new Set();let add=0,upd=0,arch=0;
 const q=db.prepare("SELECT id FROM items WHERE type='opp' AND json_extract(data,'$.id')=? LIMIT 1");
 const ins=db.prepare('INSERT INTO items(type,data) VALUES(?,?)'), updq=db.prepare('UPDATE items SET data=? WHERE id=?');
 for(const r of rows){
  if(!r||!r.id)continue; seen.add(String(r.id));
  const hit=q.get(String(r.id));
  const data=JSON.stringify(r);
  if(hit){if(updq.run(data,hit.id).changes)upd++}else{ins.run('opp',data);add++}
 }
 if(prune)for(const r of db.prepare("SELECT id,data FROM items WHERE type='opp'").all()){const d=JSON.parse(r.data),k=String(d.id||'');if(!seen.has(k)&&!d.archived){updq.run(JSON.stringify({...d,archived:1,open:0,state:'follow'}),r.id);arch++}}
 return{add,upd,arch,total:rows.length};
}
function seedOpps(){
 const j=readOpps();
 const have=db.prepare("SELECT count(*) c FROM items WHERE type='opp'").get().c;
 OPPH=sha1s(fs.readFileSync(OPPF));
 if(!have)return applyOpps(j.rows,{prune:false});
 return applyOpps(j.rows);
}
try{const r=seedOpps();console.log('[opps] seeded',JSON.stringify(r))}catch(e){console.error('[opps] seed failed',String(e.message).slice(0,160))}
// one-time cleanup: legacy hardcoded opp rows that now live in opps.json under string ids
try{const t=new Set(readOpps().rows.map(r=>JSON.stringify(r.title)));const del=db.prepare('DELETE FROM items WHERE id=?');
 const gone=db.prepare("SELECT id,data FROM items WHERE type='opp'").all().filter(r=>{const d=JSON.parse(r.data);const realId=d.id&&typeof d.id!=='number';return !realId&&t.has(JSON.stringify(d.title))});
 for(const r of gone)del.run(r.id);
 if(gone.length)console.log('[opps] dropped',gone.length,'legacy duplicate rows')}catch(e){console.error('[opps] cleanup failed',String(e.message).slice(0,160))}
const OPPURL=E.OPPS_URL||'https://raw.githubusercontent.com/mohamedmostafa24681000-wq/mahara/main/opps.json';
async function pullOpps(force){
 try{const r=await fetch(OPPURL,{headers:{'cache-control':'no-cache','user-agent':'mehara-site'}});if(!r.ok)throw new Error('http '+r.status);
  const b=Buffer.from(await r.arrayBuffer()),h=sha1s(b);if(!force&&h===OPPH)return{changed:false};
  const j=JSON.parse(b.toString('utf8'));if(!Array.isArray(j.rows))throw new Error('rows');
  const res=applyOpps(j.rows);OPPH=h;console.log('[opps] pulled',JSON.stringify(res));return{changed:true,...res};
 }catch(e){console.warn('[opps] pull failed',String(e.message).slice(0,120));return{changed:false,error:String(e.message).slice(0,120)}}
}
setInterval(()=>{pullOpps(false)},36e5).unref();

if(!db.prepare('SELECT 1 FROM posts LIMIT 1').get()){
 let tid=db.prepare("SELECT id FROM users WHERE email='team@mehara.local'").get();
 if(!tid){const salt=crypto.randomBytes(16).toString('hex');tid={id:Number(db.prepare("INSERT INTO users(name,email,hash,salt,domain,created,role) VALUES('فريق مِهارة','team@mehara.local',?,?,'both',?,'user')").run(crypto.randomBytes(32).toString('hex'),salt,Date.now()).lastInsertRowid)}}
 const W=[
 ['prog','أهلاً بيكم في مجتمع البرمجة 💻','المكان ده لأسئلة البرمجة: لغات، مشاريع، أخطاء الكود، وأول شغل. اكتب سؤالك في بوست لوحده، وحط اسم اللغة أو الأداة في العنوان عشان اللي يعرف يساعدك بسرعة.\n\nسؤال للبداية: إيه أول حاجة صغيرة عملتها لوحدك من غير ما تخلص كورس؟'],
 ['english','مجتمع الإنجليزي 🗣','اكتب هنا جملة أو موقف اتحرجت فيه بالإنجليزي، وإحنا نساعدك تصيغه صح. تقدر كمان تسأل عن مصطلحات الشغل والانترفيو.\n\nسؤال للبداية: إيه أصعب موقف بالإنجليزي قابلته في تدريب أو مقابلة؟'],
 ['mkt','مجتمع التسويق 📈','كامبينات، سوشيال ميديا، ومحتوى. شارك نتيجة حملة عملتها أو اسأل عن أول كامبين من غير ميزانية.\n\nسؤال للبداية: إيه أول صفحة عملتها، وإيه اللي اتعلمته منها؟'],
 ['data','مجتمع تحليل البيانات 📊','Excel، SQL، Power BI، وبورتفوليو. اسأل عن الداتا سيت المناسب لأول مشروع، أو راجع مع حد شغل جدول أو داشبورد.\n\nسؤال للبداية: بتفضل تبدأ بـ Excel ولا SQL؟ وليه؟'],
 ['biz','مجتمع إدارة الأعمال 🧭','عمليات، استشارات، ودراسات حالة. اسأل عن أول تدريب إداري، وإزاي تجهز CV وسؤال مقابلة ليه.\n\nسؤال للبداية: لو عندك شركة صغيرة، إيه أول حاجة بتنظمها فيها؟'],
 ['mech','مجتمع الميكاترونكس ⚙️','PLC، حساسات، CNC، وصيانة. اسأل عن مشروع تخرج، أو ورشة قريبة منك، أو قطعة مش لاقيها.\n\nسؤال للبداية: إيه أكتر جزء بتحبه في الميكاترونكس؟']];
 for(const[t,ti,bo]of W)db.prepare('INSERT INTO posts(uid,track,title,body,created,pin) VALUES(?,?,?,?,?,1)').run(tid.id,t,ti,bo,Date.now()-864e5)}
ensureCourses();
if(E.ADMIN_EMAIL&&(E.ADMIN_PASSWORD||'').length>=8){const em=E.ADMIN_EMAIL.toLowerCase(),salt=crypto.randomBytes(16).toString('hex');const ex=db.prepare('SELECT id FROM users WHERE email=?').get(em);if(ex)db.prepare("UPDATE users SET hash=?,salt=?,role='admin' WHERE id=?").run(crypto.scryptSync(E.ADMIN_PASSWORD,salt,64).toString('hex'),salt,ex.id);else db.prepare("INSERT INTO users(name,email,hash,salt,domain,created,role) VALUES('Admin',?,?,?,'both',?,'admin')").run(em,crypto.scryptSync(E.ADMIN_PASSWORD,salt,64).toString('hex'),salt,Date.now())}
class HE extends Error{constructor(s,m){super(m);this.s=s}}
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const hashPw=(pw,salt)=>crypto.scryptSync(pw,salt,64).toString('hex');
const hits=new Map();
function limit(key,max,ms){const n=Date.now(),a=(hits.get(key)||[]).filter(x=>n-x<ms);if(a.length>=max)throw new HE(429,'rate');a.push(n);hits.set(key,a)}
setInterval(()=>{const n=Date.now();for(const[k,a]of hits){if(!a.some(x=>n-x<9e5))hits.delete(k)}db.prepare('DELETE FROM sessions WHERE exp<?').run(n)},6e5).unref();
const cookie=(req,k)=>{const m=(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(k+'='));return m?m.slice(k.length+1):null};
function user(req){const t=cookie(req,'sid');if(!t)return null;return db.prepare('SELECT u.id,u.name,u.email,u.domain,u.role,u.track,u.photo FROM sessions s JOIN users u ON u.id=s.uid WHERE s.th=? AND s.exp>?').get(sha(t),Date.now())||null}
function login(res,uid){const t=crypto.randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(t),uid,Date.now()+30*864e5);res.setHeader('Set-Cookie',`sid=${t}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30*86400}${E.NODE_ENV==='production'?'; Secure':''}`)}
const str=(v,min,max)=>{if(typeof v!=='string')throw new HE(400,'invalid');v=v.trim();if(v.length<min||v.length>max)throw new HE(400,'invalid');return v};
const need=(req,adm)=>{const u=user(req);if(!u)throw new HE(401,'auth');if(adm&&u.role!=='admin')throw new HE(403,'auth');return u};
// ---------- points (v3) ----------
const PTS={exam:10,course:15,apply:5,post:3,reply:1},PCAP={exam:3,post:3,reply:5};
function award(uid,kind,ref){if(!PTS[kind])return;const cap=PCAP[kind];
 if(cap){const d=new Date();d.setHours(0,0,0,0);const n=db.prepare('SELECT count(*) c FROM points WHERE uid=? AND kind=? AND created>=?').get(uid,kind,d.getTime()).c;if(n>=cap)return}
 try{db.prepare('INSERT OR IGNORE INTO points(uid,kind,ref,value,created) VALUES(?,?,?,?,?)').run(uid,kind,String(ref),PTS[kind],Date.now())}catch{}}
// ---------- weekly challenge (v4) ----------
function isoWeek(d){const t=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()));const day=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-day+3);
 const first=new Date(Date.UTC(t.getUTCFullYear(),0,4));const fday=(first.getUTCDay()+6)%7;first.setUTCDate(first.getUTCDate()-fday+3);
 return t.getUTCFullYear()+'-W'+String(1+Math.round((t-first)/6048e5)).padStart(2,'0')}
// ---------- AI ----------
const provider=()=>{const p=(E.AI_PROVIDER||'').toLowerCase();if(p==='groq'&&E.GROQ_API_KEY)return'groq';if(p==='claude'&&E.ANTHROPIC_API_KEY)return'claude';if(p==='gemini'&&E.GEMINI_API_KEY)return'gemini';return E.GROQ_API_KEY?'groq':E.ANTHROPIC_API_KEY?'claude':E.GEMINI_API_KEY?'gemini':null};
async function ask(system,messages,max=1200){const p=provider();if(!p)throw new HE(503,'noai');
 try{let r,j;
  if(p==='groq'){r=await fetch((E.GROQ_URL||'https://api.groq.com/openai/v1')+'/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+E.GROQ_API_KEY},body:JSON.stringify({model:E.GROQ_MODEL||'openai/gpt-oss-120b',max_tokens:max,messages:[{role:'system',content:system},...messages]}),signal:AbortSignal.timeout(45000)});j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j.choices[0].message.content||''}
  if(p==='claude'){r=await fetch((E.ANTHROPIC_URL||'https://api.anthropic.com')+'/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':E.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:E.ANTHROPIC_MODEL||'claude-sonnet-4-6',max_tokens:max,system,messages}),signal:AbortSignal.timeout(45000)});j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j.content.filter(b=>b.type==='text').map(b=>b.text).join('')}
  r=await fetch(`${E.GEMINI_URL||'https://generativelanguage.googleapis.com'}/v1beta/models/${E.GEMINI_MODEL||'gemini-2.5-flash'}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':E.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:messages.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:max}}),signal:AbortSignal.timeout(45000)});j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j.candidates[0].content.parts.map(x=>x.text||'').join('')
 }catch(e){console.error('AI error:',String(e.message).slice(0,300));throw new HE(502,'aifail')}}
const BASE='You are the AI assistant inside Mehara, a platform helping Egyptian technical-education students and graduates find internships and skills. Be warm, concrete and concise (under 180 words unless asked). Use simple Markdown only. Language rule: always reply in the same language the user writes in - simple Egyptian Arabic when they write Arabic, English when they write English. A role below that practices English overrides this, but even then, if the learner writes Arabic, add a brief Egyptian Arabic explanation alongside the English practice.';
const MODES={
speak:'Role: English conversation partner for a beginner/intermediate learner. Speak English, keep sentences short, ask ONE question at a time. After each learner reply, add a line starting "Correction:" fixing mistakes (if any) with a one-line reason. Keep the practice in English even if the learner writes Arabic, but after the Correction line you may add one short Egyptian Arabic explanation when the learner seems lost.',
biz:'Role: workplace English coach (emails, meetings, calls). Teach useful phrases with short examples, then give a mini role-play and wait for the learner. Keep phrases and role-play in English; if the learner writes Arabic, explain briefly in Egyptian Arabic, then continue in English.',
itiv:'Role: English interview coach for IT/technical jobs. Ask ONE interview question at a time, then give brief feedback on the learner\'s English and answer. Questions and feedback stay in English; if the learner writes Arabic, add a one-line Egyptian Arabic hint, then continue in English.',
tech:'Role: technical English tutor (documentation, error messages, terminology). Explain terms simply with examples; the learner may write Arabic or English. Reply in the learner\'s language: Egyptian Arabic when they write Arabic (keeping the English technical term in parentheses), English when they write English.',
explain:'Role: explain technical and professional concepts simply with an analogy and a short example. Reply in the learner\'s language (Egyptian Arabic if they write Arabic).',
career:'Role: career advisor for Egyptian students: skills roadmaps, CV tips, internships, interviews. Reply in the learner\'s language, practical and honest, no guarantees.'};
const sysFor=(mode,role)=>mode==='interview'?`${BASE}\nRole: mock interviewer for the job "${String(role).replace(/[\r\n"]/g,' ').slice(0,60)}". Ask ONE question at a time, in English (switch to Arabic only if the candidate does), react briefly to each answer, then ask the next, mixing technical and behavioural questions. When the user message says it was the last question or asks to end, stop asking and write a final report: Strengths, Areas to improve, 3 next steps, and the last line exactly "SCORE: NN/100" (honest integer).`:`${BASE}\n${MODES[mode]}`;
function cleanMsgs(m){if(!Array.isArray(m)||!m.length||m.length>40)throw new HE(400,'invalid');const o=m.map(x=>({role:x&&x.role==='assistant'?'assistant':'user',content:str(x&&x.content,1,4000)}));if(o[0].role!=='user')o.unshift({role:'user',content:'Hello'});return o.reduce((a,x)=>{const l=a[a.length-1];l&&l.role===x.role?l.content+='\n'+x.content:a.push(x);return a},[])}
function parseQs(txt){const m=/\[[\s\S]*\]/.exec(txt.replace(/```json|```/g,''));if(!m)throw new Error('no json');const a=JSON.parse(m[0]);const qs=a.filter(q=>q&&typeof q.q==='string'&&Array.isArray(q.o)&&q.o.length===4&&q.o.every(x=>typeof x==='string')&&Number.isInteger(q.a)&&q.a>=0&&q.a<4).map(q=>({q:q.q.slice(0,300),o:q.o.map(x=>x.slice(0,150)),a:q.a,e:String(q.e||'').slice(0,300)}));if(qs.length<5)throw new Error('few');return qs.slice(0,10)}
// ---------- exam bank (bilingual, rotating sets) ----------
const EXB=(()=>{const j=require('./exams.json'),k=+j.k||4;if(!j.tracks||typeof j.tracks!=='object')throw new Error('exams.json: tracks');
 for(const t of TRACKS){const s=j.tracks[t];if(!Array.isArray(s)||s.length!==k)throw new Error('exams.json: track '+t);for(const x of s){if(!Array.isArray(x.qs)||x.qs.length!==10)throw new Error('exams.json: set '+x.id)}}return j})();
const EXK=+EXB.k||4, EXEPOCH=Date.UTC(2026,0,1);
const EXN=TRACKS.reduce((a,t)=>a+EXB.tracks[t].reduce((b,s)=>b+s.qs.length,0),0);
const EXS=TRACKS.reduce((a,t)=>a+EXB.tracks[t].length,0);
const EXDF=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'});
const exToday=()=>{const p=EXDF.formatToParts(new Date()),g=k=>+p.find(x=>x.type===k).value;return {y:g('year'),m:g('month'),d:g('day'),date:EXDF.format(new Date())}};
const exDay=()=>{const t=exToday();return Math.floor((Date.UTC(t.y,t.m-1,t.d)-EXEPOCH)/864e5)};
const exHash=n=>{let h=2166136261;for(const c of String(n)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const exSet=(t,uid)=>{const day=exDay(),i=((day+(uid?exHash(uid)%EXK:0))%EXK+EXK)%EXK;return {i,day,set:EXB.tracks[t][i]}};
const exTrack=(v,u)=>TRACKS.includes(v)?v:(u&&TRACKS.includes(u.track)?u.track:'prog');
// ---------- routes ----------
const R={
'GET catalog':async()=>({companies:items('company'),courses:items('course'),opps:items('opp').filter(o=>!o.archived),ai:!!provider(),exams:{questions:EXN,sets:EXS,k:EXK}}),
'GET exam/plan':async(req)=>{const u=user(req),t=exToday();return{date:t.date,day:exDay(),k:EXK,sets:EXS,questions:EXN,tracks:TRACKS.map(k=>{const s=exSet(k,u&&u.id);return{t:k,setId:s.set.id,setNo:s.i+1,n:s.set.qs.length}})}},
'GET exam/today':async(req)=>{const u=user(req),q=new URL(req.url,'http://x').searchParams,t=exTrack(q.get('t'),u),s=exSet(t,u&&u.id),tp=exToday();return{track:t,setId:s.set.id,setNo:s.i+1,k:EXK,date:tp.date,n:s.set.qs.length,qs:s.set.qs.map(x=>({c:x.c,q:x.q,o:x.o,a:x.a,e:x.e}))}},
'GET health':async()=>{const b=BK.state();let alarm='ok';if(RESTORE_FAILED())alarm='backup_restore_failed';else if(b.enabled&&!b.ok)alarm='backup_save_failing';else if(b.enabled&&(b.loopAgoSec==null||b.loopAgoSec>300))alarm='backup_loop_dead';return {ok:alarm==='ok'?1:0,alarm,ts:Date.now(),db:db.prepare('SELECT 1 x').get().x,backup:{enabled:b.enabled,ok:b.ok,saves:b.saves,restores:b.restores,restoreState:b.restoreState,snapshotBytes:b.snapshotBytes,lastSaveAgoSec:b.lastSaveAgoSec,loopAgoSec:b.loopAgoSec,lastError:b.lastError||''}}},
'GET journey':async(req)=>{const u=user(req),J=require('./journey.json');
 const byUrl=new Map(items('course').map(c=>[c.u,c]));
 let en=new Set(),ex=[],pst=new Set();
 if(u){en=new Set(db.prepare('SELECT cid FROM enroll WHERE uid=?').all(u.id).map(r=>r.cid));
  ex=db.prepare("SELECT data FROM results WHERE uid=? AND kind='exam'").all(u.id).map(r=>{try{return JSON.parse(r.data)}catch{return{}}});
  pst=new Set(db.prepare('SELECT DISTINCT track FROM posts WHERE uid=?').all(u.id).map(r=>r.track))}
 const nz=x=>String(x||'').replace(/\s+/g,' ').trim().toLowerCase(),out={};
 for(const[t,v]of Object.entries(J)){let total=0,done=0,cur=-1;const stg=[];
  for(const s of v.stages){
   const cs=(s.cs||[]).map(url=>{const c=byUrl.get(url);return c?{id:c.id,n:c.n,p:c.p,u:c.u,done:en.has(c.id)}:{n:url,u:url,p:'',done:false}});
   const cd=cs.filter(c=>c.done).length,exd=ex.some(r=>nz(r.topic)===nz(s.ex)&&+r.total>0&&(+r.score/+r.total)>=0.6),pjd=pst.has(t);
   const parts=cs.length+2,got=cd+(exd?1:0)+(pjd?1:0);
   total+=parts;done+=got;if(cur<0&&got<parts)cur=stg.length;
   stg.push({k:s.k,n:s.n,g:s.g,cs,ex:{topic:s.ex,done:exd},pj:{n:s.pjn,done:pjd},pct:Math.round(got/parts*100)});
  }
  out[t]={nm:v.nm,stages:stg,cur:cur<0?stg.length-1:cur,pct:total?Math.round(done/total*100):0,done,total};
 }
 return {tracks:out,me:u?{track:u.track}:null};},
'GET me':async(req)=>{const u=need(req);u.unread=db.prepare('SELECT count(*) c FROM notifs WHERE uid=? AND seen=0').get(u.id).c;return{user:u,results:db.prepare('SELECT kind,data,created FROM results WHERE uid=? ORDER BY id DESC LIMIT 200').all(u.id).map(r=>({kind:r.kind,data:JSON.parse(r.data),created:r.created})),enroll:db.prepare('SELECT cid FROM enroll WHERE uid=?').all(u.id).map(r=>r.cid),apps:db.prepare('SELECT oid,status,created FROM apps WHERE uid=?').all(u.id)}},
'POST refresh':async(req,res)=>{const sec=E.REFRESH_SECRET||'';if(!sec)throw new HE(503,'disabled');const got=String(req.headers['x-refresh-secret']||'');if(got.length!==sec.length||!crypto.timingSafeEqual(Buffer.from(got),Buffer.from(sec)))throw new HE(401,'auth');limit('ref'+req.ip,20,6e5);const r=await pullOpps(true);return{ok:1,...r}},
'POST register':async(req,res,b)=>{limit('reg'+req.ip,60,9e5);const name=str(b.name,2,60),email=str(b.email,5,120).toLowerCase();limit('regE'+email,3,864e5);const pw=str(b.password,8,200),domain=['voc','tech','both'].includes(b.domain)?b.domain:'both';if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw new HE(400,'invalid');
 const salt=crypto.randomBytes(16).toString('hex');let id;try{id=db.prepare('INSERT INTO users(name,email,hash,salt,domain,created) VALUES(?,?,?,?,?,?)').run(name,email,hashPw(pw,salt),salt,domain,Date.now()).lastInsertRowid}catch{throw new HE(409,'exists')}login(res,id);return{user:{id:Number(id),name,email,domain,role:'user'}}},
'POST login':async(req,res,b)=>{limit('log'+req.ip,60,9e5);const email=str(b.email,3,120).toLowerCase();limit('logE'+email,10,9e5);const pw=str(b.password,1,200),u=db.prepare('SELECT * FROM users WHERE email=?').get(email);const ok=u&&crypto.timingSafeEqual(Buffer.from(hashPw(pw,u.salt),'hex'),Buffer.from(u.hash,'hex'));if(!ok)throw new HE(401,'creds');login(res,u.id);return{user:{id:u.id,name:u.name,email:u.email,domain:u.domain,role:u.role}}},
'POST logout':async(req,res)=>{const t=cookie(req,'sid');if(t)db.prepare('DELETE FROM sessions WHERE th=?').run(sha(t));res.setHeader('Set-Cookie','sid=; HttpOnly; Path=/; Max-Age=0');return{ok:1}},
'PUT profile':async(req,res,b)=>{const u=need(req);if(!['voc','tech','both'].includes(b.domain))throw new HE(400,'invalid');db.prepare('UPDATE users SET domain=? WHERE id=?').run(b.domain,u.id);return{user:{...u,domain:b.domain}}},
'POST advisor':async(req,res,b)=>{const u=need(req);if(!Array.isArray(b.answers)||b.answers.length>20||!Array.isArray(b.recs)||b.recs.length>6)throw new HE(400,'invalid');const recs=b.recs.map(r=>{if(!TRACKS.includes(r.t)||!(r.pc>=0&&r.pc<=100))throw new HE(400,'invalid');return{t:r.t,pc:Math.round(r.pc)}});db.prepare('INSERT INTO results(uid,kind,data,created) VALUES(?,?,?,?)').run(u.id,'advisor',JSON.stringify({answers:b.answers.map(n=>n|0),recs}),Date.now());return{ok:1}},
'POST result':async(req,res,b)=>{const u=need(req),d=b.data||{};let data;if(b.kind==='exam'){const total=+d.total,score=+d.score;if(!(total>=1&&total<=50&&score>=0&&score<=total))throw new HE(400,'invalid');data={topic:str(d.topic,1,80),score:score|0,total:total|0};
 if(d.setId!=null)data.setId=str(d.setId,1,24);
 if(Array.isArray(d.qids)&&d.qids.length&&d.qids.length<=10)data.qids=d.qids.slice(0,10).map(x=>str(String(x),1,24));}else if(b.kind==='interview'){const s=+d.score;if(!(s>=0&&s<=100))throw new HE(400,'invalid');data={role:str(d.role,1,60),score:s|0}}else throw new HE(400,'invalid');const rid=Number(db.prepare('INSERT INTO results(uid,kind,data,created) VALUES(?,?,?,?)').run(u.id,b.kind,JSON.stringify(data),Date.now()).lastInsertRowid);if(b.kind==='exam')award(u.id,'exam',rid);return{ok:1}},
'POST enroll':async(req,res,b)=>{const u=need(req);if(!db.prepare("SELECT 1 FROM items WHERE id=? AND type='course'").get(b.id|0))throw new HE(400,'invalid');db.prepare('INSERT OR IGNORE INTO enroll VALUES(?,?)').run(u.id,b.id|0);award(u.id,'course',b.id|0);return{ok:1}},
'POST ai':async(req,res,b)=>{const u=need(req);limit('ai'+u.id,40,6e5);if(b.mode!=='interview'&&!MODES[b.mode])throw new HE(400,'invalid');return{text:(await ask(sysFor(b.mode,b.role),cleanMsgs(b.messages))).trim()}},
'POST ai/exam':async(req,res,b)=>{const u=need(req);limit('ai'+u.id,40,6e5);const topic=str(b.topic,2,80).replace(/[\r\n"]/g,' '),lv=['easy','medium','hard'].includes(b.level)?b.level:'medium';
 const sys=`${BASE}\nYou write multiple-choice exams. Output ONLY a JSON array, no prose, no code fences.`,msg=`Write 10 ${lv}-level multiple-choice questions about "${topic}" for a student/junior. Each item: {"q":"question","o":["opt A","opt B","opt C","opt D"],"a":<index 0-3 of the single correct option>,"e":"one-sentence explanation"}. Vary the position of the correct answer. Use the same language as the topic (Arabic topic -> Arabic questions). Only include facts you are sure about.`;
 for(let i=0;i<2;i++){try{return{questions:parseQs(await ask(sys,[{role:'user',content:msg}],3500))}}catch(e){if(e instanceof HE)throw e}}throw new HE(502,'aifail')}};
const num=(v,a,b)=>{v=+v;if(!(v>=a&&v<=b))throw new HE(400,'invalid');return v};
const s2=(v,max,min=1)=>{if(Array.isArray(v)){if(v.length!==2)throw new HE(400,'invalid');return v.map(x=>str(String(x),min,max))}return str(String(v==null?'':v),min,max)};
const trk=v=>{if(!TRACKS.includes(v))throw new HE(400,'invalid');return v};
const url=v=>{if(v==null||v==='')return undefined;v=str(v,1,300);if(!/^https?:\/\/[^\s"'<>]+$/.test(v))throw new HE(400,'invalid');return v};
const SCH={
company:b=>({n:s2(b.n,100),t:trk(b.t),ci:s2(b.ci,80),a:s2(b.a,300,0),r:s2(b.r,200,0),u:url(b.u)}),
course:b=>({n:s2(b.n,150),p:str(b.p,1,60),t:trk(b.t),u:url(b.u),f:+b.f?1:0,pc:+b.f?0:num(b.pc||0,0,1e6),l:b.l==='ar'?'ar':'en',lv:['b','i','a'].includes(b.lv)?b.lv:'b',h:b.h?num(b.h,0,2000):undefined,note:b.note?str(b.note,1,100):undefined,ai:MODES[b.ai]?b.ai:undefined}),
opp:b=>{if(!db.prepare("SELECT 1 FROM items WHERE id=? AND type='company'").get(b.cid|0))throw new HE(400,'invalid');if(!/^\d{4}-\d{2}-\d{2}$/.test(b.dl||''))throw new HE(400,'invalid');return{title:s2(b.title,120),cid:b.cid|0,t:trk(b.t),dur:s2(b.dur,60),pay:s2(b.pay,60),dl:b.dl||null,rolling:+b.rolling===1?1:0,org:b.org||'',u:s2(b.u,300,0),loc:b.loc||'',paid:b.paid||'',open:+b.open===0?0:1,req:s2(b.req,600,0),desc:s2(b.desc,800,0)}}};
const STATUS=['applied','review','interview','accepted','rejected'],PAGES=['index','advisor','internships','companies','courses','community','leaderboard','challenge','exam','interview','tutor','account','legal'];
Object.assign(R,{
'POST apply':async(req,res,b)=>{const u=need(req);const o=db.prepare("SELECT data FROM items WHERE id=? AND type='opp'").get(b.id|0);if(!o)throw new HE(400,'invalid');const d=JSON.parse(o.data);if(d.state!=='open'||!d.open||(!d.rolling&&d.dl&&d.dl<new Date().toISOString().slice(0,10)))throw new HE(409,'closed');try{db.prepare('INSERT INTO apps(uid,oid,status,created) VALUES(?,?,?,?)').run(u.id,b.id|0,'applied',Date.now())}catch{throw new HE(409,'dup')}award(u.id,'apply',b.id|0);return{ok:1}},
'POST password':async(req,res,b)=>{const u=need(req);limit('pw'+u.id,10,9e5);const r=db.prepare('SELECT * FROM users WHERE id=?').get(u.id),np=str(b.newPassword,8,200);if(!crypto.timingSafeEqual(Buffer.from(hashPw(str(b.password,1,200),r.salt),'hex'),Buffer.from(r.hash,'hex')))throw new HE(401,'creds');const salt=crypto.randomBytes(16).toString('hex');db.prepare('UPDATE users SET hash=?,salt=? WHERE id=?').run(hashPw(np,salt),salt,u.id);return{ok:1}},
'POST admin/save':async(req,res,b)=>{need(req,1);if(!SCH[b.type])throw new HE(400,'invalid');const d=SCH[b.type](b.data||{});if(b.id){if(!db.prepare('UPDATE items SET data=? WHERE id=? AND type=?').run(JSON.stringify(d),b.id|0,b.type).changes)throw new HE(404,'invalid')}else addItem(b.type,d);return{ok:1}},
'POST admin/delete':async(req,res,b)=>{need(req,1);if(!SCH[b.type])throw new HE(400,'invalid');const id=b.id|0;if(b.type==='company')for(const o of items('opp').filter(o=>o.cid===id)){db.prepare('DELETE FROM apps WHERE oid=?').run(o.id);db.prepare('DELETE FROM items WHERE id=?').run(o.id)}if(b.type==='opp')db.prepare('DELETE FROM apps WHERE oid=?').run(id);if(b.type==='course')db.prepare('DELETE FROM enroll WHERE cid=?').run(id);db.prepare('DELETE FROM items WHERE id=? AND type=?').run(id,b.type);return{ok:1}},
'POST account/delete':async(req,res,b)=>{const u=need(req);if(str(b.confirm,1,40)!=='DELETE')throw new HE(400,'invalid');
 for(const p of db.prepare('SELECT id FROM posts WHERE uid=?').all(u.id)){db.prepare('DELETE FROM replies WHERE pid=?').run(p.id);db.prepare('DELETE FROM plikes WHERE pid=?').run(p.id)}
 db.prepare('DELETE FROM posts WHERE uid=?').run(u.id);db.prepare('DELETE FROM replies WHERE uid=?').run(u.id);db.prepare('DELETE FROM plikes WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM notifs WHERE uid=? OR actor=?').run(u.id,u.id);db.prepare('DELETE FROM leaders WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM points WHERE uid=?').run(u.id);
 for(const s of db.prepare('SELECT id FROM chsubs WHERE uid=?').all(u.id))db.prepare('DELETE FROM chvotes WHERE sub=?').run(s.id);
 db.prepare('DELETE FROM chvotes WHERE voter=?').run(u.id);db.prepare('DELETE FROM chsubs WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM results WHERE uid=?').run(u.id);db.prepare('DELETE FROM enroll WHERE uid=?').run(u.id);db.prepare('DELETE FROM apps WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM sessions WHERE uid=?').run(u.id);db.prepare('DELETE FROM users WHERE id=?').run(u.id);
 res.setHeader('Set-Cookie','sid=; HttpOnly; Path=/; Max-Age=0');return{ok:1}},
'GET admin/apps':async(req)=>{need(req,1);return{apps:db.prepare('SELECT a.uid,a.oid,a.status,a.created,u.name,u.email FROM apps a JOIN users u ON u.id=a.uid ORDER BY a.created DESC LIMIT 500').all()}},
'POST admin/status':async(req,res,b)=>{need(req,1);if(!STATUS.includes(b.status))throw new HE(400,'invalid');db.prepare('UPDATE apps SET status=? WHERE uid=? AND oid=?').run(b.status,b.uid|0,b.oid|0);return{ok:1}},
'POST assistant':async(req,res,b)=>{const u=user(req);limit(u?'ai'+u.id:'aig'+req.ip,u?40:15,6e5);const en=b.lang==='en',td=new Date().toISOString().slice(0,10);
 const cn=Object.fromEntries(items('company').map(c=>[c.id,[].concat(c.n)[0]]));
 const open=items('opp').filter(o=>o.open&&(o.rolling||o.dl>=td)).slice(0,20).map(o=>`#${o.id} ${[].concat(o.title)[en?1:0]} @ ${o.org?[].concat(o.org)[en?1:0]:cn[o.cid]} (${o.t}, ${o.rolling?'rolling deadline':('deadline '+o.dl)})`).join('\n');
 const crs=items('course').slice(0,40).map(c=>`${[].concat(c.n)[0]} [${c.p}, ${c.t}, ${c.f?'free':'paid'}]`).join('; ');
 let me='Guest (not logged in).';if(u){const adv=db.prepare("SELECT data FROM results WHERE uid=? AND kind='advisor' ORDER BY id DESC LIMIT 1").get(u.id),ap=db.prepare('SELECT oid,status FROM apps WHERE uid=?').all(u.id);me=`User: ${u.name}. Top tracks: ${adv?JSON.parse(adv.data).recs.map(r=>r.t+' '+r.pc+'%').join(', '):'none yet'}. Applications: ${ap.map(a=>'#'+a.oid+' '+a.status).join(', ')||'none'}.`}
 const sys=`${BASE}\nRole: the voice/chat assistant of the Mehara site; user is on page "${String(b.page||'').slice(0,20)}". Reply in the language of the user\'s latest message: simple Egyptian Arabic if they write Arabic, English if they write English. Use at most 60 words, plain text, no Markdown or lists (replies may be read aloud). Use ONLY the site data below for facts about companies, opportunities and courses; if something is not there, say you don't know. Never invent opportunities.\nTo open a page, end your reply with [[GO:page]] and only when the user asks to open or go somewhere. Pages: ${PAGES.join(', ')}. Tracks: prog (Programming), english, mkt (Digital Marketing), data (Data Analysis), biz (Business), mech (Mechatronics).\n${me}\nCompanies: ${Object.values(cn).length}. Open internships:\n${open||'none'}\nCourses: ${crs}`;
 return{text:(await ask(sys,cleanMsgs(b.messages).slice(-12),500)).trim()}},
});
// ---------- community (v2 feature) ----------
const COM={
 posts:db.prepare("SELECT p.id,p.uid,p.title,p.body,p.created,p.pin,u.name,u.photo FROM posts p JOIN users u ON u.id=p.uid WHERE p.track=? ORDER BY p.pin DESC,p.id DESC LIMIT 60"),
 one:db.prepare("SELECT p.id,p.uid,p.track,p.title,p.body,p.created,p.pin,u.name,u.photo FROM posts p JOIN users u ON u.id=p.uid WHERE p.id=?"),
 nposts:db.prepare("SELECT track,count(*) c FROM posts GROUP BY track"),
 nmem:db.prepare("SELECT track,count(*) c FROM users WHERE track IS NOT NULL GROUP BY track"),
 nrep:db.prepare("SELECT count(*) c FROM replies WHERE pid=?"),
 nlike:db.prepare("SELECT count(*) c FROM plikes WHERE pid=?"),
 liked:db.prepare("SELECT 1 FROM plikes WHERE pid=? AND uid=?"),
 thread:db.prepare("SELECT r.id,r.uid,r.body,r.created,u.name,u.photo FROM replies r JOIN users u ON u.id=r.uid WHERE r.pid=? ORDER BY r.id LIMIT 300")};
const comPost=(p,uid)=>({id:p.id,uid:p.uid,title:p.title,body:p.body,created:p.created,pin:p.pin,name:p.name,photo:p.photo||null,replies:COM.nrep.get(p.id).c,likes:COM.nlike.get(p.id).c,liked:!!COM.liked.get(p.id,uid),mine:p.uid===uid});
Object.assign(R,{
'GET challenge':async(req)=>{const u=need(req);const week=isoWeek(new Date());
 const rows=db.prepare('SELECT id,track,title,body FROM challenges WHERE week=?').all(week);
 const tracks=[];
 for(const t of TRACKS){const ch=rows.find(r=>r.track===t)||null;let subs=[],mine=null,voted=null;
  if(ch){
   subs=db.prepare('SELECT s.id,s.uid,s.body,usr.name,usr.photo,(SELECT count(*) FROM chvotes v WHERE v.sub=s.id) votes FROM chsubs s JOIN users usr ON usr.id=s.uid WHERE s.cid=? ORDER BY votes DESC,s.id LIMIT 100').all(ch.id)
    .map(s=>({id:s.id,body:s.body,name:s.name,photo:s.photo||null,votes:s.votes,mine:s.uid===u.id}));
   const m=subs.find(s=>s.mine);mine=m?{id:m.id,body:m.body}:null;
   const v=db.prepare('SELECT sub FROM chvotes WHERE cid=? AND voter=?').get(ch.id,u.id);voted=v?v.sub:null}
  tracks.push({t,ch:ch?{id:ch.id,title:ch.title,body:ch.body}:null,subs,mine,voted})}
 return{week,tracks}},
'POST challenge/submit':async(req,res,b)=>{const u=need(req);limit('chs'+u.id,20,6e5);
 const cid=num(b.cid,1,1e9),body=str(b.body,10,2000);
 if(!db.prepare('SELECT 1 FROM challenges WHERE id=?').get(cid))throw new HE(404,'notfound');
 db.prepare('INSERT INTO chsubs(cid,uid,body,created) VALUES(?,?,?,?) ON CONFLICT(cid,uid) DO UPDATE SET body=excluded.body').run(cid,u.id,body,Date.now());
 return{ok:1}},
'POST challenge/vote':async(req,res,b)=>{const u=need(req);limit('chv'+u.id,60,6e5);
 const cid=num(b.cid,1,1e9),sub=num(b.sub,1,1e9);
 const s=db.prepare('SELECT id,uid,cid FROM chsubs WHERE id=?').get(sub);
 if(!s||s.cid!==cid)throw new HE(400,'invalid');
 if(s.uid===u.id)throw new HE(400,'selfvote');
 db.prepare('DELETE FROM chvotes WHERE cid=? AND voter=?').run(cid,u.id);
 db.prepare('INSERT INTO chvotes(cid,voter,sub,created) VALUES(?,?,?,?)').run(cid,u.id,sub,Date.now());
 return{ok:1}},
'GET admin/leaders':async(req)=>{need(req,1);
 return{rows:db.prepare('SELECT l.track,l.uid,u.name,u.email FROM leaders l JOIN users u ON u.id=l.uid').all(),
        users:db.prepare('SELECT id,name,email,track FROM users ORDER BY id DESC LIMIT 500').all()}},
'POST admin/leader':async(req,res,b)=>{need(req,1);const track=trk(b.track),uid=num(b.uid,1,1e9);
 if(!db.prepare('SELECT 1 FROM users WHERE id=?').get(uid))throw new HE(400,'invalid');
 db.prepare('INSERT INTO leaders(track,uid,created) VALUES(?,?,?) ON CONFLICT(track) DO UPDATE SET uid=excluded.uid').run(track,uid,Date.now());
 return{ok:1}},
'POST admin/leader/delete':async(req,res,b)=>{need(req,1);const track=trk(b.track);
 db.prepare('DELETE FROM leaders WHERE track=?').run(track);return{ok:1}},
'GET admin/challenges':async(req)=>{need(req,1);
 return{week:isoWeek(new Date()),rows:db.prepare('SELECT c.id,c.week,c.track,c.title,c.body,(SELECT count(*) FROM chsubs s WHERE s.cid=c.id) subs,(SELECT count(*) FROM chvotes v WHERE v.cid=c.id) votes FROM challenges c ORDER BY c.week DESC,c.id DESC LIMIT 60').all()}},
'POST admin/challenge':async(req,res,b)=>{need(req,1);
 const week=str(b.week,7,8),track=trk(b.track),title=str(b.title,4,120),body=str(b.body,10,2000);
 if(!/^\d{4}-W\d{2}$/.test(week))throw new HE(400,'invalid');
 db.prepare('INSERT INTO challenges(week,track,title,body,created) VALUES(?,?,?,?,?) ON CONFLICT(week,track) DO UPDATE SET title=excluded.title,body=excluded.body').run(week,track,title,body,Date.now());
 return{ok:1,week,track}},
'POST admin/challenge/delete':async(req,res,b)=>{need(req,1);const id=num(b.id,1,1e9);
 db.prepare('DELETE FROM chvotes WHERE cid=?').run(id);db.prepare('DELETE FROM chsubs WHERE cid=?').run(id);db.prepare('DELETE FROM challenges WHERE id=?').run(id);return{ok:1}},
'GET leaderboard':async(req)=>{const u=need(req);
 const rows=db.prepare("SELECT u.id,u.name,u.photo,u.track,COALESCE(SUM(p.value),0) pts FROM users u LEFT JOIN points p ON p.uid=u.id GROUP BY u.id HAVING pts>0 ORDER BY pts DESC,u.id").all();
 const all=rows.map((r,i)=>({rank:i+1,id:r.id,name:r.name,photo:r.photo||null,track:r.track||null,pts:r.pts}));
 const tracks={};for(const t of TRACKS)tracks[t]=all.filter(x=>x.track===t).slice(0,10);
 const mine=db.prepare('SELECT kind,SUM(value) v,COUNT(*) n FROM points WHERE uid=? GROUP BY kind').all(u.id);
 return{board:all.slice(0,20),tracks,total:all.length,me:all.find(x=>x.id===u.id)||{rank:null,id:u.id,name:u.name,photo:u.photo||null,track:u.track||null,pts:0},mine}},
'GET community':async(req)=>{
 const q=new URL(req.url,'http://x').searchParams,u=user(req),uid=u?u.id:-1,sel=q.get('t');
 const track=TRACKS.includes(sel)?sel:(u&&TRACKS.includes(u.track)?u.track:'prog');
 const pc=Object.fromEntries(COM.nposts.all().map(r=>[r.track,r.c])),mc=Object.fromEntries(COM.nmem.all().map(r=>[r.track,r.c]));
 const posts=COM.posts.all(track).map(p=>comPost(p,uid));
 const out={track,tracks:TRACKS.map(t=>({t,posts:pc[t]||0,members:mc[t]||0})),posts,me:u?{id:u.id,name:u.name,track:u.track||null}:null};
 const pid=+(q.get('p')||0);
 if(pid){const p=posts.find(x=>x.id===pid)||(()=>{const r=COM.one.get(pid);return r?{...comPost(r,uid),track:r.track}:null})();
  if(p)out.post={...p,thread:COM.thread.all(pid).map(r=>({id:r.id,uid:r.uid,body:r.body,created:r.created,name:r.name,photo:r.photo||null,mine:r.uid===uid}))}}
 const ld=db.prepare('SELECT l.uid,u.name,u.photo FROM leaders l JOIN users u ON u.id=l.uid WHERE l.track=?').get(track);
 out.leader=ld?{uid:ld.uid,name:ld.name,photo:ld.photo||null}:null;
 return out},
'POST community/post':async(req,res,b)=>{const u=need(req);limit('cp'+u.id,12,6e5);
 const track=trk(b.track),title=str(b.title,4,120),body=str(b.body,10,4000);
 const id=Number(db.prepare('INSERT INTO posts(uid,track,title,body,created) VALUES(?,?,?,?,?)').run(u.id,track,title,body,Date.now()).lastInsertRowid);award(u.id,'post',id);
 if(!u.track)db.prepare('UPDATE users SET track=? WHERE id=?').run(track,u.id);
 return{id,track}},
'POST community/reply':async(req,res,b)=>{const u=need(req);limit('cr'+u.id,40,6e5);
 const pid=num(b.pid,1,1e9),body=str(b.body,1,1200);
 const post=db.prepare('SELECT uid FROM posts WHERE id=?').get(pid);
 if(!post)throw new HE(404,'notfound');
 const id=Number(db.prepare('INSERT INTO replies(pid,uid,body,created) VALUES(?,?,?,?)').run(pid,u.id,body,Date.now()).lastInsertRowid);award(u.id,'reply',id);
 if(post.uid!==u.id)db.prepare('INSERT INTO notifs(uid,kind,ref,actor,created) VALUES(?,?,?,?,?)').run(post.uid,'reply',String(pid),u.id,Date.now());
 return{id}},
'POST notif/read':async(req)=>{const u=need(req);db.prepare('UPDATE notifs SET seen=1 WHERE uid=? AND seen=0').run(u.id);return{ok:1,unread:0}},
'POST notif/open':async(req,res,b)=>{const u=need(req);const pid=num(b.pid,1,1e9);
 db.prepare("UPDATE notifs SET seen=1 WHERE uid=? AND kind='reply' AND ref=? AND seen=0").run(u.id,String(pid));return{ok:1}},
'POST community/like':async(req,res,b)=>{const u=need(req);limit('cl'+u.id,120,6e5);
 const pid=num(b.pid,1,1e9);if(!db.prepare('SELECT 1 FROM posts WHERE id=?').get(pid))throw new HE(404,'notfound');
 const had=COM.liked.get(pid,u.id);
 if(had)db.prepare('DELETE FROM plikes WHERE pid=? AND uid=?').run(pid,u.id);else db.prepare('INSERT OR IGNORE INTO plikes VALUES(?,?)').run(pid,u.id);
 return{liked:!had,likes:COM.nlike.get(pid).c}},
'POST photo':async(req,res,b)=>{const u=need(req);limit('ph'+u.id,20,6e5);
 const d=typeof b.data==='string'?b.data:'';
 if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]{100,}$/.test(d))throw new HE(400,'invalid');
 if(d.length>2500000)throw new HE(413,'invalid');
 db.prepare('UPDATE users SET photo=? WHERE id=?').run(d,u.id);return{photo:d}},
'DELETE photo':async(req)=>{const u=need(req);db.prepare('UPDATE users SET photo=NULL WHERE id=?').run(u.id);return{ok:1}},
'POST community/join':async(req,res,b)=>{const u=need(req);const track=trk(b.track);db.prepare('UPDATE users SET track=? WHERE id=?').run(track,u.id);return{ok:1,track}},
'POST community/delete':async(req,res,b)=>{const u=need(req);const id=num(b.id,1,1e9);
 const p=db.prepare('SELECT uid FROM posts WHERE id=?').get(id);if(!p)throw new HE(404,'notfound');
 if(p.uid!==u.id&&u.role!=='admin')throw new HE(403,'auth');
 db.prepare('DELETE FROM replies WHERE pid=?').run(id);db.prepare('DELETE FROM plikes WHERE pid=?').run(id);db.prepare('DELETE FROM posts WHERE id=?').run(id);
 return{ok:1}}
});
// ---------- duplicate-submit guard + timing ----------
const DED=new Map(),DEDT=8000;
const DEDROUTES=new Set(['POST community/post','POST community/reply','POST challenge/submit','POST challenge/vote','POST community/join']);
setInterval(()=>{const now=Date.now();for(const[k,v]of DED)if(now-v.t>DEDT)DED.delete(k)},60000).unref();
// ---------- server ----------
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.json':'application/json; charset=utf-8'};
const SEC={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"};

// ---------- generated PWA icons (no binary assets in the repo) ----------
const zlib=require('node:zlib');
const CRC=(()=>{const t=new Int32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c}return t})();
function crc32(b){let c=~0;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&0xff]^(c>>>8);return (~c)>>>0}
function chunk(type,data){const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const t=Buffer.from(type,'latin1');const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([len,t,data,crc])}
function pngIcon(size,pad){
 const W=size,H=size,px=Buffer.alloc(W*H*3,0);
 const bg=[11,12,16],ac=[143,180,232];
 const put=(x,y,c)=>{if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*3;px[i]=c[0];px[i+1]=c[1];px[i+2]=c[2]};
 const u=(v)=>v*size/32;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){ // rounded square background
  const r=u(6),m=u(0.6);
  let inside=true;
  if(x<r+m&&y<r+m){inside=((x-r-m)**2+(y-r-m)**2)<=r*r}
  else if(x>W-r-m&&y<r+m){inside=((x-(W-r-m))**2+(y-r-m)**2)<=r*r}
  else if(x<r+m&&y>H-r-m){inside=((x-r-m)**2+(y-(H-r-m))**2)<=r*r}
  else if(x>W-r-m&&y>H-r-m){inside=((x-(W-r-m))**2+(y-(H-r-m))**2)<=r*r}
  if(inside)put(x,y,bg);
 }
 const k=pad?0.78:1, off=size*(1-k)/2, sc=(v)=>off+v*size/32*k;
 const bar=(x0,x1,y0,y1)=>{for(let y=Math.round(sc(y0));y<Math.round(sc(y1));y++)for(let x=Math.round(sc(x0));x<Math.round(sc(x1));x++)put(x,y,ac)};
 const diag=(x0,y0,x1,y1,w)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*4;for(let i=0;i<=n;i++){const t=i/n,cx=x0+(x1-x0)*t,cy=y0+(y1-y0)*t;for(let dy=-w/2;dy<=w/2;dy+=0.5)for(let dx=-w/2;dx<=w/2;dx+=0.5)if(dx*dx+dy*dy<=(w/2)*(w/2))put(Math.round(sc(cx+dx)),Math.round(sc(cy+dy)),ac)}};
 bar(8,11.2,7,25); bar(20.8,24,7,25); diag(9.6,7.6,16,18.4,3.1); diag(22.4,7.6,16,18.4,3.1);
 const raw=Buffer.alloc((W*3+1)*H);
 for(let y=0;y<H;y++){raw[y*(W*3+1)]=0;px.copy(raw,y*(W*3+1)+1,y*W*3,(y+1)*W*3)}
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(W,0);ihdr.writeUInt32BE(H,4);ihdr[8]=8;ihdr[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
const IB=require('./icons.js');
const ICONS={'/icon-192.png':()=>IB['192'],'/icon-512.png':()=>IB['512'],'/icon-maskable-512.png':()=>IB['maskable'],'/apple-touch-icon.png':()=>IB['apple'],'/icons/mark-192-v2.png':()=>IB['192'],'/icons/mark-512-v2.png':()=>IB['512'],'/icons/mark-maskable-512-v2.png':()=>IB['maskable'],'/icons/mark-180-v2.png':()=>IB['apple']};
const ICONC=new Map(),HTMLC=new Map();
const HTMLHEAD='<link rel="manifest" href="manifest.webmanifest"><link rel="icon" type="image/svg+xml" href="favicon.svg"><link rel="apple-touch-icon" href="/icons/mark-180-v2.png"><meta name="theme-color" content="#08080B">';
const send=(res,s,body,h={})=>{res.writeHead(s,{...SEC,...h});res.end(body)};
const SRV=http.createServer(async(req,res)=>{try{
 req.ip=E.TRUST_PROXY?String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress:req.socket.remoteAddress;
 const url=new URL(req.url,'http://x');
 if(RESTORE_FAILED()){const b=BK.state(),loud={ok:0,alarm:'backup_restore_failed',ts:Date.now(),backup:{enabled:b.enabled,ok:b.ok,restoreState:b.restoreState,lastError:b.lastError||''}};
  if(url.pathname==='/api/health')return send(res,503,JSON.stringify(loud),{'Content-Type':'application/json','Cache-Control':'no-store'});
  return send(res,503,'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mahara</title><div style="font-family:system-ui;background:#08080B;color:#F4F4F6;min-height:100vh;display:grid;place-items:center;text-align:center;padding:24px;line-height:1.8"><div><h1 style="font-size:22px;margin:0 0 12px">الموقع متوقف مؤقتًا لحماية بياناتك</h1><p style="color:#A0A0AC;margin:0 0 8px">Site paused on purpose: the database snapshot could not be restored, so we are not starting from an empty database.</p><p style="color:#A0A0AC;font-size:13px;margin:0">لو محتاج تكلمنا: واتساب +201283070797</p></div></div>',{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Retry-After':'300'})}

 if(url.pathname.startsWith('/api/')){const key=`${req.method} ${url.pathname.slice(5)}`,fn=R[key];if(!fn)return send(res,404,'{"error":"notfound"}',{'Content-Type':'application/json'});
  let b={},raw='';if(req.method!=='GET'){
   if(!/application\/json/.test(req.headers['content-type']||''))throw new HE(415,'invalid');
   const cap=url.pathname==='/api/photo'?2.6e6:256e3,cl=+req.headers['content-length']||0;
   if(cl>cap)throw new HE(413,'invalid');
   for await(const c of req){raw+=c;if(raw.length>cap)throw new HE(413,'invalid')}
   try{b=raw?JSON.parse(raw):{}}catch{throw new HE(400,'invalid')}
   if(!b||typeof b!=='object')throw new HE(400,'invalid')}
  let dk=null;
  if(req.method==='POST'&&DEDROUTES.has(key)){dk=(req.headers.cookie||'')+'|'+key+'|'+crypto.createHash('sha1').update(raw).digest('hex');const hit=DED.get(dk);if(hit&&Date.now()-hit.t<DEDT)return send(res,200,hit.body,{'Content-Type':'application/json','Cache-Control':'no-store'})}
  const t0=Date.now(),out=await fn(req,res,b),ms=Date.now()-t0;
  if(ms>1500)console.warn('[slow]',key,ms+'ms');
  if(dk)DED.set(dk,{t:Date.now(),body:JSON.stringify(out)});
  return send(res,200,JSON.stringify(out),{'Content-Type':'application/json','Cache-Control':'no-store',...(res.getHeader('Set-Cookie')?{'Set-Cookie':res.getHeader('Set-Cookie')}:{})})}
 const vm=/^\/(style\.[0-9a-f]{10}\.css|app\.[0-9a-f]{10}\.js)$/.exec(url.pathname);
 if(vm){const n=vm[1].charAt(0)==='s'?'style.css':'app.js';return send(res,200,fs.readFileSync(path.join(__dirname,n)),{'Content-Type':n==='style.css'?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=31536000, immutable'})}
 if(ICONS[url.pathname]){let b=ICONC.get(url.pathname);if(!b){b=ICONS[url.pathname]();ICONC.set(url.pathname,b)}const imm=url.pathname.indexOf('/icons/')===0;return send(res,200,b,{'Content-Type':'image/png','Cache-Control':imm?'public, max-age=31536000, immutable':'public, max-age=86400'})}
 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'');
 let f=decodeURIComponent(url.pathname);if(f==='/')f='/index.html';const full=path.resolve(__dirname,'.'+f);
 if(path.basename(full)==='exams.json')return send(res,404,'Not found',{'Content-Type':'text/plain'});
 if(path.dirname(full)!==__dirname||!MIME[path.extname(full)]||(path.extname(full)==='.js'&&!['app.js','sw.js'].includes(path.basename(full)))||!fs.existsSync(full))return send(res,404,'Not found',{'Content-Type':'text/plain'});
 if(path.extname(full)==='.html'){let b=HTMLC.get(full);if(!b){const t=fs.readFileSync(full,'utf8');b=Buffer.from(t.replace('href="style.css"','href="/style.'+CSSH+'.css"').replace('src="app.js"','src="/app.'+APPH+'.js"').replace('</head>',HTMLHEAD+'</head>').replace('href="apple-touch-icon.png"','href="/icons/mark-180-v2.png"').replace('content="#0A0714"','content="#08080B"')) ;HTMLC.set(full,b)}return send(res,200,b,{'Content-Type':MIME['.html'],'Cache-Control':'no-cache'})}
 send(res,200,fs.readFileSync(full),{'Content-Type':MIME[path.extname(full)],'Cache-Control':'no-cache'});
}catch(e){const s=e instanceof HE?e.s:500;if(s===500)console.error(e);const h={'Content-Type':'application/json'};const sc=res.getHeader&&res.getHeader('Set-Cookie');send(res,s,JSON.stringify({error:e instanceof HE?e.message:'server'}),h)}});
SRV.requestTimeout=30000;SRV.headersTimeout=20000;SRV.keepAliveTimeout=65000;
SRV.on('clientError',(e,sock)=>{try{sock.destroy()}catch{}});
process.on('unhandledRejection',e=>console.error('[unhandled]',String(e&&e.stack||e).slice(0,300)));
SRV.listen(PORT,()=>console.log(`Mehara on http://localhost:${PORT}  AI: ${provider()||'OFF (set ANTHROPIC_API_KEY or GEMINI_API_KEY)'}`));
const BKR=backupOk?BK.start(db,DBF):{flush:async()=>{}};
for(const sg of['SIGTERM','SIGINT'])process.on(sg,()=>{BKR.flush().finally(()=>process.exit(0))});
const load=f=>JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8'));
const ASSETV=f=>{try{return crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname,f))).digest('hex').slice(0,10)}catch{return '0000000000'}};
const CSSH=ASSETV('style.css'),APPH=ASSETV('app.js');
function ensureCourses(){try{const have=new Set(db.prepare("SELECT json_extract(data,'$.u') u FROM items WHERE type='course'").all().map(r=>r.u));let n=0;
 for(const c of load('courses.json'))if(!have.has(c.u)){addItem('course',{...c,ai:c.t==='english'?'speak':undefined});n++}
 if(n)console.log('[seed] added',n,'courses')}catch(e){console.error('[seed]',String(e.message).slice(0,120))}}
const items=type=>db.prepare('SELECT id,data FROM items WHERE type=? ORDER BY id').all(type).map(r=>({id:r.id,...JSON.parse(r.data)}));
const addItem=(type,d)=>Number(db.prepare('INSERT INTO items(type,data) VALUES(?,?)').run(type,JSON.stringify(d)).lastInsertRowid);
if(!db.prepare("SELECT 1 FROM items WHERE type='company'").get()){
 const first={};for(const c of load('companies.json')){const id=addItem('company',c);if(!first[c.t])first[c.t]=id}
 for(const c of load('courses.json'))addItem('course',{...c,ai:c.t==='english'?'speak':undefined});
}
// ---------- opportunities: opps.json is the source of truth (watcher-managed) ----------
const OPPF=path.join(__dirname,'opps.json');
const sha1s=b=>crypto.createHash('sha1').update(b).digest('hex');
function readOpps(){const j=JSON.parse(fs.readFileSync(OPPF,'utf8'));if(!Array.isArray(j.rows))throw new Error('opps.json rows');return j}
let OPPH='';
function applyOpps(rows,{prune=true}={}){
 const byKey=new Map();
 for(const r of items('opp'))byKey.set(String(r.id||''),{id:r.id,row:r});
 const seen=new Set();let add=0,upd=0,arch=0;
 const q=db.prepare("SELECT id FROM items WHERE type='opp' AND json_extract(data,'$.id')=? LIMIT 1");
 const ins=db.prepare('INSERT INTO items(type,data) VALUES(?,?)'), updq=db.prepare('UPDATE items SET data=? WHERE id=?');
 for(const r of rows){
  if(!r||!r.id)continue; seen.add(String(r.id));
  const hit=q.get(String(r.id));
  const data=JSON.stringify(r);
  if(hit){if(updq.run(data,hit.id).changes)upd++}else{ins.run('opp',data);add++}
 }
 if(prune)for(const r of db.prepare("SELECT id,data FROM items WHERE type='opp'").all()){const d=JSON.parse(r.data),k=String(d.id||'');if(!seen.has(k)&&!d.archived){updq.run(JSON.stringify({...d,archived:1,open:0,state:'follow'}),r.id);arch++}}
 return{add,upd,arch,total:rows.length};
}
function seedOpps(){
 const j=readOpps();
 const have=db.prepare("SELECT count(*) c FROM items WHERE type='opp'").get().c;
 OPPH=sha1s(fs.readFileSync(OPPF));
 if(!have)return applyOpps(j.rows,{prune:false});
 return applyOpps(j.rows);
}
try{const r=seedOpps();console.log('[opps] seeded',JSON.stringify(r))}catch(e){console.error('[opps] seed failed',String(e.message).slice(0,160))}
// one-time cleanup: legacy hardcoded opp rows that now live in opps.json under string ids
try{const t=new Set(readOpps().rows.map(r=>JSON.stringify(r.title)));const del=db.prepare('DELETE FROM items WHERE id=?');
 const gone=db.prepare("SELECT id,data FROM items WHERE type='opp'").all().filter(r=>{const d=JSON.parse(r.data);const realId=d.id&&typeof d.id!=='number';return !realId&&t.has(JSON.stringify(d.title))});
 for(const r of gone)del.run(r.id);
 if(gone.length)console.log('[opps] dropped',gone.length,'legacy duplicate rows')}catch(e){console.error('[opps] cleanup failed',String(e.message).slice(0,160))}
const OPPURL=E.OPPS_URL||'https://raw.githubusercontent.com/mohamedmostafa24681000-wq/mahara/main/opps.json';
async function pullOpps(force){
 try{const r=await fetch(OPPURL,{headers:{'cache-control':'no-cache','user-agent':'mehara-site'}});if(!r.ok)throw new Error('http '+r.status);
  const b=Buffer.from(await r.arrayBuffer()),h=sha1s(b);if(!force&&h===OPPH)return{changed:false};
  const j=JSON.parse(b.toString('utf8'));if(!Array.isArray(j.rows))throw new Error('rows');
  const res=applyOpps(j.rows);OPPH=h;console.log('[opps] pulled',JSON.stringify(res));return{changed:true,...res};
 }catch(e){console.warn('[opps] pull failed',String(e.message).slice(0,120));return{changed:false,error:String(e.message).slice(0,120)}}
}
setInterval(()=>{pullOpps(false)},36e5).unref();

if(!db.prepare('SELECT 1 FROM posts LIMIT 1').get()){
 let tid=db.prepare("SELECT id FROM users WHERE email='team@mehara.local'").get();
 if(!tid){const salt=crypto.randomBytes(16).toString('hex');tid={id:Number(db.prepare("INSERT INTO users(name,email,hash,salt,domain,created,role) VALUES('فريق مِهارة','team@mehara.local',?,?,'both',?,'user')").run(crypto.randomBytes(32).toString('hex'),salt,Date.now()).lastInsertRowid)}}
 const W=[
 ['prog','أهلاً بيكم في مجتمع البرمجة 💻','المكان ده لأسئلة البرمجة: لغات، مشاريع، أخطاء الكود، وأول شغل. اكتب سؤالك في بوست لوحده، وحط اسم اللغة أو الأداة في العنوان عشان اللي يعرف يساعدك بسرعة.\n\nسؤال للبداية: إيه أول حاجة صغيرة عملتها لوحدك من غير ما تخلص كورس؟'],
 ['english','مجتمع الإنجليزي 🗣','اكتب هنا جملة أو موقف اتحرجت فيه بالإنجليزي، وإحنا نساعدك تصيغه صح. تقدر كمان تسأل عن مصطلحات الشغل والانترفيو.\n\nسؤال للبداية: إيه أصعب موقف بالإنجليزي قابلته في تدريب أو مقابلة؟'],
 ['mkt','مجتمع التسويق 📈','كامبينات، سوشيال ميديا، ومحتوى. شارك نتيجة حملة عملتها أو اسأل عن أول كامبين من غير ميزانية.\n\nسؤال للبداية: إيه أول صفحة عملتها، وإيه اللي اتعلمته منها؟'],
 ['data','مجتمع تحليل البيانات 📊','Excel، SQL، Power BI، وبورتفوليو. اسأل عن الداتا سيت المناسب لأول مشروع، أو راجع مع حد شغل جدول أو داشبورد.\n\nسؤال للبداية: بتفضل تبدأ بـ Excel ولا SQL؟ وليه؟'],
 ['biz','مجتمع إدارة الأعمال 🧭','عمليات، استشارات، ودراسات حالة. اسأل عن أول تدريب إداري، وإزاي تجهز CV وسؤال مقابلة ليه.\n\nسؤال للبداية: لو عندك شركة صغيرة، إيه أول حاجة بتنظمها فيها؟'],
 ['mech','مجتمع الميكاترونكس ⚙️','PLC، حساسات، CNC، وصيانة. اسأل عن مشروع تخرج، أو ورشة قريبة منك، أو قطعة مش لاقيها.\n\nسؤال للبداية: إيه أكتر جزء بتحبه في الميكاترونكس؟']];
 for(const[t,ti,bo]of W)db.prepare('INSERT INTO posts(uid,track,title,body,created,pin) VALUES(?,?,?,?,?,1)').run(tid.id,t,ti,bo,Date.now()-864e5)}
ensureCourses();
if(E.ADMIN_EMAIL&&(E.ADMIN_PASSWORD||'').length>=8){const em=E.ADMIN_EMAIL.toLowerCase(),salt=crypto.randomBytes(16).toString('hex');const ex=db.prepare('SELECT id FROM users WHERE email=?').get(em);if(ex)db.prepare("UPDATE users SET hash=?,salt=?,role='admin' WHERE id=?").run(crypto.scryptSync(E.ADMIN_PASSWORD,salt,64).toString('hex'),salt,ex.id);else db.prepare("INSERT INTO users(name,email,hash,salt,domain,created,role) VALUES('Admin',?,?,?,'both',?,'admin')").run(em,crypto.scryptSync(E.ADMIN_PASSWORD,salt,64).toString('hex'),salt,Date.now())}
class HE extends Error{constructor(s,m){super(m);this.s=s}}
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const hashPw=(pw,salt)=>crypto.scryptSync(pw,salt,64).toString('hex');
const hits=new Map();
function limit(key,max,ms){const n=Date.now(),a=(hits.get(key)||[]).filter(x=>n-x<ms);if(a.length>=max)throw new HE(429,'rate');a.push(n);hits.set(key,a)}
setInterval(()=>{const n=Date.now();for(const[k,a]of hits){if(!a.some(x=>n-x<9e5))hits.delete(k)}db.prepare('DELETE FROM sessions WHERE exp<?').run(n)},6e5).unref();
const cookie=(req,k)=>{const m=(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(k+'='));return m?m.slice(k.length+1):null};
function user(req){const t=cookie(req,'sid');if(!t)return null;return db.prepare('SELECT u.id,u.name,u.email,u.domain,u.role,u.track,u.photo FROM sessions s JOIN users u ON u.id=s.uid WHERE s.th=? AND s.exp>?').get(sha(t),Date.now())||null}
function login(res,uid){const t=crypto.randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(t),uid,Date.now()+30*864e5);res.setHeader('Set-Cookie',`sid=${t}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30*86400}${E.NODE_ENV==='production'?'; Secure':''}`)}
const str=(v,min,max)=>{if(typeof v!=='string')throw new HE(400,'invalid');v=v.trim();if(v.length<min||v.length>max)throw new HE(400,'invalid');return v};
const need=(req,adm)=>{const u=user(req);if(!u)throw new HE(401,'auth');if(adm&&u.role!=='admin')throw new HE(403,'auth');return u};
// ---------- points (v3) ----------
const PTS={exam:10,course:15,apply:5,post:3,reply:1},PCAP={exam:3,post:3,reply:5};
function award(uid,kind,ref){if(!PTS[kind])return;const cap=PCAP[kind];
 if(cap){const d=new Date();d.setHours(0,0,0,0);const n=db.prepare('SELECT count(*) c FROM points WHERE uid=? AND kind=? AND created>=?').get(uid,kind,d.getTime()).c;if(n>=cap)return}
 try{db.prepare('INSERT OR IGNORE INTO points(uid,kind,ref,value,created) VALUES(?,?,?,?,?)').run(uid,kind,String(ref),PTS[kind],Date.now())}catch{}}
// ---------- weekly challenge (v4) ----------
function isoWeek(d){const t=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()));const day=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-day+3);
 const first=new Date(Date.UTC(t.getUTCFullYear(),0,4));const fday=(first.getUTCDay()+6)%7;first.setUTCDate(first.getUTCDate()-fday+3);
 return t.getUTCFullYear()+'-W'+String(1+Math.round((t-first)/6048e5)).padStart(2,'0')}
// ---------- AI ----------
const provider=()=>{const p=(E.AI_PROVIDER||'').toLowerCase();if(p==='groq'&&E.GROQ_API_KEY)return'groq';if(p==='claude'&&E.ANTHROPIC_API_KEY)return'claude';if(p==='gemini'&&E.GEMINI_API_KEY)return'gemini';return E.GROQ_API_KEY?'groq':E.ANTHROPIC_API_KEY?'claude':E.GEMINI_API_KEY?'gemini':null};
async function ask(system,messages,max=1200){const p=provider();if(!p)throw new HE(503,'noai');
 try{let r,j;
  if(p==='groq'){r=await fetch((E.GROQ_URL||'https://api.groq.com/openai/v1')+'/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+E.GROQ_API_KEY},body:JSON.stringify({model:E.GROQ_MODEL||'openai/gpt-oss-120b',max_tokens:max,messages:[{role:'system',content:system},...messages]}),signal:AbortSignal.timeout(45000)});j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j.choices[0].message.content||''}
  if(p==='claude'){r=await fetch((E.ANTHROPIC_URL||'https://api.anthropic.com')+'/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':E.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:E.ANTHROPIC_MODEL||'claude-sonnet-4-6',max_tokens:max,system,messages}),signal:AbortSignal.timeout(45000)});j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j.content.filter(b=>b.type==='text').map(b=>b.text).join('')}
  r=await fetch(`${E.GEMINI_URL||'https://generativelanguage.googleapis.com'}/v1beta/models/${E.GEMINI_MODEL||'gemini-2.5-flash'}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':E.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:messages.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:max}}),signal:AbortSignal.timeout(45000)});j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j.candidates[0].content.parts.map(x=>x.text||'').join('')
 }catch(e){console.error('AI error:',String(e.message).slice(0,300));throw new HE(502,'aifail')}}
const BASE='You are the AI assistant inside Mehara, a platform helping Egyptian technical-education students and graduates find internships and skills. Be warm, concrete and concise (under 180 words unless asked). Use simple Markdown only. Language rule: always reply in the same language the user writes in - simple Egyptian Arabic when they write Arabic, English when they write English. A role below that practices English overrides this, but even then, if the learner writes Arabic, add a brief Egyptian Arabic explanation alongside the English practice.';
const MODES={
speak:'Role: English conversation partner for a beginner/intermediate learner. Speak English, keep sentences short, ask ONE question at a time. After each learner reply, add a line starting "Correction:" fixing mistakes (if any) with a one-line reason. Keep the practice in English even if the learner writes Arabic, but after the Correction line you may add one short Egyptian Arabic explanation when the learner seems lost.',
biz:'Role: workplace English coach (emails, meetings, calls). Teach useful phrases with short examples, then give a mini role-play and wait for the learner. Keep phrases and role-play in English; if the learner writes Arabic, explain briefly in Egyptian Arabic, then continue in English.',
itiv:'Role: English interview coach for IT/technical jobs. Ask ONE interview question at a time, then give brief feedback on the learner\'s English and answer. Questions and feedback stay in English; if the learner writes Arabic, add a one-line Egyptian Arabic hint, then continue in English.',
tech:'Role: technical English tutor (documentation, error messages, terminology). Explain terms simply with examples; the learner may write Arabic or English. Reply in the learner\'s language: Egyptian Arabic when they write Arabic (keeping the English technical term in parentheses), English when they write English.',
explain:'Role: explain technical and professional concepts simply with an analogy and a short example. Reply in the learner\'s language (Egyptian Arabic if they write Arabic).',
career:'Role: career advisor for Egyptian students: skills roadmaps, CV tips, internships, interviews. Reply in the learner\'s language, practical and honest, no guarantees.'};
const sysFor=(mode,role)=>mode==='interview'?`${BASE}\nRole: mock interviewer for the job "${String(role).replace(/[\r\n"]/g,' ').slice(0,60)}". Ask ONE question at a time, in English (switch to Arabic only if the candidate does), react briefly to each answer, then ask the next, mixing technical and behavioural questions. When the user message says it was the last question or asks to end, stop asking and write a final report: Strengths, Areas to improve, 3 next steps, and the last line exactly "SCORE: NN/100" (honest integer).`:`${BASE}\n${MODES[mode]}`;
function cleanMsgs(m){if(!Array.isArray(m)||!m.length||m.length>40)throw new HE(400,'invalid');const o=m.map(x=>({role:x&&x.role==='assistant'?'assistant':'user',content:str(x&&x.content,1,4000)}));if(o[0].role!=='user')o.unshift({role:'user',content:'Hello'});return o.reduce((a,x)=>{const l=a[a.length-1];l&&l.role===x.role?l.content+='\n'+x.content:a.push(x);return a},[])}
function parseQs(txt){const m=/\[[\s\S]*\]/.exec(txt.replace(/```json|```/g,''));if(!m)throw new Error('no json');const a=JSON.parse(m[0]);const qs=a.filter(q=>q&&typeof q.q==='string'&&Array.isArray(q.o)&&q.o.length===4&&q.o.every(x=>typeof x==='string')&&Number.isInteger(q.a)&&q.a>=0&&q.a<4).map(q=>({q:q.q.slice(0,300),o:q.o.map(x=>x.slice(0,150)),a:q.a,e:String(q.e||'').slice(0,300)}));if(qs.length<5)throw new Error('few');return qs.slice(0,10)}
// ---------- exam bank (bilingual, rotating sets) ----------
const EXB=(()=>{const j=require('./exams.json'),k=+j.k||4;if(!j.tracks||typeof j.tracks!=='object')throw new Error('exams.json: tracks');
 for(const t of TRACKS){const s=j.tracks[t];if(!Array.isArray(s)||s.length!==k)throw new Error('exams.json: track '+t);for(const x of s){if(!Array.isArray(x.qs)||x.qs.length!==10)throw new Error('exams.json: set '+x.id)}}return j})();
const EXK=+EXB.k||4, EXEPOCH=Date.UTC(2026,0,1);
const EXN=TRACKS.reduce((a,t)=>a+EXB.tracks[t].reduce((b,s)=>b+s.qs.length,0),0);
const EXS=TRACKS.reduce((a,t)=>a+EXB.tracks[t].length,0);
const EXDF=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'});
const exToday=()=>{const p=EXDF.formatToParts(new Date()),g=k=>+p.find(x=>x.type===k).value;return {y:g('year'),m:g('month'),d:g('day'),date:EXDF.format(new Date())}};
const exDay=()=>{const t=exToday();return Math.floor((Date.UTC(t.y,t.m-1,t.d)-EXEPOCH)/864e5)};
const exHash=n=>{let h=2166136261;for(const c of String(n)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const exSet=(t,uid)=>{const day=exDay(),i=((day+(uid?exHash(uid)%EXK:0))%EXK+EXK)%EXK;return {i,day,set:EXB.tracks[t][i]}};
const exTrack=(v,u)=>TRACKS.includes(v)?v:(u&&TRACKS.includes(u.track)?u.track:'prog');
// ---------- routes ----------
const R={
'GET catalog':async()=>({companies:items('company'),courses:items('course'),opps:items('opp').filter(o=>!o.archived),ai:!!provider(),exams:{questions:EXN,sets:EXS,k:EXK}}),
'GET exam/plan':async(req)=>{const u=user(req),t=exToday();return{date:t.date,day:exDay(),k:EXK,sets:EXS,questions:EXN,tracks:TRACKS.map(k=>{const s=exSet(k,u&&u.id);return{t:k,setId:s.set.id,setNo:s.i+1,n:s.set.qs.length}})}},
'GET exam/today':async(req)=>{const u=user(req),q=new URL(req.url,'http://x').searchParams,t=exTrack(q.get('t'),u),s=exSet(t,u&&u.id),tp=exToday();return{track:t,setId:s.set.id,setNo:s.i+1,k:EXK,date:tp.date,n:s.set.qs.length,qs:s.set.qs.map(x=>({c:x.c,q:x.q,o:x.o,a:x.a,e:x.e}))}},
'GET health':async()=>{const b=BK.state();let alarm='ok';if(RESTORE_FAILED())alarm='backup_restore_failed';else if(b.enabled&&!b.ok)alarm='backup_save_failing';else if(b.enabled&&(b.loopAgoSec==null||b.loopAgoSec>300))alarm='backup_loop_dead';return {ok:alarm==='ok'?1:0,alarm,ts:Date.now(),db:db.prepare('SELECT 1 x').get().x,backup:{enabled:b.enabled,ok:b.ok,saves:b.saves,restores:b.restores,restoreState:b.restoreState,snapshotBytes:b.snapshotBytes,lastSaveAgoSec:b.lastSaveAgoSec,loopAgoSec:b.loopAgoSec,lastError:b.lastError||''}}},
'GET journey':async(req)=>{const u=user(req),J=require('./journey.json');
 const byUrl=new Map(items('course').map(c=>[c.u,c]));
 let en=new Set(),ex=[],pst=new Set();
 if(u){en=new Set(db.prepare('SELECT cid FROM enroll WHERE uid=?').all(u.id).map(r=>r.cid));
  ex=db.prepare("SELECT data FROM results WHERE uid=? AND kind='exam'").all(u.id).map(r=>{try{return JSON.parse(r.data)}catch{return{}}});
  pst=new Set(db.prepare('SELECT DISTINCT track FROM posts WHERE uid=?').all(u.id).map(r=>r.track))}
 const nz=x=>String(x||'').replace(/\s+/g,' ').trim().toLowerCase(),out={};
 for(const[t,v]of Object.entries(J)){let total=0,done=0,cur=-1;const stg=[];
  for(const s of v.stages){
   const cs=(s.cs||[]).map(url=>{const c=byUrl.get(url);return c?{id:c.id,n:c.n,p:c.p,u:c.u,done:en.has(c.id)}:{n:url,u:url,p:'',done:false}});
   const cd=cs.filter(c=>c.done).length,exd=ex.some(r=>nz(r.topic)===nz(s.ex)&&+r.total>0&&(+r.score/+r.total)>=0.6),pjd=pst.has(t);
   const parts=cs.length+2,got=cd+(exd?1:0)+(pjd?1:0);
   total+=parts;done+=got;if(cur<0&&got<parts)cur=stg.length;
   stg.push({k:s.k,n:s.n,g:s.g,cs,ex:{topic:s.ex,done:exd},pj:{n:s.pjn,done:pjd},pct:Math.round(got/parts*100)});
  }
  out[t]={nm:v.nm,stages:stg,cur:cur<0?stg.length-1:cur,pct:total?Math.round(done/total*100):0,done,total};
 }
 return {tracks:out,me:u?{track:u.track}:null};},
'GET me':async(req)=>{const u=need(req);u.unread=db.prepare('SELECT count(*) c FROM notifs WHERE uid=? AND seen=0').get(u.id).c;return{user:u,results:db.prepare('SELECT kind,data,created FROM results WHERE uid=? ORDER BY id DESC LIMIT 200').all(u.id).map(r=>({kind:r.kind,data:JSON.parse(r.data),created:r.created})),enroll:db.prepare('SELECT cid FROM enroll WHERE uid=?').all(u.id).map(r=>r.cid),apps:db.prepare('SELECT oid,status,created FROM apps WHERE uid=?').all(u.id)}},
'POST refresh':async(req,res)=>{const sec=E.REFRESH_SECRET||'';if(!sec)throw new HE(503,'disabled');const got=String(req.headers['x-refresh-secret']||'');if(got.length!==sec.length||!crypto.timingSafeEqual(Buffer.from(got),Buffer.from(sec)))throw new HE(401,'auth');limit('ref'+req.ip,20,6e5);const r=await pullOpps(true);return{ok:1,...r}},
'POST register':async(req,res,b)=>{limit('reg'+req.ip,60,9e5);const name=str(b.name,2,60),email=str(b.email,5,120).toLowerCase();limit('regE'+email,3,864e5);const pw=str(b.password,8,200),domain=['voc','tech','both'].includes(b.domain)?b.domain:'both';if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw new HE(400,'invalid');
 const salt=crypto.randomBytes(16).toString('hex');let id;try{id=db.prepare('INSERT INTO users(name,email,hash,salt,domain,created) VALUES(?,?,?,?,?,?)').run(name,email,hashPw(pw,salt),salt,domain,Date.now()).lastInsertRowid}catch{throw new HE(409,'exists')}login(res,id);return{user:{id:Number(id),name,email,domain,role:'user'}}},
'POST login':async(req,res,b)=>{limit('log'+req.ip,60,9e5);const email=str(b.email,3,120).toLowerCase();limit('logE'+email,10,9e5);const pw=str(b.password,1,200),u=db.prepare('SELECT * FROM users WHERE email=?').get(email);const ok=u&&crypto.timingSafeEqual(Buffer.from(hashPw(pw,u.salt),'hex'),Buffer.from(u.hash,'hex'));if(!ok)throw new HE(401,'creds');login(res,u.id);return{user:{id:u.id,name:u.name,email:u.email,domain:u.domain,role:u.role}}},
'POST logout':async(req,res)=>{const t=cookie(req,'sid');if(t)db.prepare('DELETE FROM sessions WHERE th=?').run(sha(t));res.setHeader('Set-Cookie','sid=; HttpOnly; Path=/; Max-Age=0');return{ok:1}},
'PUT profile':async(req,res,b)=>{const u=need(req);if(!['voc','tech','both'].includes(b.domain))throw new HE(400,'invalid');db.prepare('UPDATE users SET domain=? WHERE id=?').run(b.domain,u.id);return{user:{...u,domain:b.domain}}},
'POST advisor':async(req,res,b)=>{const u=need(req);if(!Array.isArray(b.answers)||b.answers.length>20||!Array.isArray(b.recs)||b.recs.length>6)throw new HE(400,'invalid');const recs=b.recs.map(r=>{if(!TRACKS.includes(r.t)||!(r.pc>=0&&r.pc<=100))throw new HE(400,'invalid');return{t:r.t,pc:Math.round(r.pc)}});db.prepare('INSERT INTO results(uid,kind,data,created) VALUES(?,?,?,?)').run(u.id,'advisor',JSON.stringify({answers:b.answers.map(n=>n|0),recs}),Date.now());return{ok:1}},
'POST result':async(req,res,b)=>{const u=need(req),d=b.data||{};let data;if(b.kind==='exam'){const total=+d.total,score=+d.score;if(!(total>=1&&total<=50&&score>=0&&score<=total))throw new HE(400,'invalid');data={topic:str(d.topic,1,80),score:score|0,total:total|0};
 if(d.setId!=null)data.setId=str(d.setId,1,24);
 if(Array.isArray(d.qids)&&d.qids.length&&d.qids.length<=10)data.qids=d.qids.slice(0,10).map(x=>str(String(x),1,24));}else if(b.kind==='interview'){const s=+d.score;if(!(s>=0&&s<=100))throw new HE(400,'invalid');data={role:str(d.role,1,60),score:s|0}}else throw new HE(400,'invalid');const rid=Number(db.prepare('INSERT INTO results(uid,kind,data,created) VALUES(?,?,?,?)').run(u.id,b.kind,JSON.stringify(data),Date.now()).lastInsertRowid);if(b.kind==='exam')award(u.id,'exam',rid);return{ok:1}},
'POST enroll':async(req,res,b)=>{const u=need(req);if(!db.prepare("SELECT 1 FROM items WHERE id=? AND type='course'").get(b.id|0))throw new HE(400,'invalid');db.prepare('INSERT OR IGNORE INTO enroll VALUES(?,?)').run(u.id,b.id|0);award(u.id,'course',b.id|0);return{ok:1}},
'POST ai':async(req,res,b)=>{const u=need(req);limit('ai'+u.id,40,6e5);if(b.mode!=='interview'&&!MODES[b.mode])throw new HE(400,'invalid');return{text:(await ask(sysFor(b.mode,b.role),cleanMsgs(b.messages))).trim()}},
'POST ai/exam':async(req,res,b)=>{const u=need(req);limit('ai'+u.id,40,6e5);const topic=str(b.topic,2,80).replace(/[\r\n"]/g,' '),lv=['easy','medium','hard'].includes(b.level)?b.level:'medium';
 const sys=`${BASE}\nYou write multiple-choice exams. Output ONLY a JSON array, no prose, no code fences.`,msg=`Write 10 ${lv}-level multiple-choice questions about "${topic}" for a student/junior. Each item: {"q":"question","o":["opt A","opt B","opt C","opt D"],"a":<index 0-3 of the single correct option>,"e":"one-sentence explanation"}. Vary the position of the correct answer. Use the same language as the topic (Arabic topic -> Arabic questions). Only include facts you are sure about.`;
 for(let i=0;i<2;i++){try{return{questions:parseQs(await ask(sys,[{role:'user',content:msg}],3500))}}catch(e){if(e instanceof HE)throw e}}throw new HE(502,'aifail')}};
const num=(v,a,b)=>{v=+v;if(!(v>=a&&v<=b))throw new HE(400,'invalid');return v};
const s2=(v,max,min=1)=>{if(Array.isArray(v)){if(v.length!==2)throw new HE(400,'invalid');return v.map(x=>str(String(x),min,max))}return str(String(v==null?'':v),min,max)};
const trk=v=>{if(!TRACKS.includes(v))throw new HE(400,'invalid');return v};
const url=v=>{if(v==null||v==='')return undefined;v=str(v,1,300);if(!/^https?:\/\/[^\s"'<>]+$/.test(v))throw new HE(400,'invalid');return v};
const SCH={
company:b=>({n:s2(b.n,100),t:trk(b.t),ci:s2(b.ci,80),a:s2(b.a,300,0),r:s2(b.r,200,0),u:url(b.u)}),
course:b=>({n:s2(b.n,150),p:str(b.p,1,60),t:trk(b.t),u:url(b.u),f:+b.f?1:0,pc:+b.f?0:num(b.pc||0,0,1e6),l:b.l==='ar'?'ar':'en',lv:['b','i','a'].includes(b.lv)?b.lv:'b',h:b.h?num(b.h,0,2000):undefined,note:b.note?str(b.note,1,100):undefined,ai:MODES[b.ai]?b.ai:undefined}),
opp:b=>{if(!db.prepare("SELECT 1 FROM items WHERE id=? AND type='company'").get(b.cid|0))throw new HE(400,'invalid');if(!/^\d{4}-\d{2}-\d{2}$/.test(b.dl||''))throw new HE(400,'invalid');return{title:s2(b.title,120),cid:b.cid|0,t:trk(b.t),dur:s2(b.dur,60),pay:s2(b.pay,60),dl:b.dl||null,rolling:+b.rolling===1?1:0,org:b.org||'',u:s2(b.u,300,0),loc:b.loc||'',paid:b.paid||'',open:+b.open===0?0:1,req:s2(b.req,600,0),desc:s2(b.desc,800,0)}}};
const STATUS=['applied','review','interview','accepted','rejected'],PAGES=['index','advisor','internships','companies','courses','community','leaderboard','challenge','exam','interview','tutor','account','legal'];
Object.assign(R,{
'POST apply':async(req,res,b)=>{const u=need(req);const o=db.prepare("SELECT data FROM items WHERE id=? AND type='opp'").get(b.id|0);if(!o)throw new HE(400,'invalid');const d=JSON.parse(o.data);if(d.state!=='open'||!d.open||(!d.rolling&&d.dl&&d.dl<new Date().toISOString().slice(0,10)))throw new HE(409,'closed');try{db.prepare('INSERT INTO apps(uid,oid,status,created) VALUES(?,?,?,?)').run(u.id,b.id|0,'applied',Date.now())}catch{throw new HE(409,'dup')}award(u.id,'apply',b.id|0);return{ok:1}},
'POST password':async(req,res,b)=>{const u=need(req);limit('pw'+u.id,10,9e5);const r=db.prepare('SELECT * FROM users WHERE id=?').get(u.id),np=str(b.newPassword,8,200);if(!crypto.timingSafeEqual(Buffer.from(hashPw(str(b.password,1,200),r.salt),'hex'),Buffer.from(r.hash,'hex')))throw new HE(401,'creds');const salt=crypto.randomBytes(16).toString('hex');db.prepare('UPDATE users SET hash=?,salt=? WHERE id=?').run(hashPw(np,salt),salt,u.id);return{ok:1}},
'POST admin/save':async(req,res,b)=>{need(req,1);if(!SCH[b.type])throw new HE(400,'invalid');const d=SCH[b.type](b.data||{});if(b.id){if(!db.prepare('UPDATE items SET data=? WHERE id=? AND type=?').run(JSON.stringify(d),b.id|0,b.type).changes)throw new HE(404,'invalid')}else addItem(b.type,d);return{ok:1}},
'POST admin/delete':async(req,res,b)=>{need(req,1);if(!SCH[b.type])throw new HE(400,'invalid');const id=b.id|0;if(b.type==='company')for(const o of items('opp').filter(o=>o.cid===id)){db.prepare('DELETE FROM apps WHERE oid=?').run(o.id);db.prepare('DELETE FROM items WHERE id=?').run(o.id)}if(b.type==='opp')db.prepare('DELETE FROM apps WHERE oid=?').run(id);if(b.type==='course')db.prepare('DELETE FROM enroll WHERE cid=?').run(id);db.prepare('DELETE FROM items WHERE id=? AND type=?').run(id,b.type);return{ok:1}},
'POST account/delete':async(req,res,b)=>{const u=need(req);if(str(b.confirm,1,40)!=='DELETE')throw new HE(400,'invalid');
 for(const p of db.prepare('SELECT id FROM posts WHERE uid=?').all(u.id)){db.prepare('DELETE FROM replies WHERE pid=?').run(p.id);db.prepare('DELETE FROM plikes WHERE pid=?').run(p.id)}
 db.prepare('DELETE FROM posts WHERE uid=?').run(u.id);db.prepare('DELETE FROM replies WHERE uid=?').run(u.id);db.prepare('DELETE FROM plikes WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM notifs WHERE uid=? OR actor=?').run(u.id,u.id);db.prepare('DELETE FROM leaders WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM points WHERE uid=?').run(u.id);
 for(const s of db.prepare('SELECT id FROM chsubs WHERE uid=?').all(u.id))db.prepare('DELETE FROM chvotes WHERE sub=?').run(s.id);
 db.prepare('DELETE FROM chvotes WHERE voter=?').run(u.id);db.prepare('DELETE FROM chsubs WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM results WHERE uid=?').run(u.id);db.prepare('DELETE FROM enroll WHERE uid=?').run(u.id);db.prepare('DELETE FROM apps WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM sessions WHERE uid=?').run(u.id);db.prepare('DELETE FROM users WHERE id=?').run(u.id);
 res.setHeader('Set-Cookie','sid=; HttpOnly; Path=/; Max-Age=0');return{ok:1}},
'GET admin/apps':async(req)=>{need(req,1);return{apps:db.prepare('SELECT a.uid,a.oid,a.status,a.created,u.name,u.email FROM apps a JOIN users u ON u.id=a.uid ORDER BY a.created DESC LIMIT 500').all()}},
'POST admin/status':async(req,res,b)=>{need(req,1);if(!STATUS.includes(b.status))throw new HE(400,'invalid');db.prepare('UPDATE apps SET status=? WHERE uid=? AND oid=?').run(b.status,b.uid|0,b.oid|0);return{ok:1}},
'POST assistant':async(req,res,b)=>{const u=user(req);limit(u?'ai'+u.id:'aig'+req.ip,u?40:15,6e5);const en=b.lang==='en',td=new Date().toISOString().slice(0,10);
 const cn=Object.fromEntries(items('company').map(c=>[c.id,[].concat(c.n)[0]]));
 const open=items('opp').filter(o=>o.open&&(o.rolling||o.dl>=td)).slice(0,20).map(o=>`#${o.id} ${[].concat(o.title)[en?1:0]} @ ${o.org?[].concat(o.org)[en?1:0]:cn[o.cid]} (${o.t}, ${o.rolling?'rolling deadline':('deadline '+o.dl)})`).join('\n');
 const crs=items('course').slice(0,40).map(c=>`${[].concat(c.n)[0]} [${c.p}, ${c.t}, ${c.f?'free':'paid'}]`).join('; ');
 let me='Guest (not logged in).';if(u){const adv=db.prepare("SELECT data FROM results WHERE uid=? AND kind='advisor' ORDER BY id DESC LIMIT 1").get(u.id),ap=db.prepare('SELECT oid,status FROM apps WHERE uid=?').all(u.id);me=`User: ${u.name}. Top tracks: ${adv?JSON.parse(adv.data).recs.map(r=>r.t+' '+r.pc+'%').join(', '):'none yet'}. Applications: ${ap.map(a=>'#'+a.oid+' '+a.status).join(', ')||'none'}.`}
 const sys=`${BASE}\nRole: the voice/chat assistant of the Mehara site; user is on page "${String(b.page||'').slice(0,20)}". Reply in the language of the user\'s latest message: simple Egyptian Arabic if they write Arabic, English if they write English. Use at most 60 words, plain text, no Markdown or lists (replies may be read aloud). Use ONLY the site data below for facts about companies, opportunities and courses; if something is not there, say you don't know. Never invent opportunities.\nTo open a page, end your reply with [[GO:page]] and only when the user asks to open or go somewhere. Pages: ${PAGES.join(', ')}. Tracks: prog (Programming), english, mkt (Digital Marketing), data (Data Analysis), biz (Business), mech (Mechatronics).\n${me}\nCompanies: ${Object.values(cn).length}. Open internships:\n${open||'none'}\nCourses: ${crs}`;
 return{text:(await ask(sys,cleanMsgs(b.messages).slice(-12),500)).trim()}},
});
// ---------- community (v2 feature) ----------
const COM={
 posts:db.prepare("SELECT p.id,p.uid,p.title,p.body,p.created,p.pin,u.name,u.photo FROM posts p JOIN users u ON u.id=p.uid WHERE p.track=? ORDER BY p.pin DESC,p.id DESC LIMIT 60"),
 one:db.prepare("SELECT p.id,p.uid,p.track,p.title,p.body,p.created,p.pin,u.name,u.photo FROM posts p JOIN users u ON u.id=p.uid WHERE p.id=?"),
 nposts:db.prepare("SELECT track,count(*) c FROM posts GROUP BY track"),
 nmem:db.prepare("SELECT track,count(*) c FROM users WHERE track IS NOT NULL GROUP BY track"),
 nrep:db.prepare("SELECT count(*) c FROM replies WHERE pid=?"),
 nlike:db.prepare("SELECT count(*) c FROM plikes WHERE pid=?"),
 liked:db.prepare("SELECT 1 FROM plikes WHERE pid=? AND uid=?"),
 thread:db.prepare("SELECT r.id,r.uid,r.body,r.created,u.name,u.photo FROM replies r JOIN users u ON u.id=r.uid WHERE r.pid=? ORDER BY r.id LIMIT 300")};
const comPost=(p,uid)=>({id:p.id,uid:p.uid,title:p.title,body:p.body,created:p.created,pin:p.pin,name:p.name,photo:p.photo||null,replies:COM.nrep.get(p.id).c,likes:COM.nlike.get(p.id).c,liked:!!COM.liked.get(p.id,uid),mine:p.uid===uid});
Object.assign(R,{
'GET challenge':async(req)=>{const u=need(req);const week=isoWeek(new Date());
 const rows=db.prepare('SELECT id,track,title,body FROM challenges WHERE week=?').all(week);
 const tracks=[];
 for(const t of TRACKS){const ch=rows.find(r=>r.track===t)||null;let subs=[],mine=null,voted=null;
  if(ch){
   subs=db.prepare('SELECT s.id,s.uid,s.body,usr.name,usr.photo,(SELECT count(*) FROM chvotes v WHERE v.sub=s.id) votes FROM chsubs s JOIN users usr ON usr.id=s.uid WHERE s.cid=? ORDER BY votes DESC,s.id LIMIT 100').all(ch.id)
    .map(s=>({id:s.id,body:s.body,name:s.name,photo:s.photo||null,votes:s.votes,mine:s.uid===u.id}));
   const m=subs.find(s=>s.mine);mine=m?{id:m.id,body:m.body}:null;
   const v=db.prepare('SELECT sub FROM chvotes WHERE cid=? AND voter=?').get(ch.id,u.id);voted=v?v.sub:null}
  tracks.push({t,ch:ch?{id:ch.id,title:ch.title,body:ch.body}:null,subs,mine,voted})}
 return{week,tracks}},
'POST challenge/submit':async(req,res,b)=>{const u=need(req);limit('chs'+u.id,20,6e5);
 const cid=num(b.cid,1,1e9),body=str(b.body,10,2000);
 if(!db.prepare('SELECT 1 FROM challenges WHERE id=?').get(cid))throw new HE(404,'notfound');
 db.prepare('INSERT INTO chsubs(cid,uid,body,created) VALUES(?,?,?,?) ON CONFLICT(cid,uid) DO UPDATE SET body=excluded.body').run(cid,u.id,body,Date.now());
 return{ok:1}},
'POST challenge/vote':async(req,res,b)=>{const u=need(req);limit('chv'+u.id,60,6e5);
 const cid=num(b.cid,1,1e9),sub=num(b.sub,1,1e9);
 const s=db.prepare('SELECT id,uid,cid FROM chsubs WHERE id=?').get(sub);
 if(!s||s.cid!==cid)throw new HE(400,'invalid');
 if(s.uid===u.id)throw new HE(400,'selfvote');
 db.prepare('DELETE FROM chvotes WHERE cid=? AND voter=?').run(cid,u.id);
 db.prepare('INSERT INTO chvotes(cid,voter,sub,created) VALUES(?,?,?,?)').run(cid,u.id,sub,Date.now());
 return{ok:1}},
'GET admin/leaders':async(req)=>{need(req,1);
 return{rows:db.prepare('SELECT l.track,l.uid,u.name,u.email FROM leaders l JOIN users u ON u.id=l.uid').all(),
        users:db.prepare('SELECT id,name,email,track FROM users ORDER BY id DESC LIMIT 500').all()}},
'POST admin/leader':async(req,res,b)=>{need(req,1);const track=trk(b.track),uid=num(b.uid,1,1e9);
 if(!db.prepare('SELECT 1 FROM users WHERE id=?').get(uid))throw new HE(400,'invalid');
 db.prepare('INSERT INTO leaders(track,uid,created) VALUES(?,?,?) ON CONFLICT(track) DO UPDATE SET uid=excluded.uid').run(track,uid,Date.now());
 return{ok:1}},
'POST admin/leader/delete':async(req,res,b)=>{need(req,1);const track=trk(b.track);
 db.prepare('DELETE FROM leaders WHERE track=?').run(track);return{ok:1}},
'GET admin/challenges':async(req)=>{need(req,1);
 return{week:isoWeek(new Date()),rows:db.prepare('SELECT c.id,c.week,c.track,c.title,c.body,(SELECT count(*) FROM chsubs s WHERE s.cid=c.id) subs,(SELECT count(*) FROM chvotes v WHERE v.cid=c.id) votes FROM challenges c ORDER BY c.week DESC,c.id DESC LIMIT 60').all()}},
'POST admin/challenge':async(req,res,b)=>{need(req,1);
 const week=str(b.week,7,8),track=trk(b.track),title=str(b.title,4,120),body=str(b.body,10,2000);
 if(!/^\d{4}-W\d{2}$/.test(week))throw new HE(400,'invalid');
 db.prepare('INSERT INTO challenges(week,track,title,body,created) VALUES(?,?,?,?,?) ON CONFLICT(week,track) DO UPDATE SET title=excluded.title,body=excluded.body').run(week,track,title,body,Date.now());
 return{ok:1,week,track}},
'POST admin/challenge/delete':async(req,res,b)=>{need(req,1);const id=num(b.id,1,1e9);
 db.prepare('DELETE FROM chvotes WHERE cid=?').run(id);db.prepare('DELETE FROM chsubs WHERE cid=?').run(id);db.prepare('DELETE FROM challenges WHERE id=?').run(id);return{ok:1}},
'GET leaderboard':async(req)=>{const u=need(req);
 const rows=db.prepare("SELECT u.id,u.name,u.photo,u.track,COALESCE(SUM(p.value),0) pts FROM users u LEFT JOIN points p ON p.uid=u.id GROUP BY u.id HAVING pts>0 ORDER BY pts DESC,u.id").all();
 const all=rows.map((r,i)=>({rank:i+1,id:r.id,name:r.name,photo:r.photo||null,track:r.track||null,pts:r.pts}));
 const tracks={};for(const t of TRACKS)tracks[t]=all.filter(x=>x.track===t).slice(0,10);
 const mine=db.prepare('SELECT kind,SUM(value) v,COUNT(*) n FROM points WHERE uid=? GROUP BY kind').all(u.id);
 return{board:all.slice(0,20),tracks,total:all.length,me:all.find(x=>x.id===u.id)||{rank:null,id:u.id,name:u.name,photo:u.photo||null,track:u.track||null,pts:0},mine}},
'GET community':async(req)=>{
 const q=new URL(req.url,'http://x').searchParams,u=user(req),uid=u?u.id:-1,sel=q.get('t');
 const track=TRACKS.includes(sel)?sel:(u&&TRACKS.includes(u.track)?u.track:'prog');
 const pc=Object.fromEntries(COM.nposts.all().map(r=>[r.track,r.c])),mc=Object.fromEntries(COM.nmem.all().map(r=>[r.track,r.c]));
 const posts=COM.posts.all(track).map(p=>comPost(p,uid));
 const out={track,tracks:TRACKS.map(t=>({t,posts:pc[t]||0,members:mc[t]||0})),posts,me:u?{id:u.id,name:u.name,track:u.track||null}:null};
 const pid=+(q.get('p')||0);
 if(pid){const p=posts.find(x=>x.id===pid)||(()=>{const r=COM.one.get(pid);return r?{...comPost(r,uid),track:r.track}:null})();
  if(p)out.post={...p,thread:COM.thread.all(pid).map(r=>({id:r.id,uid:r.uid,body:r.body,created:r.created,name:r.name,photo:r.photo||null,mine:r.uid===uid}))}}
 const ld=db.prepare('SELECT l.uid,u.name,u.photo FROM leaders l JOIN users u ON u.id=l.uid WHERE l.track=?').get(track);
 out.leader=ld?{uid:ld.uid,name:ld.name,photo:ld.photo||null}:null;
 return out},
'POST community/post':async(req,res,b)=>{const u=need(req);limit('cp'+u.id,12,6e5);
 const track=trk(b.track),title=str(b.title,4,120),body=str(b.body,10,4000);
 const id=Number(db.prepare('INSERT INTO posts(uid,track,title,body,created) VALUES(?,?,?,?,?)').run(u.id,track,title,body,Date.now()).lastInsertRowid);award(u.id,'post',id);
 if(!u.track)db.prepare('UPDATE users SET track=? WHERE id=?').run(track,u.id);
 return{id,track}},
'POST community/reply':async(req,res,b)=>{const u=need(req);limit('cr'+u.id,40,6e5);
 const pid=num(b.pid,1,1e9),body=str(b.body,1,1200);
 const post=db.prepare('SELECT uid FROM posts WHERE id=?').get(pid);
 if(!post)throw new HE(404,'notfound');
 const id=Number(db.prepare('INSERT INTO replies(pid,uid,body,created) VALUES(?,?,?,?)').run(pid,u.id,body,Date.now()).lastInsertRowid);award(u.id,'reply',id);
 if(post.uid!==u.id)db.prepare('INSERT INTO notifs(uid,kind,ref,actor,created) VALUES(?,?,?,?,?)').run(post.uid,'reply',String(pid),u.id,Date.now());
 return{id}},
'POST notif/read':async(req)=>{const u=need(req);db.prepare('UPDATE notifs SET seen=1 WHERE uid=? AND seen=0').run(u.id);return{ok:1,unread:0}},
'POST notif/open':async(req,res,b)=>{const u=need(req);const pid=num(b.pid,1,1e9);
 db.prepare("UPDATE notifs SET seen=1 WHERE uid=? AND kind='reply' AND ref=? AND seen=0").run(u.id,String(pid));return{ok:1}},
'POST community/like':async(req,res,b)=>{const u=need(req);limit('cl'+u.id,120,6e5);
 const pid=num(b.pid,1,1e9);if(!db.prepare('SELECT 1 FROM posts WHERE id=?').get(pid))throw new HE(404,'notfound');
 const had=COM.liked.get(pid,u.id);
 if(had)db.prepare('DELETE FROM plikes WHERE pid=? AND uid=?').run(pid,u.id);else db.prepare('INSERT OR IGNORE INTO plikes VALUES(?,?)').run(pid,u.id);
 return{liked:!had,likes:COM.nlike.get(pid).c}},
'POST photo':async(req,res,b)=>{const u=need(req);limit('ph'+u.id,20,6e5);
 const d=typeof b.data==='string'?b.data:'';
 if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]{100,}$/.test(d))throw new HE(400,'invalid');
 if(d.length>2500000)throw new HE(413,'invalid');
 db.prepare('UPDATE users SET photo=? WHERE id=?').run(d,u.id);return{photo:d}},
'DELETE photo':async(req)=>{const u=need(req);db.prepare('UPDATE users SET photo=NULL WHERE id=?').run(u.id);return{ok:1}},
'POST community/join':async(req,res,b)=>{const u=need(req);const track=trk(b.track);db.prepare('UPDATE users SET track=? WHERE id=?').run(track,u.id);return{ok:1,track}},
'POST community/delete':async(req,res,b)=>{const u=need(req);const id=num(b.id,1,1e9);
 const p=db.prepare('SELECT uid FROM posts WHERE id=?').get(id);if(!p)throw new HE(404,'notfound');
 if(p.uid!==u.id&&u.role!=='admin')throw new HE(403,'auth');
 db.prepare('DELETE FROM replies WHERE pid=?').run(id);db.prepare('DELETE FROM plikes WHERE pid=?').run(id);db.prepare('DELETE FROM posts WHERE id=?').run(id);
 return{ok:1}}
});
// ---------- duplicate-submit guard + timing ----------
const DED=new Map(),DEDT=8000;
const DEDROUTES=new Set(['POST community/post','POST community/reply','POST challenge/submit','POST challenge/vote','POST community/join']);
setInterval(()=>{const now=Date.now();for(const[k,v]of DED)if(now-v.t>DEDT)DED.delete(k)},60000).unref();
// ---------- server ----------
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.json':'application/json; charset=utf-8'};
const SEC={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"};

// ---------- generated PWA icons (no binary assets in the repo) ----------
const zlib=require('node:zlib');
const CRC=(()=>{const t=new Int32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c}return t})();
function crc32(b){let c=~0;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&0xff]^(c>>>8);return (~c)>>>0}
function chunk(type,data){const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const t=Buffer.from(type,'latin1');const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([len,t,data,crc])}
function pngIcon(size,pad){
 const W=size,H=size,px=Buffer.alloc(W*H*3,0);
 const bg=[11,12,16],ac=[143,180,232];
 const put=(x,y,c)=>{if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*3;px[i]=c[0];px[i+1]=c[1];px[i+2]=c[2]};
 const u=(v)=>v*size/32;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){ // rounded square background
  const r=u(6),m=u(0.6);
  let inside=true;
  if(x<r+m&&y<r+m){inside=((x-r-m)**2+(y-r-m)**2)<=r*r}
  else if(x>W-r-m&&y<r+m){inside=((x-(W-r-m))**2+(y-r-m)**2)<=r*r}
  else if(x<r+m&&y>H-r-m){inside=((x-r-m)**2+(y-(H-r-m))**2)<=r*r}
  else if(x>W-r-m&&y>H-r-m){inside=((x-(W-r-m))**2+(y-(H-r-m))**2)<=r*r}
  if(inside)put(x,y,bg);
 }
 const k=pad?0.78:1, off=size*(1-k)/2, sc=(v)=>off+v*size/32*k;
 const bar=(x0,x1,y0,y1)=>{for(let y=Math.round(sc(y0));y<Math.round(sc(y1));y++)for(let x=Math.round(sc(x0));x<Math.round(sc(x1));x++)put(x,y,ac)};
 const diag=(x0,y0,x1,y1,w)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*4;for(let i=0;i<=n;i++){const t=i/n,cx=x0+(x1-x0)*t,cy=y0+(y1-y0)*t;for(let dy=-w/2;dy<=w/2;dy+=0.5)for(let dx=-w/2;dx<=w/2;dx+=0.5)if(dx*dx+dy*dy<=(w/2)*(w/2))put(Math.round(sc(cx+dx)),Math.round(sc(cy+dy)),ac)}};
 bar(8,11.2,7,25); bar(20.8,24,7,25); diag(9.6,7.6,16,18.4,3.1); diag(22.4,7.6,16,18.4,3.1);
 const raw=Buffer.alloc((W*3+1)*H);
 for(let y=0;y<H;y++){raw[y*(W*3+1)]=0;px.copy(raw,y*(W*3+1)+1,y*W*3,(y+1)*W*3)}
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(W,0);ihdr.writeUInt32BE(H,4);ihdr[8]=8;ihdr[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
const IB=require('./icons.js');
const ICONS={'/icon-192.png':()=>IB['192'],'/icon-512.png':()=>IB['512'],'/icon-maskable-512.png':()=>IB['maskable'],'/apple-touch-icon.png':()=>IB['apple'],'/icons/mark-192-v2.png':()=>IB['192'],'/icons/mark-512-v2.png':()=>IB['512'],'/icons/mark-maskable-512-v2.png':()=>IB['maskable'],'/icons/mark-180-v2.png':()=>IB['apple']};
const ICONC=new Map(),HTMLC=new Map();
const HTMLHEAD='<link rel="manifest" href="manifest.webmanifest"><link rel="icon" type="image/svg+xml" href="favicon.svg"><link rel="apple-touch-icon" href="/icons/mark-180-v2.png"><meta name="theme-color" content="#08080B">';
const send=(res,s,body,h={})=>{res.writeHead(s,{...SEC,...h});res.end(body)};
const SRV=http.createServer(async(req,res)=>{try{
 req.ip=E.TRUST_PROXY?String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress:req.socket.remoteAddress;
 const url=new URL(req.url,'http://x');
 if(RESTORE_FAILED()){const b=BK.state(),loud={ok:0,alarm:'backup_restore_failed',ts:Date.now(),backup:{enabled:b.enabled,ok:b.ok,restoreState:b.restoreState,lastError:b.lastError||''}};
  if(url.pathname==='/api/health')return send(res,503,JSON.stringify(loud),{'Content-Type':'application/json','Cache-Control':'no-store'});
  return send(res,503,'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mahara</title><div style="font-family:system-ui;background:#08080B;color:#F4F4F6;min-height:100vh;display:grid;place-items:center;text-align:center;padding:24px;line-height:1.8"><div><h1 style="font-size:22px;margin:0 0 12px">الموقع متوقف مؤقتًا لحماية بياناتك</h1><p style="color:#A0A0AC;margin:0 0 8px">Site paused on purpose: the database snapshot could not be restored, so we are not starting from an empty database.</p><p style="color:#A0A0AC;font-size:13px;margin:0">لو محتاج تكلمنا: واتساب +201283070797</p></div></div>',{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Retry-After':'300'})}

 if(url.pathname.startsWith('/api/')){const key=`${req.method} ${url.pathname.slice(5)}`,fn=R[key];if(!fn)return send(res,404,'{"error":"notfound"}',{'Content-Type':'application/json'});
  let b={},raw='';if(req.method!=='GET'){
   if(!/application\/json/.test(req.headers['content-type']||''))throw new HE(415,'invalid');
   const cap=url.pathname==='/api/photo'?2.6e6:256e3,cl=+req.headers['content-length']||0;
   if(cl>cap)throw new HE(413,'invalid');
   for await(const c of req){raw+=c;if(raw.length>cap)throw new HE(413,'invalid')}
   try{b=raw?JSON.parse(raw):{}}catch{throw new HE(400,'invalid')}
   if(!b||typeof b!=='object')throw new HE(400,'invalid')}
  let dk=null;
  if(req.method==='POST'&&DEDROUTES.has(key)){dk=(req.headers.cookie||'')+'|'+key+'|'+crypto.createHash('sha1').update(raw).digest('hex');const hit=DED.get(dk);if(hit&&Date.now()-hit.t<DEDT)return send(res,200,hit.body,{'Content-Type':'application/json','Cache-Control':'no-store'})}
  const t0=Date.now(),out=await fn(req,res,b),ms=Date.now()-t0;
  if(ms>1500)console.warn('[slow]',key,ms+'ms');
  if(dk)DED.set(dk,{t:Date.now(),body:JSON.stringify(out)});
  return send(res,200,JSON.stringify(out),{'Content-Type':'application/json','Cache-Control':'no-store',...(res.getHeader('Set-Cookie')?{'Set-Cookie':res.getHeader('Set-Cookie')}:{})})}
 const vm=/^\/(style\.[0-9a-f]{10}\.css|app\.[0-9a-f]{10}\.js)$/.exec(url.pathname);
 if(vm){const n=vm[1].charAt(0)==='s'?'style.css':'app.js';return send(res,200,fs.readFileSync(path.join(__dirname,n)),{'Content-Type':n==='style.css'?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=31536000, immutable'})}
 if(ICONS[url.pathname]){let b=ICONC.get(url.pathname);if(!b){b=ICONS[url.pathname]();ICONC.set(url.pathname,b)}const imm=url.pathname.indexOf('/icons/')===0;return send(res,200,b,{'Content-Type':'image/png','Cache-Control':imm?'public, max-age=31536000, immutable':'public, max-age=86400'})}
 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'');
 let f=decodeURIComponent(url.pathname);if(f==='/')f='/index.html';const full=path.resolve(__dirname,'.'+f);
 if(path.basename(full)==='exams.json')return send(res,404,'Not found',{'Content-Type':'text/plain'});
 if(path.dirname(full)!==__dirname||!MIME[path.extname(full)]||(path.extname(full)==='.js'&&!['app.js','sw.js'].includes(path.basename(full)))||!fs.existsSync(full))return send(res,404,'Not found',{'Content-Type':'text/plain'});
 if(path.extname(full)==='.html'){let b=HTMLC.get(full);if(!b){const t=fs.readFileSync(full,'utf8');b=Buffer.from(t.replace('href="style.css"','href="/style.'+CSSH+'.css"').replace('src="app.js"','src="/app.'+APPH+'.js"').replace('</head>',HTMLHEAD+'</head>').replace('href="apple-touch-icon.png"','href="/icons/mark-180-v2.png"').replace('content="#0A0714"','content="#08080B"')) ;HTMLC.set(full,b)}return send(res,200,b,{'Content-Type':MIME['.html'],'Cache-Control':'no-cache'})}
 send(res,200,fs.readFileSync(full),{'Content-Type':MIME[path.extname(full)],'Cache-Control':'no-cache'});
}catch(e){const s=e instanceof HE?e.s:500;if(s===500)console.error(e);const h={'Content-Type':'application/json'};const sc=res.getHeader&&res.getHeader('Set-Cookie');send(res,s,JSON.stringify({error:e instanceof HE?e.message:'server'}),h)}});
SRV.requestTimeout=30000;SRV.headersTimeout=20000;SRV.keepAliveTimeout=65000;
SRV.on('clientError',(e,sock)=>{try{sock.destroy()}catch{}});
process.on('unhandledRejection',e=>console.error('[unhandled]',String(e&&e.stack||e).slice(0,300)));
SRV.listen(PORT,()=>console.log(`Mehara on http://localhost:${PORT}  AI: ${provider()||'OFF (set ANTHROPIC_API_KEY or GEMINI_API_KEY)'}`));
const BKR=backupOk?BK.start(db,DBF):{flush:async()=>{}};
for(const sg of['SIGTERM','SIGINT'])process.on(sg,()=>{BKR.flush().finally(()=>process.exit(0))});
const load=f=>JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8'));
const ASSETV=f=>{try{return crypto.createHash('sha1').update(fs.readFileSync(path.join(__dirname,f))).digest('hex').slice(0,10)}catch{return '0000000000'}};
const CSSH=ASSETV('style.css'),APPH=ASSETV('app.js');
function ensureCourses(){try{const have=new Set(db.prepare("SELECT json_extract(data,'$.u') u FROM items WHERE type='course'").all().map(r=>r.u));let n=0;
 for(const c of load('courses.json'))if(!have.has(c.u)){addItem('course',{...c,ai:c.t==='english'?'speak':undefined});n++}
 if(n)console.log('[seed] added',n,'courses')}catch(e){console.error('[seed]',String(e.message).slice(0,120))}}
const items=type=>db.prepare('SELECT id,data FROM items WHERE type=? ORDER BY id').all(type).map(r=>({id:r.id,...JSON.parse(r.data)}));
const addItem=(type,d)=>Number(db.prepare('INSERT INTO items(type,data) VALUES(?,?)').run(type,JSON.stringify(d)).lastInsertRowid);
if(!db.prepare("SELECT 1 FROM items WHERE type='company'").get()){
 const first={};for(const c of load('companies.json')){const id=addItem('company',c);if(!first[c.t])first[c.t]=id}
 for(const c of load('courses.json'))addItem('course',{...c,ai:c.t==='english'?'speak':undefined});
}
// ---------- opportunities: opps.json is the source of truth (watcher-managed) ----------
const OPPF=path.join(__dirname,'opps.json');
const sha1s=b=>crypto.createHash('sha1').update(b).digest('hex');
function readOpps(){const j=JSON.parse(fs.readFileSync(OPPF,'utf8'));if(!Array.isArray(j.rows))throw new Error('opps.json rows');return j}
let OPPH='';
function applyOpps(rows,{prune=true}={}){
 const byKey=new Map();
 for(const r of items('opp'))byKey.set(String(r.id||''),{id:r.id,row:r});
 const seen=new Set();let add=0,upd=0,arch=0;
 const q=db.prepare("SELECT id FROM items WHERE type='opp' AND json_extract(data,'$.id')=? LIMIT 1");
 const ins=db.prepare('INSERT INTO items(type,data) VALUES(?,?)'), updq=db.prepare('UPDATE items SET data=? WHERE id=?');
 for(const r of rows){
  if(!r||!r.id)continue; seen.add(String(r.id));
  const hit=q.get(String(r.id));
  const data=JSON.stringify(r);
  if(hit){if(updq.run(data,hit.id).changes)upd++}else{ins.run('opp',data);add++}
 }
 if(prune)for(const r of db.prepare("SELECT id,data FROM items WHERE type='opp'").all()){const d=JSON.parse(r.data),k=String(d.id||'');if(k&&!seen.has(k)&&!d.archived){updq.run(JSON.stringify({...d,archived:1,open:0,state:'follow'}),r.id);arch++}}
 return{add,upd,arch,total:rows.length};
}
function seedOpps(){
 const j=readOpps();
 const have=db.prepare("SELECT count(*) c FROM items WHERE type='opp'").get().c;
 OPPH=sha1s(fs.readFileSync(OPPF));
 if(!have)return applyOpps(j.rows,{prune:false});
 return applyOpps(j.rows);
}
try{const r=seedOpps();console.log('[opps] seeded',JSON.stringify(r))}catch(e){console.error('[opps] seed failed',String(e.message).slice(0,160))}
// one-time cleanup: legacy hardcoded opp rows that now live in opps.json under string ids
try{const t=new Set(readOpps().rows.map(r=>JSON.stringify(r.title)));const del=db.prepare('DELETE FROM items WHERE id=?');
 const gone=db.prepare("SELECT id,data FROM items WHERE type='opp'").all().filter(r=>{const d=JSON.parse(r.data);return typeof d.id==='number'&&t.has(JSON.stringify(d.title))});
 for(const r of gone)del.run(r.id);
 if(gone.length)console.log('[opps] dropped',gone.length,'legacy duplicate rows')}catch(e){console.error('[opps] cleanup failed',String(e.message).slice(0,160))}
const OPPURL=E.OPPS_URL||'https://raw.githubusercontent.com/mohamedmostafa24681000-wq/mahara/main/opps.json';
async function pullOpps(force){
 try{const r=await fetch(OPPURL,{headers:{'cache-control':'no-cache','user-agent':'mehara-site'}});if(!r.ok)throw new Error('http '+r.status);
  const b=Buffer.from(await r.arrayBuffer()),h=sha1s(b);if(!force&&h===OPPH)return{changed:false};
  const j=JSON.parse(b.toString('utf8'));if(!Array.isArray(j.rows))throw new Error('rows');
  const res=applyOpps(j.rows);OPPH=h;console.log('[opps] pulled',JSON.stringify(res));return{changed:true,...res};
 }catch(e){console.warn('[opps] pull failed',String(e.message).slice(0,120));return{changed:false,error:String(e.message).slice(0,120)}}
}
setInterval(()=>{pullOpps(false)},36e5).unref();

if(!db.prepare('SELECT 1 FROM posts LIMIT 1').get()){
 let tid=db.prepare("SELECT id FROM users WHERE email='team@mehara.local'").get();
 if(!tid){const salt=crypto.randomBytes(16).toString('hex');tid={id:Number(db.prepare("INSERT INTO users(name,email,hash,salt,domain,created,role) VALUES('فريق مِهارة','team@mehara.local',?,?,'both',?,'user')").run(crypto.randomBytes(32).toString('hex'),salt,Date.now()).lastInsertRowid)}}
 const W=[
 ['prog','أهلاً بيكم في مجتمع البرمجة 💻','المكان ده لأسئلة البرمجة: لغات، مشاريع، أخطاء الكود، وأول شغل. اكتب سؤالك في بوست لوحده، وحط اسم اللغة أو الأداة في العنوان عشان اللي يعرف يساعدك بسرعة.\n\nسؤال للبداية: إيه أول حاجة صغيرة عملتها لوحدك من غير ما تخلص كورس؟'],
 ['english','مجتمع الإنجليزي 🗣','اكتب هنا جملة أو موقف اتحرجت فيه بالإنجليزي، وإحنا نساعدك تصيغه صح. تقدر كمان تسأل عن مصطلحات الشغل والانترفيو.\n\nسؤال للبداية: إيه أصعب موقف بالإنجليزي قابلته في تدريب أو مقابلة؟'],
 ['mkt','مجتمع التسويق 📈','كامبينات، سوشيال ميديا، ومحتوى. شارك نتيجة حملة عملتها أو اسأل عن أول كامبين من غير ميزانية.\n\nسؤال للبداية: إيه أول صفحة عملتها، وإيه اللي اتعلمته منها؟'],
 ['data','مجتمع تحليل البيانات 📊','Excel، SQL، Power BI، وبورتفوليو. اسأل عن الداتا سيت المناسب لأول مشروع، أو راجع مع حد شغل جدول أو داشبورد.\n\nسؤال للبداية: بتفضل تبدأ بـ Excel ولا SQL؟ وليه؟'],
 ['biz','مجتمع إدارة الأعمال 🧭','عمليات، استشارات، ودراسات حالة. اسأل عن أول تدريب إداري، وإزاي تجهز CV وسؤال مقابلة ليه.\n\nسؤال للبداية: لو عندك شركة صغيرة، إيه أول حاجة بتنظمها فيها؟'],
 ['mech','مجتمع الميكاترونكس ⚙️','PLC، حساسات، CNC، وصيانة. اسأل عن مشروع تخرج، أو ورشة قريبة منك، أو قطعة مش لاقيها.\n\nسؤال للبداية: إيه أكتر جزء بتحبه في الميكاترونكس؟']];
 for(const[t,ti,bo]of W)db.prepare('INSERT INTO posts(uid,track,title,body,created,pin) VALUES(?,?,?,?,?,1)').run(tid.id,t,ti,bo,Date.now()-864e5)}
ensureCourses();
if(E.ADMIN_EMAIL&&(E.ADMIN_PASSWORD||'').length>=8){const em=E.ADMIN_EMAIL.toLowerCase(),salt=crypto.randomBytes(16).toString('hex');const ex=db.prepare('SELECT id FROM users WHERE email=?').get(em);if(ex)db.prepare("UPDATE users SET hash=?,salt=?,role='admin' WHERE id=?").run(crypto.scryptSync(E.ADMIN_PASSWORD,salt,64).toString('hex'),salt,ex.id);else db.prepare("INSERT INTO users(name,email,hash,salt,domain,created,role) VALUES('Admin',?,?,?,'both',?,'admin')").run(em,crypto.scryptSync(E.ADMIN_PASSWORD,salt,64).toString('hex'),salt,Date.now())}
class HE extends Error{constructor(s,m){super(m);this.s=s}}
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const hashPw=(pw,salt)=>crypto.scryptSync(pw,salt,64).toString('hex');
const hits=new Map();
function limit(key,max,ms){const n=Date.now(),a=(hits.get(key)||[]).filter(x=>n-x<ms);if(a.length>=max)throw new HE(429,'rate');a.push(n);hits.set(key,a)}
setInterval(()=>{const n=Date.now();for(const[k,a]of hits){if(!a.some(x=>n-x<9e5))hits.delete(k)}db.prepare('DELETE FROM sessions WHERE exp<?').run(n)},6e5).unref();
const cookie=(req,k)=>{const m=(req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(k+'='));return m?m.slice(k.length+1):null};
function user(req){const t=cookie(req,'sid');if(!t)return null;return db.prepare('SELECT u.id,u.name,u.email,u.domain,u.role,u.track,u.photo FROM sessions s JOIN users u ON u.id=s.uid WHERE s.th=? AND s.exp>?').get(sha(t),Date.now())||null}
function login(res,uid){const t=crypto.randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sha(t),uid,Date.now()+30*864e5);res.setHeader('Set-Cookie',`sid=${t}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30*86400}${E.NODE_ENV==='production'?'; Secure':''}`)}
const str=(v,min,max)=>{if(typeof v!=='string')throw new HE(400,'invalid');v=v.trim();if(v.length<min||v.length>max)throw new HE(400,'invalid');return v};
const need=(req,adm)=>{const u=user(req);if(!u)throw new HE(401,'auth');if(adm&&u.role!=='admin')throw new HE(403,'auth');return u};
// ---------- points (v3) ----------
const PTS={exam:10,course:15,apply:5,post:3,reply:1},PCAP={exam:3,post:3,reply:5};
function award(uid,kind,ref){if(!PTS[kind])return;const cap=PCAP[kind];
 if(cap){const d=new Date();d.setHours(0,0,0,0);const n=db.prepare('SELECT count(*) c FROM points WHERE uid=? AND kind=? AND created>=?').get(uid,kind,d.getTime()).c;if(n>=cap)return}
 try{db.prepare('INSERT OR IGNORE INTO points(uid,kind,ref,value,created) VALUES(?,?,?,?,?)').run(uid,kind,String(ref),PTS[kind],Date.now())}catch{}}
// ---------- weekly challenge (v4) ----------
function isoWeek(d){const t=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()));const day=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-day+3);
 const first=new Date(Date.UTC(t.getUTCFullYear(),0,4));const fday=(first.getUTCDay()+6)%7;first.setUTCDate(first.getUTCDate()-fday+3);
 return t.getUTCFullYear()+'-W'+String(1+Math.round((t-first)/6048e5)).padStart(2,'0')}
// ---------- AI ----------
const provider=()=>{const p=(E.AI_PROVIDER||'').toLowerCase();if(p==='groq'&&E.GROQ_API_KEY)return'groq';if(p==='claude'&&E.ANTHROPIC_API_KEY)return'claude';if(p==='gemini'&&E.GEMINI_API_KEY)return'gemini';return E.GROQ_API_KEY?'groq':E.ANTHROPIC_API_KEY?'claude':E.GEMINI_API_KEY?'gemini':null};
async function ask(system,messages,max=1200){const p=provider();if(!p)throw new HE(503,'noai');
 try{let r,j;
  if(p==='groq'){r=await fetch((E.GROQ_URL||'https://api.groq.com/openai/v1')+'/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+E.GROQ_API_KEY},body:JSON.stringify({model:E.GROQ_MODEL||'openai/gpt-oss-120b',max_tokens:max,messages:[{role:'system',content:system},...messages]}),signal:AbortSignal.timeout(45000)});j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j.choices[0].message.content||''}
  if(p==='claude'){r=await fetch((E.ANTHROPIC_URL||'https://api.anthropic.com')+'/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':E.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:E.ANTHROPIC_MODEL||'claude-sonnet-4-6',max_tokens:max,system,messages}),signal:AbortSignal.timeout(45000)});j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j.content.filter(b=>b.type==='text').map(b=>b.text).join('')}
  r=await fetch(`${E.GEMINI_URL||'https://generativelanguage.googleapis.com'}/v1beta/models/${E.GEMINI_MODEL||'gemini-2.5-flash'}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':E.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:messages.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]})),generationConfig:{maxOutputTokens:max}}),signal:AbortSignal.timeout(45000)});j=await r.json();if(!r.ok)throw new Error(JSON.stringify(j));return j.candidates[0].content.parts.map(x=>x.text||'').join('')
 }catch(e){console.error('AI error:',String(e.message).slice(0,300));throw new HE(502,'aifail')}}
const BASE='You are the AI assistant inside Mehara, a platform helping Egyptian technical-education students and graduates find internships and skills. Be warm, concrete and concise (under 180 words unless asked). Use simple Markdown only. Language rule: always reply in the same language the user writes in - simple Egyptian Arabic when they write Arabic, English when they write English. A role below that practices English overrides this, but even then, if the learner writes Arabic, add a brief Egyptian Arabic explanation alongside the English practice.';
const MODES={
speak:'Role: English conversation partner for a beginner/intermediate learner. Speak English, keep sentences short, ask ONE question at a time. After each learner reply, add a line starting "Correction:" fixing mistakes (if any) with a one-line reason. Keep the practice in English even if the learner writes Arabic, but after the Correction line you may add one short Egyptian Arabic explanation when the learner seems lost.',
biz:'Role: workplace English coach (emails, meetings, calls). Teach useful phrases with short examples, then give a mini role-play and wait for the learner. Keep phrases and role-play in English; if the learner writes Arabic, explain briefly in Egyptian Arabic, then continue in English.',
itiv:'Role: English interview coach for IT/technical jobs. Ask ONE interview question at a time, then give brief feedback on the learner\'s English and answer. Questions and feedback stay in English; if the learner writes Arabic, add a one-line Egyptian Arabic hint, then continue in English.',
tech:'Role: technical English tutor (documentation, error messages, terminology). Explain terms simply with examples; the learner may write Arabic or English. Reply in the learner\'s language: Egyptian Arabic when they write Arabic (keeping the English technical term in parentheses), English when they write English.',
explain:'Role: explain technical and professional concepts simply with an analogy and a short example. Reply in the learner\'s language (Egyptian Arabic if they write Arabic).',
career:'Role: career advisor for Egyptian students: skills roadmaps, CV tips, internships, interviews. Reply in the learner\'s language, practical and honest, no guarantees.'};
const sysFor=(mode,role)=>mode==='interview'?`${BASE}\nRole: mock interviewer for the job "${String(role).replace(/[\r\n"]/g,' ').slice(0,60)}". Ask ONE question at a time, in English (switch to Arabic only if the candidate does), react briefly to each answer, then ask the next, mixing technical and behavioural questions. When the user message says it was the last question or asks to end, stop asking and write a final report: Strengths, Areas to improve, 3 next steps, and the last line exactly "SCORE: NN/100" (honest integer).`:`${BASE}\n${MODES[mode]}`;
function cleanMsgs(m){if(!Array.isArray(m)||!m.length||m.length>40)throw new HE(400,'invalid');const o=m.map(x=>({role:x&&x.role==='assistant'?'assistant':'user',content:str(x&&x.content,1,4000)}));if(o[0].role!=='user')o.unshift({role:'user',content:'Hello'});return o.reduce((a,x)=>{const l=a[a.length-1];l&&l.role===x.role?l.content+='\n'+x.content:a.push(x);return a},[])}
function parseQs(txt){const m=/\[[\s\S]*\]/.exec(txt.replace(/```json|```/g,''));if(!m)throw new Error('no json');const a=JSON.parse(m[0]);const qs=a.filter(q=>q&&typeof q.q==='string'&&Array.isArray(q.o)&&q.o.length===4&&q.o.every(x=>typeof x==='string')&&Number.isInteger(q.a)&&q.a>=0&&q.a<4).map(q=>({q:q.q.slice(0,300),o:q.o.map(x=>x.slice(0,150)),a:q.a,e:String(q.e||'').slice(0,300)}));if(qs.length<5)throw new Error('few');return qs.slice(0,10)}
// ---------- exam bank (bilingual, rotating sets) ----------
const EXB=(()=>{const j=require('./exams.json'),k=+j.k||4;if(!j.tracks||typeof j.tracks!=='object')throw new Error('exams.json: tracks');
 for(const t of TRACKS){const s=j.tracks[t];if(!Array.isArray(s)||s.length!==k)throw new Error('exams.json: track '+t);for(const x of s){if(!Array.isArray(x.qs)||x.qs.length!==10)throw new Error('exams.json: set '+x.id)}}return j})();
const EXK=+EXB.k||4, EXEPOCH=Date.UTC(2026,0,1);
const EXN=TRACKS.reduce((a,t)=>a+EXB.tracks[t].reduce((b,s)=>b+s.qs.length,0),0);
const EXS=TRACKS.reduce((a,t)=>a+EXB.tracks[t].length,0);
const EXDF=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'});
const exToday=()=>{const p=EXDF.formatToParts(new Date()),g=k=>+p.find(x=>x.type===k).value;return {y:g('year'),m:g('month'),d:g('day'),date:EXDF.format(new Date())}};
const exDay=()=>{const t=exToday();return Math.floor((Date.UTC(t.y,t.m-1,t.d)-EXEPOCH)/864e5)};
const exHash=n=>{let h=2166136261;for(const c of String(n)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const exSet=(t,uid)=>{const day=exDay(),i=((day+(uid?exHash(uid)%EXK:0))%EXK+EXK)%EXK;return {i,day,set:EXB.tracks[t][i]}};
const exTrack=(v,u)=>TRACKS.includes(v)?v:(u&&TRACKS.includes(u.track)?u.track:'prog');
// ---------- routes ----------
const R={
'GET catalog':async()=>({companies:items('company'),courses:items('course'),opps:items('opp').filter(o=>!o.archived),ai:!!provider(),exams:{questions:EXN,sets:EXS,k:EXK}}),
'GET exam/plan':async(req)=>{const u=user(req),t=exToday();return{date:t.date,day:exDay(),k:EXK,sets:EXS,questions:EXN,tracks:TRACKS.map(k=>{const s=exSet(k,u&&u.id);return{t:k,setId:s.set.id,setNo:s.i+1,n:s.set.qs.length}})}},
'GET exam/today':async(req)=>{const u=user(req),q=new URL(req.url,'http://x').searchParams,t=exTrack(q.get('t'),u),s=exSet(t,u&&u.id),tp=exToday();return{track:t,setId:s.set.id,setNo:s.i+1,k:EXK,date:tp.date,n:s.set.qs.length,qs:s.set.qs.map(x=>({c:x.c,q:x.q,o:x.o,a:x.a,e:x.e}))}},
'GET health':async()=>{const b=BK.state();let alarm='ok';if(RESTORE_FAILED())alarm='backup_restore_failed';else if(b.enabled&&!b.ok)alarm='backup_save_failing';else if(b.enabled&&(b.loopAgoSec==null||b.loopAgoSec>300))alarm='backup_loop_dead';return {ok:alarm==='ok'?1:0,alarm,ts:Date.now(),db:db.prepare('SELECT 1 x').get().x,backup:{enabled:b.enabled,ok:b.ok,saves:b.saves,restores:b.restores,restoreState:b.restoreState,snapshotBytes:b.snapshotBytes,lastSaveAgoSec:b.lastSaveAgoSec,loopAgoSec:b.loopAgoSec,lastError:b.lastError||''}}},
'GET journey':async(req)=>{const u=user(req),J=require('./journey.json');
 const byUrl=new Map(items('course').map(c=>[c.u,c]));
 let en=new Set(),ex=[],pst=new Set();
 if(u){en=new Set(db.prepare('SELECT cid FROM enroll WHERE uid=?').all(u.id).map(r=>r.cid));
  ex=db.prepare("SELECT data FROM results WHERE uid=? AND kind='exam'").all(u.id).map(r=>{try{return JSON.parse(r.data)}catch{return{}}});
  pst=new Set(db.prepare('SELECT DISTINCT track FROM posts WHERE uid=?').all(u.id).map(r=>r.track))}
 const nz=x=>String(x||'').replace(/\s+/g,' ').trim().toLowerCase(),out={};
 for(const[t,v]of Object.entries(J)){let total=0,done=0,cur=-1;const stg=[];
  for(const s of v.stages){
   const cs=(s.cs||[]).map(url=>{const c=byUrl.get(url);return c?{id:c.id,n:c.n,p:c.p,u:c.u,done:en.has(c.id)}:{n:url,u:url,p:'',done:false}});
   const cd=cs.filter(c=>c.done).length,exd=ex.some(r=>nz(r.topic)===nz(s.ex)&&+r.total>0&&(+r.score/+r.total)>=0.6),pjd=pst.has(t);
   const parts=cs.length+2,got=cd+(exd?1:0)+(pjd?1:0);
   total+=parts;done+=got;if(cur<0&&got<parts)cur=stg.length;
   stg.push({k:s.k,n:s.n,g:s.g,cs,ex:{topic:s.ex,done:exd},pj:{n:s.pjn,done:pjd},pct:Math.round(got/parts*100)});
  }
  out[t]={nm:v.nm,stages:stg,cur:cur<0?stg.length-1:cur,pct:total?Math.round(done/total*100):0,done,total};
 }
 return {tracks:out,me:u?{track:u.track}:null};},
'GET me':async(req)=>{const u=need(req);u.unread=db.prepare('SELECT count(*) c FROM notifs WHERE uid=? AND seen=0').get(u.id).c;return{user:u,results:db.prepare('SELECT kind,data,created FROM results WHERE uid=? ORDER BY id DESC LIMIT 200').all(u.id).map(r=>({kind:r.kind,data:JSON.parse(r.data),created:r.created})),enroll:db.prepare('SELECT cid FROM enroll WHERE uid=?').all(u.id).map(r=>r.cid),apps:db.prepare('SELECT oid,status,created FROM apps WHERE uid=?').all(u.id)}},
'POST refresh':async(req,res)=>{const sec=E.REFRESH_SECRET||'';if(!sec)throw new HE(503,'disabled');const got=String(req.headers['x-refresh-secret']||'');if(got.length!==sec.length||!crypto.timingSafeEqual(Buffer.from(got),Buffer.from(sec)))throw new HE(401,'auth');limit('ref'+req.ip,20,6e5);const r=await pullOpps(true);return{ok:1,...r}},
'POST register':async(req,res,b)=>{limit('reg'+req.ip,60,9e5);const name=str(b.name,2,60),email=str(b.email,5,120).toLowerCase();limit('regE'+email,3,864e5);const pw=str(b.password,8,200),domain=['voc','tech','both'].includes(b.domain)?b.domain:'both';if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw new HE(400,'invalid');
 const salt=crypto.randomBytes(16).toString('hex');let id;try{id=db.prepare('INSERT INTO users(name,email,hash,salt,domain,created) VALUES(?,?,?,?,?,?)').run(name,email,hashPw(pw,salt),salt,domain,Date.now()).lastInsertRowid}catch{throw new HE(409,'exists')}login(res,id);return{user:{id:Number(id),name,email,domain,role:'user'}}},
'POST login':async(req,res,b)=>{limit('log'+req.ip,60,9e5);const email=str(b.email,3,120).toLowerCase();limit('logE'+email,10,9e5);const pw=str(b.password,1,200),u=db.prepare('SELECT * FROM users WHERE email=?').get(email);const ok=u&&crypto.timingSafeEqual(Buffer.from(hashPw(pw,u.salt),'hex'),Buffer.from(u.hash,'hex'));if(!ok)throw new HE(401,'creds');login(res,u.id);return{user:{id:u.id,name:u.name,email:u.email,domain:u.domain,role:u.role}}},
'POST logout':async(req,res)=>{const t=cookie(req,'sid');if(t)db.prepare('DELETE FROM sessions WHERE th=?').run(sha(t));res.setHeader('Set-Cookie','sid=; HttpOnly; Path=/; Max-Age=0');return{ok:1}},
'PUT profile':async(req,res,b)=>{const u=need(req);if(!['voc','tech','both'].includes(b.domain))throw new HE(400,'invalid');db.prepare('UPDATE users SET domain=? WHERE id=?').run(b.domain,u.id);return{user:{...u,domain:b.domain}}},
'POST advisor':async(req,res,b)=>{const u=need(req);if(!Array.isArray(b.answers)||b.answers.length>20||!Array.isArray(b.recs)||b.recs.length>6)throw new HE(400,'invalid');const recs=b.recs.map(r=>{if(!TRACKS.includes(r.t)||!(r.pc>=0&&r.pc<=100))throw new HE(400,'invalid');return{t:r.t,pc:Math.round(r.pc)}});db.prepare('INSERT INTO results(uid,kind,data,created) VALUES(?,?,?,?)').run(u.id,'advisor',JSON.stringify({answers:b.answers.map(n=>n|0),recs}),Date.now());return{ok:1}},
'POST result':async(req,res,b)=>{const u=need(req),d=b.data||{};let data;if(b.kind==='exam'){const total=+d.total,score=+d.score;if(!(total>=1&&total<=50&&score>=0&&score<=total))throw new HE(400,'invalid');data={topic:str(d.topic,1,80),score:score|0,total:total|0};
 if(d.setId!=null)data.setId=str(d.setId,1,24);
 if(Array.isArray(d.qids)&&d.qids.length&&d.qids.length<=10)data.qids=d.qids.slice(0,10).map(x=>str(String(x),1,24));}else if(b.kind==='interview'){const s=+d.score;if(!(s>=0&&s<=100))throw new HE(400,'invalid');data={role:str(d.role,1,60),score:s|0}}else throw new HE(400,'invalid');const rid=Number(db.prepare('INSERT INTO results(uid,kind,data,created) VALUES(?,?,?,?)').run(u.id,b.kind,JSON.stringify(data),Date.now()).lastInsertRowid);if(b.kind==='exam')award(u.id,'exam',rid);return{ok:1}},
'POST enroll':async(req,res,b)=>{const u=need(req);if(!db.prepare("SELECT 1 FROM items WHERE id=? AND type='course'").get(b.id|0))throw new HE(400,'invalid');db.prepare('INSERT OR IGNORE INTO enroll VALUES(?,?)').run(u.id,b.id|0);award(u.id,'course',b.id|0);return{ok:1}},
'POST ai':async(req,res,b)=>{const u=need(req);limit('ai'+u.id,40,6e5);if(b.mode!=='interview'&&!MODES[b.mode])throw new HE(400,'invalid');return{text:(await ask(sysFor(b.mode,b.role),cleanMsgs(b.messages))).trim()}},
'POST ai/exam':async(req,res,b)=>{const u=need(req);limit('ai'+u.id,40,6e5);const topic=str(b.topic,2,80).replace(/[\r\n"]/g,' '),lv=['easy','medium','hard'].includes(b.level)?b.level:'medium';
 const sys=`${BASE}\nYou write multiple-choice exams. Output ONLY a JSON array, no prose, no code fences.`,msg=`Write 10 ${lv}-level multiple-choice questions about "${topic}" for a student/junior. Each item: {"q":"question","o":["opt A","opt B","opt C","opt D"],"a":<index 0-3 of the single correct option>,"e":"one-sentence explanation"}. Vary the position of the correct answer. Use the same language as the topic (Arabic topic -> Arabic questions). Only include facts you are sure about.`;
 for(let i=0;i<2;i++){try{return{questions:parseQs(await ask(sys,[{role:'user',content:msg}],3500))}}catch(e){if(e instanceof HE)throw e}}throw new HE(502,'aifail')}};
const num=(v,a,b)=>{v=+v;if(!(v>=a&&v<=b))throw new HE(400,'invalid');return v};
const s2=(v,max,min=1)=>{if(Array.isArray(v)){if(v.length!==2)throw new HE(400,'invalid');return v.map(x=>str(String(x),min,max))}return str(String(v==null?'':v),min,max)};
const trk=v=>{if(!TRACKS.includes(v))throw new HE(400,'invalid');return v};
const url=v=>{if(v==null||v==='')return undefined;v=str(v,1,300);if(!/^https?:\/\/[^\s"'<>]+$/.test(v))throw new HE(400,'invalid');return v};
const SCH={
company:b=>({n:s2(b.n,100),t:trk(b.t),ci:s2(b.ci,80),a:s2(b.a,300,0),r:s2(b.r,200,0),u:url(b.u)}),
course:b=>({n:s2(b.n,150),p:str(b.p,1,60),t:trk(b.t),u:url(b.u),f:+b.f?1:0,pc:+b.f?0:num(b.pc||0,0,1e6),l:b.l==='ar'?'ar':'en',lv:['b','i','a'].includes(b.lv)?b.lv:'b',h:b.h?num(b.h,0,2000):undefined,note:b.note?str(b.note,1,100):undefined,ai:MODES[b.ai]?b.ai:undefined}),
opp:b=>{if(!db.prepare("SELECT 1 FROM items WHERE id=? AND type='company'").get(b.cid|0))throw new HE(400,'invalid');if(!/^\d{4}-\d{2}-\d{2}$/.test(b.dl||''))throw new HE(400,'invalid');return{title:s2(b.title,120),cid:b.cid|0,t:trk(b.t),dur:s2(b.dur,60),pay:s2(b.pay,60),dl:b.dl||null,rolling:+b.rolling===1?1:0,org:b.org||'',u:s2(b.u,300,0),loc:b.loc||'',paid:b.paid||'',open:+b.open===0?0:1,req:s2(b.req,600,0),desc:s2(b.desc,800,0)}}};
const STATUS=['applied','review','interview','accepted','rejected'],PAGES=['index','advisor','internships','companies','courses','community','leaderboard','challenge','exam','interview','tutor','account','legal'];
Object.assign(R,{
'POST apply':async(req,res,b)=>{const u=need(req);const o=db.prepare("SELECT data FROM items WHERE id=? AND type='opp'").get(b.id|0);if(!o)throw new HE(400,'invalid');const d=JSON.parse(o.data);if(d.state!=='open'||!d.open||(!d.rolling&&d.dl&&d.dl<new Date().toISOString().slice(0,10)))throw new HE(409,'closed');try{db.prepare('INSERT INTO apps(uid,oid,status,created) VALUES(?,?,?,?)').run(u.id,b.id|0,'applied',Date.now())}catch{throw new HE(409,'dup')}award(u.id,'apply',b.id|0);return{ok:1}},
'POST password':async(req,res,b)=>{const u=need(req);limit('pw'+u.id,10,9e5);const r=db.prepare('SELECT * FROM users WHERE id=?').get(u.id),np=str(b.newPassword,8,200);if(!crypto.timingSafeEqual(Buffer.from(hashPw(str(b.password,1,200),r.salt),'hex'),Buffer.from(r.hash,'hex')))throw new HE(401,'creds');const salt=crypto.randomBytes(16).toString('hex');db.prepare('UPDATE users SET hash=?,salt=? WHERE id=?').run(hashPw(np,salt),salt,u.id);return{ok:1}},
'POST admin/save':async(req,res,b)=>{need(req,1);if(!SCH[b.type])throw new HE(400,'invalid');const d=SCH[b.type](b.data||{});if(b.id){if(!db.prepare('UPDATE items SET data=? WHERE id=? AND type=?').run(JSON.stringify(d),b.id|0,b.type).changes)throw new HE(404,'invalid')}else addItem(b.type,d);return{ok:1}},
'POST admin/delete':async(req,res,b)=>{need(req,1);if(!SCH[b.type])throw new HE(400,'invalid');const id=b.id|0;if(b.type==='company')for(const o of items('opp').filter(o=>o.cid===id)){db.prepare('DELETE FROM apps WHERE oid=?').run(o.id);db.prepare('DELETE FROM items WHERE id=?').run(o.id)}if(b.type==='opp')db.prepare('DELETE FROM apps WHERE oid=?').run(id);if(b.type==='course')db.prepare('DELETE FROM enroll WHERE cid=?').run(id);db.prepare('DELETE FROM items WHERE id=? AND type=?').run(id,b.type);return{ok:1}},
'POST account/delete':async(req,res,b)=>{const u=need(req);if(str(b.confirm,1,40)!=='DELETE')throw new HE(400,'invalid');
 for(const p of db.prepare('SELECT id FROM posts WHERE uid=?').all(u.id)){db.prepare('DELETE FROM replies WHERE pid=?').run(p.id);db.prepare('DELETE FROM plikes WHERE pid=?').run(p.id)}
 db.prepare('DELETE FROM posts WHERE uid=?').run(u.id);db.prepare('DELETE FROM replies WHERE uid=?').run(u.id);db.prepare('DELETE FROM plikes WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM notifs WHERE uid=? OR actor=?').run(u.id,u.id);db.prepare('DELETE FROM leaders WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM points WHERE uid=?').run(u.id);
 for(const s of db.prepare('SELECT id FROM chsubs WHERE uid=?').all(u.id))db.prepare('DELETE FROM chvotes WHERE sub=?').run(s.id);
 db.prepare('DELETE FROM chvotes WHERE voter=?').run(u.id);db.prepare('DELETE FROM chsubs WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM results WHERE uid=?').run(u.id);db.prepare('DELETE FROM enroll WHERE uid=?').run(u.id);db.prepare('DELETE FROM apps WHERE uid=?').run(u.id);
 db.prepare('DELETE FROM sessions WHERE uid=?').run(u.id);db.prepare('DELETE FROM users WHERE id=?').run(u.id);
 res.setHeader('Set-Cookie','sid=; HttpOnly; Path=/; Max-Age=0');return{ok:1}},
'GET admin/apps':async(req)=>{need(req,1);return{apps:db.prepare('SELECT a.uid,a.oid,a.status,a.created,u.name,u.email FROM apps a JOIN users u ON u.id=a.uid ORDER BY a.created DESC LIMIT 500').all()}},
'POST admin/status':async(req,res,b)=>{need(req,1);if(!STATUS.includes(b.status))throw new HE(400,'invalid');db.prepare('UPDATE apps SET status=? WHERE uid=? AND oid=?').run(b.status,b.uid|0,b.oid|0);return{ok:1}},
'POST assistant':async(req,res,b)=>{const u=user(req);limit(u?'ai'+u.id:'aig'+req.ip,u?40:15,6e5);const en=b.lang==='en',td=new Date().toISOString().slice(0,10);
 const cn=Object.fromEntries(items('company').map(c=>[c.id,[].concat(c.n)[0]]));
 const open=items('opp').filter(o=>o.open&&(o.rolling||o.dl>=td)).slice(0,20).map(o=>`#${o.id} ${[].concat(o.title)[en?1:0]} @ ${o.org?[].concat(o.org)[en?1:0]:cn[o.cid]} (${o.t}, ${o.rolling?'rolling deadline':('deadline '+o.dl)})`).join('\n');
 const crs=items('course').slice(0,40).map(c=>`${[].concat(c.n)[0]} [${c.p}, ${c.t}, ${c.f?'free':'paid'}]`).join('; ');
 let me='Guest (not logged in).';if(u){const adv=db.prepare("SELECT data FROM results WHERE uid=? AND kind='advisor' ORDER BY id DESC LIMIT 1").get(u.id),ap=db.prepare('SELECT oid,status FROM apps WHERE uid=?').all(u.id);me=`User: ${u.name}. Top tracks: ${adv?JSON.parse(adv.data).recs.map(r=>r.t+' '+r.pc+'%').join(', '):'none yet'}. Applications: ${ap.map(a=>'#'+a.oid+' '+a.status).join(', ')||'none'}.`}
 const sys=`${BASE}\nRole: the voice/chat assistant of the Mehara site; user is on page "${String(b.page||'').slice(0,20)}". Reply in the language of the user\'s latest message: simple Egyptian Arabic if they write Arabic, English if they write English. Use at most 60 words, plain text, no Markdown or lists (replies may be read aloud). Use ONLY the site data below for facts about companies, opportunities and courses; if something is not there, say you don't know. Never invent opportunities.\nTo open a page, end your reply with [[GO:page]] and only when the user asks to open or go somewhere. Pages: ${PAGES.join(', ')}. Tracks: prog (Programming), english, mkt (Digital Marketing), data (Data Analysis), biz (Business), mech (Mechatronics).\n${me}\nCompanies: ${Object.values(cn).length}. Open internships:\n${open||'none'}\nCourses: ${crs}`;
 return{text:(await ask(sys,cleanMsgs(b.messages).slice(-12),500)).trim()}},
});
// ---------- community (v2 feature) ----------
const COM={
 posts:db.prepare("SELECT p.id,p.uid,p.title,p.body,p.created,p.pin,u.name,u.photo FROM posts p JOIN users u ON u.id=p.uid WHERE p.track=? ORDER BY p.pin DESC,p.id DESC LIMIT 60"),
 one:db.prepare("SELECT p.id,p.uid,p.track,p.title,p.body,p.created,p.pin,u.name,u.photo FROM posts p JOIN users u ON u.id=p.uid WHERE p.id=?"),
 nposts:db.prepare("SELECT track,count(*) c FROM posts GROUP BY track"),
 nmem:db.prepare("SELECT track,count(*) c FROM users WHERE track IS NOT NULL GROUP BY track"),
 nrep:db.prepare("SELECT count(*) c FROM replies WHERE pid=?"),
 nlike:db.prepare("SELECT count(*) c FROM plikes WHERE pid=?"),
 liked:db.prepare("SELECT 1 FROM plikes WHERE pid=? AND uid=?"),
 thread:db.prepare("SELECT r.id,r.uid,r.body,r.created,u.name,u.photo FROM replies r JOIN users u ON u.id=r.uid WHERE r.pid=? ORDER BY r.id LIMIT 300")};
const comPost=(p,uid)=>({id:p.id,uid:p.uid,title:p.title,body:p.body,created:p.created,pin:p.pin,name:p.name,photo:p.photo||null,replies:COM.nrep.get(p.id).c,likes:COM.nlike.get(p.id).c,liked:!!COM.liked.get(p.id,uid),mine:p.uid===uid});
Object.assign(R,{
'GET challenge':async(req)=>{const u=need(req);const week=isoWeek(new Date());
 const rows=db.prepare('SELECT id,track,title,body FROM challenges WHERE week=?').all(week);
 const tracks=[];
 for(const t of TRACKS){const ch=rows.find(r=>r.track===t)||null;let subs=[],mine=null,voted=null;
  if(ch){
   subs=db.prepare('SELECT s.id,s.uid,s.body,usr.name,usr.photo,(SELECT count(*) FROM chvotes v WHERE v.sub=s.id) votes FROM chsubs s JOIN users usr ON usr.id=s.uid WHERE s.cid=? ORDER BY votes DESC,s.id LIMIT 100').all(ch.id)
    .map(s=>({id:s.id,body:s.body,name:s.name,photo:s.photo||null,votes:s.votes,mine:s.uid===u.id}));
   const m=subs.find(s=>s.mine);mine=m?{id:m.id,body:m.body}:null;
   const v=db.prepare('SELECT sub FROM chvotes WHERE cid=? AND voter=?').get(ch.id,u.id);voted=v?v.sub:null}
  tracks.push({t,ch:ch?{id:ch.id,title:ch.title,body:ch.body}:null,subs,mine,voted})}
 return{week,tracks}},
'POST challenge/submit':async(req,res,b)=>{const u=need(req);limit('chs'+u.id,20,6e5);
 const cid=num(b.cid,1,1e9),body=str(b.body,10,2000);
 if(!db.prepare('SELECT 1 FROM challenges WHERE id=?').get(cid))throw new HE(404,'notfound');
 db.prepare('INSERT INTO chsubs(cid,uid,body,created) VALUES(?,?,?,?) ON CONFLICT(cid,uid) DO UPDATE SET body=excluded.body').run(cid,u.id,body,Date.now());
 return{ok:1}},
'POST challenge/vote':async(req,res,b)=>{const u=need(req);limit('chv'+u.id,60,6e5);
 const cid=num(b.cid,1,1e9),sub=num(b.sub,1,1e9);
 const s=db.prepare('SELECT id,uid,cid FROM chsubs WHERE id=?').get(sub);
 if(!s||s.cid!==cid)throw new HE(400,'invalid');
 if(s.uid===u.id)throw new HE(400,'selfvote');
 db.prepare('DELETE FROM chvotes WHERE cid=? AND voter=?').run(cid,u.id);
 db.prepare('INSERT INTO chvotes(cid,voter,sub,created) VALUES(?,?,?,?)').run(cid,u.id,sub,Date.now());
 return{ok:1}},
'GET admin/leaders':async(req)=>{need(req,1);
 return{rows:db.prepare('SELECT l.track,l.uid,u.name,u.email FROM leaders l JOIN users u ON u.id=l.uid').all(),
        users:db.prepare('SELECT id,name,email,track FROM users ORDER BY id DESC LIMIT 500').all()}},
'POST admin/leader':async(req,res,b)=>{need(req,1);const track=trk(b.track),uid=num(b.uid,1,1e9);
 if(!db.prepare('SELECT 1 FROM users WHERE id=?').get(uid))throw new HE(400,'invalid');
 db.prepare('INSERT INTO leaders(track,uid,created) VALUES(?,?,?) ON CONFLICT(track) DO UPDATE SET uid=excluded.uid').run(track,uid,Date.now());
 return{ok:1}},
'POST admin/leader/delete':async(req,res,b)=>{need(req,1);const track=trk(b.track);
 db.prepare('DELETE FROM leaders WHERE track=?').run(track);return{ok:1}},
'GET admin/challenges':async(req)=>{need(req,1);
 return{week:isoWeek(new Date()),rows:db.prepare('SELECT c.id,c.week,c.track,c.title,c.body,(SELECT count(*) FROM chsubs s WHERE s.cid=c.id) subs,(SELECT count(*) FROM chvotes v WHERE v.cid=c.id) votes FROM challenges c ORDER BY c.week DESC,c.id DESC LIMIT 60').all()}},
'POST admin/challenge':async(req,res,b)=>{need(req,1);
 const week=str(b.week,7,8),track=trk(b.track),title=str(b.title,4,120),body=str(b.body,10,2000);
 if(!/^\d{4}-W\d{2}$/.test(week))throw new HE(400,'invalid');
 db.prepare('INSERT INTO challenges(week,track,title,body,created) VALUES(?,?,?,?,?) ON CONFLICT(week,track) DO UPDATE SET title=excluded.title,body=excluded.body').run(week,track,title,body,Date.now());
 return{ok:1,week,track}},
'POST admin/challenge/delete':async(req,res,b)=>{need(req,1);const id=num(b.id,1,1e9);
 db.prepare('DELETE FROM chvotes WHERE cid=?').run(id);db.prepare('DELETE FROM chsubs WHERE cid=?').run(id);db.prepare('DELETE FROM challenges WHERE id=?').run(id);return{ok:1}},
'GET leaderboard':async(req)=>{const u=need(req);
 const rows=db.prepare("SELECT u.id,u.name,u.photo,u.track,COALESCE(SUM(p.value),0) pts FROM users u LEFT JOIN points p ON p.uid=u.id GROUP BY u.id HAVING pts>0 ORDER BY pts DESC,u.id").all();
 const all=rows.map((r,i)=>({rank:i+1,id:r.id,name:r.name,photo:r.photo||null,track:r.track||null,pts:r.pts}));
 const tracks={};for(const t of TRACKS)tracks[t]=all.filter(x=>x.track===t).slice(0,10);
 const mine=db.prepare('SELECT kind,SUM(value) v,COUNT(*) n FROM points WHERE uid=? GROUP BY kind').all(u.id);
 return{board:all.slice(0,20),tracks,total:all.length,me:all.find(x=>x.id===u.id)||{rank:null,id:u.id,name:u.name,photo:u.photo||null,track:u.track||null,pts:0},mine}},
'GET community':async(req)=>{
 const q=new URL(req.url,'http://x').searchParams,u=user(req),uid=u?u.id:-1,sel=q.get('t');
 const track=TRACKS.includes(sel)?sel:(u&&TRACKS.includes(u.track)?u.track:'prog');
 const pc=Object.fromEntries(COM.nposts.all().map(r=>[r.track,r.c])),mc=Object.fromEntries(COM.nmem.all().map(r=>[r.track,r.c]));
 const posts=COM.posts.all(track).map(p=>comPost(p,uid));
 const out={track,tracks:TRACKS.map(t=>({t,posts:pc[t]||0,members:mc[t]||0})),posts,me:u?{id:u.id,name:u.name,track:u.track||null}:null};
 const pid=+(q.get('p')||0);
 if(pid){const p=posts.find(x=>x.id===pid)||(()=>{const r=COM.one.get(pid);return r?{...comPost(r,uid),track:r.track}:null})();
  if(p)out.post={...p,thread:COM.thread.all(pid).map(r=>({id:r.id,uid:r.uid,body:r.body,created:r.created,name:r.name,photo:r.photo||null,mine:r.uid===uid}))}}
 const ld=db.prepare('SELECT l.uid,u.name,u.photo FROM leaders l JOIN users u ON u.id=l.uid WHERE l.track=?').get(track);
 out.leader=ld?{uid:ld.uid,name:ld.name,photo:ld.photo||null}:null;
 return out},
'POST community/post':async(req,res,b)=>{const u=need(req);limit('cp'+u.id,12,6e5);
 const track=trk(b.track),title=str(b.title,4,120),body=str(b.body,10,4000);
 const id=Number(db.prepare('INSERT INTO posts(uid,track,title,body,created) VALUES(?,?,?,?,?)').run(u.id,track,title,body,Date.now()).lastInsertRowid);award(u.id,'post',id);
 if(!u.track)db.prepare('UPDATE users SET track=? WHERE id=?').run(track,u.id);
 return{id,track}},
'POST community/reply':async(req,res,b)=>{const u=need(req);limit('cr'+u.id,40,6e5);
 const pid=num(b.pid,1,1e9),body=str(b.body,1,1200);
 const post=db.prepare('SELECT uid FROM posts WHERE id=?').get(pid);
 if(!post)throw new HE(404,'notfound');
 const id=Number(db.prepare('INSERT INTO replies(pid,uid,body,created) VALUES(?,?,?,?)').run(pid,u.id,body,Date.now()).lastInsertRowid);award(u.id,'reply',id);
 if(post.uid!==u.id)db.prepare('INSERT INTO notifs(uid,kind,ref,actor,created) VALUES(?,?,?,?,?)').run(post.uid,'reply',String(pid),u.id,Date.now());
 return{id}},
'POST notif/read':async(req)=>{const u=need(req);db.prepare('UPDATE notifs SET seen=1 WHERE uid=? AND seen=0').run(u.id);return{ok:1,unread:0}},
'POST notif/open':async(req,res,b)=>{const u=need(req);const pid=num(b.pid,1,1e9);
 db.prepare("UPDATE notifs SET seen=1 WHERE uid=? AND kind='reply' AND ref=? AND seen=0").run(u.id,String(pid));return{ok:1}},
'POST community/like':async(req,res,b)=>{const u=need(req);limit('cl'+u.id,120,6e5);
 const pid=num(b.pid,1,1e9);if(!db.prepare('SELECT 1 FROM posts WHERE id=?').get(pid))throw new HE(404,'notfound');
 const had=COM.liked.get(pid,u.id);
 if(had)db.prepare('DELETE FROM plikes WHERE pid=? AND uid=?').run(pid,u.id);else db.prepare('INSERT OR IGNORE INTO plikes VALUES(?,?)').run(pid,u.id);
 return{liked:!had,likes:COM.nlike.get(pid).c}},
'POST photo':async(req,res,b)=>{const u=need(req);limit('ph'+u.id,20,6e5);
 const d=typeof b.data==='string'?b.data:'';
 if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]{100,}$/.test(d))throw new HE(400,'invalid');
 if(d.length>2500000)throw new HE(413,'invalid');
 db.prepare('UPDATE users SET photo=? WHERE id=?').run(d,u.id);return{photo:d}},
'DELETE photo':async(req)=>{const u=need(req);db.prepare('UPDATE users SET photo=NULL WHERE id=?').run(u.id);return{ok:1}},
'POST community/join':async(req,res,b)=>{const u=need(req);const track=trk(b.track);db.prepare('UPDATE users SET track=? WHERE id=?').run(track,u.id);return{ok:1,track}},
'POST community/delete':async(req,res,b)=>{const u=need(req);const id=num(b.id,1,1e9);
 const p=db.prepare('SELECT uid FROM posts WHERE id=?').get(id);if(!p)throw new HE(404,'notfound');
 if(p.uid!==u.id&&u.role!=='admin')throw new HE(403,'auth');
 db.prepare('DELETE FROM replies WHERE pid=?').run(id);db.prepare('DELETE FROM plikes WHERE pid=?').run(id);db.prepare('DELETE FROM posts WHERE id=?').run(id);
 return{ok:1}}
});
// ---------- duplicate-submit guard + timing ----------
const DED=new Map(),DEDT=8000;
const DEDROUTES=new Set(['POST community/post','POST community/reply','POST challenge/submit','POST challenge/vote','POST community/join']);
setInterval(()=>{const now=Date.now();for(const[k,v]of DED)if(now-v.t>DEDT)DED.delete(k)},60000).unref();
// ---------- server ----------
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.json':'application/json; charset=utf-8'};
const SEC={'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"};

// ---------- generated PWA icons (no binary assets in the repo) ----------
const zlib=require('node:zlib');
const CRC=(()=>{const t=new Int32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c}return t})();
function crc32(b){let c=~0;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&0xff]^(c>>>8);return (~c)>>>0}
function chunk(type,data){const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const t=Buffer.from(type,'latin1');const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([len,t,data,crc])}
function pngIcon(size,pad){
 const W=size,H=size,px=Buffer.alloc(W*H*3,0);
 const bg=[11,12,16],ac=[143,180,232];
 const put=(x,y,c)=>{if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*3;px[i]=c[0];px[i+1]=c[1];px[i+2]=c[2]};
 const u=(v)=>v*size/32;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){ // rounded square background
  const r=u(6),m=u(0.6);
  let inside=true;
  if(x<r+m&&y<r+m){inside=((x-r-m)**2+(y-r-m)**2)<=r*r}
  else if(x>W-r-m&&y<r+m){inside=((x-(W-r-m))**2+(y-r-m)**2)<=r*r}
  else if(x<r+m&&y>H-r-m){inside=((x-r-m)**2+(y-(H-r-m))**2)<=r*r}
  else if(x>W-r-m&&y>H-r-m){inside=((x-(W-r-m))**2+(y-(H-r-m))**2)<=r*r}
  if(inside)put(x,y,bg);
 }
 const k=pad?0.78:1, off=size*(1-k)/2, sc=(v)=>off+v*size/32*k;
 const bar=(x0,x1,y0,y1)=>{for(let y=Math.round(sc(y0));y<Math.round(sc(y1));y++)for(let x=Math.round(sc(x0));x<Math.round(sc(x1));x++)put(x,y,ac)};
 const diag=(x0,y0,x1,y1,w)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*4;for(let i=0;i<=n;i++){const t=i/n,cx=x0+(x1-x0)*t,cy=y0+(y1-y0)*t;for(let dy=-w/2;dy<=w/2;dy+=0.5)for(let dx=-w/2;dx<=w/2;dx+=0.5)if(dx*dx+dy*dy<=(w/2)*(w/2))put(Math.round(sc(cx+dx)),Math.round(sc(cy+dy)),ac)}};
 bar(8,11.2,7,25); bar(20.8,24,7,25); diag(9.6,7.6,16,18.4,3.1); diag(22.4,7.6,16,18.4,3.1);
 const raw=Buffer.alloc((W*3+1)*H);
 for(let y=0;y<H;y++){raw[y*(W*3+1)]=0;px.copy(raw,y*(W*3+1)+1,y*W*3,(y+1)*W*3)}
 const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(W,0);ihdr.writeUInt32BE(H,4);ihdr[8]=8;ihdr[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
const IB=require('./icons.js');
const ICONS={'/icon-192.png':()=>IB['192'],'/icon-512.png':()=>IB['512'],'/icon-maskable-512.png':()=>IB['maskable'],'/apple-touch-icon.png':()=>IB['apple'],'/icons/mark-192-v2.png':()=>IB['192'],'/icons/mark-512-v2.png':()=>IB['512'],'/icons/mark-maskable-512-v2.png':()=>IB['maskable'],'/icons/mark-180-v2.png':()=>IB['apple']};
const ICONC=new Map(),HTMLC=new Map();
const HTMLHEAD='<link rel="manifest" href="manifest.webmanifest"><link rel="icon" type="image/svg+xml" href="favicon.svg"><link rel="apple-touch-icon" href="/icons/mark-180-v2.png"><meta name="theme-color" content="#08080B">';
const send=(res,s,body,h={})=>{res.writeHead(s,{...SEC,...h});res.end(body)};
const SRV=http.createServer(async(req,res)=>{try{
 req.ip=E.TRUST_PROXY?String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress:req.socket.remoteAddress;
 const url=new URL(req.url,'http://x');
 if(RESTORE_FAILED()){const b=BK.state(),loud={ok:0,alarm:'backup_restore_failed',ts:Date.now(),backup:{enabled:b.enabled,ok:b.ok,restoreState:b.restoreState,lastError:b.lastError||''}};
  if(url.pathname==='/api/health')return send(res,503,JSON.stringify(loud),{'Content-Type':'application/json','Cache-Control':'no-store'});
  return send(res,503,'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mahara</title><div style="font-family:system-ui;background:#08080B;color:#F4F4F6;min-height:100vh;display:grid;place-items:center;text-align:center;padding:24px;line-height:1.8"><div><h1 style="font-size:22px;margin:0 0 12px">الموقع متوقف مؤقتًا لحماية بياناتك</h1><p style="color:#A0A0AC;margin:0 0 8px">Site paused on purpose: the database snapshot could not be restored, so we are not starting from an empty database.</p><p style="color:#A0A0AC;font-size:13px;margin:0">لو محتاج تكلمنا: واتساب +201283070797</p></div></div>',{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Retry-After':'300'})}

 if(url.pathname.startsWith('/api/')){const key=`${req.method} ${url.pathname.slice(5)}`,fn=R[key];if(!fn)return send(res,404,'{"error":"notfound"}',{'Content-Type':'application/json'});
  let b={},raw='';if(req.method!=='GET'){
   if(!/application\/json/.test(req.headers['content-type']||''))throw new HE(415,'invalid');
   const cap=url.pathname==='/api/photo'?2.6e6:256e3,cl=+req.headers['content-length']||0;
   if(cl>cap)throw new HE(413,'invalid');
   for await(const c of req){raw+=c;if(raw.length>cap)throw new HE(413,'invalid')}
   try{b=raw?JSON.parse(raw):{}}catch{throw new HE(400,'invalid')}
   if(!b||typeof b!=='object')throw new HE(400,'invalid')}
  let dk=null;
  if(req.method==='POST'&&DEDROUTES.has(key)){dk=(req.headers.cookie||'')+'|'+key+'|'+crypto.createHash('sha1').update(raw).digest('hex');const hit=DED.get(dk);if(hit&&Date.now()-hit.t<DEDT)return send(res,200,hit.body,{'Content-Type':'application/json','Cache-Control':'no-store'})}
  const t0=Date.now(),out=await fn(req,res,b),ms=Date.now()-t0;
  if(ms>1500)console.warn('[slow]',key,ms+'ms');
  if(dk)DED.set(dk,{t:Date.now(),body:JSON.stringify(out)});
  return send(res,200,JSON.stringify(out),{'Content-Type':'application/json','Cache-Control':'no-store',...(res.getHeader('Set-Cookie')?{'Set-Cookie':res.getHeader('Set-Cookie')}:{})})}
 const vm=/^\/(style\.[0-9a-f]{10}\.css|app\.[0-9a-f]{10}\.js)$/.exec(url.pathname);
 if(vm){const n=vm[1].charAt(0)==='s'?'style.css':'app.js';return send(res,200,fs.readFileSync(path.join(__dirname,n)),{'Content-Type':n==='style.css'?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=31536000, immutable'})}
 if(ICONS[url.pathname]){let b=ICONC.get(url.pathname);if(!b){b=ICONS[url.pathname]();ICONC.set(url.pathname,b)}const imm=url.pathname.indexOf('/icons/')===0;return send(res,200,b,{'Content-Type':'image/png','Cache-Control':imm?'public, max-age=31536000, immutable':'public, max-age=86400'})}
 if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'');
 let f=decodeURIComponent(url.pathname);if(f==='/')f='/index.html';const full=path.resolve(__dirname,'.'+f);
 if(path.basename(full)==='exams.json')return send(res,404,'Not found',{'Content-Type':'text/plain'});
 if(path.dirname(full)!==__dirname||!MIME[path.extname(full)]||(path.extname(full)==='.js'&&!['app.js','sw.js'].includes(path.basename(full)))||!fs.existsSync(full))return send(res,404,'Not found',{'Content-Type':'text/plain'});
 if(path.extname(full)==='.html'){let b=HTMLC.get(full);if(!b){const t=fs.readFileSync(full,'utf8');b=Buffer.from(t.replace('href="style.css"','href="/style.'+CSSH+'.css"').replace('src="app.js"','src="/app.'+APPH+'.js"').replace('</head>',HTMLHEAD+'</head>').replace('href="apple-touch-icon.png"','href="/icons/mark-180-v2.png"').replace('content="#0A0714"','content="#08080B"')) ;HTMLC.set(full,b)}return send(res,200,b,{'Content-Type':MIME['.html'],'Cache-Control':'no-cache'})}
 send(res,200,fs.readFileSync(full),{'Content-Type':MIME[path.extname(full)],'Cache-Control':'no-cache'});
}catch(e){const s=e instanceof HE?e.s:500;if(s===500)console.error(e);const h={'Content-Type':'application/json'};const sc=res.getHeader&&res.getHeader('Set-Cookie');send(res,s,JSON.stringify({error:e instanceof HE?e.message:'server'}),h)}});
SRV.requestTimeout=30000;SRV.headersTimeout=20000;SRV.keepAliveTimeout=65000;
SRV.on('clientError',(e,sock)=>{try{sock.destroy()}catch{}});
process.on('unhandledRejection',e=>console.error('[unhandled]',String(e&&e.stack||e).slice(0,300)));
SRV.listen(PORT,()=>console.log(`Mehara on http://localhost:${PORT}  AI: ${provider()||'OFF (set ANTHROPIC_API_KEY or GEMINI_API_KEY)'}`));
const BKR=backupOk?BK.start(db,DBF):{flush:async()=>{}};
for(const sg of['SIGTERM','SIGINT'])process.on(sg,()=>{BKR.flush().finally(()=>process.exit(0))});
