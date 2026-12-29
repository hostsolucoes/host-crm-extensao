// Owns only scheduled manual text messages; independent of commercial data.
'use strict';
const Scheduler=(()=>{
 const STORE='hostCRM.scheduled.v1',GRACE=120000;
 const realKey=k=>typeof k==='string'&&/^wa:\d+(?:[.:]\d+)?@(c\.us|lid)$/.test(k);
 const realAccount=a=>typeof a==='string'&&/^\d+(?:[.:]\d+)?@(c\.us|lid)$/.test(a);
 function create(input,db,now=Date.now(),id=crypto.randomUUID()){
  const {account,key,text,due}=input||{};
  if(!realAccount(account)||account!==db?.account||!realKey(key)||!db.contacts?.[key]||db.contacts[key].legacy||db.contacts[key].linkedTo||db.contacts[key].crmDisposition)throw Error('Conta ou contato não confirmado.');
  if(typeof text!=='string'||!text.trim()||text.length>6000)throw Error('Informe uma mensagem de até 6000 caracteres.');
  if(!Number.isSafeInteger(due)||due<=now)throw Error('Escolha uma data e hora futuras.');
  return {id,account,key,text,due,createdAt:now,status:'pending'};
 }
 function result(job,r,now=Date.now()){
  if(r?.ok&&r.account===job.account&&Number.isFinite(Number(r.ack))&&Number(r.ack)>=1)return {...job,status:'sent',finishedAt:now,sentId:r.sentId};
  const safe=['NO_TAB','MULTIPLE_TABS','ACCOUNT_CHANGED','NO_ACCOUNT','NOT_FOUND','BAD_KEY','BAD_TEXT','BUSY','LOGIN','LOADING','VERSION_CONFLICT','WRONG_ORIGIN'];
  return {...job,status:safe.includes(r?.code)?'failed':'uncertain',finishedAt:now,reason:safe.includes(r?.code)?'Envio não executado: '+r.code:'Envio não confirmado. Confira o WhatsApp antes de reagendar.'};
 }
 function recover(rows,now=Date.now()){return rows.map(j=>j.status==='sending'?{...j,status:'uncertain',finishedAt:now,reason:'Execução interrompida. Confira o WhatsApp antes de reagendar.'}:j);}
 function expire(job,now){return {...job,status:'failed',finishedAt:now,reason:'Horário não atendido: Chrome ou WhatsApp indisponível.'};}
 function dueJobs(rows,now){return rows.filter(j=>j.status==='pending'&&j.due<=now).sort((a,b)=>a.due-b.due);}
 return {STORE,GRACE,create,result,recover,expire,dueJobs};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Scheduler;
