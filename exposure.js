'use strict';
const $=id=>document.getElementById(id);
const HISTORY_KEY='tef_broad_exposure_v062_history';
const SETTINGS_KEY='tef_broad_exposure_v062_settings';
let units=[],sources={},report={},history={},session=[],current=null,player=null,playing=false,ready=false,playedThisCard=false,replays=0,cardToken=0;
// The voice alternates between successive *cards*, not replays of a single card.
let currentVoice='female_normal',nextAutoVoice='female_normal',corpusReady=false;
// Each playback attempt gets a unique generation, even when the card is unchanged.
// Stale Audio.play() rejections and media error events must never activate TTS.
let activePlayId=0,activeTTSUtterance=null,autoReplayTimer=null;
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
const filterIds=['sourceFilter','lengthFilter','scheduleMode','audioMode','voiceSelect','autonext','autoReplay'];
function saveSettings(){const s={voiceSchema:'dual_normal_v1'};filterIds.forEach(id=>s[id]=$(id).type==='checkbox'?$(id).checked:$(id).value);localStorage.setItem(SETTINGS_KEY,JSON.stringify(s));}
function loadSettings(){try{const s=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}');filterIds.forEach(id=>{if(s[id]!==undefined){if($(id).type==='checkbox')$(id).checked=!!s[id];else $(id).value=s[id];}});if(s.voiceSchema!=='dual_normal_v1'||!['alternate_normal','female_normal','male_normal'].includes($('voiceSelect').value))$('voiceSelect').value='alternate_normal';}catch(e){$('voiceSelect').value='alternate_normal';} }
function save(){localStorage.setItem(HISTORY_KEY,JSON.stringify(history));}
function stableRank(id){let h=2166136261;for(const c of id){h=Math.imul(h^c.charCodeAt(0),16777619)}return (h>>>0)/4294967295;}
// Each item's category priority is honored when selecting unseen clips.
function chooseNext(){let pool=units.filter(u=>{let l=$('lengthFilter').value;return ($('sourceFilter').value==='ALL'||u.origin_group===$('sourceFilter').value)&&(l==='ALL'||(u.word_count<=12?'SHORT':'MEDIUM')===l);});
 if(!pool.length)return null;
 pool=pool.filter(u=>!history[u.id]?.skipped);const unseen=pool.filter(u=>!history[u.id]); const seen=pool.filter(u=>!!history[u.id]);
 const mode=$('scheduleMode').value;
 const dueReview=seen.filter(u=>['MISREAD','UNKNOWN','PARTIAL'].includes(history[u.id].last_grade));
 const rankSort=(a,b)=>a.rank-b.rank||stableRank(a.id)-stableRank(b.id);
 if(mode==='REVIEW'){if(!seen.length)return null;return seen.sort((a,b)=>(history[a.id].count-history[b.id].count)||((history[a.id].last_grade==='CLEAR')?1:-1)||stableRank(a.id)-stableRank(b.id))[0];}
 if(mode==='NEW_FIRST'&&unseen.length)return unseen.sort(rankSort)[0];
 if(mode==='SMART'&&unseen.length&&(Math.random()<.8||!dueReview.length))return unseen.sort(rankSort)[0];
 if(dueReview.length){dueReview.sort((a,b)=>(history[a.id].count-history[b.id].count)||stableRank(a.id)-stableRank(b.id));return dueReview[0];}
 if(unseen.length)return unseen.sort(rankSort)[0];
 return seen.sort((a,b)=>(history[a.id].count-history[b.id].count)||stableRank(a.id)-stableRank(b.id))[0];
}
function getStats(){const all=units.length,seen=units.filter(u=>history[u.id]&&!history[u.id].skipped),weak=session.filter(r=>r.grade!=='CLEAR'&&r.grade!=='SKIP').length;return {all,seen:seen.length,weak};}
function updateStats(){const {all,seen,weak}=getStats();$('progressCount').textContent=`${seen} / ${all}`;$('sessionCount').textContent=session.length;$('uncertainCount').textContent=weak;
 // Word positions are deduplicated within each source, not across unrelated originals.
 const covered={};for(const u of units){if(!history[u.id]||history[u.id].skipped)continue;if(!covered[u.source_id])covered[u.source_id]=new Set();for(const pair of (u.spans||[]))for(let i=pair[0];i<pair[1];i++)covered[u.source_id].add(i);}
 const count=Object.values(covered).reduce((a,b)=>a+b.size,0);$('wordCount').textContent=count.toLocaleString('zh-CN');}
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
 playing=false;dom.sound.classList.remove('playing');dom.listen.hidden=false;
 dom.reveal.hidden=!dom.revealArea.hidden;
 if(!dom.revealArea.hidden){status('对照复听完成','检查刚才漏掉或听错的成分，然后进行自评。');}
 else{status('音频结束：先在脑中还原意义','完成独立回忆后，再查看原文。若几乎没听懂也照常揭示，不要凭空猜选项。');}
}
function ttsPlay(cardId,playId,text,voiceProfile){
 if(!isActivePlay(cardId,playId))return;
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
function playAudio(isReplay=false){
 if(!current)return;
 textGuard();stopSound();
 const cardId=cardToken,playId=activePlayId,voiceProfile=currentVoice,text=current.text;
 playing=true;playedThisCard=true;if(isReplay)replays++;
 dom.sound.classList.add('playing');dom.listen.hidden=true;
 status(isReplay?'对照原文复听中…':'纯听中…','注意动作、对象和逻辑关系，不需要完成逐字听写。');
 const path=`audio/broad/${current.id}__${voiceProfile}.mp3`;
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
 try{Promise.resolve(audio.play()).catch(fallbackOnce);}catch(e){fallbackOnce();}
}
function textGuard(){} // text is intentionally not shown until user reveals it
function prepare(u){stopSound();cardToken++;current=u;playedThisCard=false;replays=0;dom.start.hidden=true;dom.listen.hidden=false;dom.reveal.hidden=true;dom.revealArea.hidden=true;$('nextCardBtn').hidden=true;$('contextArea').hidden=true;$('toggleContextBtn').textContent='完整来源上下文';
 if(!u){status('该筛选下暂无可用刺激','可以更换来源或长度筛选。');dom.listen.hidden=true;dom.reveal.hidden=true;dom.source.textContent='—';return;}
 currentVoice=assignCardVoice();refreshVoiceBadge();
 const label={AUTH_NEW:'NEW · 改革后真题',AUTH_OLD:'BEFORE · 改革前真题',SIMULATED:'STI · 模拟题',PREMYFUTURE_PREP:'PREMYFUTURE · 备考材料'};
 dom.source.textContent=label[u.origin_group]||u.origin_group;dom.length.textContent=`${u.word_count}词 · ${u.word_count<=12?'SHORT':'MEDIUM'}`;dom.seq.textContent=u.source_id;dom.cycle.textContent=history[u.id]?`重复${history[u.id].count}次`:'FIRST EXPOSURE';status('准备纯听','不阅读文字；听完后先快速复述自己听懂的核心信息。');dom.info.textContent=u.ocr_status==='OCR_CANDIDATE'?'OCR候选：如果原文存在明显识别错误，请跳过该条。':'来源原文已保存；自评只代表听觉理解，不是考试分数。';
 playAudio();}
function reveal(){if(!current||!playedThisCard)return;dom.revealArea.hidden=false;dom.reveal.hidden=true;dom.transcript.textContent=current.text;$('contextArea').textContent=sources[current.source_id]?.text||current.text;status('揭示原文：核对真正听懂了什么','留意以前没识别出的名词、形容词、动作和短语，不只看考点。');if($('autoReplay').checked){const sourceCard=cardToken;autoReplayTimer=setTimeout(()=>{autoReplayTimer=null;if(cardToken===sourceCard&&current&&!dom.revealArea.hidden&&!playing)playAudio(true)},850)}}
function grade(val){if(!current)return;let u=current;const h=history[u.id]||{count:0,grades:[]};h.count++;h.last_grade=val;h.grades.push(val);if(h.grades.length>30)h.grades.shift();h.last_at=new Date().toISOString();h.replays=(h.replays||0)+replays;history[u.id]=h;session.push({id:u.id,grade:val,at:h.last_at,source_id:u.source_id,replays,origin_group:u.origin_group,voice_profile:currentVoice});save();updateStats();dom.info.textContent=val==='MISREAD'?'已标记「误解型」，后续会在盲听复习中优先出现。':'已记录；继续优先首次曝光。';if($('autonext').checked){setTimeout(()=>prepare(chooseNext()),220)}else{stopSound();dom.listen.hidden=true;dom.reveal.hidden=true;$('nextCardBtn').hidden=false;status('已记录','点击“下一条”继续。')} }
function exportHistory(){const blob=new Blob([JSON.stringify({version:'0.6.2',exported:new Date().toISOString(),history,session},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`tef_broad_exposure_${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(a.href)}
// Every required asset is verified separately, so a GitHub Pages deployment issue
// identifies the missing file instead of showing a generic 'load failed'.
async function fetchCorpusJSON(relativePath){
  const url=new URL(relativePath,document.baseURI);
  url.searchParams.set('broad_build','0622'); // defeat stale caches / old GitHub Pages JSON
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
    units=unitData;sources=sourceData;report=rep;corpusReady=true;
    dom.source.textContent='语料加载完毕';status(`准备好：${units.length.toLocaleString()}条新曝光clip`,'点击开始后将依次播放。法语文字只会在你选择查看后显示。');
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
async function init(){loadSettings();try{history=JSON.parse(localStorage.getItem(HISTORY_KEY)||'{}');if(!history||Array.isArray(history))history={};}catch(e){history={};}
 await loadCorpus();
 filterIds.forEach(id=>$(id).addEventListener('change',()=>{saveSettings();if(id==='voiceSelect'&&current&&['female_normal','male_normal'].includes($('voiceSelect').value)){currentVoice=$('voiceSelect').value;refreshVoiceBadge();}if(['sourceFilter','lengthFilter','scheduleMode'].includes(id)&&ready)prepare(chooseNext())}));
 dom.start.onclick=async()=>{if(!corpusReady){await loadCorpus();return;}ready=true;prepare(chooseNext())};dom.listen.onclick=()=>{if(!ready)ready=true;if(!current)prepare(chooseNext());else playAudio(true)};dom.reveal.onclick=reveal;$('replayBtn').onclick=()=>playAudio(true);$('toggleContextBtn').onclick=()=>{const a=$('contextArea');a.hidden=!a.hidden;$('toggleContextBtn').textContent=a.hidden?'完整来源上下文':'隐藏上下文';};
 document.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>grade(b.dataset.grade));$('skipBtn').onclick=()=>{if(current){const h=history[current.id]||{count:0,grades:[]};h.skipped=true;h.last_grade='SKIP';h.last_at=new Date().toISOString();history[current.id]=h;session.push({id:current.id,grade:'SKIP',at:h.last_at});save();updateStats()}prepare(chooseNext())};$('nextCardBtn').onclick=()=>prepare(chooseNext());$('exportBtn').onclick=exportHistory;$('resetBtn').onclick=()=>{if(confirm('确定清空仅广域曝光模式的记录？旧反射训练历史不会受影响。')){history={};session=[];save();updateStats();if(ready)prepare(chooseNext())}};
 document.addEventListener('keydown',e=>{if(e.target.closest('input,select,textarea')||e.ctrlKey||e.metaKey)return;if(e.code==='Space'){e.preventDefault();if(dom.start.hidden===false)dom.start.click();else if(!dom.reveal.hidden)reveal();else if(!dom.revealArea.hidden)playAudio(true);}if(e.key.toLowerCase()==='r'&&current){e.preventDefault();playAudio(true)}});
}
if('serviceWorker' in navigator && location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
init();
