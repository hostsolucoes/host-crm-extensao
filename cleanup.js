// CRM-only disposition. A hidden contact never loses its commercial records or cached data.
'use strict';
const Cleanup=(()=>{
 const reasons=['ignored','archived','deleted'];
 const hidden=c=>reasons.includes(c?.crmDisposition?.reason);
 function keysFromSelection(db,items){
  const keys=new Set();
  for(const item of items||[]){
   const key=item.kind==='contact'?item.id:item.kind==='opportunity'?db.opportunities[item.id]?.contactKey:null;
   const c=db.contacts[key];if(c&&!c.linkedTo&&!hidden(c))keys.add(key);
  }
  return [...keys];
 }
 function hide(db,key,reason,now=Date.now()){
  const c=db.contacts[key];if(!c||c.linkedTo||!reasons.includes(reason))throw Error('Contato indisponível.');
  c.crmDisposition={reason,at:now,lastTimestamp:Math.max(Number(c.timestamp)||0,Math.floor(now/1000))};
 }
 function restore(db,key){const c=db.contacts[key];if(!c||!hidden(c))return false;delete c.crmDisposition;return true;}
 function reconcile(previous,incoming,merged){
  // Deleted chat can return only on genuinely new WhatsApp activity, not stale synchronization.
  if(previous?.crmDisposition?.reason==='deleted'&&Number(incoming?.timestamp)>previous.crmDisposition.lastTimestamp)delete merged.crmDisposition;
  return merged;
 }
 return {hidden,keysFromSelection,hide,restore,reconcile};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Cleanup;
