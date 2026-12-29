const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),Cleanup=require('../cleanup.js');
const account='5511000000002@c.us',a='wa:5511000000000@c.us',b='wa:5511000000001@c.us';
function db(){return {account,contacts:{[a]:{key:a,name:'A',timestamp:5},[b]:{key:b,name:'B',timestamp:4}},meta:{[a]:{notes:'preserve'}},opportunities:{one:{contactKey:a},two:{contactKey:a}}};}
test('selection deduplicates multiple opportunities of same contact, skips hidden',()=>{
 const d=db(),items=[{kind:'opportunity',id:'one'},{kind:'opportunity',id:'two'},{kind:'contact',id:b}];
 assert.deepEqual(Cleanup.keysFromSelection(d,items),[a,b]);
 Cleanup.hide(d,a,'ignored',10000);assert.deepEqual(Cleanup.keysFromSelection(d,items),[b]);
 assert.deepEqual(d.opportunities,{one:{contactKey:a},two:{contactKey:a}});assert.equal(d.meta[a].notes,'preserve');
});
test('ignore and archive persist across synchronization and can be restored',()=>{
 for(const reason of ['ignored','archived']){
  const d=db();Cleanup.hide(d,a,reason,10000);
  const prev=d.contacts[a],incoming={key:a,timestamp:20};
  d.contacts[a]=Cleanup.reconcile(prev,incoming,{...prev,...incoming});
  assert.equal(Cleanup.hidden(d.contacts[a]),true);assert.equal(Cleanup.restore(d,a),true);assert.equal(Cleanup.hidden(d.contacts[a]),false);
 }
});
test('delete suppressed after old snapshot and reappears only upon new timestamp',()=>{
 const d=db();Cleanup.hide(d,a,'deleted',10000);const prev=d.contacts[a];
 for(const timestamp of [5,10])assert.equal(Cleanup.hidden(Cleanup.reconcile(prev,{timestamp},{...prev,timestamp})),true);
 assert.equal(Cleanup.hidden(Cleanup.reconcile(prev,{timestamp:11},{...prev,timestamp:11})),false);
});
test('worker blocks remote cleanup while a scheduled text is pending, no call to WhatsApp',async()=>{
 const Scheduler=require('../scheduler.js'),calls=[],d=db(),data={'hostCRM.v1':d,[Scheduler.STORE]:[{id:'s',account,key:a,status:'pending'}]},listener=()=>({addListener(){}});
 const ctx={Scheduler,importScripts(){},Date,Promise,setTimeout,clearTimeout,calls,chrome:{runtime:{getURL:s=>'chrome-extension://test/'+s,onMessage:listener(),onStartup:listener(),onInstalled:listener()},action:{onClicked:listener()},alarms:{get:async()=>({}),create:async()=>{},onAlarm:listener()},storage:{local:{get:async k=>({[k]:structuredClone(data[k])}),set:async o=>Object.assign(data,structuredClone(o))}}}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../background.js'),'utf8'),ctx);
 vm.runInContext("callBridge=async (cmd,payload)=>{calls.push({cmd,payload});return {ok:true}}",ctx);
 const invoke=cmd=>{ctx.msg={type:'CRM_BRIDGE',command:cmd,payload:{account,key:a,confirmDelete:true}};return vm.runInContext("route(msg,{url:'chrome-extension://test/crm.html'})",ctx);};
 assert.equal((await invoke('DELETE_CHAT')).code,'HAS_SCHEDULE');assert.equal((await invoke('ARCHIVE_CHAT')).code,'HAS_SCHEDULE');assert.equal(calls.length,0);
 data[Scheduler.STORE][0].status='cancelled';assert.equal((await invoke('DELETE_CHAT')).ok,true);assert.equal(calls.length,1);
});
test('hidden records excluded in all CRM views; UI requires explicit delete confirmation',()=>{
 const src=fs.readFileSync(require.resolve('../crm.js'),'utf8'),html=fs.readFileSync(require.resolve('../crm.html'),'utf8'),ui=fs.readFileSync(require.resolve('../cleanup-ui.js'),'utf8');
 assert.match(src,/visibleOpps=.*!Cleanup.hidden/);assert.match(src,/allContacts=.*!Cleanup.hidden/);assert.match(src,/Cleanup.reconcile\(previous,x,merged\)/);
 assert.match(html,/id="bulkCleanup"/);assert.match(html,/id="hiddenContacts"/);assert.match(html,/name="cleanupAction" value="ignore" checked/);
 assert.match(ui,/if\(action==='delete'&&!\$\('cleanupConfirm'\).checked\)return/);
 assert.match(ui,/Cleanup.hide\(db,key/);
});
