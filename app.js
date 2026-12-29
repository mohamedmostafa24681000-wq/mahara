// bump IMGV whenever a photo file is replaced, so phones fetch the new one
const IMGV='4';
const S=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};
let L=S('mh_l')??0, TH=S('mh_t')||'dark';
const P=document.body.dataset.p, T=x=>Array.isArray(x)?x[L]:x, num=n=>n.toLocaleString(L?'en-US':'ar-EG');
const date=d=>new Date(d).toLocaleDateString(L?'en-GB':'ar-EG',{day:'numeric',month:'short',year:'numeric'});
let booting=true;const busy=new Set();let JR=null;
async function once(key,fn){if(busy.has(key))return;busy.add(key);try{return await fn()}finally{busy.delete(key)}}
async function api(u,m='GET',b){
 const ctl=typeof AbortController!=='undefined'?new AbortController():null,tm=ctl?setTimeout(()=>ctl.abort(),25000):null;
 try{
  const r=await fetch('/api/'+u,{method:m,headers:{'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined,signal:ctl?ctl.signal:undefined});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){
   if(r.status===401&&ME){ME=null;mhAccentDraft=undefined;HIST=[];ENR=[];APPS=[];if(!booting)try{R()}catch(e){}}
   throw new Error(j.error||'server')}
  return j
 }catch(e){if(e&&(e.name==='AbortError'))throw new Error('timeout');throw e}
 finally{if(tm)clearTimeout(tm)}}
let ME=null,HIST=[],qz={i:0,a:[]},res=null,fm={mode:'login',domain:'both',err:''};
const MAHARA_DEFAULT_ACCENT='#8e4bf4';
const MAHARA_ACCENTS=[['#8e4bf4',['بنفسجي مهارة','Mahara purple']],['#447fdf',['أزرق','Blue']],['#248d83',['تركواز','Teal']],['#b34f79',['وردي','Rose']],['#bf7725',['نحاسي','Copper']],['#698d43',['زيتوني','Olive']]];
const MH_FAMILIES=[[0,['أحمر','Red'],72],[25,['برتقالي','Orange'],78],[38,['كهرماني','Amber'],82],[48,['أصفر','Yellow'],80],[75,['ليموني','Lime'],66],[140,['أخضر','Green'],54],[160,['زمردي','Emerald'],58],[175,['تركواز','Teal'],50],[190,['سماوي','Cyan'],56],[200,['أزرق سماوي','Sky'],62],[215,['أزرق','Blue'],66],[235,['نيلي','Indigo'],58],[262,['بنفسجي مزرق','Violet'],62],[275,['بنفسجي','Purple'],64],[295,['فوشيا','Fuchsia'],66],[330,['وردي','Pink'],64],[345,['ورد','Rose'],58],[240,['محايد','Neutral'],7]];
const MH_SHADES=[[96,'50'],[93,'100'],[86,'200'],[77,'300'],[67,'400'],[58,'500'],[50,'600'],[42,'700'],[34,'800'],[26,'900'],[18,'950']];
const mhFamilyRamp=([h,sat])=>MH_SHADES.map(([l,key])=>[mhHSLhex(h,sat,l),key]);
const safeAccent=v=>typeof v==='string'&&/^#[\da-f]{6}$/i.test(v)?v.toLowerCase():null;
const mhRGB=c=>c.match(/[\da-f]{2}/gi).map(x=>parseInt(x,16));
const mhHex=a=>'#'+a.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('');
const mhMix=(a,b,t)=>mhHex(mhRGB(a).map((x,i)=>x+(mhRGB(b)[i]-x)*t));
const mhLum=c=>mhRGB(c).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((r,x,i)=>r+x*[.2126,.7152,.0722][i],0);
const mhContrast=(a,b)=>(Math.max(mhLum(a),mhLum(b))+.05)/(Math.min(mhLum(a),mhLum(b))+.05);
function mhAdjusted(color,background,target,endpoint){
 if(mhContrast(color,background)>=target)return color;
 let low=0,high=1;for(let i=0;i<10;i++){const mid=(low+high)/2; if(mhContrast(mhMix(color,endpoint,mid),background)>=target)high=mid;else low=mid;}
 const result=mhMix(color,endpoint,high);return mhContrast(result,background)>=target?result:endpoint;
}
const mhHSL=c=>{const v=mhRGB(c).map(x=>x/255),mx=Math.max(...v),mn=Math.min(...v),l=(mx+mn)/2,d=mx-mn;let h=0,s=0;if(d){s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===v[0]?((v[1]-v[2])/d+(v[1]<v[2]?6:0)):mx===v[1]?((v[2]-v[0])/d+2):((v[0]-v[1])/d+4);h*=60}return [h,s*100,l*100]};
const mhHSLhex=(h,s,l)=>{h=((h%360)+360)%360;s=Math.max(0,Math.min(100,s))/100;l=Math.max(0,Math.min(100,l))/100;const k=n=>(n+h/30)%12,f=n=>l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return mhHex([f(0),f(8),f(4)].map(x=>x*255))};
// One chosen colour drives every surface: page tint, layers above it, borders, ink and muted text.
function mhSurfaces(accent,theme){
 const [h,s]=mhHSL(accent),dark=theme==='dark';
 const bg=dark?mhHSLhex(h,s*.60,5.1):mhHSLhex(h,s*.55,96.2);
 const sf=dark?mhHSLhex(h,s*.56,9.8):mhHSLhex(h,s*.24,99.4);
 const sf2=dark?mhHSLhex(h,s*.52,14.8):mhHSLhex(h,s*.50,92.2);
 const ln=dark?mhHSLhex(h,s*.44,22.5):mhHSLhex(h,s*.40,84.5);
 const ink=dark?mhHSLhex(h,s*.16,96):mhHSLhex(h,s*.34,11);
 const mutRaw=dark?mhHSLhex(h,s*.15,71):mhHSLhex(h,s*.22,42);
 const mut=mhAdjusted(mutRaw,bg,4.7,dark?'#ffffff':'#000000');
 const inkSafe=mhAdjusted(ink,sf,10.5,dark?'#ffffff':'#000000');
 const shadow=dark?`0 1px 2px rgba(0,0,0,.45),0 16px 36px -16px ${mhHSLhex(h,s*.5,2.5)}`:`0 1px 2px ${mhHSLhex(h,s*.35,88)},0 14px 34px -16px ${mhHSLhex(h,s*.4,74)}`;
 return {'--bg':bg,'--sf':sf,'--sf2':sf2,'--ln':ln,'--ink':inkSafe,'--mut':mut,'--sh':shadow,'--mh-hue':String(Math.round(h)),'--mh-sat':String(Math.round(s))};
}
function mhPalette(accent=MAHARA_DEFAULT_ACCENT,theme=TH){
 const dark=theme==='dark', white='#ffffff', near='#08080b', boundary=dark?'#2d2635':'#eee9f5';
 // Accent labels use a conservative light/dark surface. Filled actions stay dark to retain white contrast.
 const ink=mhAdjusted(accent,boundary,5.05,dark?white:near);
 const solid=mhAdjusted(accent,white,5.05,near), solidEnd=mhMix(solid,near,.24);
 const hi=mhAdjusted(mhMix(accent,white,.41),boundary,5.05,dark?white:near);
 return {...mhSurfaces(accent,theme),'--mh-accent-base':accent,'--pri':ink,'--pri2':mhAdjusted(mhMix(accent,dark?white:near,.22),boundary,5.05,dark?white:near),'--a1':hi,'--a2':ink,'--a3':solid,'--btn1':solid,'--btn2':solidEnd,'--onp':dark?near:white,'--onbtn':white};
}
function mhTogglePalette(btn){const w=btn.closest('.mh-palette-wrap');if(!w)return;const open=w.getAttribute('data-open')!=='true';w.setAttribute('data-open',open?'true':'false');btn.setAttribute('aria-expanded',open?'true':'false');const l=btn.querySelector('span');if(l)l.textContent=T(open?['اقفل الألوان','Show fewer colours']:['افتح كل الألوان','Show all colours']);if(open)w.scrollIntoView({block:'nearest',behavior:'smooth'});}
function mhApplyAccent(value){const d=document.documentElement; for(const [k,v] of Object.entries(mhPalette(safeAccent(value)||MAHARA_DEFAULT_ACCENT)))d.style.setProperty(k,v);}
let mhAccentDraft, mhAccentSaving=false;
const mhAccountAccent=()=>safeAccent(ME?.accent)||MAHARA_DEFAULT_ACCENT;
let HERO_PENDING=null;
const heroCard=()=>{
 if(!ME||!(ME.admin||ME.role==='admin'))return '';
 const v=(CAT&&CAT.heroV)||0;
 return `<div class="card mh-hero-card"><h3>${T(['صورة الصفحة الرئيسية','Home page photo'])}</h3>
 <p class="mut">${T(['ارفع صورة من تليفونك، و هنصغّرها و نحولها WebP لوحدنا.','Upload a photo from your phone; it is resized and converted to WebP here.'])}</p>
 <img id="mh-hero-prev" src="img/hero.webp?v=${IMGV}-${v}" alt="" width="560" height="245" loading="lazy">
 <div class="row mh-hero-actions"><input id="mh-hero-file" type="file" accept="image/*" onchange="heroPick(this)"><button class="pri" type="button" id="mh-hero-save" onclick="heroSave()" disabled>${T(['احفظ','Save'])}</button>${v?`<button type="button" onclick="heroRestore()">${T(['رجّع الصورة القديمة','Restore the previous photo'])}</button>`:''}</div>
 <p class="mut" id="mh-hero-msg" role="status"></p></div>`;
};
function heroPick(inp){
 const f=inp.files&&inp.files[0];if(!f)return;
 const m=document.getElementById('mh-hero-msg');
 const url=URL.createObjectURL(f),img=new Image();
 img.onload=()=>{
  const maxW=1600,sc=Math.min(1,maxW/img.width);
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*sc));c.height=Math.max(1,Math.round(img.height*sc));
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  let out='';try{out=c.toDataURL('image/webp',.82)}catch(e){}
  if(out.indexOf('data:image/webp')!==0)out=c.toDataURL('image/jpeg',.85);
  HERO_PENDING=out;
  const p=document.getElementById('mh-hero-prev');if(p)p.src=out;
  const s=document.getElementById('mh-hero-save');if(s)s.disabled=false;
  if(m)m.textContent=Math.round(out.length*.75/1024)+' KB';
  URL.revokeObjectURL(url);
 };
 img.onerror=()=>{if(m)m.textContent=T(['مش قادرين نقرا الصورة دي. جرّب JPG أو PNG.','We could not read that image. Try a JPG or PNG.']);URL.revokeObjectURL(url)};
 img.src=url;
}
async function heroSave(){
 if(!HERO_PENDING)return;
 const m=document.getElementById('mh-hero-msg'),s=document.getElementById('mh-hero-save');if(s)s.disabled=true;
 try{const r=await api('hero','POST',{dataUrl:HERO_PENDING});HERO_PENDING=null;if(CAT)CAT.heroV=r.v;if(m)m.textContent=T(['اتحفظت ✓','Saved ✓']);R()}
 catch(e){if(m)m.textContent=errT(e);if(s)s.disabled=false}
}
async function heroRestore(){
 const m=document.getElementById('mh-hero-msg');
 try{const r=await api('hero/restore','POST',{});if(CAT)CAT.heroV=r.v;if(m)m.textContent=T(['رجعت ✓','Restored ✓']);R()}
 catch(e){if(m)m.textContent=errT(e)}
}
const mhAccentNow=()=>mhAccentDraft===undefined?mhAccountAccent():mhAccentDraft;
function mhChooseAccent(value){const color=safeAccent(value);if(!color||mhAccentSaving)return;mhAccentDraft=color;mhApplyAccent(color);const el=document.getElementById('mh-accent-custom');if(el)el.value=color;const h=document.getElementById('mh-accent-hex');if(h)h.value=color;const note=document.getElementById('mh-accent-status');if(note)note.textContent=T(['معاينة فقط لحد ما تدوس حفظ.','Preview only until you save.']);document.querySelectorAll('[data-mh-accent]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mhAccent===color)));}
function mhCheckAccentText(el){const color=safeAccent(el.value);if(!color){el.setCustomValidity(T(['اكتب لون زي #8e4bf4','Enter a color like #8e4bf4']));el.reportValidity();return false;}el.setCustomValidity('');mhChooseAccent(color);return true;}
async function mhSaveAccent(reset=false){
 if(!ME||mhAccentSaving)return;const status=()=>document.getElementById('mh-accent-status');const hex=document.getElementById('mh-accent-hex');
 if(!reset&&hex&&!mhCheckAccentText(hex))return;
 const newValue=reset?null:mhAccentNow();mhAccentSaving=true;
 document.querySelectorAll('.mh-accent-setting :is(button,input)').forEach(e=>e.disabled=true);
 try{const j=await api('profile/theme','PUT',{accent:newValue});if(!ME)return;ME.accent=j.accent;mhAccentDraft=undefined;R();const e=status();if(e)e.textContent=T(['اتحفظ اللون على حسابك.','Color saved to your account.']);document.getElementById('mh-accent-save')?.focus({preventScroll:true});}
 catch(e){const st=status();if(st)st.textContent=T(['اللون ما اتحفظش. جرّب تاني.','Could not save the color. Try again.']);}
 finally{mhAccentSaving=false;document.querySelectorAll('.mh-accent-setting :is(button,input)').forEach(e=>e.disabled=false);}
}
function mhAccentSettings(){const value=mhAccentNow();return `<section class="card mh-accent-setting" aria-labelledby="mh-accent-heading"><div class="row mh-accent-title"><span class="n">${navI('palette')}</span><div><h2 id="mh-accent-heading">${T(['ألوان المنصة','Platform colors'])}</h2><p class="mut">${T(['اختار لون جاهز أو حدّد لونك. لما تحفظه هتلاقيه على نفس الحساب من أي جهاز.','Choose a preset or your own color. Save it to use it on any device signed into your account.'])}</p></div></div><div class="mh-accent-preview" aria-hidden="true"><div class="pv-top"><span class="pv-logo"></span><span class="pv-nav"></span><span class="pv-nav"></span><span class="pv-pill"></span></div><div class="pv-body"><div class="pv-card"><span class="pv-line"></span><span class="pv-line short"></span><span class="pv-actions"><span class="pv-btn">زر أساسي</span><span class="pv-btn ghost">ثانوي</span></span></div><div class="pv-card pv-alt"><span class="pv-chip">وسم</span><span class="pv-line"></span><span class="pv-bars"><i style="height:38%"></i><i style="height:64%"></i><i style="height:48%"></i><i style="height:82%"></i></span></div></div></div><div class="mh-palette-wrap" data-open="false"><div class="mh-pal-compact" role="group" aria-label="${T(['ألوان سريعة','Quick colours'])}">${MH_FAMILIES.map((f,i)=>[f[0],f[2],i]).filter(([h,s,i])=>i%2===0||i===MH_FAMILIES.length-1).map(([h,s])=>mhHSLhex(h,s,58)).map(hex=>`<button type="button" data-mh-accent="${hex}" aria-pressed="${hex===value}" aria-label="${hex}" title="${hex}" onclick="mhChooseAccent('${hex}')" style="--sw:${hex}"></button>`).join('')}</div><div class="mh-palette" role="group" aria-label="${T(['لوحة الألوان','Colour palette'])}">${MH_FAMILIES.map((f,i)=>`<div class="mh-pal-row"><span class="mh-pal-name">${T(f[1])}</span><div class="mh-pal-shades">${mhFamilyRamp([f[0],f[2]]).map(([hex,key])=>`<button type="button" data-mh-accent="${hex}" aria-pressed="${hex===value}" aria-label="${T(f[1])} ${key} ${hex}" title="${T(f[1])} ${key} · ${hex}" onclick="mhChooseAccent('${hex}')" style="--sw:${hex}"></button>`).join('')}</div></div>`).join('')}</div><button type="button" class="mh-pal-toggle" aria-expanded="false" onclick="mhTogglePalette(this)"><span>${T(['افتح كل الألوان','Show all colours'])}</span><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5 8 10.5l4-4"/></svg></button></div><div class="mh-custom-color"><label>${T(['لون مخصص','Custom color'])}<input type="color" id="mh-accent-custom" value="${value}" oninput="mhChooseAccent(this.value)"></label><label>${T(['كود اللون','Color code'])}<input dir="ltr" type="text" id="mh-accent-hex" value="${value}" maxlength="7" pattern="#[A-Fa-f0-9]{6}" spellcheck="false" autocomplete="off" oninput="this.setCustomValidity('')" onchange="mhCheckAccentText(this)"></label></div><div class="row"><button type="button" class="pri" id="mh-accent-save" onclick="mhSaveAccent()">${T(['حفظ اللون','Save color'])}</button><button type="button" onclick="mhSaveAccent(true)">${T(['استرجع لون مهارة','Restore Mahara purple'])}</button></div><p class="mut" id="mh-accent-status" role="status"></p></section>`;}

const U={home:['الرئيسية','Home'],adv:['ساعدني أختار','Help me choose'],acc:['حسابي','My account'],login:['دخول / تسجيل','Log in / Sign up'],
tag:['منصة تربط التعليم الفني بسوق العمل','Connecting technical education to the job market'],
h1:['مِهارة.. اعرف تخصصك، وابدأ أول تدريب حقيقي','Mehara: find your track and land your first real internship'],
lead:['مش عارف تدرس إيه أو تشتغل في إيه؟ جاوب أسئلة بسيطة ونرشحلك التخصصات المناسبة، وبعدها شوف المهارات المطلوبة والفرص المتاحة.','Not sure what to study or work in? Answer a few questions and we recommend fitting tracks, then see the skills and openings that match.'],
go1:['ابدأ دلوقتي','Get started'],go2:['سجّل دخولك','Log in'],
prob:['المشكلة اللي بنحلها','The problem we solve'],
p1:['صعوبة الوصول لفرص تدريب مناسبة','Hard to reach suitable internships'],p1d:['الطالب مش عارف الشركات اللي بتقبل متدربين، ولا الشروط، ولا هل الفرصة لسه متاحة.','Students don\'t know which companies take trainees, the conditions, or whether a spot is still open.'],
p2:['اختيار المسار من غير معرفة المهارات المطلوبة','Choosing a path without knowing required skills'],p2d:['الكورس أو المسار بيتختار من غير معلومات كافية عن اللي الشركات بتطلبه فعلاً.','Courses and paths are chosen without enough info on what companies actually ask for.'],
src:['بحسب تقارير منظمة العمل الدولية (2024) ومؤسسة التدريب الأوروبية (2025).','Based on ILO (2024) and European Training Foundation (2025) reports.'],
how:['إزاي المنصة بتشتغل','How it works'],
s1:['سجّل حسابك','Create an account'],s1d:['بياناتك ونتايجك بتتحفظ على حسابك.','Your data and results are saved to your account.'],
s2:['جاوب الأسئلة','Answer the questions'],s2d:['أسئلة عن ميولك ومستواك.','Questions about your interests and level.'],
s3:['استلم ترشيحك','Get your recommendation'],s3d:['2-3 تخصصات مع السبب والشغل والمهارات.','2-3 tracks with reasons, jobs and skills.'],
s4:['كمّل رحلتك','Continue your journey'],s4d:['فرص، كورسات، امتحان وانترفيو (المراحل الجاية).','Internships, courses, exams and interviews (coming phases).'],
name:['الاسم','Name'],email:['الإيميل','Email'],pw:['كلمة السر (8 حروف على الأقل)','Password (min 8 chars)'],
reg:['إنشاء حساب','Create account'],lg:['تسجيل الدخول','Log in'],lout:['تسجيل خروج','Log out'],
dom:['مجالك','Your field'],voc:['التعليم الفني','Technical education'],tech:['تقنية وبرمجة','Tech & programming'],both:['الاتنين','Both'],
e_exists:['الإيميل ده مسجل قبل كده.','This email is already registered.'],e_invalid:['راجع البيانات: إيميل صحيح وكلمة سر 8 حروف أو أكتر.','Check your details: valid email and a password of 8+ characters.'],e_creds:['الإيميل أو كلمة السر غلط.','Wrong email or password.'],e_rate:['محاولات كتير، جرب بعد شوية.','Too many attempts, try again later.'],e_server:['حصل خطأ، حاول تاني.','Something went wrong, try again.'],e_auth:['سجّل دخولك الأول.','Please log in first.'],e_offline:['الميزة دي محتاجة إنترنت. باقي الموقع شغال من موبايلك.','This one needs a connection. The rest of the site works offline.'],e_net:['مقدرتش أوصل للمساعد. اتأكد من النت وجرب تاني.','Could not reach the assistant. Check your connection and try again.'],
q:['سؤال','Question'],next:['التالي','Next'],res:['ترشيحاتك','Your recommendations'],match:['توافق','match'],because:['لأنك اخترت:','Because you chose:'],jobs:['الشغل المتاح','Jobs'],skills:['المهارات','Skills'],
again:['أعد الاختبار','Retake'],saved:['اتحفظت على حسابك ✓','Saved to your account ✓'],soon:['الفرص والكورسات: المرحلة الجاية','Internships & courses: next phase'],
hist:['سجل نتايجك','Your history'],none:['لسه مفيش نتايج. جرب "ساعدني أختار".','No results yet. Try "Help me choose".'],hello:['أهلاً','Hello'],
note:['* ترشيح مبني على قواعد بسيطة، مش اختبار ميول معتمد.','* Based on simple rules, not a certified aptitude test.'],
foot:['© 2026 مِهارة','© 2026 Mehara'],change:['غيّر مجالك','Change field'],
com:['المجتمع','Community'],
com_h:['مجتمع كل تخصص','A community for every track'],
com_p:['كل تخصص ليه مجتمعه: اسأل، شارك، واتناقش مع اللي بيتعلموا نفس الحاجة.','Every track has its own community: ask, share and discuss with people learning the same thing.'],
com_new:['بوست جديد','New post'],
com_title_ph:['عنوان قصير وواضح','Short, clear title'],
com_body_ph:['اكتب سؤالك أو مشاركتك هنا…','Write your question or post here…'],
com_publish:['انشر','Publish'],
com_rule:['سؤال واحد في كل بوست، ومتحطش بيانات شخصية.','One question per post, no personal data.'],
com_posted:['البوست اتنشر ✓','Posted ✓'],
com_short:['العنوان 4 حروف على الأقل والكلام 10 حروف على الأقل.','Title needs 4+ characters and the body 10+.'],
com_replies:['رد','replies'],
com_noreply:['لسه مفيش ردود. كن أول واحد يرد.','No replies yet. Be the first.'],
com_reply:['رد','Reply'],
com_reply_ph:['اكتب ردك…','Write your reply…'],
com_back:['رجوع للمجتمع','Back to community'],
com_login:['سجّل دخولك عشان تنشر وتتناقش.','Log in to post and join the discussion.'],
com_empty:['لسه مفيش بوستات في المجتمع ده. ابدأ أول موضوع.','No posts in this community yet. Start the first topic.'],
com_members:['عضو','members'],com_posts:['بوست','posts'],
com_join:['انضم للمجتمع','Join community'],
com_joined:['عضو هنا','You are a member'],
com_del:['حذف','Delete'],
com_delq:['تحذف البوست ده وكل ردوده؟','Delete this post and all its replies?'],
com_now:['دلوقتي','just now'],com_min:['دقيقة','min'],com_hr:['ساعة','h'],com_day:['يوم','d'],
e_notfound:['الحاجة دي مش موجودة.','That item was not found.'],com_photo:['غيّر الصورة','Change photo'],com_ph_ok:['الصورة اتغيرت ✓','Photo updated ✓'],com_ph_big:['الصورة كبيرة قوي، جرب صورة أصغر.','That image is too big, try a smaller one.'],com_ph_bad:['مش قادرين نقرا الصورة دي. جرب صورة JPG أو PNG من الكاميرا أو من الاستوديو.','We could not read that image. Try a JPG or PNG photo.'],
top:['المتصدرون','Leaderboard'],lb_h:['لوحة المتصدرين','Leaderboard'],lb_scope:['على الموقع','site-wide'],lb_demo:['تجريبي','demo'],lb_demo_note:['الترتيب ده فيه حسابات تجريبية للعرض، مش كلهم طلبة حقيقيين.','This board includes demo accounts for display, not all of them are real students.'],lb_p:['النقاط بتتجمع من اللي بتعمله هنا: امتحان، كورس، تقديم على فرصة، أو بوست ورد في المجتمع.','Points come from what you do here: an exam, a course, applying to an opportunity, or a post and a reply in the community.'],
lb_all:['الكل','All'],lb_pts:['نقطة','pts'],lb_you:['مكانك','Your place'],lb_rank:['الترتيب','Rank'],
lb_empty:['لسه محدش جمع نقاط. ابدأ من امتحان أو كورس.','No points yet. Start with an exam or a course.'],
lb_me0:['لسه من غير نقاط، ابدأ من امتحان أو كورس','No points yet, start with an exam or a course'],
lb_how:['إزاي بتاخد نقاط','How points work'],
lb_v_exam:['امتحان كامل: ١٠ نقاط، ٣ امتحانات في اليوم','Finish an exam: 10 points, up to 3 a day'],
lb_v_course:['كورس: ١٥ نقطة','Join a course: 15 points'],
lb_v_apply:['تقديم على فرصة: ٥ نقاط','Apply to an opportunity: 5 points'],
lb_v_post:['بوست في المجتمع: ٣ نقاط، ٣ في اليوم','Post in the community: 3 points, up to 3 a day'],
lb_v_reply:['رد في المجتمع: نقطة، ٥ في اليوم','Reply in the community: 1 point, up to 5 a day'],
chl:['التحدي الأسبوعي','Weekly challenge'],ch_h:['التحدي الأسبوعي','Weekly challenge'],
ch_p:['كل أسبوع تحدّي لكل تخصص: شارك حلك، وصوّت لأحسن حل لواحد غيرك.','Every week each track gets one challenge: post your answer and vote for someone else.'],
ch_week:['الأسبوع','Week'],ch_empty:['مفيش تحدّي للأسبوع ده لسه','No challenge for this week yet'],
ch_empty2:['الإدارة بتنزّل تحدّي جديد كل أسبوع، ارجع قريب أو اختار تخصص تاني.','The team posts a new challenge each week. Check back soon or pick another track.'],
ch_submit:['حلك','Your answer'],ch_ph:['اكتب حلك هنا…','Write your answer here…'],ch_send:['ابعت الحل','Send answer'],
ch_yours:['حلك المسجل','Your answer'],ch_edit:['عدّل الحل','Edit answer'],
ch_subs:['الحلول','Answers'],ch_nosubs:['لسه محدش بعت حل. كن أول واحد.','No answers yet. Be the first.'],
ch_mine:['حلك','yours'],ch_self:['مش ينفع تصوّت لنفسك','You cannot vote for your own answer'],ch_saved:['تم ✓','Done ✓'],
ch_one:['صوت واحد لكل تحدّي، وتقدر تغيّره.','One vote per challenge, and you can change it.'],
ch_new:['تحدّي جديد','New challenge'],ch_week_hint:['صيغة الأسبوع: 2026-W50','Week format: 2026-W50'],
ch_title_ph:['عنوان التحدي','Challenge title'],ch_body_ph:['نص التحدي…','Challenge text…'],
ch_save:['حفظ التحدي','Save challenge'],ch_track:['التخصص','Track'],ch_title:['العنوان','Title'],
ch_open:['افتح صفحة التحدي','Open challenge page'],
notif:['ردود جديدة','New replies'],lead:['قائد المجتمع','Community leader'],leaders:['قادة المجتمع','Community leaders'],
lead_pick:['اختار العضو','Pick the member'],lead_save:['حفظ القائد','Save leader'],
lead_none:['مفيش قائد متعين','No leader set'],lead_cur:['القائد','Leader'],
lead_hint:['القائد بيظهر جنبه شعار في المجتمع. بتختاره من هنا.','The leader gets a badge next to their name in the community. You pick them here.'],
e_timeout:['الاتصال بطيء، استنى لحظة وجرب تاني.','The connection is slow. Wait a moment and try again.'],
e_session:['الجلسة انتهت، سجّل دخول تاني.','Your session ended. Please sign in again.'],
jrn:['الرحلة','Journey'],
jr_sub:['مسار كل تخصص من الصفر لحد ما تكون جاهز للسوق: كورسات ومشروع وامتحان في كل مرحلة.','Every track from zero to market-ready: courses, a project and an exam at each stage.'],
jr_steps:['خطوة','steps'],
jr_you:['أنت هنا','You are here'],
jr_courses:['الكورسات','Courses'],
jr_noc:['مفيش كورس في المكتبة للمرحلة دي لسه','No course for this stage in the library yet'],
jr_take:['امتحن','Take the exam'],
jr_post:['انشر المشروع','Post the project'],
jr_exam:['الامتحان','Exam'],
jr_proj:['المشروع','Project'],
jr_login:['سجّل دخول علشان نشوف انت فين','Sign in to see where you are'],
pwa_txt:['ثبّت مِهارة على موبايلك','Install Mehara on your phone'],
pwa_install:['ثبّت','Install'],
pwa_close:['مش دلوقتي','Not now']};
const TR={prog:['برمجة','Programming'],english:['اللغة الإنجليزية','English'],mkt:['تسويق رقمي','Digital Marketing'],data:['تحليل البيانات','Data Analysis'],biz:['إدارة الأعمال','Business Management'],mech:['ميكاترونكس','Mechatronics'],soft:['المهارات الشخصية','Soft skills']};
const DOM={voc:['mech'],tech:['prog','english','mkt','data','biz']};
const INFO={
prog:{j:['Front-end، Back-end، Full-Stack','Front-end, Back-end, Full-Stack developer'],k:'HTML/CSS, JavaScript, Git, REST APIs'},
english:{j:['خدمة عملاء، دعم فني بالإنجليزي، مساعد إداري','Customer support, English-language tech support, admin assistant'],k:'Speaking, Writing emails, Listening, Business English'},
mkt:{j:['مسوق رقمي، سوشيال ميديا، SEO، إعلانات','Digital marketer, social media, SEO, ads'],k:'SEO, Social media, Google Ads, Analytics'},
data:{j:['محلل بيانات، محلل BI','Data analyst, BI analyst'],k:'Excel, SQL, Python, Power BI'},
biz:{j:['مساعد إدارة، تخطيط، عمليات، استشارات junior','Management assistant, planning, operations, junior consulting'],k:'Planning, Budgeting, Communication, KPIs'},
mech:{j:['فني ميكاترونكس، صيانة خطوط إنتاج، مشغل PLC','Mechatronics tech, production-line maintenance, PLC operator'],k:'PLC, Hydraulics, Sensors, OSHA'}};
const V=['mech'],TE=['prog','english','mkt','data','biz'];
const w=(ts,n)=>Object.fromEntries(ts.map(t=>[t,n]));
const QS=[
{q:['بتحب تعمل إيه في وقت فراغك؟','What do you enjoy in your free time?'],o:[
 [['أفك الأجهزة وأصلحها','Take devices apart and fix them'],{mech:2}],
 [['أبني مواقع أو تطبيقات أو ألعاب','Build websites, apps or games'],{prog:2}],
 [['أصمم بوستات وأتابع الترندات','Make posts and follow trends'],{mkt:2}],
 [['أحلل أرقام وأدور على أنماط','Analyze numbers and find patterns'],{data:2}],
 [['أتفرج وأقرا بالإنجليزي وأتكلم مع ناس','Watch and read English and talk to people'],{english:2}],
 [['أنظم وأخطط مشاريع','Organize and plan projects'],{biz:2}]]},
{q:['تحب شغلك يبقى فين؟','Where do you want to work?'],o:[
 [['في ورشة أو مصنع','In a workshop or factory'],{mech:2}],
 [['قدام الكمبيوتر بكود أو بيانات','At a computer with code or data'],{prog:2,data:2}],
 [['مع عملاء وناس','With clients and people'],{english:2,mkt:1,biz:1}],
 [['مكتب وإدارة','Office and management'],{biz:2,mkt:1}]]},
{q:['إيه اللي بيشدك أكتر؟','What excites you most?'],o:[
 [['ماكينات وحاجات بتتحرك وتنتج','Machines and things that move and produce'],{mech:2}],
 [['مواقع وتطبيقات بيلمسها المستخدم','Apps and sites users touch'],{prog:2}],
 [['حملات توصل لناس كتير','Campaigns that reach many people'],{mkt:2}],
 [['أرقام تطلع منها قرارات','Numbers that drive decisions'],{data:2}],
 [['التواصل مع العالم بلغة تانية','Communicating in another language'],{english:2}],
 [['تشغيل فريق أو شركة','Running a team or a company'],{biz:2}]]},
{q:['مستواك في الرياضة؟','How comfortable are you with math?'],o:[
 [['قوي','Strong'],{data:2,prog:1,mech:1}],
 [['متوسط','Average'],{prog:1,biz:1,mkt:1,mech:1}],
 [['مش أقوى حاجة','Not my strength'],{english:2,mkt:1,biz:1}]]},
{q:['لما تقابل مشكلة؟','When you face a problem?'],o:[
 [['أفككها خطوة خطوة','Break it down step by step'],{mech:2,prog:1,data:1}],
 [['أجرب أفكار مبتكرة بسرعة','Try creative ideas fast'],{mkt:2,prog:1}],
 [['أبحث وأقيس وأتأكد','Research, measure and verify'],{data:2,biz:1}],
 [['أرتب الأولويات وأوزع الشغل','Prioritize and delegate'],{biz:2}]]},
{q:['خبرتك الحالية؟','Your current experience?'],o:[
 [['كهرباء أو صيانة أو ورش','Electrical, workshop or maintenance'],{mech:2}],
 [['برمجة بسيطة','Some programming'],{prog:2,data:1}],
 [['سوشيال ميديا أو محتوى','Social media or content'],{mkt:2}],
 [['إكسل وأرقام','Excel and numbers'],{data:2,biz:1}],
 [['شغل مع عملاء أو إدارة','Customer work or management'],{biz:2,english:1}],
 [['لسه مفيش','None yet'],{}]]},
{q:['إنجليزيك؟','Your English?'],o:[
 [['كويس','Good'],{prog:1,data:1,mkt:1,biz:1}],
 [['متوسط','Okay'],{mech:1,english:1}],
 [['ضعيف','Weak'],{english:2}]]},
{q:['بتحب تشتغل إزاي؟','How do you like to work?'],o:[
 [['لوحدي بتركيز عميق','Alone, deep focus'],{data:2,prog:2}],
 [['مع فريق على منتج أو حملة','In a team on a product or campaign'],{mkt:2,biz:1,prog:1}],
 [['مع ناس وعملاء طول اليوم','With people and clients all day'],{english:2,biz:1,mkt:1}],
 [['مع فرق ميدانية','With field teams'],{mech:2}]]}];
const dom=()=>[...V,...TE];
function calc(){const ts=dom(),sc={},why={};ts.forEach(t=>{sc[t]=0;why[t]=[]});let mx={};ts.forEach(t=>mx[t]=0);
 QS.forEach((q,i)=>{ts.forEach(t=>{mx[t]+=Math.max(...q.o.map(o=>o[1][t]||0))});const o=q.o[qz.a[i]];ts.forEach(t=>{const v=o[1][t]||0;if(v){sc[t]+=v;why[t].push([v,[q.q[0].replace(/[؟?]\s*$/,'')+' — '+o[0][0],q.q[1].replace(/[؟?]\s*$/,'')+' — '+o[0][1]]])}})});
 return ts.map(t=>({t,pc:mx[t]?Math.round(sc[t]/mx[t]*100):0,why:why[t].sort((a,b)=>b[0]-a[0]).slice(0,2).map(x=>x[1])})).sort((a,b)=>b.pc-a.pc).slice(0,3)}
async function submitAdv(){res=calc();R();try{await api('advisor','POST',{answers:qz.a,recs:res.map(r=>({t:r.t,pc:r.pc}))});toast(T(U.saved));await load()}catch(e){toast(T(U['e_'+e.message])||e.message)}}
function pick(i){qz.a[qz.i]=i;qz.i++;qz.i>=QS.length?submitAdv():R()}
function again(){qz={i:0,a:[]};res=null;R()}
let CAT={companies:[],courses:[],opps:[],ai:false},ENR=[];
async function load(){try{const j=await api('me');ME=j.user;HIST=j.results;ENR=j.enroll||[];APPS=j.apps||[]}catch(e){ME=null}try{CAT=await api('catalog')}catch(e){}try{EXP=await api('exam/plan')}catch(e){}}
async function auth(ev){ev.preventDefault();return once('auth',async()=>{const f=new FormData(ev.target);fm.err='';try{const b={email:f.get('email'),password:f.get('pw')};if(fm.mode==='reg'){b.name=f.get('name');b.domain=fm.domain}const j=await api(fm.mode==='reg'?'register':'login','POST',b);ME=j.user;location.href=new URLSearchParams(location.search).get('next')||'advisor.html'}catch(e){fm.err=T(U['e_'+e.message])||e.message;R()}})}
async function out(){await api('logout','POST',{});ME=null;location.href='index.html'}
async function setDom(d){try{const j=await api('profile','PUT',{domain:d});ME=j.user;R()}catch(e){}}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2200)}
// Keep the navbar's styles and markup in this versioned bundle so a single atomic release supplies both.
(function initMaharaNavStyles(){
 const viewport=document.querySelector('meta[name=viewport]');
 if(viewport&&!viewport.content.includes('viewport-fit'))viewport.content+=',viewport-fit=cover';
 const style=document.createElement('style');style.id='mh-navbar-styles';style.textContent=`
/* Mahara navigation: kept out of page-content selectors. */
.mh-nav{--mn-accent:var(--pri);--mn-edge:color-mix(in srgb,var(--mn-accent) 18%,var(--ln));--mn-tint:color-mix(in srgb,var(--mn-accent) 12%,var(--sf));--mn-surface:color-mix(in srgb,var(--sf) 96%,var(--mn-accent));background:color-mix(in srgb,var(--bg) 91%,transparent);border-color:var(--mn-edge)}
.mh-nav .hd{gap:18px;position:relative}
.mh-nav .logo{flex:none;white-space:nowrap}
.mh-nav .logo img.lm{width:36px;height:36px}
.mh-nav .mh-nav-icon{display:block;flex:none}
.mh-nav .mh-nav-glyph,.mh-nav-open-icon,.mh-nav-close-icon{display:inline-grid;place-items:center;flex:none}
.mh-nav .mh-nav-primary{display:flex;align-items:center;gap:3px;justify-content:center;margin:0;flex:1;flex-flow:row nowrap;position:static;background:none;padding:0;box-shadow:none;border:0}
.mh-nav .mh-nav-link,.mh-nav .mh-nav-switch{color:var(--mut);line-height:1.2;min-height:42px;font-size:.88rem;display:inline-flex;align-items:center;gap:7px;white-space:nowrap;border:1px solid transparent;border-radius:10px;padding:7px 9px;font-weight:600;position:relative;text-decoration:none;transition:background .18s,color .18s,border-color .18s}
.mh-nav .mh-nav-link:hover,.mh-nav .mh-nav-switch:hover{color:var(--ink);background:var(--sf2)}
.mh-nav .mh-nav-link[aria-current=page],.mh-nav .mh-nav-switch[aria-expanded=true],.mh-nav .mh-nav-switch[data-current=true]{color:var(--mn-accent);background:var(--mn-tint);border-color:var(--mn-edge)}
.mh-nav :is(a,button):focus-visible{outline:2px solid var(--mn-accent);outline-offset:2px}
.mh-nav .mh-nav-tools{display:flex;align-items:center;gap:6px;margin-inline-start:auto;flex:none}
.mh-nav .mh-nav-tools .ic,.mh-nav .mh-nav-switch{min-height:42px;box-shadow:none;transform:none;border-radius:10px;border-color:var(--mn-edge);background:var(--sf);color:var(--ink)}
.mh-nav .mh-nav-tools .ic:hover{background:var(--mn-tint);color:var(--mn-accent);border-color:var(--mn-edge)}
.mh-nav .mh-nav-tools .ic{width:42px;font:700 .76rem system-ui,sans-serif}
.mh-nav .mh-nav-account{background:var(--mn-tint);border-color:var(--mn-edge);color:var(--mn-accent);min-width:42px;justify-content:center}
.mh-nav .mh-nav-switch .mh-nav-close-icon,.mh-nav .mh-nav-switch[aria-expanded=true] .mh-nav-open-icon{display:none}
.mh-nav .mh-nav-switch[aria-expanded=true] .mh-nav-close-icon{display:inline-grid}
.mh-nav .mh-nav-dot{position:absolute;inset-inline-end:5px;top:5px;width:7px;height:7px;border-radius:50%;background:var(--bad)}
.mh-nav #nv[hidden]{display:none}
.mh-nav #nv{display:block;position:absolute;z-index:1;top:calc(100% + 8px);inset-inline:20px;margin:0;padding:17px 20px 20px;max-height:calc(100dvh - 88px);overflow:auto;overscroll-behavior:contain;border:1px solid var(--mn-edge);border-radius:17px;color:var(--ink);background:linear-gradient(155deg,var(--mn-surface),var(--sf) 60%);box-shadow:0 18px 65px -22px #0009,var(--sh)}
.mh-nav-panel-heading{display:flex;align-items:center;gap:9px;padding:0 0 13px;margin-bottom:12px;border-bottom:1px solid var(--ln);font-size:1.03rem}
.mh-nav-panel-mark{display:grid;place-items:center;border-radius:8px;width:32px;height:32px;color:var(--mn-accent);background:var(--mn-tint)}
.mh-nav-groups{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.mh-nav-group{min-width:0}
.mh-nav-kicker{font-weight:700;font-size:.78rem;color:var(--mn-accent);padding:0 8px 5px}
.mh-nav-group-links{display:grid;gap:2px}
.mh-nav-group-links .mh-nav-link{white-space:normal}
.mh-nav .nb{flex:none;font-size:.68rem;line-height:17px}
/* B: a flat icon dock, with an edge-aligned drawer. */
.mh-nav[data-nav-layout=dock] .mh-nav-primary .mh-nav-link{flex-direction:column;gap:3px;font-size:.72rem;padding:4px 9px;min-width:55px;border-radius:9px}
.mh-nav[data-nav-layout=dock] .mh-nav-primary .mh-nav-link[aria-current=page]{box-shadow:inset 0 -2px var(--mn-accent)}
.mh-nav[data-nav-layout=dock] .mh-nav-primary .nb{position:absolute;inset-inline-end:3px;top:3px}
.mh-nav[data-nav-layout=dock] #nv{inset-inline-start:auto;width:min(405px,calc(100vw - 28px));max-height:calc(100dvh - 86px)}
.mh-nav[data-nav-layout=dock] .mh-nav-groups{grid-template-columns:1fr;gap:12px}
.mh-nav[data-nav-layout=dock] .mh-nav-group-links{grid-template-columns:repeat(2,minmax(0,1fr))}
/* C: a single launcher and a visual, card-based directory. */
.mh-nav[data-nav-layout=atlas] .mh-nav-primary{display:none}
.mh-nav[data-nav-layout=atlas] .mh-nav-switch{background:linear-gradient(130deg,var(--mn-tint),var(--sf));color:var(--mn-accent);padding:8px 14px}
.mh-nav[data-nav-layout=atlas] .mh-nav-groups{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.mh-nav[data-nav-layout=atlas] .mh-nav-group{padding:12px;border-radius:13px;background:color-mix(in srgb,var(--sf2) 77%,transparent);border:1px solid var(--ln)}
.mh-nav[data-nav-layout=atlas] .mh-nav-group-links{display:flex;flex-wrap:wrap;gap:5px}
.mh-nav[data-nav-layout=atlas] .mh-nav-group-links .mh-nav-link{background:var(--sf);border-color:var(--ln);min-height:38px}
.mh-nav[data-nav-layout=atlas] .mh-nav-group-links .mh-nav-link:hover,.mh-nav[data-nav-layout=atlas] .mh-nav-group-links .mh-nav-link[aria-current=page]{background:var(--mn-tint);border-color:var(--mn-edge)}
@media(max-width:1120px){.mh-nav .mh-nav-tools .mh-nav-account .mh-nav-text{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.mh-nav .hd{gap:10px}}
@media(max-width:960px){.mh-nav .mh-nav-primary .mh-nav-secondary{display:none}}
@media(max-width:725px){
 .mh-nav .mh-nav-primary,.mh-nav[data-nav-layout=dock] .mh-nav-primary{display:none}
 .mh-nav .hd{padding-inline:14px;gap:8px}
 .mh-nav .mh-nav-tools{gap:5px}
 .mh-nav #nv{inset-inline:10px;padding:12px}
 .mh-nav-groups{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 .mh-nav .mh-nav-group-links .mh-nav-link{font-size:.85rem;padding:7px;min-height:44px}
 .mh-nav[data-nav-layout=dock] #nv{inset-inline-end:10px}
 .mh-nav[data-nav-layout=atlas] .mh-nav-groups{grid-template-columns:1fr}
}
@media(max-width:410px){.mh-nav .mh-nav-switch:not([aria-expanded=true])>span:nth-child(3),.mh-nav .mh-nav-switch[aria-expanded=true]>span:nth-child(3){display:none}.mh-nav .mh-nav-switch,.mh-nav[data-nav-layout=atlas] .mh-nav-switch{width:42px;padding:0;justify-content:center}}
@media(max-width:345px){.mh-nav .hd{padding-inline:10px}.mh-nav .logo{gap:6px}.mh-nav .logo .wl{font-size:1.1rem}.mh-nav .logo img.lm{width:32px;height:32px}}

/* The mobile bar is separate from the sticky header so fixed anchoring survives its blur. */
.mh-nav-bottom,.mh-mobile-directory{display:none}
@media(max-width:725px){
 :root{--mh-safe-bottom:env(safe-area-inset-bottom,0px);--mh-bottom-bar:calc(60px + var(--mh-safe-bottom))}
 body{padding-block-end:var(--mh-bottom-bar)}
 html{scroll-padding-block-end:calc(var(--mh-bottom-bar) + 10px)}
 .mh-nav .mh-nav-switch,.mh-nav #nv{display:none}
 .mh-nav-bottom{position:fixed;z-index:25;inset:auto 0 0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:2px;margin:0;padding:4px 5px calc(4px + var(--mh-safe-bottom));background:color-mix(in srgb,var(--bg) 95%,var(--sf));border:0;border-block-start:1px solid color-mix(in srgb,var(--pri) 21%,var(--ln));box-shadow:0 -10px 24px -21px #000a}
 .mh-nav-bottom a{display:grid;justify-items:center;align-content:center;gap:2px;min-height:51px;padding:3px 1px;border-radius:10px;color:var(--mut);line-height:1.2;font-size:.73rem;font-weight:600;white-space:nowrap}
 .mh-nav-bottom a:hover,.mh-nav-bottom a[aria-current=page]{color:var(--pri);background:color-mix(in srgb,var(--pri) 12%,var(--sf));box-shadow:none;border-radius:10px}
 .mh-nav-bottom a:focus-visible{outline:2px solid var(--pri);outline-offset:-2px}
 .mh-nav-mobile-glyph{display:grid;place-items:center;min-height:23px;min-width:30px;position:relative}
 .mh-nav-mobile-glyph .nb{position:absolute;inset-inline-end:-8px;top:-2px;font-size:.62rem;line-height:15px}
 #as .fab{bottom:calc(var(--mh-bottom-bar) + 14px)}
 #as .pn{bottom:calc(var(--mh-bottom-bar) + 79px);height:min(540px,calc(100dvh - var(--mh-bottom-bar) - 100px))}
 .mh-mobile-directory{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px;padding-block:12px 16px}
 .mh-mobile-directory h2{grid-column:1/-1;font-family:inherit;font-size:1rem;margin:0 0 4px}
 .mh-mobile-directory h2::after{display:none}
 .mh-mobile-directory a{display:flex;align-items:center;gap:7px;min-height:44px;font-size:.85rem;color:var(--mut)}
 .mh-mobile-directory a:hover,.mh-mobile-directory a:focus-visible,.mh-mobile-directory a[aria-current=page]{color:var(--pri)}
 body>.toast{bottom:calc(var(--mh-bottom-bar) + 16px)}
}
.mh-nav .mh-voice-trigger[aria-expanded=true]{background:var(--mn-tint);color:var(--mn-accent);border-color:var(--mn-edge)}
.mh-voice[hidden],.mh-voice [hidden]{display:none!important}
.mh-voice{position:absolute;z-index:2;top:calc(100% + 9px);inset-inline-end:20px;width:min(410px,calc(100vw - 20px));max-height:calc(100dvh - 95px);overflow:auto;overscroll-behavior:contain;padding:17px;border-radius:17px;border:1px solid var(--mn-edge);color:var(--ink);background:linear-gradient(155deg,var(--mn-surface),var(--sf) 60%);box-shadow:0 18px 65px -22px #0009,var(--sh)}
.mh-voice-head{display:flex;align-items:center;gap:9px;margin-bottom:11px}
.mh-voice-head>span{display:grid;place-items:center;width:35px;height:35px;flex:none;border-radius:9px;background:var(--mn-tint);color:var(--mn-accent)}
.mh-voice-head h2{margin:0;font-family:inherit;font-size:1.08rem;font-weight:700;flex:1}
.mh-voice-head h2::after{display:none}
.mh-voice-tip,.mh-voice-privacy{color:var(--mut);font-size:.83rem;line-height:1.55}
.mh-voice-privacy{margin-top:11px;font-size:.75rem}
.mh-voice-feedback{margin:11px 0;padding:10px;border-radius:10px;background:var(--sf2);border:1px solid var(--mn-edge);font-size:.9rem;overflow-wrap:anywhere}
#mh-voice-said{color:var(--mut);font-size:.85rem;margin-top:3px}
.mh-voice[data-state=listening] .mh-voice-feedback{background:var(--mn-tint);border-color:var(--mn-accent)}
.mh-voice[data-state=listening] #mh-voice-status::before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--mn-accent);margin-inline-end:7px;box-shadow:0 0 0 4px var(--mn-tint)}
.mh-voice-actions{display:flex;flex-wrap:wrap;gap:6px}
.mh-voice-actions :is(a,button){min-height:44px}
.mh-voice-confirm{color:var(--bad);border-color:var(--bad)}
@media(min-width:726px) and (max-width:1040px){.mh-nav .mh-nav-primary .mh-nav-secondary{display:none}}
@media(max-width:725px){.mh-voice{inset-inline:10px;width:auto;max-height:calc(100dvh - var(--mh-bottom-bar) - 90px)}}
@media(min-width:726px) and (max-width:850px){.mh-nav .mh-nav-primary a[href="community.html"]{display:none}}
@media(max-width:355px){.mh-nav .mh-nav-tools .ic,.mh-nav .mh-nav-tools .mh-nav-account{width:38px;min-width:38px}}
#as #as-launcher{display:grid;place-items:center}
#as #as-launcher svg{width:25px;height:25px}
#as #pn .ph .row{flex:none}
#as #pn .ph .ic{width:38px;height:38px}
#as #pn .ph .ic[aria-pressed=true]{color:var(--mut)}
#as #pn .pi{align-items:center;gap:6px}
#as #pn .pi textarea{min-width:0;flex:1;min-height:50px;max-height:120px;resize:vertical;line-height:1.4}
#as #pn .pi button{width:44px;min-width:44px;min-height:44px}
#as #pn .pi .pri svg{transform:scaleX(-1)}
[dir=ltr] #as #pn .pi .pri svg{transform:none}
#as #pn .as-chat-meta{padding-inline:10px}
#as #pn .as-chat-meta [hidden]{display:none}
#as-voice-status{margin:4px 0 8px;padding:7px 9px;border:1px solid var(--ln);border-radius:9px;color:var(--mut);font-size:.8rem;line-height:1.4}
#as-voice-status[data-mode=listening],#as-voice-status[data-mode=speaking]{color:var(--pri);border-color:var(--pri);background:color-mix(in srgb,var(--pri) 10%,var(--sf));}
#as #pn .as-go{margin-bottom:8px;padding:4px 9px;font-size:.79rem}
`;document.head.append(style);
})();
const NAV_LAYOUT='studio'; // desktop: studio | dock | atlas
const nav=[['index','home'],['journey','jrn'],['courses','crs'],['internships','int'],['community','com'],['advisor','adv'],['companies','cmp'],['exam','exm'],['interview','itv'],['tutor','tut'],['leaderboard','top'],['challenge','chl'],['account','acc'],['admin','adm'],['auth','login']];
const NAV_ICONS={
 index:'M3 10.5 12 3l9 7.5M5 9v11h14V9M10 20v-6h4v6',
 journey:'M6 8v1a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v1M6 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
 courses:'M12 6a6 6 0 0 0-4-2H3v14h5a6 6 0 0 1 4 2m0-14a6 6 0 0 1 4-2h5v14h-5a6 6 0 0 0-4 2V6',
 internships:'M3 8h18v12H3zM8 8V5h8v3M3 13h18m-11 0v2h4v-2',
 community:'M7 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-5 9v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2m4-15a3 3 0 0 1 0 6m2 3a4 4 0 0 1 4 4v2',
 advisor:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5-5 2 2-5 5-2Z',
 companies:'M3 21h18M5 21V4h9v17m0-12h5v12M8 8h3m-3 4h3m-3 4h3',
 exam:'M8 5H5v16h14V5h-3M8 3h8v4H8zM8 13l2 2 5-5',
 interview:'M4 5h16v12h-9l-5 4v-4H4V5Zm4 5h8m-8 3h5',
 tutor:'M12 2v4m-2-4h4M5 7h14v13H5zM2 11v5m20-5v5M9 12h.01m6-.01h.01M9 16h6',
 leaderboard:'M8 4h8v6a4 4 0 0 1-8 0V4Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 1h8',
 challenge:'m13 2-8 12h6l-1 8 9-12h-6l1-8Z',
 account:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8v-1a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v1',
 admin:'m12 3 8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6l8-3Zm-3 9 2 2 4-4',
 auth:'M13 4h6v16h-6M3 12h12m-4-4 4 4-4 4',
 sun:'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-14v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 moon:'M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5a9 9 0 1 0 11.7 11.7Z',
 menu:'M4 6h16M4 12h16M4 18h16', chevron:'m6 9 6 6 6-6',palette:'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 2 2 0 0 1 1-3.7H17a4 4 0 0 0 4-4C21 5.9 17 3 12 3ZM7 12h.01M9 8h.01m5-1h.01m3 3h.01',pin:'M9 4h6l-1 5 3 3v2H7v-2l3-3-1-5zm3 10v7',heart:'M20 9c0 4-8 9-8 9S4 13 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1z', grid:'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
 dots:'M5 12h.01m7 0h.01m7 0h.01', close:'m6 6 12 12M18 6 6 18', chat:'M4 5h16v12h-9l-5 4v-4H4V5Zm4 5h8m-8 3h5',send:'m3 3 18 9-18 9 4-9-4-9Zm4 9h14',speaker:'M4 9h4l5-4v14l-5-4H4V9Zm12 0a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10',muted:'M4 9h4l5-4v14l-5-4H4V9Zm12 0 5 6m0-6-5 6', mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0V6Zm-3 5v1a6 6 0 0 0 12 0v-1m-6 7v3m-3 0h6', wave:'M3 8v8m4-12v16m5-18v20m5-16v12m4-9v6'};
const navI=(id)=>`<svg class="mh-nav-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${id==='dots'?3:1.7}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${NAV_ICONS[id]}"/></svg>`;
const navTab=(id,cl='')=>{
 const label=T(U[nav.find(n=>n[0]===id)[1]]),count=id==='community'&&ME&&ME.unread>0?num(ME.unread):'';
 return `<a class="mh-nav-link ${cl}" href="${id}.html"${P===id?' aria-current="page"':''}><span class="mh-nav-glyph">${navI(id)}</span><span class="mh-nav-text">${label}</span>${count?`<b class="nb" aria-label="${T(['ردود جديدة','New replies'])}: ${count}">${count}</b>`:''}</a>`;
};
const navGroups=[
 [['البداية والتعلّم','Getting started & learning'],['index','advisor','journey','courses','tutor']],
 [['فرص وشغل','Career & opportunities'],['internships','companies','interview','exam']],
 [['المجتمع','Community'],['community','challenge','leaderboard']],
 [['الحساب','Account'],['account','auth','admin']]
];
const navVisible=id=>id==='admin'?ME&&ME.role==='admin':id==='auth'?!ME:true;
function navSet(open,restore=false){
 const menu=document.getElementById('nv'), trigger=document.getElementById('mh-nav-switch');
 if(!menu||!trigger)return;
 menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open));
 trigger.setAttribute('aria-label',open?T(['اقفل باقي الأقسام','Close more sections']):T(['افتح باقي الأقسام','Open more sections']));
 if(restore)trigger.focus();
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('nv')?.hidden===false){e.preventDefault();navSet(false,true);}});
document.addEventListener('click',e=>{if(!e.target.closest('.mh-nav')&&document.getElementById('nv')?.hidden===false)navSet(false);});
const navMobile=()=>{
 const tabs=[['index',['الرئيسية','Home']],['journey',['رحلتي','Journey']],['courses',['الكورسات','Courses']],['internships',['التدريب','Training']],['community',['المجتمع','Community']]];
 return `<nav class="mh-nav-bottom" aria-label="${T(['التنقل الرئيسي','Main navigation'])}">${tabs.map(([id,label])=>{
  const count=id==='community'&&ME&&ME.unread>0?num(ME.unread):'';
  return `<a href="${id}.html"${P===id?' aria-current="page"':''}><span class="mh-nav-mobile-glyph">${navI(id)}${count?`<b class="nb" aria-label="${T(U.notif)}: ${count}">${count}</b>`:''}</span><span>${T(label)}</span></a>`;
 }).join('')}</nav>`;
};
const head=()=>{
 const primary=['index','journey','courses','internships','community'], activeInMenu=!primary.includes(P)&&P!==(ME?'account':'auth')&&P!=='legal';
 return svgDefs()+`<header class="mh-nav" data-nav-layout="${NAV_LAYOUT}"><div class="w hd">
 <a class="logo" href="index.html"><img class="lm" src="logo-icon.svg" alt="" width="34" height="34"><span class="${L?'wl':'wa'}">${L?'mahara':'مِهارة'}</span></a>
 <nav class="mh-nav-primary" aria-label="${T(['روابط أساسية','Main navigation'])}">${primary.map(id=>navTab(id,id==='journey'||id==='internships'?'mh-nav-secondary':'')).join('')}</nav>
 <div class="tools mh-nav-tools">
 <button id="mh-nav-switch" class="mh-nav-switch" type="button" aria-label="${T(['افتح باقي الأقسام','Open more sections'])}" aria-expanded="false" aria-controls="nv" onclick="navSet(this.getAttribute('aria-expanded')!=='true')"${activeInMenu?' data-current="true"':''}>
 <span class="mh-nav-open-icon">${navI(NAV_LAYOUT==='atlas'?'grid':'chevron')}</span><span class="mh-nav-close-icon">${navI('close')}</span><span>${T(NAV_LAYOUT==='atlas'?['أقسام المنصة','Explore Mahara']:['باقي الأقسام','More sections'])}</span>${ME&&ME.unread>0?`<span class="mh-nav-dot" aria-hidden="true"></span>`:''}</button>
 ${voiceMic()}
 <button class="ic mh-nav-lang" type="button" aria-label="${T(['Switch to English','التبديل للعربية'])}" onclick="L=1-L;S('mh_l',L);R();document.querySelector('.mh-nav-lang')?.focus()">${L?'ع':'EN'}</button>
 <button class="ic mh-nav-theme" type="button" aria-label="${TH==='dark'?T(['الوضع الفاتح','Light theme']):T(['الوضع الداكن','Dark theme'])}" onclick="TT(event)">${navI(TH==='dark'?'sun':'moon')}</button>
 ${navTab(ME?'account':'auth','mh-nav-account')}
 </div>
 <nav id="nv" class="mh-nav-panel" aria-label="${T(['كل أقسام مهارة','All Mahara sections'])}" hidden>
 <div class="mh-nav-panel-heading"><span class="mh-nav-panel-mark">${navI('grid')}</span><strong>${T(['أقسام مِهارة','Explore Mahara'])}</strong></div>
 <div class="mh-nav-groups">${navGroups.map(([g,ids])=>`<div class="mh-nav-group"><div class="mh-nav-kicker">${T(g)}</div><div class="mh-nav-group-links">${ids.filter(id=>navVisible(id)&&!['index','courses','community',ME?'account':'auth'].includes(id)).map(id=>navTab(id,['journey','internships'].includes(id)?'mh-nav-in-collapsed':'')).join('')}</div></div>`).join('')}</div>
 </nav>${voicePanel()}</div></header>${navMobile()}`;
};
const foot=()=>`<footer><div class="w mh-mobile-directory"><h2>${T(['باقي أقسام مهارة','More from Mahara'])}</h2>${['advisor','companies','exam','interview','tutor','leaderboard','challenge','account','admin'].filter(navVisible).map(id=>navTab(id)).join('')}</div><div class="w ft"><span>${T(U.foot)}</span><a href="legal.html">${T(U.legal)}</a></div></footer>`;
const chips=(arr,cur,fn)=>`<div class="row">${arr.map(k=>`<button class="chip ${cur===k?'on':''}" type="button" onclick="${fn}('${k}')">${T(U[k])}</button>`).join('')}</div>`;
const recCard=r=>`<div class="card"><div class="row" style="justify-content:space-between"><h3>${T(TR[r.t])}</h3><span class="badge free">${num(r.pc)}% ${T(U.match)}</span></div><div class="bar"><i style="width:${r.pc}%"></i></div>${r.why&&r.why.length?`<div class="mut"><b>${T(U.because)}</b> ${r.why.map(T).join(' • ')}</div>`:''}<div class="mut"><b>${T(U.jobs)}:</b> ${T(INFO[r.t].j)}</div><div class="mut"><b>${T(U.skills)}:</b> ${INFO[r.t].k}</div><div class="row mt"><a class="btn" href="internships.html?t=${r.t}">${T(U.int)}</a><a class="btn" href="courses.html?t=${r.t}">${T(U.crs)}</a></div></div>`;
function R(){document.documentElement.lang=L?'en':'ar';document.documentElement.dir=L?'ltr':'rtl';document.documentElement.dataset.theme=TH;mhApplyAccent(mhAccentNow());document.title=L?'Mehara':'مِهارة';let b='';if(P==='journey')b=jrPage();
function mhStepArt(n){
 const svg=(inner)=>`<svg viewBox="0 0 320 180" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid meet">${inner}</svg>`;
 const L='fill="none" stroke="var(--ln)" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"';
 const P='fill="none" stroke="var(--pri)" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"';
 const SF='fill="var(--sf2)"';
 const AC='fill="var(--pri)"';
 if(n===1) return svg(`
  <circle cx="248" cy="46" r="26" ${AC} fill-opacity=".10"/>
  <circle cx="66" cy="140" r="18" ${AC} fill-opacity=".08"/>
  <rect x="62" y="30" width="196" height="120" rx="14" ${SF} ${L}/>
  <path d="M62 52h196" ${L}/>
  <circle cx="76" cy="41" r="3" ${AC} fill-opacity=".55"/><circle cx="88" cy="41" r="3" ${AC} fill-opacity=".35"/><circle cx="100" cy="41" r="3" ${AC} fill-opacity=".2"/>
  <circle cx="104" cy="86" r="17" ${AC} fill-opacity=".16"/>
  <circle cx="104" cy="81" r="6" ${P}/>
  <path d="M92 97c2.6-6 7-8.6 12-8.6S113.4 91 116 97" ${P}/>
  <rect x="134" y="70" width="96" height="13" rx="6.5" ${AC} fill-opacity=".22"/>
  <rect x="134" y="92" width="72" height="13" rx="6.5" ${SF} ${L}/>
  <rect x="134" y="116" width="58" height="20" rx="10" ${AC} fill-opacity=".9"/>
  <circle cx="238" cy="126" r="17" ${AC} fill-opacity=".9"/>
  <path d="M230.5 126.5l5 5 10-10.5" fill="none" stroke="var(--bg)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`);
 if(n===2) return svg(`
  <rect x="54" y="24" width="212" height="132" rx="14" ${SF} ${L}/>
  <rect x="74" y="44" width="128" height="12" rx="6" ${AC} fill-opacity=".24"/>
  <rect x="74" y="66" width="172" height="22" rx="11" ${SF} ${L}/>
  <rect x="74" y="96" width="172" height="22" rx="11" ${AC} fill-opacity=".16"/>
  <rect x="74" y="96" width="172" height="22" rx="11" ${P}/>
  <circle cx="88" cy="107" r="7" ${AC}/>
  <path d="M84.6 107.2l2.6 2.6 5.2-5.6" fill="none" stroke="var(--bg)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="100" y="103" width="86" height="8" rx="4" ${AC} fill-opacity=".45"/>
  <rect x="74" y="126" width="172" height="22" rx="11" ${SF} ${L}/>
  <circle cx="88" cy="137" r="7" ${L}/>
  <circle cx="242" cy="52" r="16" ${AC} fill-opacity=".12"/>
  <path d="M242 44v16M234 52h16" ${P} stroke-width="1.5"/>`);
 if(n===3) return svg(`
  <rect x="46" y="56" width="76" height="88" rx="12" ${SF} ${L} transform="rotate(-6 84 100)"/>
  <rect x="120" y="42" width="84" height="102" rx="12" ${SF} ${L}/>
  <rect x="196" y="30" width="88" height="116" rx="12" ${AC} fill-opacity=".12"/>
  <rect x="196" y="30" width="88" height="116" rx="12" ${P}/>
  <path d="M240 46l5.4 11 12 1.7-8.7 8.5 2 12-10.7-5.7-10.7 5.7 2-12-8.7-8.5 12-1.7z" ${AC} fill-opacity=".95"/>
  <rect x="210" y="92" width="60" height="8" rx="4" ${AC} fill-opacity=".45"/>
  <rect x="210" y="108" width="44" height="8" rx="4" ${AC} fill-opacity=".28"/>
  <rect x="210" y="124" width="52" height="8" rx="4" ${AC} fill-opacity=".2"/>
  <rect x="134" y="60" width="56" height="8" rx="4" ${AC} fill-opacity=".22"/>
  <rect x="134" y="76" width="40" height="8" rx="4" ${AC} fill-opacity=".16"/>
  <rect x="60" y="74" width="48" height="8" rx="4" ${AC} fill-opacity=".18"/>
  <rect x="60" y="90" width="34" height="8" rx="4" ${AC} fill-opacity=".12"/>`);
 return svg(`
  <path d="M34 142c40 0 52-52 92-52s52 40 92 40 44-40 68-64" fill="none" stroke="var(--pri)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 9" opacity=".75"/>
  <circle cx="34" cy="142" r="9" ${AC} fill-opacity=".9"/>
  <circle cx="126" cy="90" r="9" ${AC} fill-opacity=".55"/>
  <circle cx="218" cy="130" r="9" ${AC} fill-opacity=".35"/>
  <path d="M278 24v46" ${P} stroke-width="2.2"/>
  <path d="M278 26h32l-7.5 9.5 7.5 9.5h-32z" ${AC} fill-opacity=".9"/>
  <rect x="24" y="150" width="60" height="8" rx="4" ${AC} fill-opacity=".16"/>
  <rect x="96" y="150" width="44" height="8" rx="4" ${AC} fill-opacity=".12"/>
  <rect x="152" y="150" width="46" height="8" rx="4" ${AC} fill-opacity=".09"/>`);
}
if(P==='index'){const s=n=>`<div class="card mh-step-card"><div class="mh-step-art">${mhStepArt(n)}</div><div class="mh-step-head"><div class="n">${navI([null,'account','advisor','leaderboard','internships'][n])}</div><span class="mh-step-index">${num(n)}</span></div><h3>${T(U['s'+n])}</h3><div class="mut">${T(U['s'+n+'d'])}</div></div>`;const kw=['React','Python','Flutter','Docker','SQL','PLC','CNC','Linux','Git','AWS','EV','OSHA'];
 const stat=(n,l)=>`<div class="card stat"><b class="big" data-c="${n}">${num(n)}</b><div class="mut">${T(l)}</div></div>`;
 b=`<section class="hero2"><div class="mh-hero-bg" aria-hidden="true"><img src="img/hero.webp?v=${IMGV}-${(CAT&&CAT.heroV)||0}" alt="" width="1600" height="700" fetchpriority="high" decoding="async"></div><div class="w"><span class="tag">${T(U.tag)}</span><h1 class="h2t">${T(U.h1a)}<em>${T(U.h1b)}</em></h1><p class="lead2">${T(U.hlead)}</p><div class="cta2"><a class="btn pri" href="${ME?'advisor.html':'auth.html?mode=reg'}">${T(U.go1)}</a><a class="btn ghost" href="courses.html">${T(U.crs)}</a></div><div class="statbar"><div><b data-c="${CAT.courses.length}">${num(CAT.courses.length)}</b><span>${T(U.crs)}</span></div><div><b data-c="${Object.keys(TR).length}">${num(Object.keys(TR).length)}</b><span>${T(U.st_t)}</span></div><div><b data-c="${CAT.courses.filter(c=>c.t==='soft').length}">${num(CAT.courses.filter(c=>c.t==='soft').length)}</b><span>${T(TR.soft)}</span></div></div></div></section><section><div class="w mh-problem"><div class="mh-problem-head"><h2>${T(U.prob)}</h2><p class="mut">${T(U.src)}</p><div class="mh-problem-note"><span class="mh-problem-note-icon">${navI('palette')}</span><div><b>${T(['إزاي مِهارة بتحل ده','How Mahara answers it'])}</b><p class="mut">${T(['مسار واضح، فرص محدّثة، والمهارات اللي الشركات بتطلبها — في مكان واحد.','A clear path, live openings and the skills employers ask for, in one place.'])}</p></div></div></div><div class="mh-problem-cards"><div class="card"><span class="mh-problem-icon">${navI('community')}</span><h3>${T(U.p1)}</h3><div class="mut">${T(U.p1d)}</div></div><div class="card"><span class="mh-problem-icon">${navI('journey')}</span><h3>${T(U.p2)}</h3><div class="mut">${T(U.p2d)}</div></div></div></div></section><section><div class="w"><h2 style="margin-bottom:20px">${T(U.how)}</h2><div class="g">${[1,2,3,4].map(s).join('')}</div></div></section><section><div class="w"><h2 style="margin-bottom:20px">${T(U.track)}</h2><div class="g">${Object.keys(TR).map((k,j)=>`<a class="card tk" href="internships.html?t=${k}"><div class="ban">${mhIllustration(k,'journey')}</div><h3>${T(TR[k])}</h3><div class="mut">${T((INFO[k]||{}).j||'')}</div></a>`).join('')}</div></div></section><section><div class="w"><div class="card cta"><h2>${T(U.cta_h)}</h2><p class="mut">${T(U.cta_p)}</p><a class="btn pri" href="${ME?'advisor.html':'auth.html?mode=reg'}">${T(U.go1)}</a></div></div></section>`}
if(P==='auth'){const reg=fm.mode==='reg'||new URLSearchParams(location.search).get('mode')==='reg'&&!fm.touched;if(reg)fm.mode='reg';
 b=`<section><div class="w narrow"><h1>${T(U.login)}</h1><div class="row f"><button type="button" class="chip ${fm.mode==='login'?'on':''}" onclick="setMode('login')">${T(U.lg)}</button><button type="button" class="chip ${fm.mode==='reg'?'on':''}" onclick="setMode('reg')">${T(U.reg)}</button></div><form class="card" onsubmit="auth(event)">${fm.mode==='reg'?`<label>${T(U.name)}<input name="name" required minlength="2" maxlength="60"></label>`:''}<label>${T(U.email)}<input name="email" type="email" required></label><label>${T(U.pw)}<input name="pw" type="password" required minlength="8"></label>${fm.err?`<div class="err">${fm.err}</div>`:''}<button class="pri" type="submit">${T(U[fm.mode==='reg'?'reg':'lg'])}</button></form></div></section>`}
if(P==='advisor'){if(ME===null)b=`<section><div class="w narrow"><div class="card"><h2>${T(U.e_auth)}</h2><a class="btn pri" href="auth.html?next=advisor.html">${T(U.login)}</a></div></div></section>`;
 else if(!res){const q=QS[qz.i];b=`<section><div class="w narrow"><b>${T(U.q)} ${num(qz.i+1)}/${num(QS.length)}</b><div class="bar" style="margin:12px 0"><i style="width:${qz.i/QS.length*100}%"></i></div><div class="card"><h2>${T(q.q)}</h2>${q.o.map((o,i)=>`<button class="opt" onclick="pick(${i})">${T(o[0])}</button>`).join('')}</div></div></section>`}
 else b=`<section><div class="w"><h1>${T(U.res)}</h1><br><div class="g">${res.map(recCard).join('')}</div><p class="demo" style="margin:16px 0">${T(U.note)}</p><button onclick="again()">${T(U.again)}</button></div></section>`}
if(P==='account'){if(ME===null)b=`<section><div class="w narrow"><div class="card"><h2>${T(U.e_auth)}</h2><a class="btn pri" href="auth.html?next=account.html">${T(U.login)}</a></div></div></section>`;
 else{const last=HIST.find(r=>r.kind==='advisor');b=`<section><div class="w"><h1>${T(U.hello)} ${esc(ME.name)}</h1><div class="row" style="gap:14px;margin:12px 0 4px">${ava(ME.name,ME.photo)}<label class="btn" style="cursor:pointer">${T(U.com_photo)}<input type="file" accept="image/*" onchange="upPhoto(this)" style="display:none"></label>${ME.photo?`<button type="button" onclick="delPhoto()">${T(['شيل الصورة','Remove photo'])}</button>`:''}</div><div class="card" style="margin:16px 0"><div class="mut">${ME.email.replace(/[<>&"]/g,'')}</div><form class="row" onsubmit="chPw(event)"><input name="o" type="password" required placeholder="${T(U.old_pw)}" style="max-width:210px"><input name="n" type="password" required minlength="8" placeholder="${T(U.new_pw)}" style="max-width:210px"><button>${T(U.chg_pw)}</button></form><div class="row"><a class="btn pri" href="advisor.html">${T(U.adv)}</a><button onclick="out()">${T(U.lout)}</button></div></div>${acStats()}<h2>${T(U.hist)}</h2><div class="g">${HIST.filter(r=>r.kind==='advisor').map(r=>`<div class="card"><div class="mut">${date(r.created)}</div>${r.data.recs.map(x=>`<div><b>${T(TR[x.t]||[x.t,x.t])}</b> — ${num(x.pc)}%</div>`).join('')}</div>`).join('')||`<div class="mut">${T(U.none)}</div>`}</div></div></section>`}}
if(P==='companies'){const r=CAT.companies.filter(c=>st.track==='all'||c.t===st.track);
 b=`<section><div class="w"><h1>${T(U.cmp)}</h1><div class="mh-filterbar"><div class="mh-fb-main"><label class="mh-fb-field"><span>${T(U.track)}</span><select onchange="st.track=this.value;R()"><option value="all"${st.track==='all'?' selected':''}>${T(U.all)}</option>${Object.keys(TRC).map(k=>`<option value="${k}"${st.track===k?' selected':''}>${T(TRC[k])}</option>`).join('')}</select></label><span class="mh-fb-count">${num(r.length)} ${T(U.cnt)}</span></div></div><div class="g">${r.map(c=>`<div class="card co"><div class="row" style="flex-wrap:nowrap;gap:14px">${logoTile(c)}<div><h3>${esc(T(c.n))}</h3><div class="mut">${esc(T(c.ci))}</div></div></div><div class="row"><span class="badge">${T(TRC[c.t])}</span></div><div class="mut">${esc(T(c.a))}</div>${c.u?`<a class="btn" href="${esc(c.u)}" target="_blank" rel="noopener">${L?"Website":"الموقع"}</a>`:""}<div class="mut"><b>${T(U.roles)}</b> ${esc(T(c.r))}</div></div>`).join('')}</div></div></section>`}
if(P==='courses'){const C=CAT.courses,pv=[...new Set(C.map(c=>c.p))];
 const last=HIST.find(r=>r.kind==='advisor');let rec=[];
 if(last){const top=last.data.recs[0];if(top)C.filter(c=>c.t===top.t).slice(0,3).forEach(c=>rec.push([c,T(U.rec_t)+' '+T(TRC[top.t])]))}
 const r=C.filter(c=>(st.track==='all'||c.t===st.track)&&(st.price==='all'||(st.price==='free')===!!c.f)&&(st.prov==='all'||c.p===st.prov)&&(st.lang==='all'||c.l===st.lang));
 const af=[st.price,st.prov,st.track,st.lang].filter(v=>v!=='all').length;
 const chp=(arr,key,lab)=>`<div class="row"><button class="chip ${st[key]==='all'?'on':''}" onclick="st.${key}='all';R()">${T(U.all)}</button>${arr.map(k=>`<button class="chip ${st[key]===k?'on':''}" onclick="st.${key}='${k}';R()">${lab(k)}</button>`).join('')}</div>`;
 b=`<section><div class="w"><h1>${T(U.crs)}</h1>${ME?(rec.length?`<h2 style="margin-top:16px">${T(U.recfor)}</h2><div class="g">${rec.map(x=>courseCard(x[0],x[1])).join('')}</div>`:`<p class="mut" style="margin:12px 0">${T(U.rec_none)} <a href="advisor.html" style="color:var(--ac);display:inline-flex;align-items:center"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg></a></p>`):''}<div class="mh-filterbar"><div class="mh-fb-main"><label class="mh-fb-field"><span>${T(U.track)}</span><select onchange="st.track=this.value;R()"><option value="all"${st.track==='all'?' selected':''}>${T(U.all)}</option>${[...Object.keys(TRC),'soft'].map(k=>`<option value="${k}"${st.track===k?' selected':''}>${T(TR[k])}</option>`).join('')}</select></label><label class="mh-fb-field"><span>${T(U.price)}</span><select onchange="st.price=this.value;R()"><option value="all"${st.price==='all'?' selected':''}>${T(U.all)}</option>${['free','paid'].map(k=>`<option value="${k}"${st.price===k?' selected':''}>${T(U[k])}</option>`).join('')}</select></label><label class="mh-fb-field"><span>${T(U.lang)}</span><select onchange="st.lang=this.value;R()"><option value="all"${st.lang==='all'?' selected':''}>${T(U.all)}</option>${['ar','en'].map(k=>`<option value="${k}"${st.lang===k?' selected':''}>${T(U[k])}</option>`).join('')}</select></label><button type="button" class="chip mh-more" aria-expanded="${st.fo?'true':'false'}" aria-controls="mh-fb-extra" onclick="st.fo=!st.fo;R()">${L?'More filters':'فلاتر أكتر'}${af?` <b>${num(af)}</b>`:''} <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5 8 10.5l4-4"/></svg></button><span class="mh-fb-count">${num(r.length)} ${T(U.cnt)}</span></div><div id="mh-fb-extra" class="mh-fb-extra ${st.fo?'show':''}"><div><b>${T(U.prov)}</b>${chp(pv,'prov',k=>esc(k))}</div><div><b>${T(U.price)}</b>${chp(['free','paid'],'price',k=>T(U[k]))}</div>${af?`<div><button type="button" class="mh-fb-clear" onclick="st.price='all';st.prov='all';st.track='all';st.lang='all';R()">${L?'Clear filters':'مسح الفلاتر'}</button></div>`:''}</div></div><div class="g">${r.map(c=>courseCard(c)).join('')}</div></div></section>`}
if(P==='exam'){
 if(ME===null)b=`<section><div class="w narrow"><div class="card"><h2>${T(U.e_auth)}</h2><a class="btn pri" href="auth.html?next=exam.html">${T(U.login)}</a></div></div></section>`;
 else if(ex.ph==='pick')b=`<section><div class="w"><h1>${T(U.exm)}</h1><h2 style="margin-top:12px">${T(U.ex_h)}</h2><h3 style="margin:12px 0">${T(U.ex_builtin)}</h3><div class="g">${EXT.map(k=>`<div class="card"><h3>${k==='english'?T(U.ex_english):T(TRC[k])}</h3><div class="mut">${T(U.ex_today)} • ${exDate()}</div><div class="mut">${num(exPlan(k).n)} ${T(U.q)} • 10:00</div><button class="pri" style="margin-top:auto" onclick="exBuiltin('${k}')">${T(U.hi)}</button></div>`).join('')}</div><h3 style="margin:24px 0 12px">${T(U.ex_custom)}</h3><div class="card"><input id="xt" value="${esc(ex.topic||'')}" placeholder="${T(U.ex_ph)}" maxlength="80"><div class="row">${['easy','medium','hard'].map(l=>`<button class="chip ${ex.level===l?'on':''}" onclick="setLv('${l}')">${T(U[l])}</button>`).join('')}</div>${ex.err?`<div class="err">${ex.err}</div>`:''}<button class="pri" onclick="exAI()">${T(U.gen)}</button></div></div></section>`;
 else if(ex.ph==='load')b=`<section><div class="w narrow"><div class="card" style="align-items:center"><div class="dots2"><i></i><i></i><i></i></div><h3>${T(U.gening)}</h3></div></div></section>`;
 else if(ex.ph==='run'){const q=ex.qs[ex.i];b=`<section><div class="w narrow"><div class="row" style="justify-content:space-between"><b>${esc(ex.topic)} • ${T(U.q)} ${num(ex.i+1)}/${num(ex.qs.length)}</b><b id="tm" class="tmr">${Math.floor(ex.left/60)}:${String(ex.left%60).padStart(2,'0')}</b></div><div class="bar" style="margin:12px 0"><i style="width:${ex.i/ex.qs.length*100}%"></i></div><div class="card"><h2>${esc(T(q.q))}</h2>${q.o.map((o,j)=>`<button class="opt" onclick="exAns(${j})">${esc(T(o.x))}</button>`).join('')}</div></div></section>`}
 else b=`<section><div class="w narrow"><div class="card" style="align-items:center;text-align:center"><h2>${T(U.score)}: ${num(ex.n)}/${num(ex.qs.length)}</h2>${ring(ex.pc)}<div class="mut">${T(U.saved2)}</div><div class="row"><button class="pri" onclick="exReset()">${T(U.again)}</button><a class="btn" href="interview.html">${T(U.itv)}</a></div></div><br>${ex.qs.map((q,i)=>{const ok=ex.ans[i]!=null&&q.o[ex.ans[i]].c;return `<div class="card" style="margin-bottom:14px"><b>${esc(T(q.q))}</b><span class="badge ${ok?'free':'paid'}">${T(U[ok?'right':'wrong'])}</span>${ok?'':`<div class="mut">${T(U.ans)}: ${esc(T(q.o.find(o=>o.c).x))}</div>`}${q.e?`<div class="mut">${esc(T(q.e))}</div>`:''}</div>`}).join('')}</div></section>`}
if(P==='tutor'){
 if(ME===null)b=`<section><div class="w narrow"><div class="card"><h2>${T(U.e_auth)}</h2><a class="btn pri" href="auth.html?next=tutor.html">${T(U.login)}</a></div></div></section>`;
 else{const cid=+new URLSearchParams(location.search).get('c');if(!tu.mode&&cid){const c=CAT.courses.find(x=>x.id===cid);if(c&&c.ai){tuStart(c.ai);return}}
  if(!tu.mode)b=`<section><div class="w"><h1><span class="mh-inline-icon">${navI('tutor')}</span> ${T(U.tu_h)}</h1><p class="mut" style="margin:8px 0 20px">${T(U.tu_pick)}</p><div class="g">${['speak','biz','itiv','tech','explain','career'].map(m=>`<div class="card"><h3>${T(U['m_'+m])}</h3><div class="mut">${T(U['m_'+m+'_d'])}</div><button class="pri" style="margin-top:auto" onclick="tuStart('${m}')">${T(U.hi)}</button></div>`).join('')}</div></div></section>`;
  else b=`<section><div class="w narrow"><div class="row" style="justify-content:space-between"><h2><span class="mh-inline-icon">${navI('tutor')}</span> ${T(U['m_'+tu.mode])}</h2><button onclick="tu={mode:null,msgs:[],busy:false,err:''};history.replaceState(0,'','tutor.html');R()">←</button></div>${chat(tu.msgs,tu.busy)}${tu.err?`<div class="err">${tu.err}</div>`:''}${inputBox('tuSend()')}</div></section>`}}
if(P==='interview'){
 if(ME===null)b=`<section><div class="w narrow"><div class="card"><h2>${T(U.e_auth)}</h2><a class="btn pri" href="auth.html?next=interview.html">${T(U.login)}</a></div></div></section>`;
 else if(!iv.role)b=`<section><div class="w"><h1><span class="mh-inline-icon">${navI('mic')}</span> ${T(U.iv_h)}</h1><p class="mut" style="margin:8px 0 20px">${T(U.iv_pick)}</p><div class="g">${Object.keys(TR).map(k=>`<div class="card"><h3>${T(TR[k])}</h3><button class="pri" style="margin-top:auto" onclick="ivStart('${TR[k][1]} intern')">${T(U.hi)}</button></div>`).join('')}</div><div class="card" style="margin-top:20px"><input id="ir" placeholder="${T(U.iv_role)}" maxlength="60"><button class="pri" onclick="ivStart(document.getElementById('ir').value)">${T(U.hi)}</button></div></div></section>`;
 else b=`<section><div class="w narrow"><div class="row" style="justify-content:space-between"><h2><span class="mh-inline-icon">${navI('mic')}</span> ${esc(iv.role)}</h2><span class="mut">${num(iv.n)}/6 ${T(U.iv_n)}</span></div>${chat(iv.msgs,iv.busy)}${iv.err?`<div class="err">${iv.err}</div>`:''}${iv.done?`<div class="card" style="align-items:center;text-align:center"><h2>${T(U.iv_rep)}</h2>${iv.score!=null?ring(iv.score):''}<div class="mut">${iv.score!=null?T(U.saved2):''}</div><button class="pri" onclick="iv={role:null,msgs:[],busy:false,n:0,done:false,err:''};R()">${T(U.again)}</button></div>`:inputBox('ivSend()')+(iv.n>=2?`<button onclick="ivSend(1)" style="margin-top:8px">${T(U.iv_fin)}</button>`:'')}</div></section>`}
if(P==='account'&&ME){const ex2=HIST.filter(r=>r.kind==='exam').map(r=>`<div class="card"><div class="mut">${date(r.created)}</div><b>${esc(r.data.topic)}</b><div>${num(r.data.score)}/${num(r.data.total)}</div></div>`).join('')||`<div class="mut">${T(U.none2)}</div>`,
 in2=HIST.filter(r=>r.kind==='interview').map(r=>`<div class="card"><div class="mut">${date(r.created)}</div><b>${esc(r.data.role)}</b><div>${num(r.data.score)}/100</div></div>`).join('')||`<div class="mut">${T(U.none2)}</div>`,
 my=CAT.courses.filter(c=>ENR.includes(c.id)).map(c=>courseCard(c)).join('')||`<div class="mut">${T(U.none2)}</div>`;
 b=b.replace(/<\/div><\/section>$/,`<h2 style="margin-top:24px">${T(U.my_a)}</h2><div class="g">${APPS.map(appCard).join('')||`<div class="mut">${T(U.none2)}</div>`}</div><h2 style="margin-top:24px">${T(U.hist_x)}</h2><div class="g">${ex2}</div><h2 style="margin-top:24px">${T(U.hist_i)}</h2><div class="g">${in2}</div><h2 style="margin-top:24px">${T(U.my_c)}</h2><div class="g">${my}</div>${mhAccentSettings()}${heroCard()}</div></section>`)}
if(P==='internships'){const q=st.q.toLowerCase(),r=CAT.opps.filter(o=>(st.track==='all'||o.t===st.track)&&(st.open==='all'||isOpen(o))&&(!q||(T(o.title)+' '+orgN(o)).toLowerCase().includes(q))).sort((a,b)=>isOpen(b)-isOpen(a)||String(a.dl||'9999').localeCompare(String(b.dl||'9999')));
 b=`<section><div class="w"><h1>${T(U.int)}</h1><p class="mut" style="margin-top:6px">${T(U.int_d)}</p><div class="mh-filterbar"><div class="mh-fb-main"><input id="qs" class="mh-fb-search" placeholder="${T(U.search)}" value="${esc(st.q)}" onchange="st.q=this.value;R()"><label class="mh-fb-field"><span>${T(U.track)}</span><select onchange="st.track=this.value;R()"><option value="all"${st.track==='all'?' selected':''}>${T(U.all)}</option>${Object.keys(TRC).map(k=>`<option value="${k}"${st.track===k?' selected':''}>${T(TRC[k])}</option>`).join('')}</select></label><button class="chip ${st.open==='open'?'on':''}" onclick="st.open=st.open==='open'?'all':'open';R()">${T(U.only_open)}</button><span class="mh-fb-count">${num(r.length)} ${T(U.cnt)}</span></div></div><div class="g" style="margin-top:16px">${r.map(oppCard).join('')||`<div class="mut">${T(U.none2)}</div>`}</div></div></section>`}
if(P==='community'){
 if(!CM.data)b=CM.err?`<section><div class="w narrow"><div class="card"><p class="mut">${esc(CM.err)}</p><button onclick="cmLoad().then(R)">${T(U.again)}</button></div></div></section>`:`<section><div class="w narrow"><div class="card" style="align-items:center"><div class="dots2"><i></i><i></i><i></i></div></div></div></section>`;
 else{const d=CM.data,me=d.me,cur=d.tracks.find(x=>x.t===d.track)||{members:0,posts:0};
  const chips=d.tracks.map(x=>`<button class="chip ${x.t===d.track?'on':''}" onclick="cmGo('${x.t}')">${T(TRC[x.t])}<b class="cn">${num(x.posts)}</b></button>`).join('');
  if(d.post){const p=d.post;
   const th=[{...p,isPost:1}].concat(p.thread||[]);
   b=`<section><div class="w narrow"><a class="btn" href="community.html?t=${d.track}">← ${T(U.com_back)}</a><div class="chatwrap chatthread">${th.map((m,i)=>{const k=new Date(m.created).toDateString(),prev=i?new Date(th[i-1].created).toDateString():null,mine=me&&m.uid===me.id,lead=d.leader&&d.leader.uid===m.uid;return (k!==prev?`<div class="chatday"><span>${chatDay(m.created)}</span></div>`:'')+`<div class="chatmsg ${mine?'mine':''}"><span class="chatava">${ava(m.name,m.photo)}</span><div class="chatbody"><div class="chatmeta"><b>${esc(m.name)}</b>${lead?`<span class="badge lb">${T(U.lead)}</span>`:''}${m.isPost&&m.pin?`<span class="mh-inline-icon">${navI('pin')}</span>`:''}${m.isPost&&m.mine?`<button class="chatdel" onclick="cmDel(${m.id})">${T(U.com_del)}</button>`:''}</div><div class="bubble">${m.isPost?`<div class="chatttl">${esc(m.title)}</div>`:''}<div class="chattxt md" dir="auto">${md(m.body)}</div><div class="chatfoot">${m.isPost?`<button class="chatlike ${m.liked?'on':''}" onclick="cmLike(${m.id})">♥ ${num(m.likes)}</button>`:''}<span>${ago(m.created)}</span></div></div></div></div>`}).join('')}</div>${me?`<div class="chatcomposer"><textarea id="rp" rows="1" maxlength="1200" placeholder="${T(U.com_reply_ph)}"></textarea><button class="pri" onclick="cmReply(${p.id})">${T(U.com_reply)}</button></div>`:`<div class="card comgate" style="margin-top:16px"><span class="mut">${T(U.com_login)}</span><a class="btn pri" href="auth.html?next=community.html">${T(U.login)}</a></div>`}</div></section>`}
  else b=`<section><div class="w"><h1 class="comhd">${T(U.com_h)}</h1><p class="mut comsub">${T(U.com_p)}</p><div class="row">${chips}</div>${d.leader?`<div class="row leadrow">${ava(d.leader.name,d.leader.photo)}<span class="mut">${T(U.lead_cur)}:</span><b>${esc(d.leader.name)}</b><span class="badge lb">${T(U.lead)}</span></div>`:''}<div class="row combar"><span class="mut">${num(cur.members)} ${T(U.com_members)} • ${num(cur.posts)} ${T(U.com_posts)}</span>${me?(me.track===d.track?`<span class="badge free">${T(U.com_joined)}</span>`:`<button class="chip" onclick="cmJoin('${d.track}')">${T(U.com_join)}</button>`):''}</div>${me?`<div class="card composer"><b>${T(U.com_new)}</b><input id="community-post-title" maxlength="120" placeholder="${T(U.com_title_ph)}"><textarea id="pb" rows="4" maxlength="4000" placeholder="${T(U.com_body_ph)}"></textarea><div class="row" style="justify-content:space-between"><span class="demo">${T(U.com_rule)}</span><button class="pri" onclick="cmPost()">${T(U.com_publish)}</button></div></div>`:`<div class="card comgate"><span class="mut">${T(U.com_login)}</span><a class="btn pri" href="auth.html?next=community.html">${T(U.login)}</a></div>`}<div class="chatwrap">${d.posts.map((p,i)=>{const k=new Date(p.created).toDateString(),prev=i?new Date(d.posts[i-1].created).toDateString():null,mine=me&&p.uid===me.id;return (k!==prev?`<div class="chatday"><span>${chatDay(p.created)}</span></div>`:'')+`<a class="chatmsg ${mine?'mine':''}" href="community.html?t=${d.track}&p=${p.id}"><span class="chatava">${ava(p.name,p.photo)}</span><div class="chatbody"><div class="chatmeta"><b>${esc(p.name)}</b>${d.leader&&d.leader.uid===p.uid?`<span class="badge lb">${T(U.lead)}</span>`:''}${p.pin?`<span class="mh-inline-icon">${navI('pin')}</span>`:''}</div><div class="bubble"><div class="chatttl">${esc(p.title)}</div><div class="chattxt" dir="auto">${esc(p.body.slice(0,180))}${p.body.length>180?'…':''}</div><div class="chatfoot"><span>♥ ${num(p.likes)}</span><span>${num(p.replies)}</span><span>${ago(p.created)}</span></div></div></div></a>`}).join('')||`<p class="mut">${T(U.com_empty)}</p>`}</div></div></section>`}
 }
if(P==='challenge'){
 if(!ME){b=`<section><div class="w narrow"><div class="card comgate"><div><h2>${T(U.ch_h)}</h2><p class="mut">${T(U.com_login)}</p></div><a class="btn pri" href="auth.html?next=challenge.html">${T(U.login)}</a></div></div></section>`}
 else if(!CH.data)b=CH.err?`<section><div class="w narrow"><div class="card"><p class="mut">${esc(CH.err)}</p><button onclick="chLoad().then(R)">${T(U.again)}</button></div></div></section>`:`<section><div class="w narrow"><div class="card" style="align-items:center"><div class="dots2"><i></i><i></i><i></i></div></div></div></section>`;
 else{const d=CH.data,cur=chCur(),ch=cur.ch;
  const chips=d.tracks.map(x=>`<button class="chip ${x.t===cur.t?'on':''}" onclick="chGo('${x.t}')">${T(TRC[x.t])}${x.ch?'':' ·'}</button>`).join('');
  const showForm=!cur.mine||CH.edit;
  b=`<section><div class="w narrow"><h1 class="comhd">${T(U.ch_h)}</h1><p class="mut comsub">${T(U.ch_p)}</p>
   <div class="row"><span class="badge">${T(U.ch_week)} ${esc(d.week)}</span></div>
   <div class="row" style="margin:12px 0 6px">${chips}</div>
   ${ch?`<div class="card"><h2>${esc(ch.title)}</h2><div class="pbody" dir="auto">${md(ch.body)}</div></div>
    ${showForm?`<div class="card composer" style="margin-top:12px"><b>${cur.mine?T(U.ch_yours):T(U.ch_submit)}</b><textarea id="chb" rows="4" maxlength="2000" placeholder="${T(U.ch_ph)}">${cur.mine?esc(cur.mine.body):''}</textarea><div class="row"><button class="pri" onclick="chSubmit(${ch.id})">${T(U.ch_send)}</button></div></div>`
     :`<div class="card" style="margin-top:12px"><b>${T(U.ch_yours)}</b><div dir="auto">${md(cur.mine.body)}</div><button class="chip" onclick="chEdit()">${T(U.ch_edit)}</button></div>`}
    <h3 style="margin:20px 0 4px">${T(U.ch_subs)} (${num(cur.subs.length)})</h3><p class="mut" style="margin-bottom:10px">${T(U.ch_one)}</p>
    <div class="g">${cur.subs.map(x=>`<div class="card reply ${x.mine?'mine':''}"><div class="row ph">${ava(x.name,x.photo)}<b>${esc(x.name)}</b>${x.mine?`<span class="badge">${T(U.ch_mine)}</span>`:''}</div><div dir="auto">${md(x.body)}</div><div class="row">${x.mine?`<span class="chip">♥ ${num(x.votes)}</span>`:`<button class="chip ${cur.voted===x.id?'on':''}" onclick="chVote(${ch.id},${x.id})">♥ ${num(x.votes)}</button>`}</div></div>`).join('')||`<div class="card"><p class="mut">${T(U.ch_nosubs)}</p></div>`}</div>`
    :`<div class="card" style="margin-top:14px"><h3>${T(U.ch_empty)}</h3><p class="mut">${T(U.ch_empty2)}</p></div>`}
   </div></section>`}
}
if(P==='leaderboard'){
 if(!ME){b=`<section><div class="w narrow"><div class="card comgate"><div><h2>${T(U.lb_h)}</h2><p class="mut">${T(U.com_login)}</p></div><a class="btn pri" href="auth.html?next=leaderboard.html">${T(U.login)}</a></div></div></section>`}
 else if(!LB.data)b=LB.err?`<section><div class="w narrow"><div class="card"><p class="mut">${esc(LB.err)}</p><button onclick="lbLoad().then(R)">${T(U.again)}</button></div></div></section>`:`<section><div class="w narrow"><div class="card" style="align-items:center"><div class="dots2"><i></i><i></i><i></i></div></div></div></section>`;
 else{const d=LB.data,me=d.me,allMode=LB.t==='all',rows=allMode?d.board:(d.tracks[LB.t]||[]);
  const tkOf=t=>{const a=(typeof mhAccentNow==='function'?mhAccentNow():'#8e4bf4');const h=mhHSL(a);return mhHSLhex(h[0]+(LB_TINT[t]||0),Math.min(92,Math.max(44,h[1])),Math.min(74,Math.max(54,h[2]+4)))};
  const curTint=allMode?tkOf('prog'):tkOf(LB.t);
  const chips=[['all',T(U.lb_all)]].concat(Object.keys(TRC).map(k=>[k,T(TRC[k])])).map(x=>`<button class="chip ${LB.t===x[0]?'on':''}" onclick="lbGo('${x[0]}')">${x[1]}</button>`).join('');
  const tile=(r,i)=>`<div class="card lbcard ${r.id===me.id?'mine':''}" style="--tk:${tkOf(r.track||LB.t)};--i:${i}"><span class="lbrank ${r.rank<=3?'t'+r.rank:'std'}">${num(r.rank)}</span><div class="lbava">${ava(r.name,r.photo)}</div><b class="lbnm">${esc(r.name)}</b>${r.demo?`<span class="lbdemo">${T(U.lb_demo)}</span>`:''}${r.track?`<div class="lbtrack">${T(TRC[r.track])}</div>`:''}<div class="lbpts"><b>${num(r.pts)}</b> ${T(U.lb_pts)}</div></div>`;
  const pod=(r,i)=>`<div class="card lbpod p${r.rank} ${r.id===me.id?'mine':''}" style="--tk:${tkOf(r.track||'prog')};--i:${i}"><span class="lbmedal t${r.rank}">${num(r.rank)}</span><div class="lbava">${ava(r.name,r.photo)}</div><b class="lbnm">${esc(r.name)}</b>${r.demo?`<span class="lbdemo">${T(U.lb_demo)}</span>`:''}${r.track?`<div class="lbtrack">${T(TRC[r.track])}</div>`:''}<div class="lbpts"><b>${num(r.pts)}</b> ${T(U.lb_pts)}</div></div>`;
  const board=allMode?`<div class="lbpodium">${[rows[1],rows[0],rows[2]].filter(Boolean).map((r,i)=>pod(r,i)).join('')||`<div class="card"><p class="mut">${T(U.lb_empty)}</p></div>`}</div>`
   :`<div class="g lbgrid" style="--tk:${curTint}">${rows.map(tile).join('')||`<div class="card"><p class="mut">${T(U.lb_empty)}</p></div>`}</div>`;
  b=`<section><div class="w narrow" style="--tk:${curTint}"><h1 class="comhd">${T(U.lb_h)}</h1><p class="mut comsub">${T(U.lb_p)}</p>${d.demoTotal?`<p class="mut comsub lbnote">${T(U.lb_demo_note)} (${num(d.demoTotal)})</p>`:''}
   <div class="card lbme"><div class="row ph">${ava(me.name,me.photo)}<div><b>${T(U.lb_you)}</b><div class="mut">${lbPos(me,T(U.lb_scope))}${!allMode&&d.meTrack?` • ${lbPos(d.meTrack,T(TRC[d.meTrack.t]))}`:''}</div></div></div></div>
   <div class="row lbchips" style="margin:14px 0 6px">${chips}</div>
   ${board}
   <div class="card lbhow"><b>${T(U.lb_how)}</b><ul>${[U.lb_v_exam,U.lb_v_course,U.lb_v_apply,U.lb_v_post,U.lb_v_reply].map(x=>`<li>${T(x)}</li>`).join('')}</ul></div>
   </div></section>`}
}
if(P==='admin'){b=ME&&ME.role==='admin'?`<section><div class="w"><h1>${T(U.adm)}</h1>${adHtml()}</div></section>`:`<section><div class="w narrow"><div class="card"><h2>${T(U.e_auth)}</h2><a class="btn pri" href="auth.html?next=admin.html">${T(U.login)}</a></div></div></section>`}
if(P==='legal'){b=`<section><div class="w narrow"><h1>${T(U.lg_t)}</h1>${LG.map(s=>`<div class="card" style="margin-top:18px"><h2>${T(s)}</h2>${s[2+0]===undefined?'':''}${(L?s[3]:s[2]).map(x=>`<p class="mut">${esc(x)}</p>`).join('')}</div>`).join('')}</div></section>`}
document.getElementById('app').innerHTML=head()+'<main class="mh-content">'+b+'</main>'+foot();fx();asst()}
let CM={data:null,err:''};
let LB={data:null,err:'',t:'all'};
const LB_TINT={prog:0,english:16,mkt:-18,data:30,biz:-32,mech:8};
const lbPos=(p,label)=>{if(!p||!p.rank)return T(U.lb_me0);const gap=p.gap!=null&&p.gap>0?` • ${T(['فاضل','need'])} ${num(p.gap)} ${T(['نقطة','pts'])} ${T(['للي قبلك','to pass'])}`:'';return `${label}: ${T(U.lb_rank)} ${num(p.rank)} ${T(['من','of'])} ${num(p.total)} • ${num(p.pts)} ${T(U.lb_pts)}${gap}`};
async function lbLoad(){try{LB.data=await api('leaderboard');LB.err=''}catch(e){LB.err=errT(e);LB.data=null}}
function lbGo(t){LB.t=t;R()}
let CH={data:null,err:'',t:null};
async function chLoad(){try{CH.data=await api('challenge');CH.err=''}catch(e){CH.err=errT(e);CH.data=null}}
function chGo(t){CH.t=t;R()}
function chCur(){const d=CH.data;if(!d)return null;return d.tracks.find(x=>x.t===CH.t)||d.tracks.find(x=>x.t===ME.track)||d.tracks.find(x=>x.ch)||d.tracks[0]}
async function chSubmit(cid){return once('chSubmit',async()=>{const el=document.getElementById('chb'),body=(el?el.value:'').trim();if(body.length<10){toast(T(U.com_short));return}
 try{await api('challenge/submit','POST',{cid,body});CH.edit=0;await chLoad();R();toast(T(U.ch_saved))}catch(e){toast(errT(e))}})}
function chEdit(){CH.edit=1;R()}
async function chVote(cid,sub){return once('chVote',async()=>{try{await api('challenge/vote','POST',{cid,sub});await chLoad();R();toast(T(U.ch_saved))}catch(e){toast(errT(e))}})}
const ava=(n,ph)=>ph?`<img class="cav" src="${esc(ph)}" alt="">`:`<span class="cav">${esc(String(n||'?').trim().slice(0,1))}</span>`;
const chatDay=ts=>{const d=new Date(ts),n=new Date(),y=new Date(Date.now()-864e5);const s=x=>x.toDateString();return s(d)===s(n)?T(['اليوم','Today']):s(d)===s(y)?T(['أمس','Yesterday']):date(ts)};
const ago=t=>{const s=(Date.now()-t)/1e3;if(s<60)return T(U.com_now);if(s<3600)return num(Math.floor(s/60))+' '+T(U.com_min);if(s<86400)return num(Math.floor(s/3600))+' '+T(U.com_hr);if(s<604800)return num(Math.floor(s/86400))+' '+T(U.com_day);return date(t)};
async function cmLoad(){const q=new URLSearchParams(location.search),p=new URLSearchParams();if(q.get('t'))p.set('t',q.get('t'));if(q.get('p'))p.set('p',q.get('p'));try{CM.data=await api('community'+(p.toString()?'?'+p.toString():''));CM.err=''}catch(e){CM.err=errT(e);CM.data=null}}
function cmGo(t){location.href='community.html?t='+t}
async function cmPost(){return once('cmPost',async()=>{const a=document.getElementById('community-post-title'),c=document.getElementById('pb'),title=(a?a.value:'').trim(),body=(c?c.value:'').trim();if(title.length<4||body.length<10){toast(T(U.com_short));return}
 try{await api('community/post','POST',{track:CM.data.track,title,body});a.value='';c.value='';await cmLoad();R();toast(T(U.com_posted))}catch(e){toast(errT(e))}})}
async function cmReply(pid){return once('cmReply',async()=>{const el=document.getElementById('rp'),body=(el?el.value:'').trim();if(!body){toast(T(U.com_short));return}
 try{await api('community/reply','POST',{pid,body});el.value='';await cmLoad();R();toast(T(U.saved))}catch(e){toast(errT(e))}})}
async function cmLike(pid){if(!CM.data||!CM.data.me){location.href='auth.html?next=community.html';return}
 try{await api('community/like','POST',{pid});await cmLoad();R()}catch(e){toast(errT(e))}}
async function cmJoin(t){try{await api('community/join','POST',{track:t});await load();await cmLoad();R();toast(T(U.saved))}catch(e){toast(errT(e))}}
async function delPhoto(){try{await api('photo','DELETE',{});ME.photo=null;toast(T(['اتشالت','Removed']));R()}catch(e){toast(errT(e))}}
async function upPhoto(inp){const f=inp&&inp.files&&inp.files[0];if(!f)return;
 if(f.size>25*1048576){toast(T(U.com_ph_big));inp.value='';return}
 const decode=async()=>{
  if(window.createImageBitmap){try{return await createImageBitmap(f,{imageOrientation:'from-image'})}catch(e){}try{return await createImageBitmap(f)}catch(e){}}
  const viaSrc=src=>new Promise(res=>{const im=new Image();let done=false;const fin=v=>{if(!done){done=true;res(v)}};im.onload=()=>fin(im);im.onerror=()=>fin(null);setTimeout(()=>fin(null),20000);im.src=src});
  const url=URL.createObjectURL(f);const im=await viaSrc(url);URL.revokeObjectURL(url);if(im)return im;
  const data=await new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=()=>res(null);fr.readAsDataURL(f)});
  return data?viaSrc(data):null};
 let src=null;try{src=await decode()}catch(e){src=null}
 if(!src){toast(T(U.com_ph_bad));inp.value='';return}
 const w=src.width||src.naturalWidth||0,h=src.height||src.naturalHeight||0;
 if(!w||!h){toast(T(U.com_ph_bad));inp.value='';return}
 try{
  const side=Math.min(w,h),sx=Math.round((w-side)/2),sy=Math.round((h-side)/2),dim=400;
  const cv=document.createElement('canvas');cv.width=cv.height=dim;const g=cv.getContext('2d');
  g.drawImage(src,sx,sy,side,side,0,0,dim,dim);
  let d=cv.toDataURL('image/jpeg',.85);
  if(d.length>2000000){const c2=document.createElement('canvas');c2.width=c2.height=240;c2.getContext('2d').drawImage(cv,0,0,240,240);d=c2.toDataURL('image/jpeg',.7)}
  if(d.length>2400000){toast(T(U.com_ph_big));return}
  const j=await api('photo','POST',{data:d});ME.photo=j.photo;R();toast(T(U.com_ph_ok))
 }catch(e){toast(T(U.com_ph_bad))}
 finally{if(src&&src.close)try{src.close()}catch{};inp.value=''}}
async function cmDel(id){if(!confirm(T(U.com_delq)))return;try{await api('community/delete','POST',{id});location.href='community.html?t='+CM.data.track}catch(e){toast(errT(e))}}
function setMode(m){fm.mode=m;fm.touched=1;fm.err='';R()}function setFd(d){fm.domain=d;R()}
async function jrLoad(){try{JR=await api('journey')}catch(e){JR=null}}
function jrPage(){if(!JR)return `<section><div class="w"><h1>${T(U.jrn)}</h1><p class="mut">${T(U.e_timeout)}</p></div></section>`;
 const keys=Object.keys(JR.tracks),t=st.jt&&JR.tracks[st.jt]?st.jt:(ME&&ME.track&&JR.tracks[ME.track]?ME.track:'prog'),tr=JR.tracks[t];
 return `<section><div class="w"><h1 class="comhd">${T(U.jrn)}</h1><p class="mut comsub">${T(U.jr_sub)}</p>
 <div class="mh-filterbar"><div class="mh-fb-main"><label class="mh-fb-field"><span>${T(U.track)}</span><select onchange="st.jt=this.value;R()">${keys.map(k=>`<option value="${k}"${k===t?' selected':''}>${esc(T(JR.tracks[k].nm))}</option>`).join('')}</select></label></div></div>
 <div class="card" style="margin-top:12px"><div class="row" style="justify-content:space-between"><b>${esc(T(tr.nm))}</b><span class="mh-jr-sumpct">${num(tr.pct)}%</span></div><div class="bar"><i style="width:${tr.pct}%"></i></div><div class="mut">${num(tr.done)}/${num(tr.total)} ${T(U.jr_steps)}${ME?'':' · '+T(U.jr_login)}</div></div>
 ${tr.stages.map((s,i)=>`<div class="card mh-jr-stage" style="margin-top:12px;${i===tr.cur?'border-color:var(--ac)':''}"><div class="mh-jr-body"><div class="row" style="justify-content:space-between;gap:10px"><b class="mh-jr-name">${esc(T(s.n))}</b>${i===tr.cur?`<span class="badge lb">${T(U.jr_you)}</span>`:''}</div>
 <div class="mut mh-jr-goal">${esc(T(s.g))}</div>
 <div class="mh-jr-cols"><div class="mh-jr-col"><div class="mut mh-jr-lbl"><b>${T(U.jr_courses)}</b></div>${s.cs.length?s.cs.map(c=>`<div class="row mh-jr-course"><span class="badge${c.done?' free':''}">${c.done?'✓':'↗'}</span><a href="${esc(c.u)}" target="_blank" rel="noopener">${esc(c.n)}${c.p?' · '+esc(c.p):''}</a></div>`).join(''):`<div class="mut">${T(U.jr_noc)}</div>`}</div><div class="mh-jr-col"><div class="mh-jr-tile"><span class="mh-inline-icon">${navI('exam')}</span><div><div class="mut">${T(U.jr_exam)}</div><b>${esc(s.ex.topic)}</b></div>${s.ex.done?`<span class="badge free">✓</span>`:`<a class="btn" href="exam.html">${T(U.jr_take)}</a>`}</div><div class="mh-jr-tile"><span class="mh-inline-icon">${navI('community')}</span><div><div class="mut">${T(U.jr_proj)}</div><b>${esc(T(s.pj.n))}</b></div>${s.pj.done?`<span class="badge free">✓</span>`:`<a class="btn" href="community.html?t=${t}">${T(U.jr_post)}</a>`}</div></div></div></div><div class="mh-jr-rail"><span class="mh-jr-num">${num(i+1)}</span><span class="mh-jr-pct">${num(s.pct)}%</span><div class="bar mh-jr-bar"><i style="width:${s.pct}%"></i></div></div></div>`).join('')}
 </div></section>`}
async function init(){if(location.protocol==='file:'){document.getElementById('app').innerHTML='<div style="max-width:560px;margin:80px auto;padding:24px;font-family:sans-serif;line-height:1.9;text-align:center"><h2>الموقع محتاج السيرفر</h2><p>مينفعش يتفتح من الملف مباشرة. شغّل <b>start.bat</b> (دبل كليك) أو اكتب <b>node server.js</b>، وبعدين افتح <b>http://localhost:3000</b></p></div>';return}await load();if(P==='community'){await cmLoad();if(ME&&ME.unread>0){try{await api('notif/read','POST',{});ME.unread=0}catch(e){}}}
 if(P==='journey')await jrLoad();if(P==='leaderboard')await lbLoad();if(P==='challenge')await chLoad();booting=false;R();mhVoiceRestore()}

Object.assign(U,{cmp:['الشركات','Companies'],crs:['الكورسات','Courses'],exm:['الاختبارات','Exams'],itv:['انترفيو','Interview'],tut:['مدرس AI','AI tutor'],
e_noai:['الـ AI مش متفعل: صاحب الموقع لازم يضيف مفتاح API.','AI is not enabled: the site owner must add an API key.'],e_aifail:['الـ AI مشغول دلوقتي، حاول تاني.','The AI is busy right now, try again.'],
all:['الكل','All'],free:['مجاني','Free'],paid:['مدفوع','Paid'],egp:['ج.م','EGP'],hrs:['ساعة','hrs'],
lv_b:['مبتدئ','Beginner'],lv_i:['متوسط','Intermediate'],lv_a:['متقدم','Advanced'],ar:['عربي','Arabic'],en:['English','English'],
enroll:['سجّل','Enroll'],enrolled:['مسجّل ✓','Enrolled ✓'],price:['السعر','Price'],prov:['الجهة','Provider'],track:['التخصص','Track'],lang:['اللغة','Language'],
roles:['فرص تدريب:','Internship roles:'],cnt:['نتيجة','results'],demo:['* بيانات تجريبية لغرض العرض.','* Demo data for presentation purposes.'],rolling:['مستمر','Rolling'],kv_dur:['المدة','Duration'],kv_pay:['المقابل','Pay'],kv_dl:['التقديم','Deadline'],
recfor:['مرشحة ليك','Recommended for you'],rec_t:['لأن أعلى ترشيح ليك:','Because your top match is:'],rec_e:['لأن إنجليزيك محتاج تقوية.','Because your English needs a boost.'],rec_none:['اعمل "ساعدني أختار" الأول عشان نرشحلك كورسات.','Take "Help me choose" first to get course recommendations.'],
startai:['ابدأ مع المدرس','Start with the tutor'],
ex_h:['اختار تمتحن في إيه','Choose what to be tested on'],ex_builtin:['امتحانات جاهزة','Ready-made exams'],ex_custom:['امتحان على أي موضوع (AI)','Exam on any topic (AI)'],ex_ph:['مثال: JavaScript أو الكهرباء الصناعية أو Excel','e.g. JavaScript, industrial electrics, Excel'],
easy:['سهل','Easy'],medium:['متوسط','Medium'],hard:['صعب','Hard'],gen:['اعمل الامتحان','Generate exam'],gening:['الـ AI بيكتب أسئلتك...','The AI is writing your questions...'],
score:['درجتك','Your score'],again:['حاول تاني','Try again'],right:['صح','Correct'],wrong:['غلط','Wrong'],ans:['الإجابة الصحيحة','Correct answer'],ex_english:['اختبار إنجليزي','English test'],ex_today:['امتحان اليوم','Today\'s exam'],
tu_h:['مدرس الـ AI','AI tutor'],tu_pick:['اختار نوع المساعدة','Choose the kind of help'],
m_speak:['محادثة إنجليزي','English conversation'],m_speak_d:['اتكلم إنجليزي وهصحح غلطك.','Talk in English and I will correct you.'],
m_biz:['إنجليزي الشغل','Business English'],m_biz_d:['إيميلات واجتماعات.','Emails and meetings.'],
m_itiv:['إنجليزي انترفيو IT','IT interview English'],m_itiv_d:['أسئلة وردود بالإنجليزي.','Questions and answers in English.'],
m_tech:['إنجليزي تقني','Technical English'],m_tech_d:['مصطلحات الورش والمصانع.','Workshop and factory terms.'],
m_explain:['اشرحلي مفهوم','Explain a concept'],m_explain_d:['أي حاجة تقنية بتصعب عليك.','Anything technical you find hard.'],
m_career:['نصيحة مهنية','Career advice'],m_career_d:['سيرة ذاتية، مهارات، تدريب.','CV, skills, internships.'],
typeans:['اكتب هنا... (Ctrl+Enter للإرسال)','Type here... (Ctrl+Enter to send)'],send:['إرسال','Send'],hi:['ابدأ','Start'],
iv_h:['انترفيو مع الـ AI','AI interview'],iv_pick:['اختار التخصص أو اكتب الوظيفة','Pick a track or type the role'],iv_role:['أو اكتب الوظيفة (مثال: Junior QA)','Or type a role (e.g. Junior QA)'],
iv_fin:['أنهي واديني التقرير','End and give my report'],iv_rep:['تقرير الانترفيو','Interview report'],iv_n:['إجابة','answers'],
hist_x:['نتايج الامتحانات','Exam results'],hist_i:['نتايج الانترفيو','Interview results'],my_c:['كورساتي','My courses'],none2:['لسه مفيش.','None yet.'],saved2:['اتحفظت','Saved']});
Object.assign(U,{int:['فرص التدريب','Internships'],st_open:['مفتوح','Open'],st_upcoming:['قريبًا','Upcoming'],st_follow:['تابع فتح التقديم','Check for intake'],st_sim:['محاكاة','Simulation'],kv_nv:['غير مؤكد','Not verified'],kv_sim:['مفتوح دائمًا','Always open'],official:['الصفحة الرسمية','Official page'],int_d:['شوف فرص التدريب مع حالة التقديم الموثقة لكل فرصة، وتابع طلبك من نفس المكان.','Browse internships with each one\'s verified application status, and track your application in one place.'],search:['ابحث بالاسم أو الشركة...','Search title or company...'],only_open:['المفتوحة فقط','Open only'],open:['مفتوحة','Open'],closedx:['مقفولة','Closed'],details:['التفاصيل','Details'],apply:['قدّم الآن','Apply now'],applied_ok:['تم التقديم بنجاح ✓','Application sent ✓'],reqs:['الشروط','Requirements'],site:['موقع الشركة','Company site'],close:['إغلاق','Close'],
e_closed:['الفرصة دي مقفولة.','This internship is closed.'],e_dup:['إنت قدمت على الفرصة دي قبل كده.','You already applied to this one.'],
s_applied:['تم التقديم','Applied'],s_review:['قيد المراجعة','Under review'],s_interview:['مقابلة','Interview'],s_accepted:['مقبول 🎉','Accepted 🎉'],s_rejected:['مرفوض','Rejected'],
my_a:['طلبات التقديم','My applications'],adm:['الإدارة','Admin'],add:['إضافة','Add'],edit:['تعديل','Edit'],del:['حذف','Delete'],save:['حفظ','Save'],sure:['متأكد من الحذف؟','Delete this item?'],yes:['نعم','Yes'],no:['لا','No'],apps:['الطلبات','Applications'],user:['المستخدم','User'],status:['الحالة','Status'],
bi_hint:['للنص بالعربي والإنجليزي اكتب: عربي | English','For bilingual text write: عربي | English'],adm_err:['راجع البيانات (روابط تبدأ بـ https، وتاريخ صحيح).','Check the data (links start with https, valid date).'],
old_pw:['كلمة السر الحالية','Current password'],new_pw:['كلمة سر جديدة (8+)','New password (8+)'],chg_pw:['غيّر كلمة السر','Change password'],openc:['افتح الكورس','Open course'],legal:['الخصوصية والشروط','Privacy & terms'],
h1a:['مهارة واحدة','One skill that'],h1b:['تفتح لك باب شغل','opens the door to work'],hlead:['كورسات عربية مركّزة، مسار واضح من أول درس لآخر اختبار، ومجتمع بيشدّ بعضه عشان تخلّص.','Focused Arabic courses, a clear path from first lesson to final exam, and a community that keeps you going.'],s4d:['فرص تدريب، كورسات، امتحانات وانترفيو بالذكاء الاصطناعي في مكان واحد.','Internships, courses, AI exams and interviews in one place.'],
demo_i:['متدرب تسويق رقمي','Digital Marketing Intern'],demo_ai:['اسألني عن أي فرصة أو كورس، بالكتابة أو بصوتك.','Ask me about any opening or course, by typing or voice.'],st_o:['فرصة مفتوحة','Open internships'],st_t:['تخصصات','Tracks'],
cta_h:['جاهز تبدأ؟','Ready to start?'],cta_p:['سجّل حسابك وجاوب الأسئلة واعرف تخصصك في دقائق.','Create an account and find your track in minutes.'],
st_apps:['طلبات تقديم','Applications'],st_ex:['متوسط الامتحانات','Exam average'],st_iv:['متوسط الانترفيو','Interview average'],st_cr:['كورسات','Courses'],
as_t:['المساعد الذكي','Smart assistant'],as_ph:['اكتب أو اتكلم...','Type or speak...'],as_hi:['اسألني عن الفرص والشركات والكورسات، أو قولي "افتح صفحة الكورسات".','Ask me about internships, companies and courses, or say "open the courses page".'],mic_err:['المايك مش شغال. اسمح بالوصول للمايك (محتاج https أو localhost).','Mic unavailable. Allow mic access (needs https or localhost).'],
lg_t:['الخصوصية والشروط','Privacy & terms']});
const TRC={prog:TR.prog,english:TR.english,mkt:TR.mkt,data:TR.data,biz:TR.biz,mech:TR.mech};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const md=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>');
const ring=p=>`<div class="ring" style="--p:${p}"><b>${num(p)}%</b></div>`;
function boom(){for(let i=0;i<50;i++){const e=document.createElement('i');e.className='cf';e.style.cssText=`left:${Math.random()*100}vw;background:hsl(${Math.random()*360},90%,60%);animation-delay:${Math.random()*.6}s;--dx:${(Math.random()-.5)*300}px`;document.body.appendChild(e);setTimeout(()=>e.remove(),2800)}}
const shuf=a=>a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
const st={track:'all',price:'all',prov:'all',lang:'all'};
const errT=e=>T(U['e_'+e.message])||e.message;
const XB={mech:[
{q:['PLC اختصار لـ؟','PLC stands for?'],o:['Programmable Logic Controller','Power Line Cable','Personal Logic Computer','Printed Layout Circuit']},
{q:['حساس يكشف وجود معدن بدون لمس؟','Sensor that detects metal without touching?'],o:[['حساس حثي','Inductive sensor'],['ميزان حرارة','Thermometer'],['ميكروفون','Microphone'],['كاميرا','Camera']]},
{q:['الهيدروليك يعتمد على؟','Hydraulics relies on?'],o:[['سائل تحت ضغط','Pressurized fluid'],['هواء ساخن فقط','Hot air only'],['مجال مغناطيسي','A magnetic field'],['ضوء','Light']]},
{q:['وحدة قياس الجهد الكهربي؟','Unit of electrical voltage?'],o:['Volt','Ampere','Ohm','Watt']},
{q:['أهم خطوة قبل صيانة ماكينة؟','Most important step before servicing a machine?'],o:[['فصل الطاقة وتأمينها (LOTO)','Isolate and lock out power (LOTO)'],['تشغيلها بأقصى سرعة','Run it at full speed'],['إزالة الأغطية فقط','Just remove the covers'],['تجاهل التعليمات','Ignore instructions']]}],
prog:[
{q:['لغة تنسيق صفحات الويب؟','Language that styles web pages?'],o:['CSS','SQL','Bash','Python']},
{q:['أمر حفظ تغييرات في Git؟','Git command to record changes?'],o:['git commit','git erase','git paint','git close']},
{q:['صيغة البيانات الشائعة في REST APIs؟','Common REST API data format?'],o:['JSON','EXE','PNG','ZIP']},
{q:['ناتج 2 + 3 * 2؟','What is 2 + 3 * 2?'],o:['8','10','7','12']},
{q:['الـ loop بتستخدم لـ؟','A loop is used to?'],o:[['تكرار تنفيذ كود','Repeat code'],['حذف الملفات','Delete files'],['رسم صورة فقط','Only draw an image'],['إغلاق الجهاز','Shut down the device']]}],
mkt:[
{q:['SEO تعني؟','SEO stands for?'],o:['Search Engine Optimization','Social Engagement Order','Site Email Outreach','Sales Entry Option']},
{q:['CTR هو؟','CTR is?'],o:[['نسبة النقر إلى الظهور','Clicks divided by impressions'],['تكلفة الإعلان الكلية','Total ad cost'],['عدد المتابعين','Follower count'],['سرعة الموقع','Site speed']]},
{q:['الجمهور المستهدف هو؟','Target audience is?'],o:[['الفئة الأنسب لمنتجك','The group most likely to want your product'],['كل الناس','Everyone'],['المنافسين فقط','Only competitors'],['الموظفين','Employees']]},
{q:['أفضل مقياس لنجاح حملة بريد إلكتروني؟','A key email campaign metric?'],o:[['معدل الفتح والنقر','Open and click rate'],['لون الخط','Font color'],['طول العنوان فقط','Subject length alone'],['وقت الكتابة','Time spent writing']]},
{q:['A/B Testing معناه؟','A/B testing means?'],o:[['مقارنة نسختين لمعرفة الأفضل','Compare two versions to see which performs better'],['إعلان واحد فقط','Run one ad only'],['حذف حملة','Delete a campaign'],['ترجمة الإعلان','Translate an ad']]}],
data:[
{q:['ناتج len([1,2,3]) في Python؟','len([1,2,3]) in Python?'],o:['3','2','4','Error']},
{q:['جملة SQL لتصفية الصفوف؟','SQL clause that filters rows?'],o:['WHERE','SELECT','ORDER BY','FROM']},
{q:['مكتبة DataFrames؟','Library for DataFrames?'],o:['Pandas','Flask','React','Docker']},
{q:['متوسط [2,4,6]؟','Mean of [2,4,6]?'],o:['4','5','6','3']},
{q:['التعلم الموجّه يحتاج؟','Supervised learning needs?'],o:[['بيانات معنونة','Labeled data'],['لا بيانات','No data'],['صور فقط','Only images'],['كارت شاشة فقط','Only a GPU']]}],
biz:[
{q:['تحليل SWOT يقيس؟','SWOT analysis covers?'],o:[['قوة وضعف وفرص وتهديدات','Strengths, weaknesses, opportunities, threats'],['الأسعار فقط','Prices only'],['الرواتب','Salaries'],['المخازن','Warehouses']]},
{q:['الميزانية تُستخدم لـ؟','A budget is used to?'],o:[['تخطيط الإيرادات والمصروفات','Plan income and expenses'],['تصميم الشعار','Design a logo'],['كتابة العقود فقط','Only write contracts'],['إعلانات فقط','Only ads']]},
{q:['KPI هو؟','A KPI is?'],o:[['مؤشر أداء رئيسي','Key performance indicator'],['نوع عقد','A contract type'],['قسم محاسبة','An accounting department'],['برنامج تصميم','A design tool']]},
{q:['الربح يساوي؟','Profit equals?'],o:[['الإيرادات - التكاليف','Revenue - costs'],['الإيرادات + التكاليف','Revenue + costs'],['التكاليف فقط','Costs only'],['الإيرادات × 2','Revenue × 2']]},
{q:['أول خطوة لبدء مشروع؟','First step to start a business?'],o:[['دراسة السوق والفكرة','Research the market and idea'],['شراء مكتب كبير','Rent a large office'],['توظيف 50 شخص','Hire 50 people'],['طباعة كروت','Print business cards']]}]};

XB.english=[
{q:'She ___ to work every day.',o:['goes','go','going','gone']},
{q:'I have lived here ___ 2020.',o:['since','for','from','at']},
{q:'Choose the correct sentence.',o:['He doesn\'t like coffee','He don\'t like coffee','He not like coffee','He doesn\'t likes coffee']},
{q:'Closest meaning of "reliable":',o:['dependable','careless','slow','expensive']},
{q:'Please ___ me know when the report is ready.',o:['let','make','do','take']},
{q:'If I ___ more time, I would learn Python.',o:['had','have','will have','having']},
{q:'The meeting was ___ because of the storm.',o:['called off','called on','called up','called in']},
{q:'Which email opening is the most professional?',o:['Dear Mr. Ahmed,','Hey dude, wassup','Yo!','Hello my friend']}];
const EXT=Object.keys(XB);let EXP=null;
const exDate=()=>{const iso=(EXP&&EXP.date)||new Date().toISOString().slice(0,10);try{return new Date(iso+'T12:00:00Z').toLocaleDateString(L?'en-GB':'ar-EG',{day:'numeric',month:'long',timeZone:'UTC'})}catch(e){return iso}};
const exPlan=k=>{const p=EXP&&EXP.tracks&&EXP.tracks.find(x=>x.t===k);return p||{n:10,setNo:1}};
let ex={ph:'pick',level:'medium',topic:'',err:''};
const norm=qs=>qs.map(q=>({q:q.q,e:q.e,o:q.a!=null?q.o.map((x,i)=>({x,c:i===q.a})):shuf(q.o.map((x,i)=>({x,c:i===0})))}));
function exStart(qs,topic,setId){clearInterval(ex.tm);ex={ph:'run',topic,setId:setId||null,qids:setId?qs.map((_,i)=>setId+':'+i):null,i:0,left:600,ans:[],level:ex.level,qs};ex.tm=setInterval(()=>{ex.left--;const e=document.getElementById('tm');if(e)e.textContent=Math.floor(ex.left/60)+':'+String(ex.left%60).padStart(2,'0');if(ex.left<=0)exFin()},1000);R()}
async function exBuiltin(k){const lbl=k==='english'?'English':T(TRC[k]);ex.ph='load';R();try{const j=await api('exam/today?t='+k);exStart(norm(j.qs),lbl,j.setId)}catch(e){exStart(norm(XB[k]),lbl)}}
async function exAI(){const t=document.getElementById('xt').value.trim();if(t.length<2)return;ex.err='';ex.topic=t;ex.ph='load';R();try{const j=await api('ai/exam','POST',{topic:t,level:ex.level});const qs=norm(j.questions);if(!qs.length)throw new Error('aifail');exStart(qs,t)}catch(e){ex={ph:'pick',level:ex.level,topic:t,err:errT(e)};R()}}
function exAns(k){const q=ex.qs[ex.i];ex.ans[ex.i]=k;document.querySelectorAll('.opt').forEach((b,j)=>{b.disabled=true;if(q.o[j].c)b.classList.add('ok');else if(j===k)b.classList.add('no')});setTimeout(()=>{ex.i++;ex.i>=ex.qs.length?exFin():R()},700)}
async function exFin(){clearInterval(ex.tm);ex.ph='done';const n=ex.qs.filter((q,i)=>ex.ans[i]!=null&&q.o[ex.ans[i]].c).length;ex.n=n;ex.pc=Math.round(n/ex.qs.length*100);R();if(ex.pc>=80)boom();try{await api('result','POST',{kind:'exam',data:{topic:ex.topic,score:n,total:ex.qs.length,setId:ex.setId,qids:ex.qids}});await load()}catch(e){}}
function exReset(){clearInterval(ex.tm);ex={ph:'pick',level:ex.level,topic:'',err:''};R()}
function setLv(l){const el=document.getElementById('xt');ex.topic=el?el.value:'';ex.level=l;R()}
let tu={mode:null,msgs:[],busy:false,err:''},iv={role:null,msgs:[],busy:false,n:0,done:false,err:''};
const apiMsgs=m=>m.map(x=>({role:x.role,content:x.content}));
async function tuStart(mode){tu={mode,msgs:[{role:'user',content:'Hello! Please start.',hide:1}],busy:true,err:''};R();await tuGo()}
async function tuGo(){try{const j=await api('ai','POST',{mode:tu.mode,messages:apiMsgs(tu.msgs)});const at=(j.text||'').trim();if(!at)throw new Error('aifail');tu.msgs.push({role:'assistant',content:at})}catch(e){tu.err=errT(e)}tu.busy=false;R()}
async function tuSend(){const el=document.getElementById('ta'),t=el.value.trim();if(!t||tu.busy)return;tu.msgs.push({role:'user',content:t});tu.busy=true;tu.err='';R();await tuGo()}
async function ivStart(role){if(!role.trim())return;iv={role:role.trim().slice(0,60),msgs:[{role:'user',content:'Hello, I am ready for the interview. Please begin.',hide:1}],busy:true,n:0,done:false,err:''};R();await ivGo()}
async function ivGo(){try{const j=await api('ai','POST',{mode:'interview',role:iv.role,messages:apiMsgs(iv.msgs)});const it=(j.text||'').trim();if(!it)throw new Error('aifail');iv.msgs.push({role:'assistant',content:it});const m=/SCORE:\s*(\d{1,3})\s*\/\s*100/.exec(it);if(iv.final){iv.done=true;iv.score=m?Math.min(100,+m[1]):null;if(iv.score!=null){try{await api('result','POST',{kind:'interview',data:{role:iv.role,score:iv.score}});await load()}catch(e){}if(iv.score>=70)boom()}}}catch(e){iv.err=errT(e);iv.final=false}iv.busy=false;R()}
async function ivSend(fin){const el=document.getElementById('ta'),t=el?el.value.trim():'';if(iv.busy||(!fin&&!t))return;if(t)iv.n++;const last=!!fin||iv.n>=6;iv.err='';
 if(t)iv.msgs.push({role:'user',content:t+(last?'\n\n[Note from the system: this was the last question. Give the final report now.]':''),show:t});
 else iv.msgs.push({role:'user',content:'Please end the interview and give the final report now.',hide:1});
 iv.final=last;iv.busy=true;R();await ivGo()}
async function enr(id){if(!ME){location.href='auth.html?next=courses.html';return}try{await api('enroll','POST',{id});await load();R()}catch(e){toast(errT(e))}}
const chat=(msgs,busy)=>`<div class="chat">${msgs.filter(m=>!m.hide).map(m=>`<div class="msg ${m.role==='assistant'?'ai':'me'}">${m.role==='assistant'?'<span class="av">AI</span>':''}<div dir="auto">${md(m.show!==undefined?m.show:m.content)}</div></div>`).join('')}${busy?`<div class="msg ai"><span class="av">AI</span><div class="dots2"><i></i><i></i><i></i></div></div>`:''}</div>`;
const inputBox=fn=>`<div class="row"><textarea id="ta" rows="3" placeholder="${T(U.typeans)}" onkeydown="if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){${fn}}"></textarea><button class="pri" onclick="${fn}">${T(U.send)}</button></div>`;
const courseCard=(c,why)=>{const on=ENR.includes(c.id);return `<div class="card"><div class="ban sm">${mhIllustration(c.t,'courses')}</div><div class="row"><span class="badge">${esc(c.p)}</span><span class="badge ${c.f?'free':'paid'}">${c.f?T(U.free):num(c.pc)+' '+T(U.egp)}</span><span class="badge">${T(U['lv_'+c.lv])}</span><span class="badge">${c.l==='en'?'EN':'AR'}</span></div><h3>${esc(T(c.n))}</h3><div class="mut">${T(TR[c.t]||TRC[c.t])}${c.h?' • '+num(c.h)+' '+T(U.hrs):''}${c.note?' • '+esc(c.note):''}</div>${why?`<div class="mut"><b>${why}</b></div>`:''}<div class="row mt">${c.u?`<a class="btn" href="${esc(c.u)}" target="_blank" rel="noopener">${T(U.openc)} ↗</a>`:''}<button class="${on?'':'pri'}" onclick="enr(${c.id})">${T(U[on?'enrolled':'enroll'])}</button>${c.ai?`<a class="btn" href="tutor.html?c=${c.id}">${T(U.startai)}</a>`:''}</div></div>`};

// ===== internships, applications, admin, assistant, legal =====
let APPS=[],ad={tab:'opp',apps:null,chs:null,week:'',leaders:null,users:[]};st.q=P==='internships'?(new URLSearchParams(location.search).get('q')||'').slice(0,100):'';st.open='all';
{const _t=new URLSearchParams(location.search).get('t');if(_t&&TR[_t])st.track=_t}
const trkLbl=o=>{const k=TR[o.t]||TRC[o.t];return k?T(k):''},TODAY=()=>new Date().toISOString().slice(0,10),stOf=o=>o.state||((o.open!==0&&(!!o.rolling||(!!o.dl&&o.dl>=TODAY())))?'open':'follow'),isOpen=o=>['open','upcoming'].includes(stOf(o)),dlTxt=o=>{const st=stOf(o);return o.when?T(o.when):st==='follow'?T(U.kv_nv):st==='sim'?T(U.kv_sim):T(U['st_'+st])},orgN=o=>o.org?T(o.org):cname(o.cid);
const cmpo=id=>CAT.companies.find(c=>c.id===id),cname=id=>{const c=cmpo(id);return c?T(c.n):''};
const jid=id=>"'"+String(id).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";
const myApp=id=>APPS.find(a=>String(a.oid)===String(id)),ST=['applied','review','interview','accepted'];
const stBadge=s=>`<span class="badge ${s==='accepted'?'free':s==='rejected'?'paid':'wait'}">${T(U['s_'+s])}</span>`;
const stp=s=>{const i=ST.indexOf(s);return `<div class="stp ${s==='rejected'?'x':''}">${ST.map((x,k)=>`<b class="${s==='rejected'?(k===0?'d':''):(k<=i?'d':'')}"></b>`).join('')}</div>`};
const oppCard=o=>{const a=myApp(o.id),st=stOf(o),op=isOpen(o),c=cmpo(o.cid),L2=o.loc?T(o.loc):(c&&c.ci?T(c.ci):''),cc={open:'free',upcoming:'lb'}[st]||'';return `<div class="card ${op?'':'closed'}"><div class="ban sm">${mhIllustration(o.t,'internships')}</div><div class="row">${trkLbl(o)?`<span class="badge">${esc(trkLbl(o))}</span>`:''}<span class="badge ${cc}">${T(U['st_'+st])}</span></div><h3>${esc(T(o.title))}</h3><div class="mut">${esc(orgN(o))}${L2?' • '+esc(L2):''}</div>${o.note?`<div class="mut" style="font-size:.82rem;margin-top:4px">${esc(T(o.note))}</div>`:''}<div class="kv"><span><i class="kvk">${T(U.kv_dur)}</i> ${esc(T(o.dur))}</span><span><i class="kvk">${T(U.kv_pay)}</i> ${esc(T(o.paid||o.pay))}</span><span><i class="kvk">${T(U.kv_dl)}</i> ${esc(dlTxt(o))}</span></div><div class="row mt"><button onclick="opModal(${jid(o.id)})">${T(U.details)}</button>${a?stBadge(a.status):(st==='open'?`<button class="pri" onclick="apply(${jid(o.id)})">${T(U.apply)}</button>`:`<a class="btn" href="${esc(o.u)}" target="_blank" rel="noopener">${T(U.official)}</a>`)}</div></div>`};
const appCard=a=>{const o=CAT.opps.find(x=>x.id===a.oid);if(!o)return '';return `<div class="card"><div class="row" style="justify-content:space-between"><b>${esc(T(o.title))}</b>${stBadge(a.status)}</div><div class="mut">${esc(cname(o.cid))} • ${date(a.created)}</div>${stp(a.status)}</div>`};
async function apply(id){if(!ME){location.href='auth.html?next=internships.html';return}try{await api('apply','POST',{id});await load();toast(T(U.applied_ok));const m=document.querySelector('.modal');if(m)m.remove();R()}catch(e){toast(errT(e))}}
function opModal(id){const o=CAT.opps.find(x=>x.id===id);if(!o)return;const c=cmpo(o.cid),a=myApp(id),op=isOpen(o),m=document.createElement('div');m.className='modal';m.onclick=e=>{if(e.target===m)m.remove()};
 m.innerHTML=`<div class="card"><div class="row">${trkLbl(o)?`<span class="badge">${esc(trkLbl(o))}</span>`:''}<span class="badge ${{open:'free',upcoming:'lb'}[stOf(o)]||''}">${T(U['st_'+stOf(o)])}</span></div><h2>${esc(T(o.title))}</h2><div class="mut">${esc(orgN(o))}${o.loc?' • '+esc(T(o.loc)):(c&&c.ci?' • '+esc(T(c.ci)):'')}</div><div class="kv"><span><i class="kvk">${T(U.kv_dur)}</i> ${esc(T(o.dur))}</span><span><i class="kvk">${T(U.kv_pay)}</i> ${esc(T(o.paid||o.pay))}</span><span><i class="kvk">${T(U.kv_dl)}</i> ${esc(dlTxt(o))}</span></div>${o.desc?`<p>${esc(T(o.desc))}</p>`:''}${o.req?`<div><b>${T(U.reqs)}</b><div class="mut">${esc(T(o.req))}</div></div>`:''}<div class="row">${a?stBadge(a.status):`<button class="pri" ${op?'':'disabled'} onclick="apply(${jid(id)})">${T(U.apply)}</button>`}${(o.u||(c&&c.u))?`<a class="btn" href="${esc(o.u||c.u)}" target="_blank" rel="noopener">${T(U.official)} ↗</a>`:''}<button onclick="this.closest('.modal').remove()">${T(U.close)}</button></div></div>`;document.body.appendChild(m)}
const avg=(k,f)=>{const a=HIST.filter(r=>r.kind===k);return a.length?Math.round(a.reduce((s,r)=>s+f(r.data),0)/a.length):0};
const acStats=()=>`<div class="g stats" style="margin:16px 0">${[[APPS.length,U.st_apps,''],[avg('exam',d=>d.score/d.total*100),U.st_ex,'%'],[avg('interview',d=>d.score),U.st_iv,'/100'],[ENR.length,U.st_cr,'']].map(x=>`<div class="card stat"><b class="big">${num(x[0])}${x[2]}</b><div class="mut">${T(x[1])}</div></div>`).join('')}</div>`;
async function chPw(ev){ev.preventDefault();const f=new FormData(ev.target);try{await api('password','POST',{password:f.get('o'),newPassword:f.get('n')});toast(T(U.saved));ev.target.reset()}catch(e){toast(errT(e))}}
// admin
const FL={n:['الاسم','Name'],t:['التخصص','Track'],ci:['المدينة','City'],u:['الرابط','URL'],a:['نبذة','About'],r:['الأدوار','Roles'],p:['الجهة','Provider'],f:['مجاني؟','Free?'],pc:['السعر (ج.م)','Price (EGP)'],l:['اللغة','Language'],lv:['المستوى','Level'],h:['الساعات','Hours'],note:['ملحوظة','Note'],ai:['وضع مدرس AI','AI tutor mode'],title:['العنوان','Title'],cid:['الشركة','Company'],dur:['المدة','Duration'],pay:['المكافأة','Stipend'],dl:['آخر موعد','Deadline'],open:['مفتوحة؟','Open?'],req:['الشروط','Requirements'],desc:['الوصف','Description']};
const FS={company:['n','t','ci','u','a','r'],course:['n','p','t','u','f','pc','l','lv','h','note','ai'],opp:['title','cid','t','dur','pay','dl','open','req','desc']};
const FT={a:'ta',r:'ta',req:'ta',desc:'ta',dl:'date',pc:'number',h:'number'},SEL={l:['ar','en'],lv:['b','i','a'],ai:['','speak','biz','itiv','tech','explain','career']};
const opts=(arr,v,lab)=>arr.map(x=>`<option value="${esc(x)}" ${String(v)===String(x)?'selected':''}>${esc(lab(x))}</option>`).join('');
function fld(k,v){const val=Array.isArray(v)?v.join(' | '):(v??'');let i;
 if(k==='t')i=`<select name="t">${opts(Object.keys(TRC),v,x=>T(TRC[x]))}</select>`;
 else if(k==='cid')i=`<select name="cid">${opts(CAT.companies.map(c=>c.id),v,x=>cname(x))}</select>`;
 else if(k==='f'||k==='open')i=`<select name="${k}">${opts([1,0],v===undefined?1:v,x=>T(U[x?'yes':'no']))}</select>`;
 else if(SEL[k])i=`<select name="${k}">${opts(SEL[k],v??SEL[k][k==='l'?1:0],x=>x||'—')}</select>`;
 else if(FT[k]==='ta')i=`<textarea name="${k}" rows="3">${esc(val)}</textarea>`;
 else i=`<input name="${k}" type="${FT[k]||'text'}" value="${esc(val)}">`;
 return `<label>${T(FL[k])}${i}</label>`}
function adEdit(type,id){const it=id?({company:CAT.companies,course:CAT.courses,opp:CAT.opps}[type]).find(x=>x.id===id):{};const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="card"><h2>${T(U[id?'edit':'add'])}</h2><form class="f" onsubmit="adSave(event,'${type}',${id||0})">${FS[type].map(k=>fld(k,it[k])).join('')}<div class="demo">${T(U.bi_hint)}</div><div class="row"><button class="pri" type="submit">${T(U.save)}</button><button type="button" onclick="this.closest('.modal').remove()">${T(U.close)}</button></div></form></div>`;document.body.appendChild(m)}
async function adSave(ev,type,id){ev.preventDefault();const f=new FormData(ev.target),d={},plain=['u','dl','t','cid','l','lv','ai','f','open','pc','h'];FS[type].forEach(k=>{let v=f.get(k)||'';if(!plain.includes(k)&&v.includes(' | '))v=v.split(' | ').map(s=>s.trim());d[k]=v});
 try{await api('admin/save','POST',{type,id,data:d});ev.target.closest('.modal').remove();await load();R();toast(T(U.saved))}catch(e){toast(T(U.adm_err))}}
async function adDel(type,id){if(!confirm(T(U.sure)))return;try{await api('admin/delete','POST',{type,id});await load();R()}catch(e){toast(errT(e))}}
async function adLeaders(){try{const j=await api('admin/leaders');ad.leaders=j.rows;ad.users=j.users}catch(e){ad.leaders=[];ad.users=[]}R()}
async function adLeadSave(){const t=document.getElementById('ldt').value,uid=+document.getElementById('ldu').value;
 try{await api('admin/leader','POST',{track:t,uid});await adLeaders();toast(T(U.saved))}catch(e){toast(T(U.adm_err))}}
async function adLeadDel(track){if(!confirm(T(U.sure)))return;try{await api('admin/leader/delete','POST',{track});await adLeaders()}catch(e){toast(errT(e))}}
async function adChs(){try{const j=await api('admin/challenges');ad.chs=j.rows;ad.week=j.week}catch(e){ad.chs=[]}R()}
async function adChSave(){const g=id=>document.getElementById(id);
 const w=g('chw').value.trim(),t=g('cht').value,ti=g('chtitle').value.trim(),bo=g('chbody').value.trim();
 if(!/^\d{4}-W\d{2}$/.test(w)||ti.length<4||bo.length<10){toast(T(U.adm_err));return}
 try{await api('admin/challenge','POST',{week:w,track:t,title:ti,body:bo});await adChs();toast(T(U.saved))}catch(e){toast(T(U.adm_err))}}
async function adChDel(id){if(!confirm(T(U.sure)))return;try{await api('admin/challenge/delete','POST',{id});await adChs()}catch(e){toast(errT(e))}}
async function adApps(){try{ad.apps=(await api('admin/apps')).apps}catch(e){ad.apps=[]}R()}
async function adStatus(uid,oid,status){try{await api('admin/status','POST',{uid,oid,status});toast(T(U.saved))}catch(e){toast(errT(e))}}
function adHtml(){const tabs=[['opp',U.int],['company',U.cmp],['course',U.crs],['apps',U.apps],['ch',U.chl],['lead',U.leaders]];
 const bar=`<div class="row f">${tabs.map(x=>`<button class="chip ${ad.tab===x[0]?'on':''}" onclick="ad.tab='${x[0]}';R()">${T(x[1])}</button>`).join('')}</div>`;
 if(ad.tab==='apps'){if(ad.apps===null){adApps();return bar+`<div class="mut">…</div>`}
  return bar+`<div class="tbl"><table><tr><th>${T(U.user)}</th><th>${T(U.int)}</th><th>${T(U.status)}</th></tr>${ad.apps.map(a=>{const o=CAT.opps.find(x=>x.id===a.oid);return `<tr><td>${esc(a.name)}<br><span class="mut">${esc(a.email)}</span></td><td>${o?esc(T(o.title)):'#'+a.oid}</td><td><select onchange="adStatus(${a.uid},${a.oid},this.value)">${opts(['applied','review','interview','accepted','rejected'],a.status,x=>T(U['s_'+x]))}</select></td></tr>`}).join('')||`<tr><td colspan="3" class="mut">${T(U.none2)}</td></tr>`}</table></div>`}
 if(ad.tab==='lead'){if(ad.leaders===null){adLeaders();return bar+`<div class="mut">…</div>`}
  const uo=ad.users.map(x=>`<option value="${x.id}">${esc(x.name)} — ${esc(x.email)}</option>`).join('');
  return bar+`<div class="card" style="margin:14px 0"><b>${T(U.lead)}</b><p class="mut" style="margin:6px 0">${T(U.lead_hint)}</p>
   <div class="row"><select id="ldt">${Object.keys(TRC).map(k=>`<option value="${k}">${T(TRC[k])}</option>`).join('')}</select><select id="ldu" style="max-width:320px">${uo}</select></div>
   <div class="row" style="margin-top:8px"><button class="pri" onclick="adLeadSave()">${T(U.lead_save)}</button></div></div>
   <div class="tbl"><table><tr><th>${T(U.ch_track)}</th><th>${T(U.lead_cur)}</th><th></th></tr>${ad.leaders.map(l=>`<tr><td>${T(TRC[l.track]||[l.track,l.track])}</td><td>${esc(l.name)}<br><span class="mut">${esc(l.email)}</span></td><td><button onclick="adLeadDel('${l.track}')">${T(U.del)}</button></td></tr>`).join('')||`<tr><td colspan="3" class="mut">${T(U.lead_none)}</td></tr>`}</table></div>`}
 if(ad.tab==='ch'){if(ad.chs===null){adChs();return bar+`<div class="mut">…</div>`}
  const wk=ad.week||'';
  return bar+`<div class="card" style="margin:14px 0"><b>${T(U.ch_new)}</b><p class="mut" style="margin:6px 0">${T(U.ch_week_hint)}</p>
   <div class="row"><input id="chw" value="${esc(wk)}" maxlength="8" style="max-width:140px"><select id="cht">${Object.keys(TRC).map(k=>`<option value="${k}">${T(TRC[k])}</option>`).join('')}</select></div>
   <input id="chtitle" maxlength="120" placeholder="${T(U.ch_title_ph)}" style="margin-top:8px">
   <textarea id="chbody" rows="4" maxlength="2000" placeholder="${T(U.ch_body_ph)}" style="margin-top:8px"></textarea>
   <div class="row" style="margin-top:8px"><button class="pri" onclick="adChSave()">${T(U.ch_save)}</button><a class="btn" href="challenge.html" target="_blank">${T(U.ch_open)}</a></div></div>
   <div class="tbl"><table><tr><th>${T(U.ch_week)}</th><th>${T(U.ch_track)}</th><th>${T(U.ch_title)}</th><th>${T(U.ch_subs)}</th><th></th></tr>${ad.chs.map(c=>`<tr><td>${esc(c.week)}</td><td>${T(TRC[c.track]||[c.track,c.track])}</td><td>${esc(c.title)}</td><td>${num(c.subs)} / ${num(c.votes)}</td><td><button onclick="adChDel(${c.id})">${T(U.del)}</button></td></tr>`).join('')||`<tr><td colspan="5" class="mut">${T(U.none2)}</td></tr>`}</table></div>`}
 const list={company:CAT.companies,course:CAT.courses,opp:CAT.opps}[ad.tab];
 return bar+`<div class="row" style="margin-bottom:12px"><button class="pri" onclick="adEdit('${ad.tab}',0)">+ ${T(U.add)}</button></div><div class="tbl"><table>${list.map(x=>`<tr><td>${esc(T(x.n||x.title))}${ad.tab==='opp'?`<br><span class="mut">${esc(cname(x.cid))} • ${date(x.dl)}</span>`:''}</td><td><span class="badge">${esc(T(TRC[x.t]))}</span></td><td><button onclick="adEdit('${ad.tab}',${x.id})">${T(U.edit)}</button> <button onclick="adDel('${ad.tab}',${x.id})">${T(U.del)}</button></td></tr>`).join('')}</table></div>`}
// legal
const LG=[['سياسة الخصوصية','Privacy policy',['بنجمع اسمك وإيميلك وكلمة سرك (متشفرة، مش بنقدر نقراها) ونتايجك وطلبات التقديم وتسجيلات الكورسات، عشان الموقع يشتغل.','نستخدم كوكي جلسة واحد بس لتسجيل دخولك.','لما بتستخدم المساعد أو المدرس أو الانترفيو أو الامتحانات المولّدة، نص كلامك بيتبعت لمزود الذكاء الاصطناعي (Anthropic أو Google) عشان يرد عليك. متكتبش بيانات حساسة.','مش بنبيع بياناتك. تقدر تطلب حذف حسابك وبياناتك من إدارة الموقع في أي وقت.'],['We collect your name, email, password (hashed, we cannot read it), results, applications and course enrollments so the site can work.','We use a single session cookie to keep you logged in.','When you use the assistant, tutor, interview or generated exams, your text is sent to the AI provider (Anthropic or Google) to produce a reply. Do not enter sensitive data.','We do not sell your data. You can ask the site administrators to delete your account and data at any time.']],['شروط الاستخدام','Terms of use',['مِهارة منصة إرشادية: الفرص والشركات والكورسات المعروضة قد تتغير، ولا نضمن قبولك في أي تدريب.','الترشيحات وأسئلة الامتحانات وردود الذكاء الاصطناعي ممكن تغلط، فراجع المعلومات المهمة بنفسك.','نتايج الامتحانات والانترفيو للتدريب الشخصي فقط، وهي مش شهادات معتمدة.','إنت مسؤول عن حسابك وكلمة سرك، ومينفعش تستخدم الموقع بشكل يضر بالآخرين أو بالمنصة.'],['Mehara is a guidance platform: listings, companies and courses may change, and we do not guarantee acceptance to any internship.','Recommendations, exam questions and AI replies can be wrong, so verify important information yourself.','Exam and interview results are for personal practice only and are not certificates.','You are responsible for your account and password, and must not misuse the site or harm others.']]];
// Voice navigation only runs after the user presses its button. No raw audio is stored here.
const MH_VOICE={rec:null,timer:0,state:'idle',said:'',status:null,logout:false,turns:[],gen:0,audio:null,again:0};
const voiceMic=()=>`<button class="ic mh-voice-trigger" id="mh-voice-button" type="button" aria-controls="mh-voice" aria-expanded="false" aria-label="${T(['أوامر الموقع بالصوت','Voice navigation'])}" onclick="mhVoiceOpen()">${navI('mic')}</button>`;
const voicePanel=()=>`<section id="mh-voice" class="mh-voice" aria-labelledby="mh-voice-title" hidden><div class="mh-voice-head"><span>${navI('mic')}</span><h2 id="mh-voice-title">${T(['أوامر الموقع بالصوت','Voice navigation'])}</h2><button class="ic" type="button" aria-label="${T(['اقفل','Close'])}" onclick="mhVoiceClose(true)">${navI('close')}</button></div><p class="mh-voice-tip">${T(['اتكلم عادي: «دخلي على الحساب بتاعي»، «وريني كورسات البرمجة»، أو «إيه الفرص المتاحة ليا؟»','Speak naturally: «دخلي على الحساب بتاعي», «وريني كورسات البرمجة», or «إيه الفرص المتاحة ليا؟»'])}</p><div class="mh-voice-feedback" role="status" aria-live="polite"><p id="mh-voice-status"></p><p id="mh-voice-said" dir="auto" hidden></p></div><div class="mh-voice-actions"><button class="mh-voice-retry" type="button" onclick="mhVoiceRun()">${T(['اسمعني تاني','Listen again'])}</button><button class="mh-voice-stop" type="button" onclick="mhVoiceStop()" hidden>${T(['وقف المايك','Stop microphone'])}</button><button class="mh-voice-hush" type="button" onclick="mhVoiceHush()" hidden>${T(['اسكت','Stop voice'])}</button><button class="mh-voice-confirm" type="button" onclick="mhVoiceLogout()" hidden>${T(['أيوه، سجّل خروجي','Yes, log me out'])}</button><a class="mh-voice-community btn" href="community.html" hidden>${T(['افتح المجتمع','Open community'])}</a></div><p class="mh-voice-privacy">${T(['المتصفح ممكن يعالج الصوت على الإنترنت.','Your browser may process audio online.'])}</p></section>`;
const voiceMessage=(ar,en)=>[ar,en];
const voiceNorm=s=>s.normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
const VOICE_DEST=[['index',['الرئيسية','الصفحة الرئيسية','البيت','home']],['courses',['الكورسات','كورسات','الدورات','دورات','courses']],['internships',['الفرص','فرص التدريب','التدريب','التدريبات','فرص','internships']],['community',['المجتمع','مجتمعي','community']],['account',['حسابي','صفحتي','البروفايل','الملف الشخصي','الأكونت','الملف','profile','account']],['journey',['رحلتي','الرحلة','journey']],['companies',['الشركات','companies']],['advisor',['ساعدني أختار','المستشار','advisor']],['exam',['الاختبارات','الامتحانات','exams']],['interview',['الانترفيو','المقابلات','interview']],['tutor',['المدرس','مدرس الذكاء الاصطناعي','tutor']],['leaderboard',['المتصدرون','المتصدرين','leaderboard']],['challenge',['التحدي','التحدي الأسبوعي','challenge']]];
function voiceParse(s){
 const raw=s.trim().slice(0,220),norm=voiceNorm(raw);
 if(/^(سجل خروجي|سجل خروج|تسجيل خروج|خروج من الحساب|اعمل تسجيل خروج|log out|logout)$/.test(norm))return {type:'logout'};
 if(/^(ارجع|ارجع ورا|رجوع|الصفحه السابقه|ارجع للصفحه السابقه|ارجع للصفحه اللي فاتت|go back|back)$/.test(norm))return {type:'back'};
 const target=norm.replace(/^(افتح|روح علي|روح ل|روح|وديني علي|وديني ل|وديني|اعرض|وريني|خش علي|خش|ادخل علي|ادخل|open|go to) /,'').replace(/^(صفحه|قسم) /,'');
 if(/^(الاشعارات|اشعارات|التنبيهات|تنبيهات|notifications)$/.test(target))return {type:'notifs'};
 const search=raw.match(/^(?:دو[ّر]*ر?\s+(?:علي|على)|[اأ]بحث\s+(?:عن|على)|فت[ّ]?ش\s+(?:عن|على)|search\s+(?:for\s+)?)(.+)$/iu);
 if(search){const q=search[1].trim().replace(/^(?:فرص(?:ة)? تدريب(?: في)?|تدريب(?: في)?)\s+/u,'').slice(0,100);if(voiceNorm(q))return {type:'search',q};}
 const found=VOICE_DEST.find(([,aliases])=>aliases.some(a=>voiceNorm(a)===target));
 return found?{type:'nav',id:found[0]}:{type:'unknown'};
}
function mhVoicePaint(){
 const p=document.getElementById('mh-voice');if(!p)return;
 const m=MH_VOICE,status=p.querySelector('#mh-voice-status'),said=p.querySelector('#mh-voice-said');
 p.dataset.state=m.state;status.textContent=m.status?T(m.status):'';said.hidden=!m.said;said.textContent=m.said?T(['سمعت: ','Heard: '])+m.said:'';
 p.querySelector('.mh-voice-stop').hidden=!m.rec;{const hb=p.querySelector('.mh-voice-hush');if(hb)hb.hidden=m.state!=='speaking';}p.querySelector('.mh-voice-retry').hidden=!!m.rec||m.logout;
 p.querySelector('.mh-voice-confirm').hidden=!m.logout;p.querySelector('.mh-voice-community').hidden=m.state!=='notifs';
}
function mhVoiceShow(){document.getElementById('mh-voice').hidden=false;document.getElementById('mh-voice-button').setAttribute('aria-expanded','true');mhVoicePaint()}
function mhVoiceOpen(){if(!document.getElementById('mh-voice').hidden){mhVoiceClose(true);return;}navSet(false);if(AO)asToggle();MH_VOICE.again=0;MH_VOICE.turns=[];mhVoiceShow();mhVoiceRun()}
function mhVoiceStop(silent=false){
 const m=MH_VOICE,r=m.rec;clearTimeout(m.timer);m.rec=null;m.logout=false;
 if(r){r.onend=r.onresult=r.onerror=r.onstart=null;try{r.abort()}catch{}}
 mhVoiceHush(true);
 if(!silent){m.state='idle';m.status=voiceMessage('وقفت المايك.','Microphone stopped.');mhVoicePaint();}
}
function mhVoiceClose(focus=false){MH_VOICE.gen++;mhVoiceStop(true);const p=document.getElementById('mh-voice'),b=document.getElementById('mh-voice-button');if(p)p.hidden=true;if(b){b.setAttribute('aria-expanded','false');if(focus)b.focus();}}
function mhVoiceRun(){
 const m=MH_VOICE;mhVoiceStop(true);m.said='';m.logout=false;
 const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Rec){m.state='error';m.status=voiceMessage('المتصفح ده مش بيدعم الأوامر الصوتية. جرّب Chrome على أندرويد أو استخدم الأزرار العادية.','Voice commands are not supported here. Try Chrome on Android, or use the normal buttons.');mhVoicePaint();return;}
 asStopMic();asStopSpeech();
 try{
  const r=new Rec();m.rec=r;r.lang='ar-EG';r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
  m.state='starting';m.status=voiceMessage('في انتظار إذن المايك…','Waiting for microphone permission…');mhVoicePaint();
  r.onstart=()=>{if(m.rec!==r)return;m.state='listening';m.status=voiceMessage('بسمعك دلوقتي…','Listening…');mhVoicePaint();};
  r.onresult=e=>{if(m.rec!==r)return;const txt=e.results?.[e.resultIndex||0]?.[0]?.transcript||'';mhVoiceStop(true);m.said=txt.trim().slice(0,220);mhVoiceHandle(m.said);};
  r.onerror=e=>{if(m.rec!==r)return;mhVoiceStop(true);m.state='error';m.status=/not-allowed|service-not-allowed/.test(e.error)?voiceMessage('اسمح للمايك من إعدادات الموقع في المتصفح، وبعدين جرّب تاني.','Allow the microphone in your browser’s site settings and try again.'):e.error==='network'?voiceMessage('التعرّف على الصوت محتاج اتصال. اتأكد من الإنترنت وحاول تاني.','Speech recognition needs a connection. Check your internet and try again.'):e.error==='audio-capture'?voiceMessage('مش لاقي مايك شغّال.','No working microphone was found.'):voiceMessage('الصوت ماكانش واضح. جرّب تاني.','I didn’t catch that. Try again.');mhVoicePaint();};
  r.onend=()=>{if(m.rec!==r)return;mhVoiceStop(true);m.state='idle';m.status=voiceMessage('مسمعتش أمر واضح. جرّب تاني.','I didn’t hear a clear command. Try again.');mhVoicePaint();};
  r.start();m.timer=setTimeout(()=>{if(m.rec===r){mhVoiceStop(true);m.state='idle';m.status=voiceMessage('وقت الاستماع خلص. جرّب تاني.','Listening timed out. Try again.');mhVoicePaint();}},22000);
 }catch{mhVoiceStop(true);m.state='error';m.status=voiceMessage('المايك ماشتغلش. راجع إذن المايك وحاول تاني.','The microphone did not start. Check permissions and try again.');mhVoicePaint();}
}
function mhVoiceHush(silent){
 const m=MH_VOICE;
 if(m.audio){const a=m.audio;m.audio=null;try{a.onended=a.onerror=null;a.pause()}catch{}}
 try{if(SY)SY.cancel()}catch{}
 if(m.state==='speaking'){m.state='done';if(!silent)mhVoicePaint()}
}
function mhVoiceSpeak(text,onDone){
 const m=MH_VOICE,words=String(text||'').replace(/[*_#`>|]/g,'').replace(/\s+/g,' ').trim();
 let done=false,tm=0;
 const fin=()=>{if(done)return;done=true;clearTimeout(tm);if(m.state==='speaking'){m.state='done';mhVoicePaint()}if(onDone)onDone()};
 if(!words){fin();return}
 mhVoiceHush(true);m.state='speaking';mhVoicePaint();
 const ar=/[\u0600-\u06FF]/.test(words)||!L,vs=asVoiceList(),v=vs.find(x=>String(x.lang||'').toLowerCase().startsWith(ar?'ar':'en'));
 tm=setTimeout(fin,16000);
 const fromServer=()=>{
  const parts=[];let cur='';
  for(const w of words.split(' ')){if(!w)continue;const nx=cur?cur+' '+w:w;if(nx.length>170){if(cur)parts.push(cur);cur=w.slice(0,170)}else cur=nx}
  if(cur)parts.push(cur);
  const play=i=>{if(done)return;if(i>=parts.length)return fin();
   const a=new Audio('api/tts?lang='+(ar?'ar':'en')+'&text='+encodeURIComponent(parts[i]));m.audio=a;
   a.onended=()=>{if(m.audio===a)m.audio=null;play(i+1)};
   a.onerror=()=>{if(m.audio===a)m.audio=null;if(i===0)fin();else play(i+1)};
   try{const pr=a.play();if(pr&&pr.catch)pr.catch(()=>{if(i===0)fin()})}catch{if(i===0)fin()}
  };
  play(0);
 };
 if(v&&SY&&window.SpeechSynthesisUtterance){
  try{const u=new SpeechSynthesisUtterance(words);u.voice=v;u.lang=v.lang;
   u.onend=()=>{if(!done)fin()};u.onerror=()=>{if(!done)fromServer()};
   SY.speak(u);return}catch{}
 }
 fromServer();
}
function mhVoiceRemember(say){try{sessionStorage.setItem('mh_voice_last',JSON.stringify({said:MH_VOICE.said,status:MH_VOICE.status,say:say||'',at:Date.now()}));}catch{}}
async function mhVoiceHandle(text){
 const m=MH_VOICE;m.said=text;m.state='thinking';m.status=voiceMessage('بفهم اللي قلته…','Understanding what you said…');mhVoicePaint();
 const gen=++m.gen;let out=null;
 try{out=await api('voice','POST',{text,page:P,history:m.turns.slice(-6)})}catch(e){out=null}
 if(gen!==m.gen)return;
 if(out&&out.intent){
  m.turns.push({role:'user',content:text});
  if(out.say)m.turns.push({role:'assistant',content:out.say});
  m.turns=m.turns.slice(-8);
  mhVoiceAct(out);return;
 }
 const local=voiceParse(text);
 if(local.type==='nav'||local.type==='search'||local.type==='back'||local.type==='logout'||local.type==='notifs'){
  mhVoiceAct({intent:local.type==='back'?'back':(local.type==='notifs'?'notifs':local.type),page:local.id,q:local.q,say:''});return;
 }
 mhVoiceAct({intent:'clarify',say:['معلش مش متأكد إني فهمت. تحب أفتحلك صفحة، أدور على كورس أو تدريب، ولا أسألك حاجة في الموقع؟','Sorry, I am not sure I understood. Do you want me to open a page, search for a course or internship, or answer a question about the site?']});
}
function mhVoiceAct(c){
 const m=MH_VOICE;m.state='done';
 const speak=t=>{m.status=t;mhVoicePaint();mhVoiceSpeak(T(t))};
 const go=(url,t)=>{m.status=t;mhVoicePaint();mhVoiceRemember('');let moved=false;const mv=()=>{if(moved)return;moved=true;location.assign(url)};mhVoiceSpeak(T(t),mv);setTimeout(mv,3800)};
 if(c.intent==='nav'&&c.page){
  const item=nav.find(n=>n[0]===c.page),lab=item&&U[item[1]]?U[item[1]]:null;
  const t=c.say||voiceMessage('فتحت '+(lab?lab[0]:c.page)+'.','Opened '+(lab?lab[1]:c.page)+'.');
  if(P!==c.page)go(c.page+'.html',t);else speak(t);
 }
 else if(c.intent==='search'&&c.q){
  let q=c.q;if(c.scope!=='courses'){try{if(!CAT.opps.some(o=>(T(o.title)+' '+orgN(o)).toLowerCase().includes(q.toLowerCase())))q=''}catch{}}
  const t=c.say||voiceMessage('بدور على «'+(q||c.q)+'».','Searching for “'+(q||c.q)+'”.');
  if(c.scope==='courses')go('courses.html'+(c.track?'?t='+encodeURIComponent(c.track):''),t);
  else go('internships.html'+(c.q?'?'+new URLSearchParams({q:c.q}).toString():(c.track?'?t='+encodeURIComponent(c.track):'')),t);
 }
 else if(c.intent==='account'){
  const t=c.say||(ME?voiceMessage('فتحتلك حسابك.','Opened your account.'):voiceMessage('محتاج تسجل دخول الأول، فتحتلك صفحة الدخول.','You need to sign in first, so I opened the sign-in page.'));
  go(ME?'account.html':'auth.html?next=account.html',t);
 }
 else if(c.intent==='logout'){
  m.logout=!!ME;
  if(ME){m.status=voiceMessage('تأكيد تسجيل الخروج: اضغط الزر لو ده اللي تقصده.','Confirm logout by tapping the button.');mhVoicePaint();mhVoiceSpeak(T(['أكيد تحب أسجّل خروجك؟ اضغط زر التأكيد تحت.','Should I sign you out? Tap the confirm button below.']))}
  else{m.status=voiceMessage('إنت مش مسجّل دخول دلوقتي.','You are already logged out.');mhVoicePaint();mhVoiceSpeak(T(['إنت مش مسجّل دخول أصلاً.','You are already logged out.']))}
 }
 else if(c.intent==='notifs'){
  m.state='notifs';m.status=ME?voiceMessage(`${num(ME.unread||0)} ردود جديدة في المجتمع. افتح المجتمع عشان تشوفها.`,`${num(ME.unread||0)} new community replies. Open the community to see them.`):voiceMessage('سجّل دخول عشان تعرف لو فيه ردود جديدة.','Sign in to check for new replies.');
  mhVoicePaint();mhVoiceSpeak(T(m.status));
 }
 else if(c.intent==='back'){
  let previous;try{previous=new URL(document.referrer);}catch{}
  if(previous?.origin===location.origin&&history.length>1){m.status=voiceMessage('رجعت للصفحة اللي فاتت.','Went back to the previous page.');mhVoiceRemember(T(m.status));history.back();}
  else{m.status=voiceMessage('مفيش صفحة سابقة من مهارة أرجع لها.','There is no previous Mahara page to go back to.');mhVoicePaint();mhVoiceSpeak(T(m.status))}
 }
 else{
  const t=c.say||voiceMessage('قولي تاني بجملة تانية وأنا أنفذ.','Say it again another way and I will do it.');
  m.state='done';m.status=t;mhVoicePaint();
  if(c.intent==='clarify'&&m.again<1){m.again++;mhVoiceSpeak(T(t),()=>{if(!MH_VOICE.rec)mhVoiceRun()})}
  else mhVoiceSpeak(T(t));
 }
}
async function mhVoiceLogout(){
 const m=MH_VOICE;if(!m.logout||!ME)return;m.logout=false;m.status=voiceMessage('بسجّل خروجك…','Logging out…');mhVoicePaint();
 try{await api('logout','POST',{});ME=null;m.status=voiceMessage('تم تسجيل خروجك.','Logged out.');mhVoiceRemember(T(['تم تسجيل خروجك.','Logged out.']));location.assign('index.html');}catch{m.state='error';m.status=voiceMessage('تسجيل الخروج ما تمّش. حاول من حسابك.','Logout did not finish. Try from your account.');mhVoicePaint();}
}
function mhVoiceRestore(){try{const raw=sessionStorage.getItem('mh_voice_last');sessionStorage.removeItem('mh_voice_last');if(raw){const n=JSON.parse(raw);if(Date.now()-n.at<20000){MH_VOICE.state='done';MH_VOICE.said=n.said;MH_VOICE.status=n.status;mhVoiceShow();if(n.say)mhVoiceSpeak(n.say);}}}catch{}}
window.addEventListener('pageshow',e=>{if(e.persisted)mhVoiceRestore()});
window.addEventListener('pagehide',()=>mhVoiceStop(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&MH_VOICE.rec)mhVoiceClose();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('mh-voice')?.hidden===false){e.preventDefault();mhVoiceClose(true);}});

// Existing AI assistant: voice is optional, and recognized words stay in the draft until sent.
const SR=window.SpeechRecognition||window.webkitSpeechRecognition,SY=window.speechSynthesis,PG=['index','advisor','internships','companies','courses','community','exam','interview','tutor','account','legal'];
let AM=[],AO=false,AB=false,AV=S('mh_av')??1,AR=null,ASV=0,ASU=null,ASG='',ASM=null,ASD='',AST=0,ASMicTimer=0,ASVoicePending=null;
try{AM=JSON.parse(sessionStorage.getItem('mh_am'))||[];AO=sessionStorage.getItem('mh_ao')==='1'}catch(e){}
const asSave=()=>{try{sessionStorage.setItem('mh_am',JSON.stringify(AM.slice(-30)));sessionStorage.setItem('mh_ao',AO?'1':'0')}catch(e){}};
function asStatus(ar,en,mode='info'){if(Array.isArray(ar)){mode=en||'info';ASM=ar;}else ASM=[ar,en];ASD=mode;const e=document.getElementById('as-voice-status');if(e){e.hidden=false;e.textContent=T(ASM);e.dataset.mode=mode;}}
function asVoicePaint(){const g=id=>document.getElementById(id),mc=g('mc'),sp=g('sp'),st=g('as-voice-status');if(!mc||!sp||!st)return;
 mc.classList.toggle('on',!!AR);mc.setAttribute('aria-pressed',String(!!AR));mc.setAttribute('aria-label',T(ASL.on?(ASL.phase==='listening'?['وقف السماع','Stop listening']:['اتكلم دلوقتي','Speak now']):(AR?['وقف التسجيل','Stop listening']:['اتكلم بدل الكتابة','Speak instead of typing'])));mc.disabled=AB&&!ASL.on;
 sp.setAttribute('aria-label',T(AV?['اكتم الرد الصوتي','Mute spoken replies']:['شغّل الرد الصوتي','Enable spoken replies']));sp.setAttribute('aria-pressed',String(!AV));sp.title=sp.getAttribute('aria-label');sp.innerHTML=navI(AV?'speaker':'muted');
 st.hidden=!ASM;if(ASM){st.textContent=T(ASM);st.dataset.mode=ASD;}
}
function asSuggest(t){const el=document.getElementById('pi');if(!el)return;el.value=t;asSend()}
function asst(){let w=document.getElementById('as');if(!w){w=document.createElement('div');w.id='as';document.body.appendChild(w);w.innerHTML=`<button class="fab" id="as-launcher" onclick="asToggle()" aria-controls="pn">${navI('chat')}</button><div class="card pn" id="pn" role="region" aria-labelledby="pt"><div class="ph"><span id="pt"></span><span class="row"><button class="ic" id="vl" type="button" onclick="asLiveToggle()"></button><button class="ic" id="sp" type="button" onclick="asToggleMute()"></button><button class="ic" id="as-close" type="button" onclick="asToggle()">${navI('close')}</button></span></div><div class="pm" id="pm" aria-live="polite"></div><div class="as-chat-meta"><p id="as-voice-status" role="status" hidden></p><a class="btn as-go" id="as-go" hidden></a></div><div class="as-live" id="as-live" hidden><span class="as-live-dot" aria-hidden="true"></span><span class="as-live-state" id="as-live-state" role="status" aria-live="polite"></span><button class="as-live-end" id="as-live-end" type="button" onclick="asLiveStop()"></button></div><form class="pi" onsubmit="event.preventDefault();asSend()"><textarea id="pi" rows="2" maxlength="2000" dir="auto" oninput="asDraftEdit()" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();asSend()}"></textarea><button class="mic ic" id="mc" type="button" onclick="asMic()">${navI('mic')}</button><button class="pri ic" id="as-send" type="submit">${navI('send')}</button></form></div>`;}
 const g=id=>document.getElementById(id);g('pn').classList.toggle('open',AO);g('pt').textContent=T(U.as_t);g('pi').placeholder=T(U.as_ph);g('pi').setAttribute('aria-label',T(['سؤالك للمساعد','Your question for the assistant']));g('as-launcher').setAttribute('aria-label',T(['افتح المساعد الذكي','Open smart assistant']));g('as-launcher').setAttribute('aria-expanded',String(AO));g('as-close').setAttribute('aria-label',T(['اقفل المساعد','Close assistant']));g('as-send').setAttribute('aria-label',T(['ابعت السؤال','Send question']));g('as-send').disabled=AB;
 const go=g('as-go');go.hidden=!ASG;if(ASG){go.href=ASG+'.html';go.textContent=T(['افتح الصفحة المقترحة','Open the suggested page']);}const vle=g('as-live-end');if(vle)vle.textContent=T(['إنهاء','End']);const vlg=g('vl');if(vlg)vlg.innerHTML=navI('wave');asLivePaint();
 g('pm').innerHTML=(AM.length?'':`<div class="as-empty"><span class="as-empty-icon">${navI('chat')}</span><b>${T(['إزاي أقدر أساعدك؟','How can I help?'])}</b><p class="mut">${T(['اسألني عن الفرص أو الكورسات أو خطتك، أو ابدأ محادثة صوتية: هيسألك ويسمع ردك ويرد عليك بصوت من غير ما تدوس مايك.','Ask about openings, courses or your plan, or start a voice conversation: it asks, hears your answer and replies aloud, with no mic tap each turn.'])}</p><button type="button" class="as-voice-cta" onclick="asLiveStart()">${navI('wave')}<span>${T(['ابدأ محادثة صوتية','Start a voice conversation'])}</span></button><div class="as-sugg">${[['افتح صفحة الكورسات','Open the courses page'],['إيه الفرص المتاحة ليا؟','What openings fit me?'],['ساعدني أختار تخصصي','Help me choose a track']].map(s=>`<button type="button" onclick="asSuggest('${esc(T(s))}')">${T(s)}</button>`).join('')}</div></div>`)+AM.map(m=>`<div class="msg ${m.role==='assistant'?'ai':'me'}"><div dir="auto">${md(m.content)}</div></div>`).join('')+(AB?`<div class="msg ai"><div class="dots2"><i></i><i></i><i></i></div></div>`:'');if(AM.length)g('pm').scrollTop=g('pm').scrollHeight;asVoicePaint();}
function asStopSpeech(){clearTimeout(AST);AST=0;ASVoicePending=null;if(ASU){ASU.onstart=ASU.onend=ASU.onerror=null;ASU=null;}asTtsStop();if(SY)SY.cancel();if(ASD==='speaking'||ASD==='preparing'){ASM=null;ASD='';asVoicePaint();}}
function asStopMic(){clearTimeout(ASMicTimer);ASMicTimer=0;const r=AR;AR=null;if(r){r.onstart=r.onend=r.onerror=r.onresult=null;try{r.abort()}catch{}}asVoicePaint();}
function asToggle(){AO=!AO;if(!AO){asLiveStop(false);asStopMic();asStopSpeech();if(ASD==='listening'||ASD==='starting'){ASM=null;ASD='';}}asSave();asst();if(AO){mhVoiceClose();document.getElementById('pi')?.focus()}else document.getElementById('as-launcher')?.focus();}
function asToggleMute(){AV=AV?0:1;S('mh_av',AV);if(!AV&&ASL.on)asLiveStop(['الصوت اتكتم فالمحادثة الصوتية وقفت. شغّل الصوت وجرب تاني.','Replies were muted, so the voice conversation stopped. Unmute and try again.']);if(!AV){asStopSpeech();asStatus('الرد الصوتي مكتوم. النص لسه ظاهر.','Spoken replies muted. Text is still visible.');}else asStatus('الرد الصوتي شغّال لو فيه صوت مناسب على الجهاز.','Spoken replies are on when a matching device voice is available.');asVoicePaint();}
function asDraftEdit(){if(ASU||ASTTS||ASVoicePending)asStopSpeech();}
function asVoiceList(){try{return (SY&&SY.getVoices&&SY.getVoices())||[]}catch{return []}}
let ASWARM=0;
function asWarmVoices(){if(ASWARM)return;ASWARM=1;try{if(SY.resume)SY.resume();SY.speak(new SpeechSynthesisUtterance(' '));}catch{}}
function asVoicesWait(ms){
 asWarmVoices();
 return new Promise(res=>{const t0=Date.now();const tick=()=>{const v=asVoiceList();if(v.length||Date.now()-t0>=(ms||1800))return res(v);setTimeout(tick,180)};tick()})
}
function asPickVoice(lang){
 const vs=asVoiceList();if(!vs.length)return null;
 const l=String(lang||'ar-EG').toLowerCase(),p=l.slice(0,2);
 return vs.find(v=>String(v.lang||'').toLowerCase()===l)
  ||vs.find(v=>{const vl=String(v.lang||'').toLowerCase();return vl.startsWith(p+'-')||vl===p})
  ||(p==='ar'?null:vs.find(v=>String(v.lang||'').toLowerCase().startsWith('ar-')))
  ||vs.find(v=>v.localService)
  ||vs[0];
}
function asVoiceSelect(lang){return asPickVoice(lang)}
const AS_TTS=(t,lang)=>'api/tts?lang='+encodeURIComponent(String(lang||'ar').slice(0,2))+'&text='+encodeURIComponent(t);
let ASTTS=null;
function asTtsStop(){if(ASTTS){const a=ASTTS;ASTTS=null;try{a.onended=a.onerror=a.onplaying=null;a.pause()}catch{}}}
function asServerSpeak(text,lang,onEnd){
 const parts=[];let cur='';
 for(const w of String(text||'').split(/\s+/)){if(!w)continue;const nx=cur?cur+' '+w:w;if(nx.length>170){if(cur)parts.push(cur);cur=w.slice(0,170)}else cur=nx}
 if(cur)parts.push(cur);
 if(!parts.length)return Promise.resolve(false);
 return new Promise(res=>{
  let started=false;const ok=v=>{if(!started){started=true;res(v)}};
  const play=i=>{
   if(i>=parts.length){if(onEnd)onEnd();return}
   if(!AV||!AO)return;
   const a=new Audio(AS_TTS(parts[i],lang));ASTTS=a;
   a.onended=()=>{if(ASTTS===a)ASTTS=null;play(i+1)};
   a.onerror=()=>{if(ASTTS===a)ASTTS=null;if(i===0)ok(false);else if(onEnd)onEnd()};
   a.onplaying=()=>{if(i===0)ok(true)};
   try{const pr=a.play();if(pr&&pr.catch)pr.catch(()=>{if(ASTTS===a)ASTTS=null;if(i===0)ok(false)})}catch{if(i===0)ok(false)}
   if(i===0)setTimeout(()=>ok(false),7000);
  };
  play(0);
 });
}
function asSpeakDevice(words,lang,voice,onDone){
 return new Promise(res=>{
  const u=new SpeechSynthesisUtterance(words);u.voice=voice;u.lang=(voice&&voice.lang)||lang;ASU=u;
  let settled=false,started=false;
  const fin=v=>{if(settled)return;settled=true;res(v)};
  u.onstart=()=>{started=true;if(ASU===u)asStatus('بقرأ الرد دلوقتي…','Reading the reply aloud…','speaking')};
  u.onend=()=>{if(ASU===u)ASU=null;fin(true);if(onDone)onDone()};
  u.onerror=()=>{if(ASU===u)ASU=null;fin(started);if(onDone)onDone()};
  try{SY.speak(u)}catch{fin(false);if(onDone)onDone()}
  setTimeout(()=>{if(!started)fin(false)},2500);
 });
}
async function asSpeak(text,lang){
 if(!AV||!AO||document.hidden||!text)return;
 if(!SY||!window.SpeechSynthesisUtterance){asStatus('المتصفح مش بيدعم قراءة الرد. الرد مكتوب تحت.','This browser cannot read out replies. The answer is shown as text.');return;}
 asStopSpeech();
 const words=text.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+/g,'').replace(/[*_#`]/g,'').trim();if(!words)return;
 asStatus('بجهّز الرد الصوتي…','Preparing spoken reply…','preparing');
 await asVoicesWait(1800);
 if(!AV||!AO||document.hidden)return;
 const voice=asPickVoice(lang),wantAr=String(lang||'').toLowerCase().startsWith('ar'),hasAr=!!voice&&String(voice.lang||'').toLowerCase().startsWith('ar');
 if(hasAr&&await asSpeakDevice(words,lang,voice))return;
 if(await asServerSpeak(words,lang)){asStatus('بقرأ الرد بصوت…','Reading the reply aloud…','speaking');return;}
 if(voice&&await asSpeakDevice(words,lang,voice))return;
 asStatus(wantAr?'مقدرتش أشغّل صوت على الجهاز ده. الرد مكتوب فوق.':'Could not start speech on this device. The reply is shown above.',wantAr?'Speech is unavailable on this device. The reply is shown above.':'Speech is unavailable on this device. The reply is shown above.');
}
SY?.addEventListener('voiceschanged',()=>{asVoiceList();});
/* ===== hands-free voice conversation: the assistant asks, he answers by voice ===== */
const ASL={on:false,phase:'',tries:0,gen:0,lastSpoken:'',watch:0};
const asLiveLang=()=>L?'en-US':'ar-EG';
const asNormSpeech=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
const asSpeechText=t=>String(t||'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+/g,'').replace(/[*_#`>|]/g,'').replace(/\s+/g,' ').trim();
function asLivePaint(){
 const w=document.getElementById('as-live'),b=document.getElementById('vl');
 if(b){b.classList.toggle('on',ASL.on);b.setAttribute('aria-pressed',String(ASL.on));b.setAttribute('aria-label',T(ASL.on?['إنهاء المحادثة الصوتية','End the voice conversation']:['ابدأ محادثة صوتية','Start a voice conversation']));}
 if(w){w.hidden=!ASL.on;if(ASL.on)w.dataset.phase=ASL.phase||'waiting';}
}
function asLivePhase(ph,extra){ASL.phase=ph;const w=document.getElementById('as-live'),s=document.getElementById('as-live-state');
 if(w)w.dataset.phase=ph;if(!s)return;
 const map={listening:['بسمعك… اتكلم عادي','Listening… speak naturally'],thinking:['بفكر في الرد…','Thinking…'],speaking:['برد عليك بصوت…','Speaking the reply…'],waiting:['المحادثة واقفة. دوس المايك عشان نكمل','Paused. Tap the mic to continue.']};
 if(ph==='heard')s.textContent=T(['بسمعك… «'+(extra||'')+'»','Hearing… “'+(extra||'')+'”']);
 else if(map[ph])s.textContent=T(map[ph]);
 asLivePaint();
}
function asLiveStop(msg){
 if(!ASL.on)return;
 ASL.on=false;ASL.phase='';ASL.gen++;ASL.tries=0;ASL.lastSpoken='';clearTimeout(ASL.watch);ASL.watch=0;
 asStopMic();asStopSpeech();asLivePaint();
 asStatus(msg||['خلصنا المحادثة الصوتية. تقدر تكتب سؤالك في أي وقت، أو تدوس على زرار الصوت تاني.','Voice conversation ended. You can type any time, or start it again with the voice button.'],'info');
}
function asLiveToggle(){ASL.on?asLiveStop():asLiveStart()}
async function asLiveStart(){
 if(ASL.on)return;
 if(!SR){asStatus(['المتصفح ده مش بيدعم الكلام بالصوت. تقدر تكتب سؤالك عادي.','This browser does not support voice conversation. You can type your question.'],'info');return;}
 if(!SY||!window.SpeechSynthesisUtterance){asStatus(['المتصفح ده مش بيقرا الردود بصوت. تقدر تكتب سؤالك عادي.','This browser cannot speak replies. You can type your question.'],'info');return;}
 if(!AO){AO=true;asSave();asst();}
 mhVoiceClose();asStopMic();asStopSpeech();ASM=null;ASD='';ASG='';
 ASL.on=true;const gen=++ASL.gen;ASL.tries=0;ASL.lastSpoken='';
 asLivePhase('waiting');
 try{if(SY.getVoices)SY.getVoices();}catch{}
 if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){
  try{const st=await navigator.mediaDevices.getUserMedia({audio:true});(st.getTracks?st.getTracks():[]).forEach(t=>{try{t.stop()}catch{}});}
  catch(e){if(gen!==ASL.gen)return;
   asLiveStop(/NotAllowed|Security/i.test((e&&e.name)||'')?['المحادثة الصوتية محتاجة إذن المايك. من علامة القفل جنب عنوان الموقع اسمح بالمايك وجرب تاني، أو اكتب سؤالك.','The voice conversation needs microphone access. Allow the microphone from the lock icon by the address and try again, or type your question.']:['مقدرتش أوصل للمايك على الجهاز ده. اكتب سؤالك أو جرب من المتصفح على الموبايل.','Could not reach the microphone on this device. Type your question, or try in the browser on your phone.']);
   return;}
 }
 if(gen!==ASL.gen||!ASL.on)return;
 asLiveSpeak(T(AM.length?['يلا نكمل بالصوت. تحب نعمل إيه؟','Let us continue by voice. What would you like to do?']:['أهلاً! أنا مساعد مِهارة. تحب أساعدك في إيه: اختيار تخصص، فرص تدريب، ولا كورسات؟ اتكلم عادي وأنا هسمعك.','Hi! I am the Mehara assistant. What can I help with: choosing a track, internships, or courses? Just talk and I will listen.']),asLiveLang());
}
async function asLiveSpeak(text,lang){
 if(!ASL.on)return;const gen=ASL.gen;
 if(!AV){asLiveStop(['الصوت مكتوم، والمحادثة محتاجة تسمع الرد. شغّل الصوت من زرار السماعة وجرب تاني.','Replies are muted, and the conversation needs sound. Unmute with the speaker button and try again.']);return;}
 if(!SY){asLiveStop(['المتصفح ده مش بيقرا الردود بصوت.','This browser cannot speak replies.']);return;}
 const words=asSpeechText(text);
 if(!words){asLiveListen();return;}
 const cont=()=>{if(ASL.on&&gen===ASL.gen)asLiveListen()};
 await asVoicesWait(1600);
 if(!ASL.on||gen!==ASL.gen)return;
 const v=asPickVoice(lang),vAr=!!v&&String(v.lang||'').toLowerCase().startsWith('ar');
 if(!vAr){
  asLivePhase('speaking');
  if(await asServerSpeak(words,lang,cont))return;
  if(!ASL.on||gen!==ASL.gen)return;
  if(!v){asStatus(['مفيش صوت متاح على الجهاز ده، فهكمل معاك بالكتابة.','No voice is available on this device, so I will continue in text.'],'info');cont();return;}
 }
 asStopSpeech();
 ASL.lastSpoken=asNormSpeech(words);
 asLivePhase('speaking');
 const u=new SpeechSynthesisUtterance(words);u.voice=v;u.lang=(v&&v.lang)||lang;ASU=u;
 let done=false;
 const fin=()=>{if(done)return;done=true;clearTimeout(ASL.watch);ASL.watch=0;if(ASU===u)ASU=null;cont()};
 u.onend=fin;u.onerror=fin;
 clearTimeout(ASL.watch);ASL.watch=setTimeout(fin,Math.min(45000,2500+words.length*95));
 try{SY.speak(u)}catch{fin()}
}
function asLiveEmpty(){
 if(!ASL.on)return;const gen=ASL.gen;
 ASL.tries=(ASL.tries||0)+1;
 if(ASL.tries===1){asLivePhase('waiting');setTimeout(()=>{if(ASL.on&&gen===ASL.gen)asLiveListen();},450);return;}
 if(ASL.tries===2){asLiveSpeak(T(['مسمعتش حاجة. قول تاني من فضلك.','I did not catch that. Say it again, please.']),asLiveLang());return;}
 asLiveStop(['مسمعتش حاجة واضحة فوقفت المحادثة. دوس المايك أو زرار الصوت عشان نكمل.','I could not hear anything clear, so I stopped. Tap the mic or the voice button to continue.']);
}
function asLiveSubmit(t){
 if(!ASL.on)return;
 const clean=String(t||'').trim().slice(0,600);
 if(!clean){asLiveEmpty();return;}
 ASL.tries=0;
 const norm=asNormSpeech(clean);
 if(norm.length>10&&ASL.lastSpoken&&(ASL.lastSpoken.indexOf(norm)>-1||norm.indexOf(ASL.lastSpoken)>-1)){
  asLivePhase('waiting');setTimeout(()=>{if(ASL.on)asLiveListen();},350);return;
 }
 asLivePhase('thinking');
 if(AB){setTimeout(()=>{if(ASL.on&&gen===ASL.gen&&!AB)asSend(clean,true);},700);return;}
 asSend(clean,true);
}
function asLiveListen(){
 if(!ASL.on)return;const gen=ASL.gen;
 if(!SR){asLiveStop(['المتصفح ده مش بيدعم الكلام بالصوت.','This browser does not support voice input.']);return;}
 asStopMic();
 let r;try{r=new SR();}catch{asLiveEmpty();return;}
 r.lang=asLiveLang();r.continuous=false;r.interimResults=true;r.maxAlternatives=1;AR=r;
 r.onstart=()=>{if(AR===r)asLivePhase('listening');};
 r.onresult=e=>{
  if(AR!==r)return;
  let fin='',inter='';
  for(let i=e.resultIndex||0;i<e.results.length;i++){const res=e.results[i],txt=(res[0]&&res[0].transcript)||'';if(res.isFinal)fin+=txt;else inter+=txt;}
  const spoken=(fin||inter).trim();
  if(spoken)asLivePhase('heard',spoken.slice(0,80));
  if(!fin.trim())return;
  asStopMic();
  if(ASL.on&&gen===ASL.gen)asLiveSubmit(fin.trim());
 };
 r.onerror=e=>{
  if(AR!==r)return;
  const err=(e&&e.error)||'';asStopMic();
  if(!ASL.on||gen!==ASL.gen)return;
  if(/not-allowed|service-not-allowed/.test(err)){asLiveStop(['المايك مرفوض. اسمح بالمايك من إعدادات الموقع (علامة القفل جنب العنوان) وجرب تاني.','The microphone is blocked. Allow it in site settings (the lock icon by the address) and try again.']);return;}
  if(/audio-capture/.test(err)){asLiveStop(['مفيش مايك متاح على الجهاز ده.','No microphone is available on this device.']);return;}
  if(/network/.test(err)){asLiveStop(['الإنترنت قطع أثناء السماع، فوقفت المحادثة. جرب تاني.','The connection dropped while listening, so I stopped. Try again.']);return;}
  asLiveEmpty();
 };
 r.onend=()=>{
  if(AR!==r)return;
  asStopMic();
  if(ASL.on&&gen===ASL.gen&&ASL.phase!=='thinking')asLiveEmpty();
 };
 asLivePhase('listening');
 asVoicePaint();
 try{r.start();}catch{asLiveEmpty();}
}
function asLiveInterrupt(){
 if(!ASL.on)return;const gen=ASL.gen;
 if(ASL.phase==='speaking'){asStopSpeech();asLivePhase('listening');setTimeout(()=>{if(ASL.on&&gen===ASL.gen)asLiveListen();},120);return;}
 if(ASL.phase==='listening'){asStopMic();asLivePhase('waiting');return;}
 asLiveListen();
}

async function asSend(forced,live){const el=document.getElementById('pi'),t=(typeof forced==='string'?forced:el.value).trim();if(!t||AB)return;const voiceLang=asLiveLang(),seq=++ASV;
 if(!live&&ASL.on)asLiveStop(false);
 if(!live){asStopSpeech();asStopMic();ASM=null;ASD='';}ASG='';if(!live)el.value='';
 AM.push({role:'user',content:t});AB=true;asst();
 try{const j=await api('assistant','POST',{messages:AM.slice(-12),page:P,lang:L?'en':'ar',voice:live?1:0}),m=/\[\[GO:([a-z]+)\]\]/.exec(j.text),txt=j.text.replace(/\[\[GO:[a-z]+\]\]/g,'').trim();if(!txt)throw new Error('aifail');AM.push({role:'assistant',content:txt});AB=false;ASG=m&&PG.includes(m[1])&&m[1]!==P?m[1]:'';asSave();asst();if(seq!==ASV)return;if(live)asLiveSpeak(txt,voiceLang);else asSpeak(txt,voiceLang);}
 catch(e){AM.push({role:'assistant',content:T(U['e_'+e.message])||T(U.e_server)});AB=false;asSave();asst();if(live&&seq===ASV)asLiveSpeak(T(['معلش، حصلت مشكلة في الاتصال. قول سؤالك تاني.','Sorry, something went wrong with the connection. Ask again.']),voiceLang)}}
function asMic(){if(ASL.on){asLiveInterrupt();return;}mhVoiceClose();if(AB)return;if(AR){try{AR.stop()}catch{asStopMic();}return;}if(!SR){asStatus('المتصفح ده مش بيدعم تسجيل السؤال. تقدر تكتبه عادي.','This browser does not support speech input. You can still type.');return;}
 asStopSpeech();if(SY)SY.getVoices();
 try{const r=new SR();AR=r;r.lang=L?'en-US':'ar-EG';r.interimResults=false;r.continuous=false;r.maxAlternatives=1;
  r.onstart=()=>{if(AR===r)asStatus('بسمعك… الصوت ممكن يتعالج على الإنترنت من المتصفح.','Listening… Your browser may process audio online.','listening');};
  r.onend=()=>{if(AR===r){asStopMic();if(ASD==='listening'||ASD==='starting')asStatus('مسمعتش سؤال واضح. جرّب تاني أو اكتب سؤالك.','I didn’t catch a question. Try again or type it.');}};
  r.onerror=e=>{if(AR!==r)return;asStopMic();if(/not-allowed|service-not-allowed/.test(e.error))asStatus('اسمح للمايك من إعدادات الموقع، أو اكتب سؤالك.','Allow the microphone in site settings, or type your question.');else asStatus('تسجيل الصوت ما اشتغلش. جرّب تاني أو اكتب سؤالك.','Speech input failed. Try again or type your question.');};
  r.onresult=e=>{if(AR!==r)return;const t=e.results?.[e.resultIndex||0]?.[0]?.transcript?.trim();if(!t)return;const el=document.getElementById('pi');el.value=(el.value.trim()?el.value.trim()+' '+t:t).slice(0,2000);asStopMic();asStatus('راجع الكلام وعدّله لو حابب، وبعدين دوس إرسال.','Review or edit the transcript, then tap Send.');el.focus();el.setSelectionRange(el.value.length,el.value.length);};
  asStatus('في انتظار إذن المايك…','Waiting for microphone permission…','starting');asVoicePaint();r.start();ASMicTimer=setTimeout(()=>{if(AR===r){asStopMic();asStatus('وقت الاستماع خلص. جرّب تاني أو اكتب سؤالك.','Listening timed out. Try again or type your question.');}},22000);
 }catch{asStopMic();asStatus('المايك ماشتغلش. جرّب تاني أو اكتب سؤالك.','The microphone did not start. Try again or type your question.');}}
window.addEventListener('pagehide',()=>{++ASV;ASL.on=false;ASL.gen++;asStopMic();asStopSpeech()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){++ASV;if(ASL.on)asLiveStop(['المحادثة وقفت لما خرجت من الصفحة. تدوس زرار الصوت عشان نكمل.','The conversation stopped when you left the page. Tap the voice button to continue.']);asStopMic();asStopSpeech();if(ASD==='listening'||ASD==='starting'){ASM=null;ASD='';asVoicePaint();}}});

let IO,twI,tI=0;
// Progressive arrival: each block lands in reading order, a beat after the one before it.
const MH_RV='#app h1,#app h2,#app h3,#app .card,#app .w>*,#app .g>*,#app .f,#app .tw,#app .msg,#app .mh-pagehead>*,#app .mh-step,#app .stat,#app .ban,#app .kv,#app table tbody tr';
const MH_SKIP='.mh-nav,.mh-voice,#as,.mh-hero-bg';
// Landing moment: the first visit to the home page opens on a veil that lifts while the hero settles in.
function mhArrive(){
 if(P!=='index')return;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 let first=false;
 try{first=!sessionStorage.getItem('mh_arrived');if(first)sessionStorage.setItem('mh_arrived','1');}catch(e){first=true}
 if(!first)return;
 const hero=document.querySelector('#app .hero2');
 if(!hero)return;
 [...hero.querySelectorAll('.w>*')].forEach((e,i)=>e.style.setProperty('--ai',String(i)));
 document.body.dataset.arrive='1';
 const veil=document.createElement('div');
 veil.className='mh-veil';veil.setAttribute('aria-hidden','true');
 document.body.appendChild(veil);
 setTimeout(()=>{veil.remove();},1400);
}
function mhReveal(){
 if(!IO)return;
 const arriving=document.body.dataset.arrive==='1';
 const all=[...document.querySelectorAll(MH_RV)].filter(e=>!e.classList.contains('rv')&&!e.closest(MH_SKIP)&&!(arriving&&e.closest('.hero2 .w')));
 if(!all.length)return;
 // keep only the outermost block of any nested pair, so a card and its inner row never animate twice
 const top=all.filter(e=>!all.some(o=>o!==e&&e.contains(o)));
 const seen=new Map();
 for(const e of top){
  const group=e.closest('section')||e.closest('#app')||document.body;
  const n=seen.get(group)||0;seen.set(group,n+1);
  e.style.setProperty('--i',String(Math.min(n,7)));
  e.classList.add('rv');
  IO.observe(e);
 }
 // content that lands after the first paint (data-driven lists) joins the same cascade
 if(!mhReveal._t)mhReveal._t=setTimeout(()=>{mhReveal._t=0;mhReveal()},700);
 [420,1100,2200].forEach(ms=>setTimeout(mhSweep,ms));
}
// safety net: anything already on screen is never left invisible, whatever the observer did
function mhSweep(){
 document.querySelectorAll('#app .rv:not(.in)').forEach(e=>{
  const r=e.getBoundingClientRect();
  if(r.height>0&&r.top<innerHeight+40&&r.bottom>-40)e.classList.add('in');
 });
}

function fx(){IO&&IO.disconnect();if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;IO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');const c=e.target.querySelector('[data-c]');if(c)cnt(c);IO.unobserve(e.target)}}),{threshold:.12});
 mhArrive();mhReveal();
 tickWord();
 const te=document.getElementById('term');if(te){const ln=['$ mehara search --track=data --free','> 12 internships matched','$ mehara apply --id=1','✔ application submitted','$ _'];const id=++tI;let a=0,c=0;te.textContent='';(function tick(){if(id!==tI)return;if(a>=ln.length){return setTimeout(()=>{if(id===tI){te.textContent='';a=0;c=0;tick()}},2500)}c++;te.textContent=ln.slice(0,a).join('\n')+(a?'\n':'')+ln[a].slice(0,c);if(c>=ln[a].length){a++;c=0;setTimeout(tick,a>0&&ln[a-1][0]==='>'?300:450)}else setTimeout(tick,35)})()}}
function cnt(c){const n=+c.dataset.c;let v=0;c.textContent=num(0);const st=setInterval(()=>{v+=Math.ceil(n/20);if(v>=n||!c.isConnected){v=n;clearInterval(st)}c.textContent=num(v)},40)}
function TT(ev){const nt=TH==='dark'?'light':'dark',r=ev.currentTarget.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,w=document.createElement('div');w.className='wipe';w.style.background=nt==='dark'?'#0A0714':'#F8F5FD';w.style.clipPath=`circle(0px at ${x}px ${y}px)`;document.body.appendChild(w);
 const a=w.animate([{clipPath:`circle(0px at ${x}px ${y}px)`},{clipPath:`circle(160vmax at ${x}px ${y}px)`}],{duration:700,easing:'cubic-bezier(.7,0,.3,1)',fill:'forwards'});
 a.onfinish=()=>{TH=nt;S('mh_t',TH);R();w.animate([{opacity:1},{opacity:0}],{duration:400,fill:'forwards'}).onfinish=()=>w.remove()}}
init();

/* ===== luxury illustrations (original inline SVG) ===== */
function gearPath(cx,cy,ro,ri,n){let p=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,w=Math.PI/n;[[a-w*.5,ri],[a-w*.28,ro],[a+w*.28,ro],[a+w*.5,ri]].forEach(([t,r])=>p.push((cx+Math.cos(t)*r).toFixed(1)+','+(cy+Math.sin(t)*r).toFixed(1)))}return 'M'+p.join('L')+'Z'}
function svgDefs(){return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--a1)"/><stop offset=".55" style="stop-color:var(--a2)"/><stop offset="1" style="stop-color:var(--a3)"/></linearGradient><linearGradient id="gb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--b1)"/><stop offset="1" style="stop-color:var(--b2)"/></linearGradient><radialGradient id="gl" cx=".5" cy=".4" r=".6"><stop offset="0" style="stop-color:var(--a2)" stop-opacity=".35"/><stop offset="1" style="stop-color:var(--a2)" stop-opacity="0"/></radialGradient></defs></svg>`}
function mhIllustration(track,icon){const k=Object.hasOwn(TR,track)?track:'soft';return `<img src="img/${k}.webp?v=${IMGV}" alt="" width="464" height="256" loading="lazy" decoding="async"><span class="mh-cover-chip">${navI(icon)}</span>`;}
function ill(k){
 const G='stroke="url(#gg)" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"',F='fill="url(#gg)"',D='style="fill:var(--a2)" fill-opacity=".14"';
 let s='';
 if(k==='prog')s=`<rect x="118" y="34" width="164" height="112" rx="12" ${G} ${D}/><path d="M118 58H282" ${G}/><circle cx="134" cy="46" r="3.5" ${F}/><circle cx="147" cy="46" r="3.5" ${F} opacity=".6"/><circle cx="160" cy="46" r="3.5" ${F} opacity=".35"/><path d="M138 78h46M150 94h70M138 110h38M150 126h54" ${G}/><path d="M72 88l-22 18 22 18M328 88l22 18-22 18" ${G}/><path d="M212 70l-14 72" ${G} opacity=".6"/>`;
 else if(k==='english')s=`<path d="M92 46h132a14 14 0 0 1 14 14v46a14 14 0 0 1-14 14h-70l-28 22v-22H92a14 14 0 0 1-14-14V60a14 14 0 0 1 14-14z" ${G} ${D}/><path d="M244 82h60a14 14 0 0 1 14 14v34a14 14 0 0 1-14 14h-14v18l-22-18h-24a14 14 0 0 1-14-14" ${G}/><text x="158" y="94" text-anchor="middle" font-family="Playfair Display,serif" font-size="40" font-weight="700" ${F}>Aa</text><path d="M268 112h36M268 128h22" ${G}/>`;
 else if(k==='mkt')s=`<path d="M110 82l112-46v110L110 112z" ${G} ${D}/><path d="M110 82v30h-24a10 10 0 0 1-10-10v-10a10 10 0 0 1 10-10z" ${G}/><path d="M126 112l12 38h20l-10-34" ${G}/><path d="M246 70c14 8 14 40 0 48" ${G}/><path d="M264 56c26 16 26 64 0 80" ${G} opacity=".6"/><path d="M290 150l30-30 22 14 36-50" ${G}/><path d="M358 84h-14M358 84v14" ${G}/>`;
 else if(k==='data')s=`<rect x="100" y="100" width="28" height="46" rx="4" ${G} ${D}/><rect x="140" y="76" width="28" height="70" rx="4" ${G} ${D}/><rect x="180" y="52" width="28" height="94" rx="4" ${G} ${D}/><rect x="220" y="84" width="28" height="62" rx="4" ${G} ${D}/><path d="M86 150H262" ${G}/><path d="M92 92l48-26 40-22 44 34" ${G} opacity=".7"/><circle cx="140" cy="66" r="4" ${F}/><circle cx="180" cy="44" r="4" ${F}/><circle cx="224" cy="78" r="4" ${F}/><circle cx="318" cy="96" r="38" ${G}/><path d="M318 96V58a38 38 0 0 1 36 26z" ${F} opacity=".85"/>`;
 else if(k==='biz')s=`<rect x="142" y="38" width="76" height="112" rx="6" ${G} ${D}/><rect x="218" y="78" width="54" height="72" rx="6" ${G}/><path d="M158 58h14M190 58h14M158 80h14M190 80h14M158 102h14M190 102h14M232 98h14M232 118h14" ${G}/><path d="M168 150v-18h24v18" ${G}/><rect x="296" y="108" width="62" height="42" rx="8" ${G} ${D}/><path d="M314 108v-8a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v8M296 126h62" ${G}/><path d="M86 150H372" ${G}/>`;
 else s=`<path d="${gearPath(168,92,56,44,10)}" ${G} ${D}/><circle cx="168" cy="92" r="17" ${G}/><path d="${gearPath(250,126,34,26,8)}" ${G}/><circle cx="250" cy="126" r="9" ${F}/><path d="M296 60h40l12 12h24M296 90h26l12 12M300 124h60" ${G} opacity=".75"/><circle cx="360" cy="72" r="4" ${F}/><circle cx="334" cy="102" r="4" ${F}/><circle cx="360" cy="124" r="4" ${F}/>`;
 let dots='';for(let i=0;i<9;i++)for(let j=0;j<4;j++)dots+=`<circle cx="${20+i*44}" cy="${24+j*44}" r="1.2" style="fill:var(--a2)" opacity=".25"/>`;
 return `<svg class="ill" viewBox="0 0 400 180" preserveAspectRatio="xMidYMid meet" role="img" aria-hidden="true"><rect width="400" height="180" fill="url(#gb)"/><rect width="400" height="180" fill="url(#gl)"/>${dots}${s}</svg>`}
function heroArt(){
 const steps=[0,1,2,3,4].map(i=>`<rect x="${70+i*62}" y="${330-i*46}" width="56" height="${60+i*46}" rx="6" fill="url(#gg)" fill-opacity="${.16+i*.13}" stroke="url(#gg)" stroke-width="1.6"/>`).join('');
 return `<svg class="hart" viewBox="0 0 480 440" role="img" aria-hidden="true"><circle cx="300" cy="150" r="150" fill="url(#gl)"/><circle cx="300" cy="150" r="118" fill="none" stroke="url(#gg)" stroke-width="1" opacity=".5"/><circle cx="300" cy="150" r="86" fill="none" stroke="url(#gg)" stroke-width="1" stroke-dasharray="3 7" opacity=".6"/>${steps}<path d="M98 316l62-46 62-46 62-46 62-46" fill="none" stroke="url(#gg)" stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round"/><path d="M366 124V70l36 14-36 14" fill="url(#gg)" stroke="url(#gg)" stroke-width="2" stroke-linejoin="round"/><path d="M366 124v34" stroke="url(#gg)" stroke-width="3" stroke-linecap="round"/><path d="M240 42l7 16 17 2-13 11 4 17-15-9-15 9 4-17-13-11 17-2z" fill="url(#gg)" opacity=".9"/><g class="fl2"><rect x="396" y="214" width="70" height="70" rx="16" style="fill:var(--sf)" stroke="url(#gg)" stroke-width="1.6"/><path d="${gearPath(431,249,20,15,8)}" fill="none" stroke="url(#gg)" stroke-width="2"/><circle cx="431" cy="249" r="6" fill="url(#gg)"/></g></svg>`}
function ico(n){const G='fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';return `<svg width="24" height="24" viewBox="0 0 24 24" ${G} aria-hidden="true">`+({1:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',2:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01"/>',3:'<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',4:'<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>'}[n]||'')+'</svg>'}
function logoTile(c){const w=String(T(c.n)).replace(/[^A-Za-z\u0600-\u06FF ]/g,'').trim().split(/\s+/);const ini=((w[0]||'')[0]||'')+((w[1]||'')[0]||(w[0]||'')[1]||'');return `<div class="lg"><span>${esc(ini.toUpperCase())}</span><i>${ico(4)}</i></div>`}
function tickWord(){const tw=document.getElementById('tw');if(!tw)return;const w=Object.values(TR).map(x=>T(x));let k=0;const set=()=>{tw.classList.remove('sw');void tw.offsetWidth;tw.textContent=w[k%w.length];tw.classList.add('sw');k++};set();clearInterval(twI);twI=setInterval(set,2400)}

/* ---------- PWA ---------- */
// The install prompt sits in the page flow, not over it: an inline strip under the page title.
// It never covers a card, a badge or a count, and dismissing it leaves a one-line link that reopens it.
let DIP=null,PWAOBS=null;
function pwaAnchor(){
 // the hero carries it as a floating pill in its own top padding, so nothing shifts;
 // every other page gets a slim bar at the top of its content
 const hero=document.querySelector('#app main .hero2');
 if(hero)return{host:hero,first:true};
 const m=document.querySelector('#app main')||document.querySelector('#app header');
 if(m)return{host:m,first:true};
 const a=document.getElementById('app');
 return a?{host:a,first:true}:null;
}
function pwaStrip(){
 const at=pwaAnchor();if(!at)return false;
 let d=document.getElementById('pwab');
 if(!d){d=document.createElement('div');d.id='pwab';d.className='pwastrip';
  d.innerHTML=`<span class="pwt">${esc(T(U.pwa_txt))}</span><button class="pri pwb" onclick="pwaInstall()">${esc(T(U.pwa_install))}</button><button class="ic pwx" onclick="pwaHide()" aria-label="×">✕</button>`}
 if(d.parentElement!==at.host||d.previousElementSibling!==null)at.host.insertBefore(d,at.host.firstChild);
 if(at.host.classList&&at.host.classList.contains('hero2'))at.host.classList.add('has-pwa');
 return true;
}
function pwaLink(){
 const at=pwaAnchor();if(!at)return false;
 let b=document.getElementById('pwal');
 if(!b){b=document.createElement('button');b.id='pwal';b.type='button';b.className='pwacollapsed';
  b.innerHTML=`${esc(T(U.pwa_install))} ↓`;
  b.onclick=()=>{try{localStorage.removeItem('mh_pwa_x')}catch(e){};b.remove();pwaStrip()}}
 if(b.parentElement!==at.host||b.previousElementSibling!==null)at.host.insertBefore(b,at.host.firstChild);
 return true;
}
function pwaSync(){
 if(!DIP)return;
 if(pwaInstalled())return;
 let hidden=false;try{hidden=!!localStorage.getItem('mh_pwa_x')}catch(e){}
 const old=document.getElementById('pwal');if(old)old.remove();
 if(hidden){const s=document.getElementById('pwab');if(s)s.remove();return}
 const ok=pwaStrip();
 // the page renders after the prompt event, so keep trying until the title exists
 if(!ok&&PWATRIES<40){PWATRIES++;setTimeout(pwaSync,500)}
}
function pwaInstalled(){try{if(window.matchMedia('(display-mode: standalone)').matches)return true;if(navigator.standalone)return true}catch(e){}return false}
function pwaWatch(){if(PWAOBS)return;const app=document.getElementById('app');if(!app)return;
 PWAOBS=new MutationObserver(()=>{if(!DIP)return;setTimeout(()=>{const hidden=!!localStorage.getItem('mh_pwa_x');
  if(hidden?!!document.getElementById('pwab'):!document.getElementById('pwab')){PWATRIES=0;pwaSync()}},0)});
 PWAOBS.observe(app,{childList:true,subtree:false})}
async function pwaInstall(){try{localStorage.setItem('mh_pwa_x','1')}catch(e){};const s=document.getElementById('pwab');if(!DIP){if(s)s.remove();return}
 try{DIP.prompt();await DIP.userChoice}catch(e){}DIP=null;if(s)s.remove();const l=document.getElementById('pwal');if(l)l.remove()}
function pwaHide(){try{localStorage.setItem('mh_pwa_x','1')}catch(e){};const s=document.getElementById('pwab');if(s)s.remove();const l=document.getElementById('pwal');if(l)l.remove();document.querySelectorAll('.hero2.has-pwa').forEach(h=>h.classList.remove('has-pwa'))}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();if(pwaInstalled())return;DIP=e;pwaSync();pwaWatch()});
window.addEventListener('appinstalled',()=>{try{localStorage.setItem('mh_pwa_x','1')}catch(e){};const s=document.getElementById('pwab');if(s)s.remove();const l=document.getElementById('pwal');if(l)l.remove();DIP=null});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
