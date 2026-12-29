'use strict';
let cleanupPlan=[],cleanupBusy=false,hiddenBusy=false;
const cleanupLabels={ignored:'Ignorado',archived:'Arquivado',deleted:'Excluído no WhatsApp'};
function cleanupFeedback(message,error=false){$('cleanupFeedback').textContent=message;$('cleanupFeedback').classList.toggle('danger',error);}
function cleanupSelectedAction(){return $('cleanupForm').querySelector('input[name=cleanupAction]:checked').value;}
function updateCleanupConfirm(){
 const deletion=cleanupSelectedAction()==='delete';
 $('cleanupConfirmWrap').classList.toggle('hidden',!deletion);
 $('cleanupSubmit').textContent=deletion?'Excluir conversas':cleanupSelectedAction()==='archive'?'Arquivar conversas':'Ignorar no CRM';
 $('cleanupSubmit').classList.toggle('danger-action',deletion);
 $('cleanupSubmit').disabled=cleanupBusy||(deletion&&!$('cleanupConfirm').checked);
}
function openCleanup(keys){
 if(working||cleanupBusy){notify('Aguarde a operação atual.');return;}
 cleanupPlan=[...new Set(keys)].filter(key=>db.contacts[key]&&!db.contacts[key].linkedTo&&!Cleanup.hidden(db.contacts[key]));
 if(!cleanupPlan.length){notify('Selecione conversas primeiro.',true);return;}
 $('cleanupContext').textContent=cleanupPlan.length+' contato(s) único(s)';
 $('cleanupNames').innerHTML=cleanupPlan.map(k=>`<span>${E(displayName(db.contacts[k]))}</span>`).join('');
 $('cleanupForm').querySelector('input[value=ignore]').checked=true;
 $('cleanupConfirm').checked=false;$('cleanupResults').innerHTML='';cleanupFeedback('');
 $('cleanupForm').querySelector('.cleanup-options').classList.remove('hidden');
 $('cleanupNames').classList.remove('hidden');$('cleanupSubmit').classList.remove('hidden');
 updateCleanupConfirm();$('cleanupDialog').showModal();
}
function resetHiddenChat(){
 if(selectedKey&&Cleanup.hidden(db.contacts[selectedKey])){
  detailKey=null;selectedKey=null;state.active=null;historyKey=null;offlineMessages=[];transcriptRows={};renderedMessageSignature='';renderChat(true);
 }
}
async function saveCleanup(){
 const data=structuredClone(db);
 saveChain=saveChain.catch(()=>{}).then(()=>chrome.storage.local.set({[storeKey]:data}));
 await saveChain;
}
function repaintCleanup(){resetHiddenChat();renderList();renderOther();if(selectedKey)renderDetails(true);}
function appendCleanupResult(key,text,error=false){
 const row=document.createElement('div');row.className='cleanup-result'+(error?' danger':'');
 row.textContent=displayName(db.contacts[key])+': '+text;$('cleanupResults').appendChild(row);
}
$('bulkCleanup').addEventListener('click',()=>openCleanup(Cleanup.keysFromSelection(db,selectedPipelineItems())));
$('closeCleanup').addEventListener('click',()=>{if(!cleanupBusy)$('cleanupDialog').close();});
$('cleanupDialog').addEventListener('cancel',e=>{if(cleanupBusy)e.preventDefault();});
$('cleanupForm').addEventListener('change',e=>{if(e.target.name==='cleanupAction')$('cleanupConfirm').checked=false;updateCleanupConfirm();});
$('cleanupForm').addEventListener('submit',async e=>{
 e.preventDefault();if(cleanupBusy||working||!cleanupPlan.length)return;
 const action=cleanupSelectedAction(),keys=cleanupPlan.slice(),account=db.account;
 if(action==='delete'&&!$('cleanupConfirm').checked)return;
 if(action!=='ignore'&&(state.status!=='connected'||!account)){cleanupFeedback('Conecte o WhatsApp Web para esta ação.',true);return;}
 cleanupBusy=true;working=true;saveDetail();updateConnection();renderChat(false);
 $('closeCleanup').disabled=true;for(const input of $('cleanupForm').querySelectorAll('input,button[type=submit]'))input.disabled=true;
 cleanupFeedback('Verificando agendamentos e contatos…');$('cleanupResults').innerHTML='';
 let completed=0,failed=0,stopped=false;
 try{
  let scheduled=[];
  if(account){
   const r=await request('CRM_SCHEDULE',{action:'list',account});
   if(!r.ok||!Array.isArray(r.rows))throw Error('Não foi possível verificar os agendamentos. Nenhuma conversa alterada.');
   scheduled=r.rows;
  }
  for(const key of keys){
   if(stopped){failed++;appendCleanupResult(key,'Não processado. Confira o WhatsApp e tente novamente apenas os necessários.',true);continue;}
   const c=db.contacts[key];
   if(!c||c.linkedTo||Cleanup.hidden(c)||db.account!==account){failed++;appendCleanupResult(key,'Contato ou conta mudou.',true);continue;}
   if(scheduled.some(j=>j.key===key&&['pending','sending'].includes(j.status))){failed++;appendCleanupResult(key,'Cancele primeiro os agendamentos pendentes.',true);continue;}
   if(action!=='ignore'){
    if(!realKey(key)||c.legacy){failed++;appendCleanupResult(key,'Conversa WhatsApp não identificada.',true);continue;}
    cleanupFeedback('Processando '+(completed+failed+1)+' de '+keys.length+'…');
    const command=action==='delete'?'DELETE_CHAT':'ARCHIVE_CHAT';
    const r=await bridge(command,{key,...(action==='delete'?{confirmDelete:true}:{})});
    if(!r.ok||r.account!==account||r.key!==key||r.action!==command){
     failed++;const uncertain=!r.code||['ACTION_UNCERTAIN','TIMEOUT','BRIDGE_UNAVAILABLE','ACCOUNT_CHANGED'].includes(r.code);
     appendCleanupResult(key,uncertain?'Ação não confirmada. Confira no WhatsApp antes de repetir.':r.error||'Não foi possível executar.',true);
     if(uncertain)stopped=true;
     continue;
    }
   }
   Cleanup.hide(db,key,action==='ignore'?'ignored':action==='archive'?'archived':'deleted');
   try{await saveCleanup();completed++;appendCleanupResult(key,action==='ignore'?'Ignorado no CRM':action==='archive'?'Arquivado':'Excluído no WhatsApp');}
   catch{failed++;stopped=true;appendCleanupResult(key,'Falha ao persistir o estado local. Confira os dados antes de repetir.',true);}
  }
  cleanupFeedback(completed+' concluído(s) · '+failed+' não concluído(s).',failed>0);
  cleanupPlan=[];$('cleanupSubmit').classList.add('hidden');$('cleanupForm').querySelector('.cleanup-options').classList.add('hidden');$('cleanupConfirmWrap').classList.add('hidden');$('cleanupNames').classList.add('hidden');
 }catch(err){cleanupFeedback(err.message,true);}
 finally{
  cleanupBusy=false;working=false;$('closeCleanup').disabled=false;for(const input of $('cleanupForm').querySelectorAll('input,button[type=submit]'))input.disabled=false;
  updateCleanupConfirm();lastSeq=null;repaintCleanup();updateConnection();renderChat(false);await poll();
 }
});
function renderHidden(){
 const q=norm($('hiddenSearch').value),rows=Object.values(db.contacts).filter(c=>Cleanup.hidden(c)&&!c.linkedTo&&(!q||norm([displayName(c),c.name,c.number].join(' ')).includes(q)));
 $('hiddenRows').innerHTML=rows.length?rows.map(c=>`<div class="hidden-contact-row"><div><b>${E(displayName(c))}</b><small>${E(cleanupLabels[c.crmDisposition.reason])}</small></div><button type="button" class="button secondary" data-restore-contact="${E(c.key)}">${c.crmDisposition.reason==='archived'?'Desarquivar':c.crmDisposition.reason==='deleted'?'Reexibir ficha':'Reexibir'}</button></div>`).join(''):'<p class="none">Nenhuma conversa oculta neste filtro.</p>';
}
$('hiddenContacts').addEventListener('click',()=>{$('hiddenSearch').value='';$('hiddenFeedback').textContent='';renderHidden();$('hiddenDialog').showModal();});
$('hiddenSearch').addEventListener('input',renderHidden);
$('closeHidden').addEventListener('click',()=>{if(!hiddenBusy)$('hiddenDialog').close();});
$('hiddenDialog').addEventListener('cancel',e=>{if(hiddenBusy)e.preventDefault();});
$('hiddenRows').addEventListener('click',async e=>{
 const button=e.target.closest('[data-restore-contact]');if(!button||hiddenBusy||working)return;
 const key=button.dataset.restoreContact,c=db.contacts[key],reason=c?.crmDisposition?.reason;
 if(!Cleanup.hidden(c))return;
 if(reason==='deleted'&&!confirm('Reexibir somente a ficha comercial e dados locais? Isso não recupera a conversa excluída no WhatsApp.'))return;
 hiddenBusy=true;working=true;button.disabled=true;$('hiddenFeedback').textContent='';
 try{
  if(reason==='archived'){
   if(state.status!=='connected'||!db.account)throw Error('Conecte o WhatsApp Web para desarquivar.');
   const account=db.account,r=await bridge('UNARCHIVE_CHAT',{key});
   if(!r.ok||r.account!==account||r.key!==key||r.action!=='UNARCHIVE_CHAT')throw Error(r.error||'Desarquivamento não confirmado.');
  }
  Cleanup.restore(db,key);await saveCleanup();$('hiddenFeedback').textContent='Contato reexibido.';lastSeq=null;repaintCleanup();renderHidden();
 }catch(err){$('hiddenFeedback').textContent=err.message;button.disabled=false;}
 finally{hiddenBusy=false;working=false;updateConnection();renderChat(false);await poll();}
});
