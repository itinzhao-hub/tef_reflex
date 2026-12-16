/* 0.7.1 — local-first sync, single-user Firestore. SDK loaded only if configured. */
'use strict';
const CloudSync=(()=>{
 const CONFIG=window.TEF_CLOUD_CONFIG||{},conf=CONFIG.firebase||{};
 const configured=!!(conf.apiKey&&conf.projectId&&conf.appId&&CONFIG.ownerUid&&!String(conf.apiKey).startsWith('PASTE_')&&!String(CONFIG.ownerUid).startsWith('PASTE_')&&conf.projectId!=='YOUR_PROJECT_ID');
 const BIND='tef_v071_cloud_binding',SCHEDULE='tef_v071_cloud_schedule';
 const identity=configured?conf.projectId+'|'+CONFIG.ownerUid:'';
 let binding=null,localSchedule=null,auth,db,F,A,uid=null,initialized=false,initializing=false,loaded=false,settingsLoaded=false,remoteSchedule=null,serverReady=false,settingsServerReady=false;
 let unsub=[],generation=0,dirty=new Set(),known=new Map(),running=false,failed='',timer=null,localError=false,retryTimer=null;
 let cb=null;
 const el=id=>document.getElementById(id);
 const get=(k)=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
 const put=(k,x)=>localStorage.setItem(k,JSON.stringify(x));
 const newId=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
 function message(s){el('cloudStatus').textContent=s;el('cloudStatus').title=s;}
 function update(){if(!configured){message(binding?'云同步配置不可用 · 本地记录保留':'仅本地 · 尚未配置Firebase');return;}if(failed){message('同步异常 · '+failed+'（本地记录保留）');return;}if(!uid){message(binding?'未登录 · 本地保存，登录后同步':'未登录 · 本地模式');return;}if(navigator.onLine===false){message('离线 · 本地保存 · 待同步 '+dirty.size);return;}if(!loaded||!settingsLoaded||!serverReady||!settingsServerReady){message('连接云端 / 等待服务器确认…');return;}message(dirty.size||schedulePending()||running?'同步中 · 待同步 '+dirty.size+' 个clip':'已同步 · '+new Date().toLocaleTimeString('zh-CN'));}
 function error(e){failed=e?.code?`${e.code}: ${e.message||''}`:String(e?.message||e);console.warn('[TEF cloud]',e);update();if(uid&&!localError&&['unavailable','deadline-exceeded','aborted','resource-exhausted'].includes(e?.code)&&retryTimer===null){retryTimer=setTimeout(()=>{retryTimer=null;if(uid&&navigator.onLine!==false)retry();},e.code==='resource-exhausted'?300000:15000);}}
 function bound(){return !!binding;}
 function blocking(){return !!binding&&!binding.initialSyncDone;}
 function schedulePending(){return !!localSchedule&&(!remoteSchedule||!SyncCore.eq(localSchedule,remoteSchedule));}
 function compareSettings(a,b){if(!a)return -1;if(!b)return 1;return a.at.localeCompare(b.at)||a.changeId.localeCompare(b.changeId);}
 function clipRef(id){return F.doc(db,'users',uid,'tefClips',id);}
 function settingsRef(){return F.doc(db,'users',uid,'tefSettings','schedule');}
 function mark(id){if(!binding)return;dirty.add(id);update();kick();}
 function settingsChanged(){if(!binding)return;try{localSchedule={v:1,at:new Date().toISOString(),changeId:newId(),settings:cb.getSchedule()};put(SCHEDULE,localSchedule);update();kick();}catch(e){error(e);}}
 function receiveSettings(value){if(value&& (value.v!==1||typeof value.at!=='string'||typeof value.changeId!=='string'||!value.settings))throw Error('云端调度格式无效');remoteSchedule=value;
  if(!localSchedule&&!value){localSchedule={v:1,at:new Date().toISOString(),changeId:newId(),settings:cb.getSchedule()};put(SCHEDULE,localSchedule);}
  else if(value&&compareSettings(value,localSchedule)>=0){if(!SyncCore.eq(cb.getSchedule(),value.settings))cb.setSchedule(value.settings);localSchedule=value;put(SCHEDULE,value);}
 }
 function currentWire(id){return SyncCore.wire(cb.getHistory()[id]);}
 function mergeIncoming(rows,full=false){const changes={};for(const [id,raw] of rows){const remote=SyncCore.normalize(raw),local=currentWire(id),merged=SyncCore.merge(local,remote);known.set(id,remote);
   if(!SyncCore.eq(local,merged))changes[id]=SyncCore.materialize(id,merged);
   if(!SyncCore.eq(remote,merged))dirty.add(id);else dirty.delete(id);
  }
  if(Object.keys(changes).length&&!cb.applyRemote(changes)){localError=true;throw Error('本地保存失败，请先导出日志并释放浏览器空间');}
  if(full)for(const id of Object.keys(cb.getHistory()))if(!known.has(id)&&!SyncCore.empty(currentWire(id)))dirty.add(id);
 }
 function checkInitial(){if(loaded&&settingsLoaded&&serverReady&&settingsServerReady&&!binding.initialSyncDone){binding={...binding,initialSyncDone:true};put(BIND,binding);cb.onReady();}update();kick();}
 function stop(){generation++;if(retryTimer!==null){clearTimeout(retryTimer);retryTimer=null;}if(timer!==null){clearTimeout(timer);timer=null;}for(const u of unsub)u();unsub=[];uid=null;loaded=settingsLoaded=serverReady=settingsServerReady=false;known.clear();dirty.clear();remoteSchedule=null;update();}
 function attach(user){stop();failed='';localError=false;if(!user){update();return;}
  if(user.uid!==CONFIG.ownerUid){error(Error('账户UID与配置不一致，禁止同步'));A.signOut(auth).catch(()=>{});return;}
  if(binding&&binding.identity!==identity){error(Error('本浏览器已绑定其他云项目，请使用独立浏览器配置文件'));return;}
  try{binding=binding||{identity,initialSyncDone:false};put(BIND,binding);localSchedule=get(SCHEDULE);uid=user.uid;const gen=generation;
   el('cloudEmail').value=user.email||'';el('cloudLogin').hidden=true;el('cloudLogout').hidden=false;el('cloudPassword').value='';el('cloudPassword').hidden=true;
   unsub.push(F.onSnapshot(F.collection(db,'users',uid,'tefClips'),{includeMetadataChanges:true},snap=>{if(gen!==generation)return;const wasReady=serverReady;serverReady=!snap.metadata.fromCache;if(!serverReady){update();return;}try{const rows=(loaded&&wasReady?snap.docChanges().filter(c=>c.type!=='removed').map(c=>c.doc):snap.docs).map(d=>[d.id,d.data()]);if(!loaded||!wasReady)known.clear();mergeIncoming(rows,!loaded||!wasReady);loaded=true;checkInitial();}catch(e){error(e);}},e=>{if(gen===generation)error(e);}));
   unsub.push(F.onSnapshot(settingsRef(),{includeMetadataChanges:true},snap=>{if(gen!==generation)return;settingsServerReady=!snap.metadata.fromCache;if(!settingsServerReady){update();return;}try{receiveSettings(snap.exists()?snap.data():null);settingsLoaded=true;checkInitial();}catch(e){error(e);}},e=>{if(gen===generation)error(e);}));
   update();
  }catch(e){error(e);}
 }
 function kick(){if(timer!==null||running||!uid||!loaded||!settingsLoaded||!serverReady||!settingsServerReady||failed||localError||navigator.onLine===false||(!dirty.size&&!schedulePending()))return;timer=setTimeout(()=>{timer=null;flush();},300);}
 async function flush(){if(running||!uid||!loaded||!settingsLoaded||!serverReady||!settingsServerReady||failed||localError||navigator.onLine===false)return;running=true;const gen=generation;update();try{
  // One transaction per dirty clip; the remote read prevents last-writer loss.
  // Limited batches keep the UI responsive and allow normal new scores during upload.
  const ids=[...dirty].slice(0,20);
  for(const id of ids){if(gen!==generation)break;const ref=clipRef(id),candidate=currentWire(id);
   if(SyncCore.empty(candidate)){dirty.delete(id);continue;}
   const merged=await F.runTransaction(db,async tx=>{const snap=await tx.get(ref),remote=snap.exists()?SyncCore.normalize(snap.data()):SyncCore.wire(null),result=SyncCore.merge(remote,candidate);if(!SyncCore.eq(remote,result))tx.set(ref,result);return result;});
   if(gen!==generation)break;mergeIncoming([[id,merged]]);
  }
  if(gen===generation&&schedulePending()){const candidate=localSchedule,ref=settingsRef();const result=await F.runTransaction(db,async tx=>{const snap=await tx.get(ref),remote=snap.exists()?snap.data():null;if(compareSettings(candidate,remote)>0){tx.set(ref,candidate);return candidate;}return remote;});if(gen===generation)receiveSettings(result);}
 }catch(e){if(gen===generation)error(e);}finally{running=false;update();kick();}}
 async function connect(){if(!configured||initializing||initialized)return;initializing=true;failed='';el('cloudLogin').disabled=true;message('加载 Firebase SDK…');try{const base='https://www.gstatic.com/firebasejs/12.11.0/';const [app,a,f]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')]);A=a;F=f;const instance=app.initializeApp(conf,'tef071');auth=A.getAuth(instance);db=F.getFirestore(instance);await A.setPersistence(auth,A.browserLocalPersistence);initialized=true;A.onAuthStateChanged(auth,user=>{if(!user){el('cloudLogin').hidden=false;el('cloudLogout').hidden=true;el('cloudPassword').hidden=false;}attach(user);},error);}catch(e){error(e);}finally{initializing=false;el('cloudLogin').disabled=false;update();}}
 async function login(){try{if(!configured)throw Error('请先配置 cloud-config.js');if(!confirm('此浏览器现有记录将与该账户合并，不会覆盖云端。首次请使用含最新进度的PC；另一设备建议使用空历史。继续？'))return;await connect();if(!initialized)return;const email=el('cloudEmail').value.trim(),password=el('cloudPassword').value;el('cloudPassword').value='';await A.signInWithEmailAndPassword(auth,email,password);}catch(e){error(e);}}
 async function retry(){failed='';localError=false;if(!initialized){await connect();return;}if(auth.currentUser){attach(auth.currentUser);}else update();}
 function init(callbacks){cb=callbacks;binding=get(BIND);localSchedule=get(SCHEDULE);el('cloudLogin').onclick=login;el('cloudLogout').onclick=async()=>{if(dirty.size||schedulePending()){if(!confirm('仍有待同步记录。退出后它们会留在本机，重新登录同一账户后补传。继续？'))return;}try{await A.signOut(auth);}catch(e){error(e);}};el('cloudRetry').onclick=retry;
  if(!configured){el('cloudLogin').disabled=true;el('cloudRetry').disabled=true;update();return;}
  if(binding&&binding.identity!==identity){error(Error('云项目与本地绑定不一致，禁止自动同步'));el('cloudLogin').disabled=true;return;}
  window.addEventListener('online',()=>{if(initialized)retry();else connect();});window.addEventListener('offline',update);document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(failed&&navigator.onLine!==false)retry();else kick();}});
  // Transactions fail offline. The complete local event log itself is the durable outbox.
  // A fresh server snapshot after reload compares every local clip, finding unsent events.
  connect();
 }
 return {init,mark,settingsChanged,bound,blocking,newId};
})();
