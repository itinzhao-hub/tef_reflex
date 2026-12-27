'use strict';
const $=id=>document.getElementById(id);
const LEGACY_HISTORY_KEY='tef_broad_exposure_v062_history';
const HISTORY_KEY='tef_broad_exposure_v071_history';
const PREVIOUS_HISTORY_KEY='tef_broad_exposure_v070_history';
const SETTINGS_KEY='tef_broad_exposure_v071_settings';
const PREVIOUS_SETTINGS_KEY='tef_broad_exposure_v070_settings';
const LEGACY_SETTINGS_KEY='tef_broad_exposure_v062_settings';
let units=[],sources={},report={},history={},session=[],current=null,player=null,playing=false,ready=false,playedThisCard=false,replays=0,cardToken=0;
// The voice alternates between successive *cards*, not replays of a single card.
let currentVoice='female_normal',nextAutoVoice='female_normal',corpusReady=false;
// Each playback attempt gets a unique generation, even when the card is unchanged.
// Stale Audio.play() rejections and media error events must never activate TTS.
let activePlayId=0,activeTTSUtterance=null,autoReplayTimer=null,nextTimer=null;
let blindPlays=0,guidedPlays=0,playPhase=null,ttsUsed=false,graded=false,roundSeen=new Set(),roundDay=Recognition.dayKey(),lastChosen=null,emptyReason="",dailySnapshot=null;
const VOICE_LABELS={female_normal:'女声 · 正常',male_normal:'男声 · 正常'};
function assignCardVoice(){
 const choice=$('voiceSelect').value;
 if(choice==='female_normal'||choice==='male_normal')return choice;
 const profile=nextAutoVoice;
 nextAutoVoice=profile==='female_normal'?'male_normal':'female_normal';
 return profile;
}
function refreshVoiceBadge(){if($('voiceBadge'))$('voiceBadge').textContent=VOICE_LABELS[currentVoice]||'正常语速';}

const dom={start:$('startBtn'),listen:$('listenBtn'),reveal:$('revealBtn'),revealArea:$('revealArea'),transcript:$('transcript'),context:$('contextArea'),source:$('sourceBadge'),length:$('lengthBadge'),cycle:$('cycleBadge'),seq:$('sequence'),heading:$('listenHeading'),hint:$('listenHint'),sound:$('soundIcon'),info:$('info')};
const filterIds=['sourceFilter','lengthFilter','scheduleMode','audioMode','voiceSelect','autonext','autoReplay','stateUNSEEN','stateLEARNING','stateWEAK','stateMASTERED','dailyTotal','newTarget','reviewTarget','scheduleOrder','weightLEARNING','weightWEAK','weightMASTERED','sameDay'];
const PRESETS={FINE:.4,PURE_NEW:1,NEW_HEAVY:.7,BALANCED:.5,REVIEW_HEAVY:.2,PURE_REVIEW:0};
const num=(id,min=0,max=10000)=>Math.max(min,Math.min(max,Math.floor(Number($(id).value)||0)));
function targets(){return {n:num('newTarget'),r:num('reviewTarget')};}
function setQuotaFromPreset(){const mode=$('scheduleMode').value;if(mode==='CUSTOM')return;const total=num('dailyTotal',1);$('dailyTotal').value=total;$('newTarget').value=Math.round(total*PRESETS[mode]);$('reviewTarget').value=total-Number($('newTarget').value);}
function quotaInputs(){const custom=$('scheduleMode').value==='CUSTOM';$('newTarget').disabled=!custom;$('reviewTarget').disabled=!custom;$('dailyTotal').disabled=custom;}
function saveSettings(){const s={voiceSchema:'dual_normal_v1'};filterIds.forEach(id=>s[id]=$(id).type==='checkbox'?$(id).checked:$(id).value);localStorage.setItem(SETTINGS_KEY,JSON.stringify(s));}
function loadSettings(){try{const saved=localStorage.getItem(SETTINGS_KEY)||localStorage.getItem(PREVIOUS_SETTINGS_KEY);const s=JSON.parse(saved||localStorage.getItem(LEGACY_SETTINGS_KEY)||'{}');
 const keys=saved?filterIds:['sourceFilter','lengthFilter','audioMode','voiceSelect','autonext','autoReplay'];
 keys.forEach(id=>{if(s[id]!==undefined){if($(id).type==='checkbox')$(id).checked=!!s[id];else $(id).value=s[id];}});
 if(!saved){$('scheduleMode').value='FINE';}if(!['alternate_normal','female_normal','male_normal'].includes($('voiceSelect').value))$('voiceSelect').value='alternate_normal';
 if(!['FINE','PURE_NEW','NEW_HEAVY','BALANCED','REVIEW_HEAVY','PURE_REVIEW','CUSTOM'].includes($('scheduleMode').value))$('scheduleMode').value='FINE';
 if(!['MIXED','ALTERNATE','NEW_FIRST','REVIEW_FIRST'].includes($('scheduleOrder').value))$('scheduleOrder').value='MIXED';
 for(const id of ['sourceFilter','lengthFilter','audioMode'])if(!$(id).value)$(id).selectedIndex=0;
 }catch(e){$('voiceSelect').value='alternate_normal';}setQuotaFromPreset();quotaInputs();}
function save(){try{localStorage.setItem(HISTORY_KEY,JSON.stringify(Recognition.pack(history)));return true;}catch(e){alert('浏览器无法保存新记录（可能存储空间不足）。本页内存记录仍在，请立即导出曝光日志，不要刷新。');return false;}}
function loadHistory(){const saved=localStorage.getItem(HISTORY_KEY);let raw={};try{raw=JSON.parse(saved??localStorage.getItem(PREVIOUS_HISTORY_KEY)??localStorage.getItem(LEGACY_HISTORY_KEY)??'{}');if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('invalid history');}catch(e){throw Error('历史记录读取失败；未覆盖原始记录。请先导出或恢复备份。');}
 history=Recognition.migrate(Recognition.unpack(raw));if(saved===null&&!save())throw Error('迁移存储失败，请先备份原有记录并释放浏览器存储空间。');$('migrationInfo').textContent=saved===null?'已继承0.7.0或迁移更早历史；原始存储仍保留。':'0.7.3历史已读取；真实评分与迁移推定分开。';}
function stableRank(id){let h=2166136261;for(const c of id){h=Math.imul(h^c.charCodeAt(0),16777619)}return (h>>>0)/4294967295;}
const STATE_LABELS={UNSEEN:'未学习',LEARNING:'学习中',WEAK:'欠熟练',MASTERED:'已熟练',SKIPPED:'文本有误'};
function clipState(u){return Recognition.state(history[u.id]);}
function sourceLengthPool(){
 const l=$('lengthFilter').value,s=$('sourceFilter').value;
 return units.filter(u=>(s==='ALL'||u.origin_group===s)&&(l==='ALL'||(l==='SHORT'&&u.word_count<=12)||(l==='MEDIUM'&&u.word_count>=13)||(l==='MID_RANGE'&&u.word_count>=13&&u.word_count<=20)||(l==='LONG_RANGE'&&u.word_count>=21)));
}
function statusPool(){return sourceLengthPool().filter(u=>clipState(u)!=='SKIPPED'&&$('state'+clipState(u)).checked);}
function refreshCardState(){const el=$('masteryBadge');const state=current?clipState(current):'UNSEEN';const sub=current&&state==='WEAK'?(history[current.id]?.substate==='W1'?' · W1':' · W0'):'';el.textContent=current?'状态 · '+STATE_LABELS[state]+sub:'状态 · —';el.className='badge state-badge state-'+state.toLowerCase();}
function refreshDay(){const day=Recognition.dayKey();if(day!==roundDay){roundSeen.clear();roundDay=day;lastChosen=null;}return day;}
function chooseNext(){
 if(CloudSync.blocking()){emptyReason='首次云同步尚未读取服务器，请联网登录并确认同步状态后继续。';return null;}
 const day=refreshDay(),pool=statusPool().filter(u=>!roundSeen.has(u.id));const {n,r}=targets();const stats=Recognition.summarize(history,day);
 const kind=Recognition.nextKind(n,r,stats.newToday,stats.reviewToday,$('scheduleOrder').value,day+'|'+n+'|'+r);
 if(!kind){emptyReason='今日新／复习配额已完成，若要追加训练可提高目标；新一轮不会清空今日统计。';return null;}
 const unseen=pool.filter(u=>clipState(u)==='UNSEEN');
 const review=pool.filter(u=>clipState(u)!=='UNSEEN'&&($('sameDay').checked||(history[u.id]?.last_day||Recognition.dayKey(history[u.id]?.last_at))!==day));
 if(kind==='NEW'){
  if(!unseen.length){emptyReason='新条目配额尚未完成，但筛选范围内没有未学习刺激。请调整筛选或改为纯复习；不会自动改变新旧比例。';return null;}
  return unseen.sort((a,b)=>a.rank-b.rank||stableRank(a.id)-stableRank(b.id))[0];
 }
 const groups=Object.fromEntries(Recognition.REVIEW.map(s=>[s,review.filter(u=>clipState(u)===s)]));
 const weights=Object.fromEntries(Recognition.REVIEW.map(s=>[s,num('weight'+s,0,100)]));
 const group=Recognition.reviewState(groups,weights,stats.reviewByState);
 if(!group){emptyReason='复习配额尚未完成，但当前无可用复习条目（状态/权重/当日或本轮限制）。可调整筛选，或开启同日强化并开始新一轮；不会自动改为新题。';return null;}
 const candidates=groups[group];const older=(a,b)=>(Date.parse(history[a.id]?.last_at)||0)-(Date.parse(history[b.id]?.last_at)||0)||stableRank(a.id)-stableRank(b.id);
 return candidates.sort(older)[0];
}
function updateStats(){
 const day=refreshDay(),scoped=sourceLengthPool(),counts=Object.fromEntries(Recognition.STATES.map(s=>[s,0]));
 for(const u of scoped)counts[clipState(u)]++;
 const seen=units.filter(u=>!['UNSEEN','SKIPPED'].includes(clipState(u)));
 $('progressCount').textContent=`${seen.length} / ${units.length}`;$('sessionCount').textContent=session.filter(e=>e.grade!=='SKIP').length;$('uncertainCount').textContent=session.filter(e=>['DECODED','PARTIAL','FAILED'].includes(e.grade)).length;
 for(const state of Recognition.STATES){$('statusCount'+state).textContent=counts[state].toLocaleString('zh-CN');$('statusBar'+state).style.width=(scoped.length?counts[state]/scoped.length*100:0)+'%';}
 const scope=($('sourceFilter').value==='ALL'&&$('lengthFilter').value==='ALL')?'全题库':'当前来源／长度筛选';$('statusScope').textContent=`${scope} · ${scoped.length.toLocaleString('zh-CN')}条（不含状态筛选）`;
 $('statusProgress').setAttribute('aria-label',Recognition.STATES.map(s=>STATE_LABELS[s]+counts[s]+'条').join('，'));
 const w1=scoped.filter(u=>clipState(u)==='WEAK'&&history[u.id]?.substate==='W1').length;$('weakSubstates').textContent=`W0 已解码 ${counts.WEAK-w1} · W1 初步自动化 ${w1}`;
 const covered={};for(const u of seen){if(!covered[u.source_id])covered[u.source_id]=new Set();for(const [a,b] of (u.spans||[]))for(let i=a;i<b;i++)covered[u.source_id].add(i);}$('wordCount').textContent=Object.values(covered).reduce((a,b)=>a+b.size,0).toLocaleString('zh-CN');
 // Include all genuine attempts (including historical IDs retired by later corpus fixes).
 const stats=Recognition.summarize(history,day);dailySnapshot=stats;const {n,r}=targets();
 $('dailyNew').textContent=`${stats.newToday} / ${n}`;$('dailyReview').textContent=`${stats.reviewToday} / ${r}`;
 const recent=stats.first.slice(-100),pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
 const countGrade=(arr,g)=>arr.filter(e=>e.grade===g).length;
 $('firstReflex').textContent=pct(countGrade(recent,'REFLEX'),recent.length);$('reviewReflex').textContent=pct(countGrade(stats.reviews,'REFLEX'),stats.reviews.length);
 $('recentSample').textContent=`${recent.length} / 100`;
 for(const g of Recognition.GRADES)$('recent'+g).textContent=stats.recent[g];
 const master=stats.reviews.filter(e=>e.previous_state==='MASTERED');
 $('extraMetrics').textContent=`最近100条首次完整理解率 ${pct(stats.recent.REFLEX+stats.recent.DECODED,recent.length)} · 复习样本 ${stats.reviews.length} · 已熟练复测退级率 ${pct(master.filter(e=>e.new_state!=='MASTERED').length,master.length)}（${master.length}次复测）`;
 $('scheduleSummary').textContent=`${n}新 / ${r}旧 · ${$('scheduleOrder').selectedOptions[0]?.textContent||''} · ${$('sameDay').checked?'同日强化':'跨日复习'}`;
}
function isActivePlay(cardId,playId){return cardId===cardToken&&playId===activePlayId;}
function stopSound(){
 // Invalidate asynchronous callbacks BEFORE stopping the media: pause/load can fire
 // delayed play() rejections and error events in mobile browsers.
 activePlayId++;
 if(autoReplayTimer!==null){clearTimeout(autoReplayTimer);autoReplayTimer=null;}
 const previous=player;player=null;
 if(previous){
  previous.onerror=null;previous.onended=null;
  try{previous.pause();previous.removeAttribute('src');previous.load();}catch(e){}
 }
 activeTTSUtterance=null;
 try{speechSynthesis.cancel()}catch(e){}
 playing=false;dom.sound.classList.remove('playing');
}
function status(s,hint){dom.heading.textContent=s;if(hint!==undefined)dom.hint.textContent=hint;}
function onPlayEnd(cardId,playId){
 if(!isActivePlay(cardId,playId))return;
 playing=false;dom.sound.classList.remove('playing');if(playPhase==='blind')blindPlays++;else if(playPhase==='guided')guidedPlays++;playPhase=null;
 dom.listen.hidden=graded||(dom.revealArea.hidden&&blindPlays>=2);
 dom.reveal.hidden=!dom.revealArea.hidden||graded;
 refreshPlayCounts();
 if(!dom.revealArea.hidden){status('对照复听完成','检查刚才漏掉或听错的成分，然后进行自评。');}
 else{status('音频结束：先在脑中还原意义','完成独立回忆后，再查看原文。若几乎没听懂也照常揭示，不要凭空猜选项。');}
}
function ttsPlay(cardId,playId,text,voiceProfile){
 if(!isActivePlay(cardId,playId))return;ttsUsed=true;
 try{
  if(!('speechSynthesis' in window))throw new Error('浏览器不支持TTS');
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';u.rate=1.0;
  const voiceList=speechSynthesis.getVoices().filter(v=>v.lang&&v.lang.toLowerCase().startsWith('fr'));
  const want=voiceProfile==='male_normal'?'male':'female';
  const v=voiceList.find(v=>want==='female'?/female|amelie|audrey|lea|marie|hortense|celine|julie/i.test(v.name):(!/female/i.test(v.name)&&/male|thomas|paul|nicolas|antoine/i.test(v.name)))||voiceList[0];
  if(v)u.voice=v;
  activeTTSUtterance=u;
  u.onend=()=>{if(!isActivePlay(cardId,playId)||activeTTSUtterance!==u)return;activeTTSUtterance=null;onPlayEnd(cardId,playId);};
  u.onerror=()=>{
   if(!isActivePlay(cardId,playId)||activeTTSUtterance!==u)return;
   activeTTSUtterance=null;playing=false;dom.sound.classList.remove('playing');
   status('语音未自动播放','点击“听一次”重试；如在手机遇到自动播放限制，请先进行一次手动操作。');dom.listen.hidden=false;
  };
  speechSynthesis.speak(u);
 }catch(e){
  if(!isActivePlay(cardId,playId))return;
  playing=false;dom.sound.classList.remove('playing');status('播放失败',e.message||'请检查设备音频');dom.listen.hidden=false;
 }
}
function refreshPlayCounts(){ $('playCounts').textContent=`盲听 ${blindPlays}遍 · 对照 ${guidedPlays}遍`; }
function playAudio(isReplay=false){
 if(!current||graded||playing||(dom.revealArea.hidden&&blindPlays>=2))return;
 textGuard();stopSound();
 const cardId=cardToken,playId=activePlayId,voiceProfile=currentVoice,text=current.text;
 playPhase=dom.revealArea.hidden?'blind':'guided';playing=true;playedThisCard=true;if(isReplay)replays++;
 dom.sound.classList.add('playing');dom.listen.hidden=true;
 status(playPhase==='guided'?'对照原文复听中…':'纯听中…','注意动作、对象和逻辑关系，不需要完成逐字听写。');
 const path=`audio/broad/${current.audio_id||current.id}__${voiceProfile}.mp3`;
 if($('audioMode').value==='TTS'){ttsPlay(cardId,playId,text,voiceProfile);return;}
 const audio=new Audio(path);player=audio;audio.preload='auto';
 let fallbackStarted=false;
 const fallbackOnce=()=>{
  // Both onerror and play().catch may fire for ONE failed MP3. Also, an old
  // promise may reject after the user has replayed the SAME card.
  if(fallbackStarted||!isActivePlay(cardId,playId)||player!==audio)return;
  fallbackStarted=true;player=null;audio.onerror=null;audio.onended=null;
  try{audio.pause();audio.removeAttribute('src');audio.load();}catch(e){}
  ttsPlay(cardId,playId,text,voiceProfile);
 };
 audio.onended=()=>{if(!isActivePlay(cardId,playId)||player!==audio)return;onPlayEnd(cardId,playId);};
 audio.onerror=fallbackOnce;
 const onRejected=e=>{if(!isActivePlay(cardId,playId)||player!==audio)return;if(e?.name==='NotAllowedError'){stopSound();status('浏览器需要手动播放','点击“听一次”继续；不计为识别失败，也不会切换TTS。');dom.listen.hidden=false;}else fallbackOnce();};
 try{Promise.resolve(audio.play()).catch(onRejected);}catch(e){onRejected(e);}
}
function textGuard(){} // text is intentionally not shown until user reveals it
function cancelNext(){if(nextTimer!==null){clearTimeout(nextTimer);nextTimer=null;}}
function prepare(u){cancelNext();stopSound();cardToken++;current=u;graded=false;playedThisCard=false;replays=0;blindPlays=0;guidedPlays=0;playPhase=null;ttsUsed=false;refreshPlayCounts();dom.start.hidden=true;dom.listen.hidden=false;dom.reveal.hidden=true;dom.revealArea.hidden=true;$('nextCardBtn').hidden=true;$('contextArea').hidden=true;$('toggleContextBtn').textContent='完整来源上下文';document.querySelectorAll('[data-grade]').forEach(b=>b.disabled=false);$('skipBtn').disabled=!u;
 if(!u){refreshCardState();status('当前队列已暂停',emptyReason||'可以更换来源、长度、状态或调度筛选。');dom.listen.hidden=true;dom.source.textContent='—';dom.length.textContent='—';dom.seq.textContent='—';dom.cycle.textContent='—';dom.start.hidden=false;dom.start.textContent='▶ 继续训练';updateStats();return;}
 lastChosen=u.id;currentVoice=assignCardVoice();refreshVoiceBadge();refreshCardState();
 const label={AUTH_NEW:'NEW · 改革后真题',AUTH_OLD:'BEFORE · 改革前真题',SIMULATED:'STI · 模拟题',PREMYFUTURE_PREP:'PREMYFUTURE · 备考材料'};
 dom.source.textContent=label[u.origin_group]||u.origin_group;dom.length.textContent=`${u.word_count}词 · ${u.word_count<=12?'SHORT':u.word_count<=20?'MEDIUM':'LONG'}`;dom.seq.textContent=u.source_id;dom.cycle.textContent=clipState(u)==='UNSEEN'?'FIRST EXPOSURE':`重复${history[u.id]?.count||0}次`;status('准备纯听','最多两遍盲听；首遍实时完整理解才判REFLEX。');dom.info.textContent=u.v072_replaces?'0.7.3 已审校，未核对原音。':u.v070_replaces?'0.7.0已修复；保留来源溯源，非原音认证。':u.ocr_status==='OCR_CANDIDATE'?'OCR提取+质量筛选候选；如遇文本错误请标记跳过。':'既有整合语料；仍可能存在录入和断句错误。';
 if(typeof matchMedia==='function'&&matchMedia('(max-width:650px)').matches)$('card').scrollIntoView({block:'start',behavior:'instant'});
 playAudio();}
function reveal(){if(!current||graded||playing||blindPlays<1||!dom.revealArea.hidden)return;dom.revealArea.hidden=false;dom.reveal.hidden=true;dom.transcript.textContent=current.text;$('contextArea').textContent=(current.v073_replaces||current.v072_replaces||current.v070_replaces||current.v065_replaces)?('修复后片段：'+current.text+'\n\n原始来源全文（可能含转录错误）：'+(sources[current.source_id]?.text||'')):(sources[current.source_id]?.text||current.text);status('揭示原文：核对独立识别','评分基于揭示前；对照复听不能提升本轮评分。');refreshPlayCounts();if($('autoReplay').checked){const sourceCard=cardToken;autoReplayTimer=setTimeout(()=>{autoReplayTimer=null;if(cardToken===sourceCard&&current&&!graded&&!dom.revealArea.hidden&&!playing)playAudio(true)},850)}}
function grade(val){if(!current||graded||dom.revealArea.hidden||blindPlays<1||!Recognition.GRADES.includes(val))return;
 // A second blind playback is permitted: if the first was already REFLEX the user may still self-grade REFLEX.
 const u=current,at=new Date().toISOString();if(clipState(u)==='SKIPPED'||(!$('sameDay').checked&&history[u.id]?.last_day===Recognition.dayKey())){emptyReason='另一端已处理此条，已合并最新记录。';prepare(null);return;}const event={id:u.id,event_id:CloudSync.newId(),grade:val,at,day:Recognition.dayKey(),source_id:u.source_id,replays,blind_plays:blindPlays,guided_plays:guidedPlays,origin_group:u.origin_group,voice_profile:currentVoice,word_count:u.word_count,tts_used:ttsUsed};
 const [h,record]=Recognition.apply(history[u.id],event);history[u.id]=h;session.push(record);roundSeen.add(u.id);graded=true;stopSound();document.querySelectorAll('[data-grade]').forEach(b=>b.disabled=true);$('skipBtn').disabled=true;const stored=save();updateStats();refreshCardState();dom.listen.hidden=true;dom.reveal.hidden=true;dom.info.textContent='已记录独立识别评分；对照复听不计入掌握次数。';
 if(!stored){status('记录未保存到浏览器','请立即导出日志，不要刷新。');return;}
 CloudSync.mark(u.id);
 if($('autonext').checked){const token=cardToken;nextTimer=setTimeout(()=>{nextTimer=null;if(token===cardToken)prepare(chooseNext())},220)}else{$('nextCardBtn').hidden=false;status('已记录','点击“下一条”继续。')}
}
function skip(){if(!current||graded)return;const u=current,h=history[u.id]||{schema:7,count:0,grades:[],attempts:[]};h.skipped=true;h.mastery='SKIPPED';h.last_grade='SKIP';h.last_at=new Date().toISOString();h.last_day=Recognition.dayKey();history[u.id]=h;roundSeen.add(u.id);session.push({id:u.id,grade:'SKIP',at:h.last_at,source_id:u.source_id});if(!save()){graded=true;stopSound();$('skipBtn').disabled=true;updateStats();status('记录未保存到浏览器','请立即导出日志，不要刷新。');return;}CloudSync.mark(u.id);updateStats();prepare(chooseNext());}
function exportHistory(){const blob=new Blob([JSON.stringify({version:'0.7.3',exported:new Date().toISOString(),history,session},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`tef_broad_exposure_${Recognition.dayKey()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
async function importHistory(file){if(!file)return;if(CloudSync.bound()){alert('云同步绑定后禁止覆盖式导入。请在未绑定的浏览器先导入备份，再登录同一账户合并；旧基线不同则停止并提示。');$('importFile').value='';return;}try{const x=JSON.parse(await file.text());if(!['0.6.6','0.7.0','0.7.1','0.7.3','0.6.5','0.6.4','0.6.3','0.6.2'].includes(x.version)||!x.history||typeof x.history!=='object'||Array.isArray(x.history))throw Error('不是有效的曝光日志');if(!confirm('导入将替换当前0.7.3本地历史（不会覆盖0.6.6原始记录）。建议先导出备份。确定？'))return;const migrated=Recognition.migrate(Recognition.unpack(x.history));for(const h of Object.values(migrated)){if(!Recognition.STATES.includes(Recognition.state(h))||!Array.isArray(h.attempts))throw Error('日志状态格式不合法');}history=migrated;session=[];roundSeen.clear();if(!save())throw Error('导入在内存中完成，但持久化失败；请导出备份');cancelNext();stopSound();ready=false;current=null;cardToken++;prepare(null);$('migrationInfo').textContent='已导入并按0.7.3规则迁移日志。';updateStats();}catch(e){alert('导入失败：'+e.message);}finally{$('importFile').value='';}}
// Every required asset is verified separately, so a GitHub Pages deployment issue
// identifies the missing file instead of showing a generic 'load failed'.
async function fetchCorpusJSON(relativePath){
  const url=new URL(relativePath,document.baseURI);
  url.searchParams.set('broad_build','0730'); // defeat stale caches / old GitHub Pages JSON
  let response;
  try{response=await fetch(url.toString(),{cache:'no-store'});}
  catch(error){throw new Error(`${relativePath}: 网络请求失败（${error.message||error}）`);}
  if(!response.ok)throw new Error(`${relativePath}: HTTP ${response.status}；请确认该文件已推送到GitHub仓库的 data/ 目录，而不是嵌套文件夹。`);
  const raw=await response.text();
  let parsed;
  try{parsed=JSON.parse(raw);}catch(error){
    const hint=raw.trimStart().startsWith('<')?'服务器返回了HTML网页而不是JSON（通常是文件路径错误或404）。':'JSON不合法或传输不完整。';
    throw new Error(`${relativePath}: ${hint}`);
  }
  return parsed;
}
async function loadCorpus(){
  corpusReady=false;dom.start.disabled=true;dom.start.textContent='正在读取题库…';
  status('加载广域曝光题库…','正在依次检查 broad_units.json、broad_sources.json 和 broad_report.json。');
  try{
    if(location.protocol==='file:')throw new Error('当前通过 file:// 直接打开网页；浏览器通常禁止读取相邻的JSON文件。请双击 start_broad_local.bat 启动本地HTTP服务。');
    // Sequential loading gives deterministic error reporting. Do not silently continue
    // with an incomplete corpus: it would break source context and statistics.
    const unitData=await fetchCorpusJSON('data/broad_units.json');
    const sourceData=await fetchCorpusJSON('data/broad_sources.json');
    const rep=await fetchCorpusJSON('data/broad_report.json');
    if(!Array.isArray(unitData)||unitData.length===0)throw new Error('data/broad_units.json 内容不是非空题目数组。');
    if(!sourceData||typeof sourceData!=='object'||Array.isArray(sourceData))throw new Error('data/broad_sources.json 格式不正确。');
    for(const u of unitData){if(!u||!u.id||!u.source_id||!sourceData[u.source_id])throw new Error(`题库与原文不匹配：${u&&u.id||'未知刺激'}`);}
    if(rep.version!=='0.7.3'||unitData.length!==rep.clips_ready||unitData.filter(x=>x.quality_method==='v073_review').length!==rep.audio_new_ids)throw Error('页面与题库版本不一致，请等待部署完成后联网刷新。');
    units=unitData;sources=sourceData;report=rep;corpusReady=true;
    dom.source.textContent='语料加载完毕';status(`准备好：${units.length.toLocaleString()}条可训练clip`,'点击开始后将依次播放。法语文字只会在你选择查看后显示。');
    dom.start.disabled=false;dom.start.textContent='▶ 开始训练';updateStats();
  }catch(error){
    const msg=String(error&&error.message||error);
    status('题库加载失败',msg);
    dom.source.textContent='加载异常';
    dom.info.textContent='检查当前网页的 data/ 目录是否包含 broad_units.json、broad_sources.json、broad_report.json。修复并重新推送后点击「重试加载题库」；本地训练历史不会被清除。';
    dom.start.disabled=false;dom.start.textContent='↻ 重试加载题库';
    console.error('[BroadExposure] dataset load failed',error);
  }
}
// Only scheduling policy is shared; source, length, voice, state filters and audio remain local.
const SHARED_SETTINGS=['scheduleMode','dailyTotal','newTarget','reviewTarget','scheduleOrder','weightLEARNING','weightWEAK','weightMASTERED'];
function getSchedule(){return Object.fromEntries(SHARED_SETTINGS.map(id=>[id,$(id).value]));}
function setSchedule(s){if(!s||!Object.hasOwn({...PRESETS,CUSTOM:0},s.scheduleMode)||!['MIXED','ALTERNATE','NEW_FIRST','REVIEW_FIRST'].includes(s.scheduleOrder))throw Error('云端调度参数无效');for(const id of SHARED_SETTINGS){if(id==='scheduleMode'||id==='scheduleOrder')$(id).value=s[id];else{$(id).value=Math.max(0,Math.min(id.startsWith('weight')?100:10000,Math.floor(Number(s[id])||0)));}}setQuotaFromPreset();quotaInputs();saveSettings();updateStats();}
let wakeLock=null;
async function requestWakeLock(){if(!$('wakeLock').checked||document.hidden||!navigator.wakeLock||wakeLock)return;try{wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null});}catch(e){console.warn('Wake lock unavailable',e);}}
function initMobile(){const mobile=typeof matchMedia==='function'&&matchMedia('(max-width:650px)').matches;if(mobile)$('progressPanel').open=false;$('wakeLock').checked=localStorage.getItem('tef_v071_wake')==='1';$('wakeLock').onchange=()=>{localStorage.setItem('tef_v071_wake',$('wakeLock').checked?'1':'0');if($('wakeLock').checked)requestWakeLock();else wakeLock?.release().catch(()=>{});};document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ready)requestWakeLock();});}
async function init(){loadSettings();try{loadHistory();}catch(e){status('历史读取失败',e.message);dom.start.disabled=true;return;}
 await loadCorpus();
 filterIds.forEach(id=>$(id).addEventListener('change',()=>{
  if(id==='scheduleMode'||id==='dailyTotal')setQuotaFromPreset();
  if(id==='newTarget'||id==='reviewTarget'){ $('newTarget').value=num('newTarget');$('reviewTarget').value=num('reviewTarget');$('dailyTotal').value=num('newTarget')+num('reviewTarget'); }
  if(id.startsWith('weight'))$(id).value=num(id,0,100);quotaInputs();saveSettings();if(SHARED_SETTINGS.includes(id))CloudSync.settingsChanged();updateStats();
  // Settings affect next draw. Do not abort a blind attempt when a filter is edited.
  if(!current&&ready){dom.start.hidden=false;dom.start.textContent='▶ 按新设置继续';}
 }));
 dom.start.onclick=async()=>{if(!corpusReady){await loadCorpus();return;}ready=true;requestWakeLock();prepare(chooseNext())};dom.listen.onclick=()=>{if(!ready)ready=true;if(!current)prepare(chooseNext());else playAudio(true)};dom.reveal.onclick=reveal;$('replayBtn').onclick=()=>playAudio(true);$('toggleContextBtn').onclick=()=>{const a=$('contextArea');a.hidden=!a.hidden;$('toggleContextBtn').textContent=a.hidden?'完整来源上下文':'隐藏上下文';};
 document.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>grade(b.dataset.grade));$('skipBtn').onclick=skip;$('nextCardBtn').onclick=()=>prepare(chooseNext());$('exportBtn').onclick=exportHistory;$('importBtn').onclick=()=>$('importFile').click();$('importFile').onchange=e=>importHistory(e.target.files[0]);
 $('newRoundBtn').onclick=()=>{if(current&&!graded&&!confirm('开始新一轮将放弃当前未评分刺激，继续？'))return;roundSeen.clear();lastChosen=null;ready=true;if(corpusReady)prepare(chooseNext());};
 $('resetBtn').onclick=()=>{if(CloudSync.bound()){alert('云同步绑定后禁止清空共享历史。');return;}if(confirm('确定清空仅0.7.3本地曝光进度？旧版历史备份保留。')){history={};session=[];roundSeen.clear();save();ready=false;cancelNext();stopSound();cardToken++;current=null;emptyReason='记录已清空。点击继续训练。';prepare(null);updateStats();}};
 initMobile();
 CloudSync.init({getHistory:()=>history,getSchedule, setSchedule, applyRemote:changes=>{for(const [id,h] of Object.entries(changes))history[id]=h;if(!save())return false;updateStats();refreshCardState();return true;},onReady:()=>{if(!current&&corpusReady){dom.start.hidden=false;dom.start.textContent='▶ 开始 / 继续训练';}updateStats();}});
 document.addEventListener('keydown',e=>{if(e.target.closest('input,select,textarea,button,summary')||e.ctrlKey||e.metaKey)return;if(e.code==='Space'){e.preventDefault();if(!dom.start.hidden)dom.start.click();else if(!dom.reveal.hidden)reveal();else if(!dom.revealArea.hidden&&!graded)playAudio(true);}if(e.key.toLowerCase()==='r'&&current){e.preventDefault();playAudio(true)}});
}
if('serviceWorker' in navigator && location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
init();
