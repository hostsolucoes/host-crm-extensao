const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),Scheduler=require('../scheduler.js');
const account='5511000000002@c.us',key='wa:5511000000000@c.us',db={account,contacts:{[key]:{key}}};
const input={account,key,text:'Mensagem teste',due:2000};
test('schedule only valid future text, authenticated account and existing stable contact',()=>{
 assert.equal(Scheduler.create(input,db,1000,'abc').status,'pending');
 for(const patch of [{account:'wrong'},{key:'wa:111@c.us'},{due:1000},{text:'  '},{text:'x'.repeat(6001)}])assert.throws(()=>Scheduler.create({...input,...patch},db,1000,'abc'));
});
test('ACK is mandatory and interrupted sends never retry',()=>{
 const j=Scheduler.create(input,db,1000,'abc');
 assert.equal(Scheduler.result(j,{ok:true,account,ack:1,sentId:'id'}).status,'sent');
 assert.equal(Scheduler.result(j,{ok:true,account,ack:0}).status,'uncertain');
 assert.equal(Scheduler.result(j,{ok:true,account:'wrong',ack:1}).status,'uncertain');
 for(const code of ['NO_TAB','ACCOUNT_CHANGED','LOGIN'])assert.equal(Scheduler.result(j,{code}).status,'failed');
 assert.equal(Scheduler.result(j,{code:'TIMEOUT'}).status,'uncertain');
 assert.equal(Scheduler.recover([{...j,status:'sending'}])[0].status,'uncertain');
 assert.equal(Scheduler.expire(j,3000).status,'failed');
});
test('worker queue serializes creation/cancel, sends exactly once, blocks expired and wrong account',async()=>{
 const STORE=Scheduler.STORE,now=Date.now(),data={'hostCRM.v1':structuredClone(db),[STORE]:[]},calls=[];
 const listener=()=>({addListener(){}});
 const ctx={Scheduler,importScripts(){},Date,Promise,setTimeout,clearTimeout,chrome:{runtime:{getURL:s=>'chrome-extension://test/'+s,onMessage:listener(),onStartup:listener(),onInstalled:listener()},action:{onClicked:listener()},alarms:{get:async()=>({}),create:async()=>{},onAlarm:listener()},storage:{local:{get:async k=>({[k]:structuredClone(data[k])}),set:async o=>Object.assign(data,structuredClone(o))}}},calls};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../background.js'),'utf8'),ctx);
 vm.runInContext("callBridge=async (cmd,payload)=>{calls.push({cmd,payload});return {ok:true,account:payload.account,ack:1,sentId:'ack'}}",ctx);
 const call=msg=>{ctx.msg=msg;return vm.runInContext('scheduleRequest(msg)',ctx);},tick=()=>vm.runInContext('tickSchedule()',ctx);
 const created=await call({action:'create',account,key,text:'scheduled only',due:now+60000});assert.equal(created.ok,true);assert.equal(calls.length,0);
 const cancel=await call({action:'cancel',account,id:created.job.id});assert.equal(cancel.ok,true);
 assert.equal((await call({action:'list',account:'wrong'})).ok,false);
 data[STORE].push({...created.job,id:'ready',due:now-50,status:'pending'},{...created.job,id:'expired',due:now-180000,status:'pending'},{...created.job,id:'other',due:now-50,account:'5511000000999@c.us',status:'pending'});
 await Promise.all([tick(),tick()]);await tick();
 assert.equal(calls.length,1);assert.equal(calls[0].payload.key,key);
 assert.equal(data[STORE].find(j=>j.id==='ready').status,'sent');
 assert.equal(data[STORE].find(j=>j.id==='expired').status,'failed');
 assert.equal(data[STORE].find(j=>j.id==='other').status,'failed');
 assert.equal(data[STORE].find(j=>j.id===created.job.id).status,'cancelled');
});
