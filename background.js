'use strict';
const CRM_URL=chrome.runtime.getURL('crm.html'),WA_URL='https://web.whatsapp.com/';
const COMMANDS=new Set(['STATUS','EVENTS','SNAPSHOT','LIST','OPEN_CHAT','SEND_TEXT','READ_MORE','AUDIO','DIAGNOSTIC']);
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
 if(check.bridge!=='0.3.0')await chrome.scripting.executeScript({target:{tabId:id},world:'MAIN',files:['bridge.js']});
}
async function route(msg,sender){
 if(sender.url!==CRM_URL)return {ok:false,error:'Origem não autorizada.'};
 if(msg.type==='CRM_OPEN_WA'||msg.type==='CRM_CONNECT'){await getWhatsApp({create:true,focus:msg.type==='CRM_OPEN_WA'});return {ok:true};}
 if(msg.type!=='CRM_BRIDGE'||!COMMANDS.has(msg.command))return {ok:false,error:'Comando inválido.'};
 const tab=await getWhatsApp();if(!tab)return {ok:false,code:'NO_TAB',error:'Abra o WhatsApp Web para conectar.'};
 if(!init){init=ensure(tab.id).finally(()=>{init=null;});}await init;
 const result=await exec(tab.id,async (command,payload)=>window.__hostCRM03?.dispatch(command,payload),[msg.command,msg.payload||{}]);
 return result||{ok:false,code:'BRIDGE_UNAVAILABLE',error:'Motor indisponível. Recarregue o WhatsApp Web.'};
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{if(!msg?.type?.startsWith('CRM_'))return false;route(msg,sender).then(reply).catch(e=>reply({ok:false,code:e.code||'BRIDGE_UNAVAILABLE',error:e.code?e.message:'Motor indisponível. Recarregue o WhatsApp Web.'}));return true;});
