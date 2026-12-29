'use strict';
let scheduleContact=null,scheduleAccount=null,scheduleBusy=false,scheduleGeneration=0;
const scheduleLabels={pending:'Pendente',sending:'Enviando',sent:'Enviado',failed:'Falhou',uncertain:'Não confirmado',cancelled:'Cancelado'};
function scheduleFeedback(message,error=false){$('scheduleFeedback').textContent=message;$('scheduleFeedback').classList.toggle('danger',error);}
async function scheduleCall(action,extra={}){return request('CRM_SCHEDULE',{action,account:scheduleAccount,...extra});}
function localInputDate(d){return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
async function renderScheduled(){
 const generation=scheduleGeneration,r=await scheduleCall('list');
 if(generation!==scheduleGeneration||!$('scheduleDialog').open)return;
 if(!r.ok){scheduleFeedback(r.error||'Não foi possível consultar.',true);return;}
 const rows=r.rows.sort((a,b)=>Number(a.status!=='pending')-Number(b.status!=='pending')||b.due-a.due);
 $('scheduleRows').innerHTML=rows.length?rows.map(j=>`<article class="scheduled-row"><div><b>${E(db.contacts[j.key]?displayName(db.contacts[j.key]):'Contato')}</b><span class="scheduled-status ${E(j.status)}">${E(scheduleLabels[j.status]||j.status)}</span></div><time>${E(new Date(j.due).toLocaleString('pt-BR'))}</time><p>${E(j.text)}</p>${j.reason?`<small>${E(j.reason)}</small>`:''}${j.status==='pending'?`<button type="button" class="text-button danger" data-cancel-schedule="${E(j.id)}">Cancelar</button>`:''}</article>`).join(''):'<p class="none">Nenhuma mensagem agendada.</p>';
}
function openSchedule(key=null,text=''){
 if(!db.account){notify('Sincronize sua conta do WhatsApp primeiro.',true);return;}
 if(key&&(!realKey(key)||!db.contacts[key]||db.contacts[key].legacy)){notify('Selecione um contato WhatsApp válido.',true);return;}
 scheduleContact=key;scheduleAccount=db.account;scheduleGeneration++;
 $('scheduleForm').classList.toggle('hidden',!key);$('scheduleContext').textContent=key?'Para: '+displayName(db.contacts[key]):'Envios programados via WA-JS';
 $('scheduleText').value=text;$('scheduleDue').value=localInputDate(new Date(Date.now()+5*60000));$('scheduleRows').innerHTML='';scheduleFeedback('');
 $('scheduleDialog').showModal();renderScheduled();
}
$('scheduleCompose').addEventListener('click',()=>{if(selectedKey)openSchedule(selectedKey,$('messageInput').value);else notify('Selecione um contato.',true);});
$('schedulePreview').addEventListener('click',()=>{if(previewKey&&!previewSending)openSchedule(previewKey,$('previewReply').value);});
$('scheduledTasks').addEventListener('click',()=>openSchedule());
$('closeSchedule').addEventListener('click',()=>{if(!scheduleBusy)$('scheduleDialog').close();});
$('scheduleDialog').addEventListener('cancel',e=>{if(scheduleBusy)e.preventDefault();});
$('scheduleRefresh').addEventListener('click',renderScheduled);
$('scheduleForm').addEventListener('submit',async e=>{
 e.preventDefault();if(scheduleBusy||!scheduleContact)return;
 const due=new Date($('scheduleDue').value).getTime(),text=$('scheduleText').value;
 if(!Number.isFinite(due)||due<=Date.now()||!text.trim()){scheduleFeedback('Informe mensagem e horário futuro.',true);return;}
 scheduleBusy=true;const button=e.currentTarget.querySelector('button[type=submit]');button.disabled=true;
 try{const r=await scheduleCall('create',{key:scheduleContact,text,due});if(!r.ok)throw Error(r.error);$('scheduleForm').classList.add('hidden');scheduleFeedback('Mensagem agendada.');await renderScheduled();}catch(err){scheduleFeedback(err.message,true);}finally{scheduleBusy=false;button.disabled=false;}
});
$('scheduleRows').addEventListener('click',async e=>{const b=e.target.closest('[data-cancel-schedule]');if(!b||scheduleBusy)return;if(!confirm('Cancelar esta mensagem agendada?'))return;b.disabled=true;const r=await scheduleCall('cancel',{id:b.dataset.cancelSchedule});scheduleFeedback(r.ok?'Agendamento cancelado.':r.error,!r.ok);await renderScheduled();});
