/* 0.7.1 — Pure merge logic. Immutable attempts; legacy inference is never counted as a real attempt. */
'use strict';
const SyncCore=(()=>{
 const R=typeof Recognition==='undefined'?require('./recognition.js'):Recognition;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 const eq=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
 const fields=['at','day','grade','blind_plays','guided_plays','voice_profile','replays','source_id','origin_group','word_count','tts_used'];
 function attempt(e){if(!R.GRADES.includes(e.grade)||!Number.isFinite(Date.parse(e.at)))throw Error('无效评分事件');const out=Object.fromEntries(fields.map(k=>[k,e[k]??null]));out.day=e.day||R.dayKey(e.at);out.event_id=e.event_id||'v070|'+JSON.stringify(fields.map(k=>out[k]));return out;}
 const compare=(a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.event_id.localeCompare(b.event_id);
 function wire(h){if(!h)return {v:1,baseline:null,events:[],skipAt:''};const baseline=h.legacy?clone(h.legacy):null;
  if(!baseline&&(h.count||0)>(h.attempts||[]).length)throw Error('无法重建旧版基线，请保留日志备份');
  return normalize({v:1,baseline,events:(h.attempts||[]).map(attempt),skipAt:h.skipped?(h.last_at||baseline?.last_at||'1970-01-01T00:00:00.000Z'):''});}
 function normalize(w){if(!w||w.v!==1||!Array.isArray(w.events))throw Error('不支持的云端记录格式');const events=new Map();for(const x of w.events){const e=attempt(x);if(events.has(e.event_id)&&!eq(events.get(e.event_id),e))throw Error('评分事件ID冲突');events.set(e.event_id,e);}const baseline=w.baseline?clone(w.baseline):null;return {v:1,baseline,events:[...events.values()].sort(compare),skipAt:w.skipAt||''};}
 function merge(a,b){a=normalize(a);b=normalize(b);if(a.baseline&&b.baseline&&!eq(a.baseline,b.baseline))throw Error('旧版基线不一致：请先备份，使用同一份0.7.0历史或干净的浏览器加入同步');return normalize({v:1,baseline:a.baseline||b.baseline,events:[...a.events,...b.events],skipAt:[a.skipAt,b.skipAt].sort().at(-1)});}
 function materialize(id,w){w=normalize(w);let h=w.baseline?R.migrate({[id]:{...clone(w.baseline),skipped:false,last_grade:w.baseline.grades?.at(-1)||w.baseline.last_grade}})[id]:undefined;
  if(h&&w.baseline)h.legacy=clone(w.baseline);
  for(const e of w.events)[h]=R.apply(h,{id,...e});
  if(w.skipAt||w.baseline?.skipped){h=h||{schema:7,count:0,grades:[],attempts:[],reflexStreak:0,reflexDay:null};h.skipped=true;h.mastery='SKIPPED';h.last_grade='SKIP';h.last_at=w.skipAt||w.baseline.last_at;h.last_day=R.dayKey(h.last_at);}
  return h;
 }
 const empty=w=>!w.baseline&&!w.events.length&&!w.skipAt;
 return {eq,wire,merge,materialize,empty,normalize};
})();
if(typeof module!=='undefined')module.exports=SyncCore;
