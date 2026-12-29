'use strict';
importScripts('scheduler.js');
const CRM_URL=chrome.runtime.getURL('crm.html'),WA_URL='https://web.whatsapp.com/';
const COMMANDS=new Set(['STATUS','EVENTS','SNAPSHOT','LIST','OPEN_CHAT','SEND_TEXT','READ_MORE','AUDIO','DIAGNOSTIC','ARCHIVE_CHAT','UNARCHIVE_CHAT','DELETE_CHAT']);
let init=null;
async function getWhatsApp({create=false,focus=false}={}){
 const tabs=await chrome.tabs.query({url:'https://web.whatsapp.com/*'});
 if(tabs.length>1)throw Object.assign(Error('Mantenha somente uma aba do WhatsApp Web aberta.'),{code:'MULTIPLE_TABS'});
 let tab=tabs[0];if(!tab&&create)tab=await chrome.tabs.create({url:WA_URL,active:focus});
 if(tab&&focus){await chrome.windows.update(tab.windowId,{focused:true});await chrome.tabs.update(tab.id,{active:true});}return tab;
}
async function openCRM(){const tabs=await chrome.tabs.query({url:CRM_URL});if(tabs.length){await chrome.windows.update(tabs[0].windowId,{focused:true});await chrome.tabs.update(tabs[0].id,{active:true});}else await chrome.tabs.create({url:CRM_URL});}
chrome.action.onClicked.addListener(()=>openCRM().catch(()=>{}));
async function exec(id,func,args=[]){const r=await chrome.scripting.executeScript({target:{tabId:id},world:'MAIN',func,args});return r[0]?.result;}
async function ensure(id){
 const check=await exec(id,()=>{if(location.origin!=='https://web.whatsapp.com')return {bad:true};
 if(!window.WPP){window.WPPConfig={...(window.WPPConfig||{}),disableGoogleAnalytics:true,googleAnalyticsId:null,linkPreviewApiServers:[],deviceName:false,sendStatusToDevice:false,syncAllStatus:false,liveLocationLimit:0};return {installed:false};}
 return {installed:true,version:window.WPP.version,bridge:window.__hostCRM03?.version};});
 if(!check||check.bad)throw Object.assign(Error('Origem inválida.'),{code:'WRONG_ORIGIN'});
 if(check.installed&&check.version!=='4.8.6')throw Object.assign(Error('Outra versão WA-JS está carregada. Recarregue o WhatsApp.'),{code:'VERSION_CONFLICT'});
 if(!check.installed)await chrome.scripting.executeScript({target:{tabId:id},world:'MAIN',files:['vendor/wppconnect-wa.js']});
 if(check.bridge!=='0.3.1')await chrome.scripting.executeScript({target:{tabId:id},world:'MAIN',files:['bridge.js']});
}
async function route(msg,sender){
 if(sender.url!==CRM_URL)return {ok:false,error:'Origem não autorizada.'};
 if(msg.type==='CRM_OPEN_WA'||msg.type==='CRM_CONNECT'){await getWhatsApp({create:true,focus:msg.type==='CRM_OPEN_WA'});return {ok:true};}
 if(msg.type==='CRM_SCHEDULE')return scheduleRequest(msg);
 if(msg.type!=='CRM_BRIDGE'||!COMMANDS.has(msg.command))return {ok:false,error:'Comando inválido.'};
 if(['ARCHIVE_CHAT','DELETE_CHAT'].includes(msg.command)){
  const payload=msg.payload||{};
  return serializeSchedule(async()=>{
   const db=(await chrome.storage.local.get('hostCRM.v1'))['hostCRM.v1'];
   if(!db?.account||payload.account!==db.account||!db.contacts?.[payload.key]||db.contacts[payload.key].legacy)return {ok:false,code:'ACCOUNT_CHANGED',error:'Conta ou contato não confirmado.'};
   const rows=await readSchedule();if(rows.some(j=>j.account===payload.account&&j.key===payload.key&&['pending','sending'].includes(j.status)))return {ok:false,code:'HAS_SCHEDULE',error:'Cancele primeiro os agendamentos pendentes deste contato.'};
   return callBridge(msg.command,payload);
  });
 }
 return callBridge(msg.command,msg.payload||{});
}
async function callBridge(command,payload){
 const tab=await getWhatsApp();if(!tab)return {ok:false,code:'NO_TAB',error:'Abra o WhatsApp Web para conectar.'};
 if(!init){init=ensure(tab.id).finally(()=>{init=null;});}await init;
 const result=await exec(tab.id,async (command,payload)=>window.__hostCRM03?.dispatch(command,payload),[command,payload]);
 return result||{ok:false,code:'BRIDGE_UNAVAILABLE',error:'Motor indisponível. Recarregue o WhatsApp Web.'};
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{if(!msg?.type?.startsWith('CRM_'))return false;route(msg,sender).then(reply).catch(e=>reply({ok:false,code:e.code||'BRIDGE_UNAVAILABLE',error:e.code?e.message:'Motor indisponível. Recarregue o WhatsApp Web.'}));return true;});

// A single serialized writer owns the queue. No automatic retries or cross-account sends.
const ALARM='hostCRM.scheduled.tick';
let scheduleChain=Promise.resolve(),ticking=false,queueReady=false;
function serializeSchedule(fn){const task=scheduleChain.then(fn,fn);scheduleChain=task.catch(()=>{});return task;}
async function readSchedule(){
 const raw=(await chrome.storage.local.get(Scheduler.STORE))[Scheduler.STORE];
 const rows=Array.isArray(raw)?raw:[];
 if(!queueReady){const recovered=Scheduler.recover(rows);if(rows.some(j=>j.status==='sending'))await writeSchedule(recovered);queueReady=true;return recovered;}
 return rows;
}
async function writeSchedule(rows){await chrome.storage.local.set({[Scheduler.STORE]:rows});}
async function scheduleRequest(msg){
 return serializeSchedule(async()=>{
  const db=(await chrome.storage.local.get('hostCRM.v1'))['hostCRM.v1'];
  if(!db?.account||msg.account!==db.account)return {ok:false,error:'Conta diferente ou não identificada.'};
  const rows=await readSchedule();
  if(msg.action==='list')return {ok:true,rows:rows.filter(j=>j.account===db.account)};
  if(msg.action==='create'){const job=Scheduler.create(msg,db);await ensureAlarm();rows.push(job);await writeSchedule(rows);return {ok:true,job};}
  if(msg.action==='cancel'){const job=rows.find(j=>j.id===msg.id&&j.account===db.account&&j.status==='pending');if(!job)return {ok:false,error:'Somente agendamentos pendentes podem ser cancelados.'};job.status='cancelled';job.finishedAt=Date.now();await writeSchedule(rows);return {ok:true};}
  return {ok:false,error:'Operação de agendamento inválida.'};
 }).catch(e=>({ok:false,error:e.message||'Falha ao salvar agendamento.'}));
}
async function ensureAlarm(){if(!await chrome.alarms.get(ALARM))await chrome.alarms.create(ALARM,{periodInMinutes:1});}
async function timedSend(job){
 let timer;
 try{return await Promise.race([callBridge('SEND_TEXT',{account:job.account,key:job.key,text:job.text}).catch(e=>({ok:false,code:e.code||'BRIDGE_UNAVAILABLE'})),new Promise(resolve=>{timer=setTimeout(()=>resolve({ok:false,code:'TIMEOUT'}),45000);})]);}finally{clearTimeout(timer);}
}
async function tickSchedule(){
 if(ticking)return;ticking=true;
 try{
  const ids=await serializeSchedule(async() => Scheduler.dueJobs(await readSchedule(),Date.now()).map(j=>j.id));
  for(const id of ids){
   const job=await serializeSchedule(async()=>{
    const rows=await readSchedule(),j=rows.find(x=>x.id===id&&x.status==='pending');if(!j)return null;
    const now=Date.now(),db=(await chrome.storage.local.get('hostCRM.v1'))['hostCRM.v1'];
    if(now-j.due>Scheduler.GRACE||db?.account!==j.account||!db.contacts?.[j.key]||db.contacts[j.key].linkedTo||db.contacts[j.key].crmDisposition){
     Object.assign(j,Scheduler.expire(j,now));await writeSchedule(rows);return null;
    }
    j.status='sending';await writeSchedule(rows);return {...j};
   });
   if(!job)continue;
   const result=Scheduler.result(job,await timedSend(job));
   await serializeSchedule(async()=>{const rows=await readSchedule(),i=rows.findIndex(j=>j.id===id&&j.status==='sending');if(i>=0){rows[i]=result;await writeSchedule(rows);}});
  }
 }finally{ticking=false;}
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)tickSchedule().catch(()=>{});});
chrome.runtime.onStartup.addListener(()=>{ensureAlarm().then(tickSchedule).catch(()=>{});});
chrome.runtime.onInstalled.addListener(()=>{ensureAlarm().catch(()=>{});});
ensureAlarm().catch(()=>{});
