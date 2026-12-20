'use strict';
// The platform's scoring rules, in one place so the app and the seed script award points the same way.
// Nothing writes a points total directly: every row here is one real action, capped per day.
const PTS={exam:10,course:15,apply:5,post:3,reply:1},PCAP={exam:3,post:3,reply:5};
function award(db,uid,kind,ref,created=Date.now()){
 if(!PTS[kind])return false;
 const cap=PCAP[kind];
 if(cap){const d=new Date(created);d.setHours(0,0,0,0);const t0=d.getTime();
  const n=db.prepare('SELECT count(*) c FROM points WHERE uid=? AND kind=? AND created>=? AND created<?').get(uid,kind,t0,t0+864e5).c;
  if(n>=cap)return false}
 try{return !!db.prepare('INSERT OR IGNORE INTO points(uid,kind,ref,value,created) VALUES(?,?,?,?,?)').run(uid,kind,String(ref),PTS[kind],created).changes}catch{return false}
}
module.exports={PTS,PCAP,award};
