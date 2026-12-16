'use strict';
const assert=require('node:assert/strict');
const R=require('../recognition.js');
const event=(grade,day)=>({id:'x',grade,day,at:day+'T12:00:00.000Z',blind_plays:1,guided_plays:1,voice_profile:'female_normal',source_id:'S',origin_group:'AUTH_NEW',word_count:8,replays:1,tts_used:false});
let h;
function step(grade,day){let e;[h,e]=R.apply(h,event(grade,day));return e;}
assert.equal(R.state(h),'UNSEEN');
step('FAILED','2026-12-10');assert.equal(R.state(h),'LEARNING');
step('DECODED','2026-12-10');assert.equal(h.substate,'W0');
step('REFLEX','2026-12-10');assert.equal(h.substate,'W1');
step('REFLEX','2026-12-10');assert.equal(R.state(h),'WEAK');assert.equal(h.reflexStreak,1);
step('REFLEX','2026-12-11');assert.equal(R.state(h),'MASTERED');
step('REFLEX','2026-12-12');assert.equal(R.state(h),'MASTERED');
step('DECODED','2026-12-13');assert.equal(h.substate,'W0');assert.equal(h.reflexStreak,0);
step('REFLEX','2026-12-14');step('PARTIAL','2026-12-15');assert.equal(R.state(h),'LEARNING');
step('REFLEX','2026-12-16');step('REFLEX','2026-12-17');assert.equal(R.state(h),'MASTERED');
step('FAILED','2026-12-18');assert.equal(R.state(h),'LEARNING');assert.equal(h.reflexStreak,0);
assert.deepEqual(R.unpack(JSON.parse(JSON.stringify(R.pack({x:h})))),{x:h});
const old={a:{count:2,grades:['CLEAR','CLEAR'],last_grade:'CLEAR',last_at:'2026-12-10T12:00:00Z'},b:{count:2,grades:['UNKNOWN','CLEAR'],last_grade:'CLEAR'},c:{count:2,grades:['CLEAR','MISREAD'],last_grade:'MISREAD'},d:{count:0,grades:[],skipped:true,last_grade:'SKIP'}};
const m=R.migrate(old);assert.equal(m.a.mastery,'MASTERED');assert.equal(m.b.substate,'W0');assert.equal(m.c.last_result,'FAILED');assert.equal(m.d.mastery,'SKIPPED');assert.equal(R.summarize(m).events.length,0);assert.deepEqual(m,R.migrate(m));assert.equal(old.a.schema,undefined);
for(const order of ['NEW_FIRST','REVIEW_FIRST','MIXED','ALTERNATE'])for(const [n,r] of [[100,150],[1,1],[7,13],[0,30],[20,0],[0,0],[97,23]]){
 const p=R.plan(n,r,order,'seed');assert.equal(p.length,n+r);assert.equal(p.filter(k=>k==='NEW').length,n);
 let a=0,b=0;for(const k of p){assert.equal(R.nextKind(n,r,a,b,order,'seed'),k);if(k==='NEW')a++;else b++;}assert.equal(R.nextKind(n,r,a,b,order,'seed'),null);
 if(order==='MIXED'&&n===100&&r===150)for(let i=0;i<250;i+=10)assert.equal(p.slice(i,i+10).filter(k=>k==='NEW').length,4);
}
let done={LEARNING:0,WEAK:0,MASTERED:0};for(let i=0;i<150;i++)done[R.reviewState({LEARNING:[1],WEAK:[1],MASTERED:[1]},{LEARNING:60,WEAK:35,MASTERED:5},done)]++;assert.equal(done.LEARNING,90);assert.equal(done.WEAK+done.MASTERED,60);assert.ok(Math.abs(done.WEAK-52.5)<=.5);assert.equal(R.reviewState({LEARNING:[],WEAK:[1],MASTERED:[1]},{LEARNING:60,WEAK:0,MASTERED:5},done),'MASTERED');assert.equal(R.reviewState({LEARNING:[],WEAK:[1],MASTERED:[]},{LEARNING:60,WEAK:0,MASTERED:5},done),null);
console.log('PASS: transition matrix, separate-day mastery, migration, packing, quota orders, review weights',done);
