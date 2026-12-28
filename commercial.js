// Commercial data model. Stable IDs, independent opportunities, safe migration.
'use strict';
const Commercial=(()=>{
 const stages=[{id:'new',label:'Novo contato',color:'#8a9aa1'},{id:'qualify',label:'Qualificação',color:'#5295a9'},{id:'negotiation',label:'Negociação',color:'#806cb5'},{id:'proposal',label:'Proposta enviada',color:'#d0a04f'},{id:'won',label:'Cliente',color:'#32977c'},{id:'lost',label:'Sem oportunidade',color:'#ab6570'}];
 const units=[{id:'windel',label:'Windel',color:'#3479a8'},{id:'host-apps',label:'Host Apps',color:'#806cb5'},{id:'host-ia',label:'Host IA',color:'#32977c'},{id:'host-90',label:'Host 90',color:'#d0a04f'},{id:'prestadores',label:'Prestadores',color:'#7e8d94'}];
 const text=x=>String(x??'').trim();
 const color=x=>/^#[0-9a-f]{6}$/i.test(x)?x:'#82939b';
 const normal=x=>text(x).toLocaleLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
 const initial=()=>({units:structuredClone(units),stages:structuredClone(stages),opportunities:{},commercialSchema:2});
 function migrate(db){
  if(db.commercialSchema===2)return false;
  const previous=db.meta||{};Object.assign(db,initial());
  for(const [key,m] of Object.entries(previous)){
   if(!db.contacts?.[key]||db.contacts[key].linkedTo)continue;
   if(!m||!(m.stage&&m.stage!=='new'||text(m.company)||text(m.notes)||text(m.action)||text(m.due)))continue;
   const stageId=stages.some(s=>s.id===m.stage)?m.stage:'new';
   const id='legacy:'+key;
   db.opportunities[id]={id,contactKey:key,unitId:'',stageId,title:'Oportunidade anterior',notes:'',action:text(m.action),due:text(m.due),done:!!m.done,createdAt:Date.now(),updatedAt:Date.now(),migrated:true};
  }
  return true;
 }
 function nameFor(db,c){return text(db.meta?.[c?.key]?.displayName)||text(c?.name)||text(c?.number)||'Contato WhatsApp';}
 function setIdentity(db,key,displayName,company){if(!db.contacts[key]||db.contacts[key].linkedTo)throw Error('Contato indisponível.');const name=text(displayName),org=text(company);if(name.length>150||org.length>150)throw Error('Nome e empresa devem ter até 150 caracteres.');db.meta[key]={...(db.meta[key]||{}),displayName:name,company:org};return db.meta[key];}
 function companies(db){const found=new Map();for(const m of Object.values(db.meta||{})){const name=text(m.company);if(name&&!found.has(normal(name)))found.set(normal(name),name);}return [...found.values()].sort((a,b)=>a.localeCompare(b,'pt-BR'));}
 function forContact(db,key){return Object.values(db.opportunities).filter(o=>o.contactKey===key);}
 function matches(o,filter){return filter==='all'||(filter==='unassigned'?!o.unitId:filter==='none'?false:o.unitId===filter);}
 function contactMatches(db,key,filter){const arr=forContact(db,key);return filter==='all'||(filter==='none'?!arr.length:arr.some(o=>matches(o,filter)));}
 function pendingContacts(db,contacts,filter){if(!['all','none'].includes(filter))return [];const assigned=new Set(Object.values(db.opportunities).map(o=>o.contactKey));return contacts.filter(c=>!c.linkedTo&&!assigned.has(c.key));}
 function entryStage(db){return db.stages.find(s=>s.id==='new')?.id||db.stages[0]?.id;}
 function newId(){return crypto.randomUUID();}
 function createOrEdit(db,id,contactKey,values){
  if(!db.contacts[contactKey]||db.contacts[contactKey].linkedTo)throw Error('Contato indisponível.');
  const old=id?db.opportunities[id]:null;if(id&&(!old||old.contactKey!==contactKey))throw Error('Oportunidade não encontrada.');
  const unitId=text(values.unitId),stageId=text(values.stageId),title=text(values.title),action=text(values.action),due=text(values.due);
  if(title.length>150)throw Error('O título deve ter até 150 caracteres.');
  if(unitId&&!db.units.some(u=>u.id===unitId))throw Error('Unidade de negócio inválida.');
  if(!db.stages.some(s=>s.id===stageId))throw Error('Etapa inválida.');
  if(due&&!/^\d{4}-\d{2}-\d{2}$/.test(due))throw Error('Data inválida.');
  const done=!!action&&!!values.done;
  const key=id||newId(),now=Date.now();
  return db.opportunities[key]={...old,id:key,contactKey,unitId,stageId,title,notes:text(values.notes).slice(0,10000),action:action.slice(0,200),due,done:old&&(old.action!==action||old.due!==due)?false:done,createdAt:old?.createdAt||now,updatedAt:now};
 }
 function move(db,id,stageId){const o=db.opportunities[id];if(!o||!db.stages.some(s=>s.id===stageId))return false;o.stageId=stageId;o.updatedAt=Date.now();return true;}
 function bulkMove(db,items,stageId,values={}){
  if(!db.stages.some(s=>s.id===stageId))throw Error('Etapa inválida.');
  const seen=new Set(),opps=[],contacts=[];
  for(const item of items){const token=item.kind+':'+item.id;if(seen.has(token))continue;seen.add(token);
   if(item.kind==='opportunity'){const o=db.opportunities[item.id];if(!o||!db.contacts[o.contactKey]||db.contacts[o.contactKey].linkedTo)throw Error('Uma oportunidade não está mais disponível. Atualize a seleção.');opps.push(o);}
   else if(item.kind==='contact'){if(!db.contacts[item.id]||db.contacts[item.id].linkedTo||forContact(db,item.id).length)throw Error('Um contato não está mais disponível para classificação. Atualize a seleção.');if(stageId!==entryStage(db))contacts.push(item.id);}
   else throw Error('Seleção inválida.');
  }
  const draft={...db,opportunities:{...db.opportunities}};
  for(const key of contacts)createOrEdit(draft,null,key,{title:values.title,unitId:values.unitId,stageId});
  let moved=0;for(const o of opps)if(o.stageId!==stageId){draft.opportunities[o.id]={...o,stageId,updatedAt:Date.now()};moved++;}
  db.opportunities=draft.opportunities;return {moved,created:contacts.length};
 }
 function saveItem(db,kind,id,label,hex){
  if(!['units','stages'].includes(kind))throw Error('Cadastro inválido.');
  const arr=db[kind];label=text(label);
  if(!label||label.length>60)throw Error('Informe um nome de até 60 caracteres.');
  if(arr.some(x=>x.id!==id&&normal(x.label)===normal(label)))throw Error('Já existe um cadastro com esse nome.');
  if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error('Cor inválida.');
  if(id){const x=arr.find(x=>x.id===id);if(!x)throw Error('Cadastro não encontrado.');Object.assign(x,{label,color:color(hex)});}
  else arr.push({id:newId(),label,color:color(hex)});
 }
 function removeItem(db,kind,id){
  if(!['units','stages'].includes(kind))throw Error('Cadastro inválido.');
  if(kind==='stages'&&db.stages.length<=1)throw Error('Mantenha pelo menos uma etapa.');
  const attr=kind==='units'?'unitId':'stageId';
  if(Object.values(db.opportunities).some(o=>o[attr]===id))throw Error('Há oportunidades vinculadas. Mova-as antes de excluir.');
  db[kind]=db[kind].filter(x=>x.id!==id);
 }
 function reorder(db,id,delta){const i=db.stages.findIndex(s=>s.id===id),j=i+delta;if(i<0||j<0||j>=db.stages.length)return false;[db.stages[i],db.stages[j]]=[db.stages[j],db.stages[i]];return true;}
 // Conversation activity is independent of commercial editing timestamps.
 function orderPipelineEntries(entries,contactOrder=[]){
  const rank=new Map(contactOrder.map((key,i)=>[key,i]));
  const timestamp=c=>{const n=Number(c?.timestamp);return Number.isFinite(n)&&n>0?n:0;};
  return [...entries].sort((a,b)=>timestamp(b.contact)-timestamp(a.contact)||(rank.get(a.contact.key)??Number.MAX_SAFE_INTEGER)-(rank.get(b.contact.key)??Number.MAX_SAFE_INTEGER)||String(a.contact.key).localeCompare(String(b.contact.key))||String(a.id).localeCompare(String(b.id)));
 }
 // Board filtering never modifies commercial records or the global business-unit filter.
 function filterBoard(db,opportunities,pending,query='',filter='all',today=dateKey(new Date())){
  const q=normal(query), digits=q.replace(/\D/g,''), numberQuery=!!digits&&/^[+\d().\s-]+$/.test(q);
  function matches(c,o){
   if(!q)return true;const m=db.meta?.[c.key]||{},u=o?db.units.find(x=>x.id===o.unitId):null;
   const fields=[nameFor(db,c),c.name,c.number,m.company,o?.title,u?.label].map(normal);
   return fields.some(x=>x.includes(q))||(numberQuery&&String(c.number||'').replace(/\D/g,'').includes(digits));
  }
  const deals=opportunities.filter(o=>db.contacts[o.contactKey]&&matches(db.contacts[o.contactKey],o));
  const contacts=pending.filter(c=>matches(c,null));
  const groups={all:new Set(),unread:new Set(),today:new Set(),overdue:new Set(),pending:new Set()};
  for(const o of deals){const c=db.contacts[o.contactKey];groups.all.add(o.contactKey);if(Number(c.unread)>0)groups.unread.add(o.contactKey);if(o.action&&!o.done&&o.due===today)groups.today.add(o.contactKey);if(o.action&&!o.done&&o.due&&o.due<today)groups.overdue.add(o.contactKey);}
  for(const c of contacts){groups.all.add(c.key);groups.pending.add(c.key);if(Number(c.unread)>0)groups.unread.add(c.key);}
  const selected=Object.hasOwn(groups,filter)?filter:'all';
  const matchDeal=o=>selected==='all'||selected==='unread'&&Number(db.contacts[o.contactKey].unread)>0||selected==='today'&&o.action&&!o.done&&o.due===today||selected==='overdue'&&o.action&&!o.done&&o.due&&o.due<today;
  const matchPending=c=>selected==='all'||selected==='pending'||selected==='unread'&&Number(c.unread)>0;
  return {opportunities:deals.filter(matchDeal),pending:contacts.filter(matchPending),counts:Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,v.size]))};
 }
 function dateKey(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
 function monthDays(year,month){const first=new Date(year,month,1,12),start=new Date(year,month,1-(first.getDay()+6)%7,12);return Array.from({length:42},(_,i)=>{const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i,12);return {date:dateKey(d),day:d.getDate(),inMonth:d.getMonth()===first.getMonth()};});}
 function taskStatus(o,today){return o.done?'complete':!o.due?'undated':o.due<today?'overdue':o.due===today?'today':'scheduled';}
 function agendaTasks(tasks,mode,day,today){return tasks.filter(o=>mode==='overdue'?taskStatus(o,today)==='overdue':mode==='undated'?!o.due:o.due===day);}
 return {filterBoard,orderPipelineEntries,dateKey,monthDays,taskStatus,agendaTasks,migrate,nameFor,setIdentity,companies,forContact,matches,contactMatches,pendingContacts,entryStage,createOrEdit,move,bulkMove,saveItem,removeItem,reorder,color,initial};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Commercial;
