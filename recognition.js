/* Core 0.7.0 — deterministic mastery and quota logic. No browser storage side effects. */
'use strict';
const Recognition=(()=>{
 const GRADES=['REFLEX','DECODED','PARTIAL','FAILED'];
 const STATES=['UNSEEN','LEARNING','WEAK','MASTERED','SKIPPED'];
 const REVIEW=['LEARNING','WEAK','MASTERED'];
 const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'});
 const dayKey=(value=new Date())=>{const d=new Date(value);if(!Number.isFinite(+d))return '';const parts=Object.fromEntries(dayFormat.formatToParts(d).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}`};
 const state=h=>h?.skipped?'SKIPPED':h?.mastery||'UNSEEN';
 function migrate(raw){
  const output={};
  for(const [id,x] of Object.entries(raw||{})){
   if(!x||typeof x!=='object')continue;
   const h=JSON.parse(JSON.stringify(x));
   if(h.schema===7){output[id]=h;continue;}
   const g=Array.isArray(h.grades)?h.grades:[];const last=g.at(-1)||h.last_grade;
   const master=last==='CLEAR'&&g.at(-2)==='CLEAR';
   h.legacy={count:h.count||0,grades:g.slice(),last_grade:h.last_grade||null,last_at:h.last_at||null,replays:h.replays||0,skipped:!!h.skipped};
   h.schema=7;h.attempts=[];h.reflexDay=null;h.reflexStreak=0;h.substate=null;
   h.mastery=h.skipped?'SKIPPED':master?'MASTERED':last==='CLEAR'?'WEAK':last&&last!=='SKIP'?'LEARNING':'UNSEEN';
   if(master&&!h.skipped){h.reflexStreak=2;h.reflexDay=dayKey(h.last_at);h.last_result='REFLEX';h.migration_assumption='legacy_double_clear_mastered';}
   else if(last==='CLEAR'&&!h.skipped){h.substate='W0';h.last_result='DECODED';h.migration_assumption='legacy_clear_decoded';}
   else if(!h.skipped&&h.mastery==='LEARNING'){h.last_result=last==='PARTIAL'?'PARTIAL':'FAILED';h.migration_assumption='legacy_nonclear';}
   else h.last_result=null;
   output[id]=h;
  }
  return output;
 }
 function apply(h,event){
  if(!GRADES.includes(event.grade))throw Error('invalid grade');
  const old=state(h);h=h||{schema:7,count:0,grades:[],attempts:[],reflexStreak:0,reflexDay:null};
  if(old==='SKIPPED')throw Error('skipped clip cannot be graded');
  const g=event.grade,day=event.day||dayKey(event.at);
  event={...event,day,previous_state:old,kind:old==='UNSEEN'?'NEW':'REVIEW'};
  if(g==='REFLEX'){
   if(old==='MASTERED'){h.mastery='MASTERED';h.reflexStreak=Math.max(2,h.reflexStreak||0);h.reflexDay=day;h.substate=null;}
   else if(old==='WEAK'&&h.substate==='W1'&&h.reflexDay&&h.reflexDay!==day){h.mastery='MASTERED';h.reflexStreak=2;h.reflexDay=day;h.substate=null;}
   else{h.mastery='WEAK';h.substate='W1';h.reflexStreak=1;h.reflexDay=day;}
  }else{h.mastery=g==='DECODED'?'WEAK':'LEARNING';h.substate=g==='DECODED'?'W0':null;h.reflexStreak=0;h.reflexDay=null;}
  h.count=(h.count||0)+1;h.grades=[...(h.grades||[]),g];h.last_grade=g;h.last_result=g;h.last_at=event.at;h.last_day=day;h.replays=(h.replays||0)+(event.replays||0);h.skipped=false;
  event.new_state=h.mastery;event.substate=h.substate;h.attempts=[...(h.attempts||[]),event];return [h,event];
 }
 // Compact localStorage representation: the export remains human-readable objects.
 // Avoid storing repeated property names for every attempt in a 10k+ exposure history.
 const EVENT_FIELDS=['at','day','grade','blind_plays','guided_plays','voice_profile','previous_state','kind','new_state','substate','replays','source_id','origin_group','word_count','tts_used','event_id'];
 function pack(history){const packed={};for(const [id,h] of Object.entries(history)){const {attempts,...meta}=h;packed[id]={...meta,attempts:(attempts||[]).map(e=>EVENT_FIELDS.map(k=>e[k]??null))};}return {format:'v070-compact-1',records:packed};}
 function unpack(value){if(value?.format!=='v070-compact-1')return value;const output={};for(const [id,h] of Object.entries(value.records||{})){output[id]={...h,attempts:(h.attempts||[]).map(row=>{if(!Array.isArray(row))return row;return {id,...Object.fromEntries(EVENT_FIELDS.flatMap((k,i)=>k==='event_id'&&row[i]==null?[]:[[k,row[i]??null]]))};})};}return output;}
 function summarize(history,day=dayKey()){
  const events=Object.values(history).flatMap(h=>h.attempts||[]).filter(e=>GRADES.includes(e.grade)).sort((a,b)=>a.at.localeCompare(b.at));
  const today=events.filter(e=>e.day===day);const first=events.filter(e=>e.kind==='NEW');const reviews=events.filter(e=>e.kind==='REVIEW');
  const distribution=events=>Object.fromEntries(GRADES.map(g=>[g,events.filter(e=>e.grade===g).length]));
  return {events,today,first,reviews,recent:distribution(first.slice(-100)),newToday:today.filter(e=>e.kind==='NEW').length,reviewToday:today.filter(e=>e.kind==='REVIEW').length,reviewByState:Object.fromEntries(REVIEW.map(s=>[s,today.filter(e=>e.kind==='REVIEW'&&e.previous_state===s).length]))};
 }
 function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
 function plan(n,r,order,seed=''){
  const total=n+r;let p=[];if(!total)return p;
  if(order==='NEW_FIRST')return [...Array(n).fill('NEW'),...Array(r).fill('REVIEW')];
  if(order==='REVIEW_FIRST')return [...Array(r).fill('REVIEW'),...Array(n).fill('NEW')];
  // The cumulative allocation fixes exact integer quotas and spreads them over blocks.
  for(let i=0;i<total;i++)p.push(Math.floor((i+1)*n/total+1e-9)>Math.floor(i*n/total+1e-9)?'NEW':'REVIEW');
  if(order==='MIXED')for(let i=0;i<total;i+=10){const end=Math.min(total,i+10);for(let j=end-1;j>i;j--){const k=i+hash(seed+'|'+j)%(j-i+1);[p[j],p[k]]=[p[k],p[j]];}}
  return p;
 }
 function nextKind(n,r,doneN,doneR,order,seed){
  let used={NEW:doneN,REVIEW:doneR};for(const k of plan(n,r,order,seed)){if(used[k]>0)used[k]--;else return k;}return null;
 }
 function reviewState(eligible,weights,done){
  const enabled=REVIEW.filter(s=>eligible[s]?.length&&weights[s]>0);if(!enabled.length)return null;
  const sum=enabled.reduce((a,s)=>a+weights[s],0),n=enabled.reduce((a,s)=>a+(done[s]||0),0)+1;
  // Deficit scheduling maintains target shares where possible; unused share stays in review.
  return enabled.sort((a,b)=>(n*weights[b]/sum-(done[b]||0))-(n*weights[a]/sum-(done[a]||0))||REVIEW.indexOf(a)-REVIEW.indexOf(b))[0];
 }
 return {GRADES,STATES,REVIEW,dayKey,state,migrate,apply,pack,unpack,summarize,plan,nextKind,reviewState};
})();
if(typeof module!=='undefined')module.exports=Recognition;
