// Persistent cache of retrieved messages, separated by account and stable chat ID.
'use strict';
const historyCache=(()=>{
 let opening=null;
 function open(){if(!opening)opening=new Promise((resolve,reject)=>{const r=indexedDB.open('hostCRM.history.v1',2);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('conversations'))r.result.createObjectStore('conversations');if(!r.result.objectStoreNames.contains('transcripts'))r.result.createObjectStore('transcripts');};r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};r.onblocked=()=>reject(Error('Feche outras abas do CRM e recarregue para atualizar o histórico.'));r.onerror=()=>reject(r.error);}).catch(e=>{opening=null;throw e;});return opening;}
 async function get(account,key){const db=await open();return new Promise((resolve,reject)=>{const r=db.transaction('conversations','readonly').objectStore('conversations').get([account,key]);r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error);});}
 async function put(account,key,messages){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('conversations','readwrite'),store=tx.objectStore('conversations'),r=store.get([account,key]);r.onsuccess=()=>store.put(mergeMessageRows(r.result||[],messages).filter(m=>!m.protected),[account,key]);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('cache abortado'));});}
 async function getTranscripts(account,key){const db=await open();return new Promise((resolve,reject)=>{const r=db.transaction('transcripts','readonly').objectStore('transcripts').get([account,key]);r.onsuccess=()=>resolve(r.result||{});r.onerror=()=>reject(r.error);});}
 async function putTranscript(account,key,messageId,value){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('transcripts','readwrite'),store=tx.objectStore('transcripts'),r=store.get([account,key]);r.onsuccess=()=>store.put({...r.result,[messageId]:value},[account,key]);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('cache abortado'));});}
 return {get,put,getTranscripts,putTranscript};
})();
function mergeMessageRows(a,b){const map=new Map();for(const m of [...(a||[]),...(b||[])])if(m?.id)map.set(m.id,m);return [...map.values()].sort((x,y)=>(x.timestamp||0)-(y.timestamp||0));}
if(typeof module!=='undefined'&&module.exports)module.exports={mergeMessageRows};
