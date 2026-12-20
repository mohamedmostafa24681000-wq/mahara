'use strict';
// Seed the platform with plausible activity, and take it all back out again.
//   node seed.js            -> create the seeded users, activity, points and progress
//   node seed.js --remove   -> delete every seeded row (real accounts are never touched)
//   node seed.js --count    -> show what is currently seeded
// Seeded accounts are marked by their email domain (seed+N@seed.mehara.local) and cannot log in:
// their password hash is random. Points are awarded by points.js, the same rules the app uses,
// one row per real action - no totals are written directly.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {award,PTS}=require('./points.js');
try{for(const l of fs.readFileSync(path.join(__dirname,'.env'),'utf8').split('\n')){const m=/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l);if(m&&!(m[1] in process.env))process.env[m[1]]=m[2]}}catch{}
const E=process.env,DBF=E.DB_FILE||path.join(__dirname,'mehara.db'),DOMAIN='seed.mehara.local',KVK='seed_state';
const TRACKS=['prog','english','mkt','data','biz','mech'];
const load=f=>JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8'));
const argv=process.argv.slice(2),MODE=argv.includes('--remove')?'remove':argv.includes('--count')?'count':'seed';

const NAMES=['أحمد سيد','محمود عبد الرحمن','مريم حسن','يوسف إبراهيم','نور الهدى سامي','كريم مصطفى','سلمى فتحي','عبد الله راضي','هبة الله منصور','مصطفى جمال','أمنية طارق','زياد شريف','فاطمة الزهراء علي','حسن عادل','دعاء إسماعيل','عمرو خالد','شيماء رفعت','إسلام نبيل','آية محمود','بلال سمير','رضوى أحمد','طارق حسين','منة الله صابر','سيف الدين عمر','ياسمين حاتم','أحمد عبد الحميد','سارة مجدي','حسام الدين فؤاد','نهى عبد العزيز','وليد شعبان','مي محمد','أدهم فتحي'];
const TRACKOF=['prog','prog','english','prog','mkt','prog','english','data','prog','biz','mkt','prog','data','mech','english','prog','biz','data','english','mech','mkt','prog','data','biz','mech','english','mkt','prog','data','biz','mkt','mech'];

const POSTS={
prog:[
['خلصت Modern JavaScript وأول صفحة ليا شغالة','خلصت The Modern JavaScript Tutorial من javascript.info وبنيت أول صفحة ليا بالـHTML والـCSS، ونشرتها على GitHub Pages. النتيجة بسيطة بس شغالة. إيه أول حاجة أظبطها فيها قبل ما أحطها في البورتفوليو؟'],
['useState مش راضية تدخل دماغي','ماشي في Quick Start بتاع React، والفهم وقف عند useState. عملت عداد بسيط بيشتغل، بس مش فاهم امتى أحتاج state جديدة وامتى أقدر أستغنى عنها. حد عنده مثال صغير يوضح الفرق؟'],
['SQLBolt خلصته كله، وبعدين؟','خلصت SQLBolt من الأول للآخر ومارست الـJOINs. عايز أطبّق على داتا حقيقية شبه شغل الشغل. أبدأ بمشروع صغير من Kaggle ولا فيه حاجة أقرب للسوق؟'],
['Learn Git Branching أنقذني في أول PR','كنت خايف من الـrebase، وعملت Learn Git Branching مرتين ورا بعض. بعدها عملت أول pull request في مشروع مفتوح المصدر والمراجعة عدت. لو حد لسه متلخبط في الفروع، الكورس ده أنفع من أي فيديو شوفته.'],
['Testing بـJest: أول اختبار ليا عدّى','بدأت Getting Started with Jest من Microsoft Learn وكتبت أول اختبار لدالة صغيرة في مشروعي. حاسس بفرق إني بقيت أثق في الكود. بتنصحوا أختبر كل حاجة ولا المهم بس؟'],
['Full Stack Open الجزء التاني تقيل','أنا في Full Stack Open (React وNode وREST) وخلصت الجزء الأول. الجزء التاني فيه state وrouting كتير وبياخد مني وقت أكتر من المتوقع. اللي خلصه يقولي خد وقتك قد إيه؟'],
['أول API صغير بـNode مربوط بواجهة React','عملت API صغير بـNode فيه ٣ endpoints وربطته بواجهة React، والـCORS وقف معايا ساعة لحد ما فهمت المشكلة. شغال محليًا. إزاي أنشره من غير ما أدفع؟'],
['سؤال عن أول مساهمة في مشروع مفتوح المصدر','عايز أبدأ أساهم في مشروع مفتوح المصدر، بس مش عارف أختار مشروع بحجم مناسب لمستواي. إيه العلامة إن المشروع بيقبل مساهمات من المبتدئين؟']],
english:[
['Easy English من BBC بداية كويسة','بدأت Easy English من BBC Learning English وبقيت أفهم معظم اللي بيقولوه في الفيديوهات القصيرة. المشكلة في الكلام مش في الفهم. إيه أحسن تمرين يومي للنطق؟'],
['ESL001 من Saylor خلصتها','خلصت ESL001 Elementary English من Saylor، والامتحان كان أسهل من المتوقع. حابب أكمّل على B1. أروح على USA Learns ولا VOA Learning English؟'],
['إيميل عمل ١٥٠ كلمة، إزاي أبدأ؟','مطلوب مني في التدريب أكتب إيميل عمل ١٥٠ كلمة بالإنجليزي. عارف القواعد بس لما بكتب بحس إن الأسلوب رسمي زيادة. حد عنده نموذج بسيط لإيميل متابعة؟'],
["Let's Learn English Level 1 تجربة",'ماشي في Let\'s Learn English Level 1 من VOA، والدروس قصيرة وخلصت منها ٢٠ درس. في حد جرب يكمل بعدها على حاجة أقرب لسوق العمل؟'],
['انترفيو بالإنجليزي الأسبوع الجاي','عندي انترفيو بالإنجليزي الأسبوع الجاي لوظيفة junior. بتمرن على الأسئلة بس صوتي بيرتبك. إيه أهم ٥ أسئلة أجهزها؟'],
['الفرق بين A2 وB1 عمليًا','كل الكورسات بتتكلم عن A2 وB1، بس مش فاهم الفرق عمليًا في الشغل. يعني اللي عنده B1 بيعمل إيه في الاجتماع إن اللي عنده A2 مش بيعمله؟']],
mkt:[
['Digital Marketing من HubSpot خلصته','خلصت كورس Digital Marketing من HubSpot Academy وخدت الشهادة. عايز أطبّق على صفحة صغيرة. أبدأ بخطة حملة لصفحة واحدة زي ما مكتوب في أول مرحلة من مسار التسويق؟'],
['Google Ads من Skillshop: أول حملة','خلصت Google Skillshop وطلعت شهادة Google Ads. المشكلة الميزانية صفر. حد جرب حملة بميزانية صغيرة جدًا وجاب نتيجة؟'],
['حملة influencer من غير فلوس','قرأت كورس Influencer Marketing Campaigns for Beginners من Semrush. عايز أجرب تعاون مع صفحة صغيرة بدل إعلان مدفوع. إزاي أختار الصفحة المناسبة؟'],
['Your Target Audience من HP LIFE','كورس Your Target Audience من HP LIFE خلى حاجة واضحة عندي: أنا كنت بستهدف الكل. حد عنده طريقة بسيطة يحدد بيها الجمهور قبل أول حملة؟'],
['تقرير حملة بثلاث أرقام','مطلوب مني في الشغل تقرير أداء حملة بثلاث أرقام بس. بتختاروا إيه: الـCTR والـCPC والـconversions؟ ولا فيه أرقام أهم؟'],
['محتوى الصفحة الأولى: إيه اللي اشتغل معاكم؟','بدأت أنشر محتوى لصفحة صغيرة، والتفاعل ضعيف. جربت فيديو قصير وبوست نصي. إيه نوع المحتوى اللي جاب معاكم نتيجة في أول شهر؟']],
data:[
['Power BI من Microsoft Learn','خلصت Prepare data for analysis with Power BI من Microsoft Learn وعملت أول داشبورد من ٣ صفحات. حابب أعرف إيه اللي بيتوقعوه مني في أول تدريب تحليل بيانات.'],
['Kaggle Learn: أنسب ترتيب؟','Kaggle Learn فيه Python وPandas وSQL والتصور. أبدأ بأنهي واحد؟ أنا عارف Excel كويس ومحتاج أضيف أداة واحدة بس الأول.'],
['Data Analysis with Python من IBM SkillsBuild','ماشي في Data Analysis with Python من IBM SkillsBuild، وPandas واقف معايا في الـgroupby. فيه مثال صغير يوضح الفكرة دي؟'],
['تصورات Excel من OpenLearn','كورس Data analysis: visualisations in Excel من OpenLearn بسيط ومفيد. بس هل السوق لسه بيسأل عن Excel ولا بقى Power BI إجباري؟'],
['داتاست صغير أتدرب عليه','عايز أحلل داتاست صغير وأنشر النتيجة زي ما مطلوب في أول مرحلة من مسار تحليل البيانات. إيه داتاست صغير ومفهوم وأقدر أكمله في يوم؟'],
['داشبورد ٣ صفحات: تخطيط إيه؟','شغال على داشبورد ٣ صفحات لمشروع صغير. مش عارف أبدأ بالمؤشرات ولا بالتصور. إيه الترتيب اللي بتمشوا بيه عادة؟']],
biz:[
['BUS101 من Saylor كبداية','خلصت BUS101 Introduction to Business من Saylor وحاسس إني فهمت الصورة الكبيرة. إيه الكورس اللي بعده يفيدني أكتر لو هشتغل في عمليات شركة صغيرة؟'],
['Strategic Planning in the AI Age','خلصت Strategic Planning in the AI Age من HP LIFE. الجزء بتاع تحليل المنافسين هو اللي وقف معايا. حد عنده طريقة عملية يعملها لشركة صغيرة؟'],
['Introduction to Business Management من Alison','ماشي في Introduction to Business Management من Alison، ومحتاج أطبّق على شركة حقيقية. ينفع أختار شركة صغيرة في منطقتي وأحللها من ٣ نواحي؟'],
['خطة ٩٠ يوم لمشروع','مطلوب مني خطة ٩٠ يوم لمشروع صغير. بتقسموها إزاي؟ أهداف شهرية ولا مراحل تنفيذ؟'],
['Starting a Business من Santa Clara','كورس Starting a Business من Santa Clara University MOBI عملي أكتر من اللي توقعته. إمتى تعرف إن الفكرة تستاهل تبدأ بيها فعلًا؟'],
['أول تدريب إداري: إيه اللي بيتوقعوه؟','قربت أقدم على تدريب إداري. إيه المهارات اللي بيتوقعوها من طالب في سنة تالتة قسم برمجة داخل تدريب إداري؟']],
mech:[
['Tinkercad كبداية CAD','بدأت Learn Tinkercad من Tinkercad ورسمت أول قطعة بسيطة. حابب أعرف إمتى أنتقل لـOnshape Learning Center؟'],
['PLC من PLC Academy','خلصت الجزء الأول من Free PLC Training من PLC Academy. محتاج أطبق على منطق تشغيل موتور. فيه محاكي مجاني أتمرن عليه؟'],
['Arduino Learn وحساسات','بدأت Arduino Learn وبشتغل على حساس مسافة ومشغل. الكود شغال بس القراءة مش ثابتة. إيه أول حاجة أراجعها؟'],
['RealPars: Industrial Automation','ماشي في Industrial Automation Training من RealPars. الفيديوهات ممتازة بس مش لاقي حاجة أطبق عليها. فيه مشروع صغير أقدر أعمله في البيت؟'],
['قطعة مش لاقيها لمشروع التخرج','مشروع التخرج بتاعي محتاج حساس ومشغل مش لاقيهم في السوق المحلي. حد يعرف ورشة أو مكان موثوق في القاهرة أو المنصورة؟']]};

const REPLIES={
prog:['أنا عملت نفس الكورس، وأنصحك تراجع الأساسيات الأول قبل أي حاجة تانية.','جرب تعمل نسخة تانية من المشروع من غير ما تبص على الكود القديم، الفرق بيبان بسرعة.','لو الموضوع React، ابدأ بمشروع صغير فيه قائمة وفلترة، الـstate هتبان منطقية.','حط المشروع على GitHub واكتب README فيه خطوات التشغيل، دي أول حاجة بيسألوا عليها.','خد وقتك في الأساسيات، أي حاجة بعدها بتبقى أسهل بكتير.','جرب تشارك الكود في بوست لوحده وحط رسالة الخطأ بالظبط، الناس هتساعد أسرع.','أنا كمان وقفت في نفس النقطة، اللي فكها معايا إني أعيد الجزء ده تاني من غير notes.','أنا اتعلمت من الفيديوهات بس، والكورس ده أحسن لأنك بتكتب كود بإيدك.'],
english:['أنا بستخدم تسجيل الصوت وبسمع نفسي تاني، الفرق بيبان في أسبوع.','جرب تكتب الجملة الأول وتقراها بصوت عالي ٣ مرات قبل ما تتكلم من غير تحضير.','الانترفيو أهم حاجة فيه إنك تجاوب بجملة كاملة، مش كلمة واحدة.','BBC Learning English عندهم 6 Minute English، قصيرة ومفيدة يوميًا.','أنا بعمل ١٥ دقيقة كل يوم بس بانتظام، أحسن من ساعتين مرة في الأسبوع.','الإيميل خليه قصير: سبب الرسالة، الطلب، والشكر. مش محتاج جمل معقدة.','سجل نفسك وانت بتجاوب على سؤال واحد، وبعدها صلّح الأخطاء لوحدك.','لو النطق مشكلتك، ركز على الكلمات اللي بتتكرر في شغلك بس.'],
mkt:['ابدأ بجمهور واحد ضيق، أي حملة للكل بتضيع الفلوس.','أنا جربت حملة بميزانية صغيرة جدًا، أحسن حاجة فيها إنها علمتني قراءة الأرقام.','التقرير خليه ٣ أرقام وسبب واحد لكل رقم، ومش أكتر.','الصفحة نفسها أهم من الإعلان، لو المحتوى ضعيف الإعلان مش هينفع.','جرب تعمل محتوى من أسئلة الناس الحقيقية في الكومنتات.','HubSpot كورس ممتاز للبداية، وبعده Google Skillshop للتطبيق.','أنا شفت إن الفيديو القصير بيجيب تفاعل أكتر من الصورة، بس النص بيجيب أسئلة أكتر.','حدد الجمهور من الأول: السن، المكان، والمشكلة اللي بتقدمها.'],
data:['Excel كويس للبداية، بس Power BI هو اللي بيتسأل عليه في الشغل.','ابدأ بـPandas قبل التصور، التنظيف هو ٧٠٪ من الشغل.','Kaggle فيه داتاستات صغيرة مناسبة لأول مشروع، اختار واحد فيه ١٠٠٠ صف بس.','الـgroupby أسهل لما ترسمها على ورق: بتجمع على إيه وبتقيس إيه.','أنا عملت داشبورد من صفحة واحدة الأول، وبعدها زودت الصفحات.','ابدأ بالمؤشرات وبعدها التصور، عكس كده بيبقى شكل من غير معنى.','انشر الداتاست والنتيجة في بوست، ده بيفرق في البورتفوليو.','IBM SkillsBuild كورس منظم، بس التطبيق على داتا حقيقية هو الفرق.'],
biz:['التخطيط الاستراتيجي في شركة صغيرة أسهل لو بدأت من العميل مش من المنافس.','خطة ٩٠ يوم خليها ٣ مراحل، كل مرحلة فيها هدف واحد قابل للقياس.','أنا عملت تحليل شركة صغيرة في منطقتي، الاستفادة كانت في الأسئلة اللي سألتها أكتر من التقرير.','BUS101 كويس للصورة الكبيرة، وبعده إدارة العمليات.','التدريب الإداري بيدور على تنظيم وتواصل أكتر من معرفة تقنية.','اكتب في الـCV رقم واحد على الأقل في كل مهمة عملتها.','HP LIFE كورساتهم قصيرة وعملية، مناسبة لو وقتك ضيق.','ابدأ بمشروع صغير تعرفه كويس، التحليل هيبقى أصدق.'],
mech:['Tinkercad كويس جدًا للأساسيات، وبعده Onshape أقرب للشغل الحقيقي.','في PLC، ابدأ بمنطق بسيط: زرار بيشغل موتور ولمبة، وبعدها زود interlock.','قراءة الحساس مش ثابتة غالبًا بسبب التغذية أو الضوضاء، جرب مكثف صغير.','RealPars شرحهم كويس، وأنا طبقت على Arduino في البيت وفرق معايا.','في المنصورة فيه ورشة عندها قطع Arduino ومشغلات، بس اسأل على الضمان.','ارسم القطعة على ورق الأول قبل ما تدخل على الـCAD، بتوفر وقت.','مشروع التخرج خليه بسيط وشغال، أحسن من معقد ومش مكتمل.','اشتري من محل إلكترونيات معروف واطلب فاتورة، الضمان بيفرق.']};

const CHAL={
prog:['مشروع صغير في ٧ أيام','اعمل تطبيق صغير يحل مشكلة عندك انت، وارفع الكود واللينك. الأفضل مش الأكبر: بسيط وشغال.'],
english:['سجّل دقيقة عن نفسك','سجل ٦٠ ثانية عن نفسك بالإنجليزي، واكتب تحت الفيديو الجمل اللي حسيت إنك اترتبكت فيها.'],
mkt:['حملة بميزانية صفر','اعمل خطة حملة لصفحة واحدة من غير أي فلوس إعلانات، واكتب ٣ أرقام هتقيس بيهم النتيجة.'],
data:['حلّل داتاست في ٣ أرقام','اختار داتاست صغير، وطلع منه ٣ أرقام تهم صاحب القرار. مرفوض أي رقم من غير تفسير.'],
biz:['خطة ٩٠ يوم','اكتب خطة ٩٠ يوم لمشروع صغير في ٣ مراحل، كل مرحلة بهدف واحد قابل للقياس.'],
mech:['نموذج شغال وفيديو','اعمل نموذج صغير فيه حساس ومشغل، وصوّر فيديو قصير وهو شغال مع وصف للمشكلة اللي بيحلها.']};

function isoWeek(d){const t=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()));const day=(t.getUTCDay()+6)%7;t.setUTCDate(t.getUTCDate()-day+3);
 const first=new Date(Date.UTC(t.getUTCFullYear(),0,4));const fday=(first.getUTCDay()+6)%7;first.setUTCDate(first.getUTCDate()-fday+3);
 return t.getUTCFullYear()+'-W'+String(1+Math.round((t-first)/6048e5)).padStart(2,'0')}
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
const kvGet=(db,k)=>{try{const r=db.prepare('SELECT v FROM kv WHERE k=?').get(k);return r?r.v:null}catch{return null}};
const kvPut=(db,k,v)=>{try{db.prepare('INSERT INTO kv(k,v,updated) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,updated=excluded.updated').run(k,v,Date.now())}catch{}};
const kvDel=(db,k)=>{try{db.prepare('DELETE FROM kv WHERE k=?').run(k)}catch{}};
const DAY=864e5;

function seed(db){
 const already=kvGet(db,KVK);
 if(already){const s=JSON.parse(already);return{already:true,at:s.at,counts:s.counts}}
 const R=rng(20261220),ri=(a,b)=>a+Math.floor(R()*(b-a+1)),pick=a=>a[Math.floor(R()*a.length)];
 const now=Date.now();
 const courses=db.prepare("SELECT id,data FROM items WHERE type='course'").all().map(r=>({id:r.id,...JSON.parse(r.data)}));
 const byUrl=new Map(courses.map(c=>[c.u,c]));
 const J=load('journey.json'),EX=load('exams.json');
 const oppRows=db.prepare("SELECT id,data FROM items WHERE type='opp'").all().map(r=>({id:r.id,...JSON.parse(r.data)}));
 const counts={users:0,enroll:0,results:0,posts:0,replies:0,likes:0,apps:0,points:0,challenges:0,chsubs:0,chvotes:0};
 const ids={users:[],posts:[],replies:[],challenges:[]};
 const insUser=db.prepare('INSERT INTO users(name,email,hash,salt,domain,created,role,track,photo) VALUES(?,?,?,?,?,?,?,?,?)');
 const AV=i=>'/avatars/'+String(i+1).padStart(2,'0')+'.jpg';
 const insEnroll=db.prepare('INSERT OR IGNORE INTO enroll(uid,cid) VALUES(?,?)');
 const insRes=db.prepare('INSERT INTO results(uid,kind,data,created) VALUES(?,?,?,?)');
 const insPost=db.prepare('INSERT INTO posts(uid,track,title,body,created,pin) VALUES(?,?,?,?,?,0)');
 const insReply=db.prepare('INSERT INTO replies(pid,uid,body,created) VALUES(?,?,?,?)');
 const insLike=db.prepare('INSERT OR IGNORE INTO plikes(pid,uid) VALUES(?,?)');
 const insApp=db.prepare('INSERT OR IGNORE INTO apps(uid,oid,status,created) VALUES(?,?,?,?)');
 const p0=db.prepare('SELECT count(*) c FROM points').get().c;
 const users=[];
 NAMES.forEach((name,i)=>{
  const track=TRACKOF[i],created=now-ri(18,70)*DAY-ri(0,20)*36e5;
  const email=`seed+${String(i+1).padStart(2,'0')}@${DOMAIN}`;
  const id=Number(insUser.run(name,email,crypto.randomBytes(64).toString('hex'),crypto.randomBytes(16).toString('hex'),pick(['voc','tech','both']),created,'user',track,AV(i)).lastInsertRowid);
  ids.users.push(id);counts.users++;users.push({id,name,track,created,level:i%7===0?'high':i%3===0?'mid':'light'});
 });
 const stageCount={high:3,mid:2,light:1};
 for(const u of users){
  const stages=(J[u.track]&&J[u.track].stages)||[],n=Math.min(stages.length,stageCount[u.level]);
  let t=u.created+2*DAY;
  for(let s=0;s<n;s++){
   for(const url of (stages[s].cs||[])){const c=byUrl.get(url);if(!c)continue;
    if(insEnroll.run(u.id,c.id).changes){counts.enroll++;if(award(db,u.id,'course',c.id,t+ri(0,6)*36e5))counts.points++}}
   const sets=(EX.tracks[u.track]||[]),set=sets.length?sets[s%sets.length]:null;
   const score=u.level==='high'?ri(8,10):u.level==='mid'?ri(6,9):ri(5,7);
   const at=t+ri(1,4)*DAY,data={topic:stages[s].ex,score,total:10};
   if(set&&set.id)data.setId=set.id;
   const rid=Number(insRes.run(u.id,'exam',JSON.stringify(data),at).lastInsertRowid);
   counts.results++;if(award(db,u.id,'exam',rid,at))counts.points++;
   t+=ri(4,9)*DAY;
  }
 }
 for(const track of TRACKS){
  const pool=users.filter(u=>u.track===track),reps=REPLIES[track];
  POSTS[track].forEach(([title,body],k)=>{
   const author=pool[k%pool.length]||users[k%users.length];
   const created=now-ri(1,38)*DAY-ri(0,20)*36e5;
   const pid=Number(insPost.run(author.id,track,title,body,created).lastInsertRowid);
   ids.posts.push(pid);counts.posts++;if(award(db,author.id,'post',pid,created))counts.points++;
   const others=pool.filter(u=>u.id!==author.id),nr=Math.min(others.length,ri(1,4));
   for(let j=0;j<nr;j++){
    const who=others[(k+j)%others.length];if(!who)break;
    const at=created+ri(1,72)*36e5;
    const rid=Number(insReply.run(pid,who.id,reps[(k*3+j)%reps.length],at).lastInsertRowid);
    ids.replies.push(rid);counts.replies++;if(award(db,who.id,'reply',rid,at))counts.points++;
   }
   for(let j=0;j<ri(1,4);j++){const who=pool[ri(0,pool.length-1)];if(who&&insLike.run(pid,who.id).changes)counts.likes++}
  });
 }
 const today=new Date().toISOString().slice(0,10);
 const openOpps=oppRows.filter(o=>o.state==='open'&&o.open&&(o.rolling||(o.dl||'')>=today));
 for(const o of openOpps){
  const cand=users.filter(x=>x.track===o.t).slice(0,ri(1,3));
  for(const u of cand){
   const at=now-ri(1,25)*DAY;
   if(insApp.run(u.id,o.id,pick(['applied','applied','review','interview']),at).changes){counts.apps++;if(award(db,u.id,'apply',o.id,at))counts.points++}
  }
 }
 const week=isoWeek(new Date());
 for(const track of TRACKS){
  const [title,body]=CHAL[track];
  let ch=db.prepare('SELECT id FROM challenges WHERE week=? AND track=?').get(week,track);
  if(!ch){const cid=Number(db.prepare('INSERT INTO challenges(week,track,title,body,created) VALUES(?,?,?,?,?)').run(week,track,title,body,now-2*DAY).lastInsertRowid);
   ids.challenges.push(cid);counts.challenges++;ch={id:cid}}
  const pool=users.filter(u=>u.track===track).slice(0,ri(3,6)),subs=[];
  pool.forEach((u,k)=>{
   const at=now-ri(0,2)*DAY;
   try{const sid=Number(db.prepare('INSERT INTO chsubs(cid,uid,body,created) VALUES(?,?,?,?)').run(ch.id,u.id,['حاولت أعمل نسخة بسيطة الأول، ودي النتيجة بعد مراجعة.','جربت الفكرة على مشروع صغير عندي، وأهم حاجة اتعلمتها إن التبسيط بيكسب.','عملتها في يومين بس، وحطيت الأرقام اللي طلعت من التجربة.'][k%3],at).lastInsertRowid);
    counts.chsubs++;subs.push({sid,uid:u.id})}catch{}
  });
  for(const s of subs){
   const voters=users.filter(u=>u.track===track&&u.id!==s.uid).slice(0,ri(0,3));
   for(const v of voters){try{db.prepare('INSERT OR IGNORE INTO chvotes(cid,voter,sub,created) VALUES(?,?,?,?)').run(ch.id,v.id,s.sid,now-ri(0,1)*DAY);counts.chvotes++}catch{}}
  }
 }
 counts.points=db.prepare('SELECT count(*) c FROM points').get().c-p0;
 kvPut(db,KVK,JSON.stringify({at:new Date().toISOString(),domain:DOMAIN,counts,ids,week}));
 return {ok:true,counts,week};
}

function unseed(db,opts={}){
 // opts.dry counts exactly what would be deleted, using the same statements, and writes nothing.
 const dry=!!opts.dry;
 const users=db.prepare('SELECT id FROM users WHERE email LIKE ?').all('%@'+DOMAIN).map(r=>r.id);
 const out={users:0,posts:0,replies:0,likes:0,points:0,results:0,enroll:0,apps:0,subs:0,votes:0,challenges:0};
 const state=kvGet(db,KVK),s=state?JSON.parse(state):{};
 if(!users.length){if(!dry)kvDel(db,KVK);return out}
 const ph=users.map(()=>'?').join(',');
 const posts=db.prepare(`SELECT id FROM posts WHERE uid IN (${ph})`).all(...users).map(r=>r.id);
 const run=(sql,args)=>{try{return dry?db.prepare(sql.replace(/^DELETE FROM /,'SELECT count(*) c FROM ')).get(...args).c:db.prepare(sql).run(...args).changes}catch{return 0}};
 const list=a=>a.map(()=>'?').join(',');
 if(posts.length){
  const q=list(posts);
  out.replies+=run(`DELETE FROM replies WHERE pid IN (${q}) OR uid IN (${ph})`,[...posts,...users]);
  out.likes+=run(`DELETE FROM plikes WHERE pid IN (${q}) OR uid IN (${ph})`,[...posts,...users]);
  out.posts+=run(`DELETE FROM posts WHERE uid IN (${ph})`,users);
 }else{
  out.replies+=run(`DELETE FROM replies WHERE uid IN (${ph})`,users);
  out.likes+=run(`DELETE FROM plikes WHERE uid IN (${ph})`,users);
 }
 out.points+=run(`DELETE FROM points WHERE uid IN (${ph})`,users);
 out.results+=run(`DELETE FROM results WHERE uid IN (${ph})`,users);
 out.enroll+=run(`DELETE FROM enroll WHERE uid IN (${ph})`,users);
 out.apps+=run(`DELETE FROM apps WHERE uid IN (${ph})`,users);
 // the seeded challenges go first, so the uid-based deletes below find nothing left to count twice
 if(Array.isArray(s.ids&&s.ids.challenges)&&s.ids.challenges.length){
  const cq=list(s.ids.challenges);
  out.votes+=run(`DELETE FROM chvotes WHERE cid IN (${cq})`,s.ids.challenges);
  out.subs+=run(`DELETE FROM chsubs WHERE cid IN (${cq})`,s.ids.challenges);
  out.challenges+=run(`DELETE FROM challenges WHERE id IN (${cq})`,s.ids.challenges);
 }
 const cids=Array.isArray(s.ids&&s.ids.challenges)?s.ids.challenges:[];
 // rows already taken by the seeded challenges above are excluded, so a dry run counts them once
 const notCid=cids.length?` AND cid NOT IN (${list(cids)})`:'';
 out.votes+=run(`DELETE FROM chvotes WHERE voter IN (${ph})${notCid}`,[...users,...cids]);
 out.subs+=run(`DELETE FROM chsubs WHERE uid IN (${ph})${notCid}`,[...users,...cids]);
 run(`DELETE FROM notifs WHERE uid IN (${ph}) OR actor IN (${ph})`,[...users,...users]);
 run(`DELETE FROM sessions WHERE uid IN (${ph})`,users);
 run(`DELETE FROM leaders WHERE uid IN (${ph})`,users);
 // replies and likes left behind by real accounts on posts that no longer exist
 out.replies+=run('DELETE FROM replies WHERE pid NOT IN (SELECT id FROM posts)');
 out.likes+=run('DELETE FROM plikes WHERE pid NOT IN (SELECT id FROM posts)');
 out.users+=run(`DELETE FROM users WHERE id IN (${ph})`,users);
 if(!dry)kvDel(db,KVK);
 return out;
}

module.exports={seed,unseed,kvGet,KVK,DOMAIN};

if(require.main!==module)return;
const db=new DatabaseSync(DBF);
const has=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get();
if(!has){console.error(`No database tables in ${DBF}. Start the server once (node server.js) so it creates the schema, then run this again.`);process.exit(1)}
if(MODE==='count'){
 const st=kvGet(db,KVK),n=db.prepare('SELECT count(*) c FROM users WHERE email LIKE ?').get('%@'+DOMAIN).c;
 console.log(JSON.stringify(st?{seeded:true,seededUsers:n,...JSON.parse(st)}:{seeded:false,seededUsers:n},null,1));
}else if(MODE==='remove'){
 const out=unseed(db);
 console.log('removed seeded rows:',JSON.stringify(out));
}else{
 const r=seed(db);
 if(r.already)console.log('already seeded at '+r.at+' - run "node seed.js --remove" first to reseed. Counts:',JSON.stringify(r.counts));
 else console.log('seeded '+JSON.stringify(r.counts)+'\nweek '+r.week);
}
