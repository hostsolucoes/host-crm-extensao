const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync(require('node:path').join(__dirname,'../bridge.js'),'utf8');
const a='5511000000000@c.us',b='5511000000001@c.us',me='5511000000002@c.us',k='wa:'+a;
const msg=(id,type='chat',fromMe=false,t=10,remote=a)=>({id:{_serialized:(fromMe?'true_':'false_')+remote+'_'+id,fromMe,remote:{_serialized:remote}},type,t,body:'Teste'});
function fixture(){
 const calls=[],handlers={};let owner=me,ack=1;const m=msg('t'),voice=msg('v','ptt',true,11);
 const w={version:'4.8.6',loader:{isReady:true},conn:{isAuthenticated:()=>true,getMyUserWid:()=>({_serialized:owner})},on:(ev,fn)=>handlers[ev]=fn,off:ev=>delete handlers[ev],chat:{
 list:async()=>[{id:{_serialized:a},formattedTitle:'Mesmo nome',unreadCount:1},{id:{_serialized:b},formattedTitle:'Mesmo nome',unreadCount:0},{id:{_serialized:'123@lid'},formattedTitle:'LID'},{id:{_serialized:'123@g.us'},formattedTitle:'Grupo'}],
 getMessages:async(id,opt)=>{calls.push(['read',id,opt]);return opt.direction==='before'?[msg('o','chat',false,1)]:[m,voice,m,msg('foreign','chat',false,10,b)];},
 sendTextMessage:async(id,text)=>{calls.push(['send',id,text]);return{id:'x',ack};},
 getMessageById:async()=>voice,downloadMedia:async()=>new Blob(['voice'],{type:'audio/ogg; codecs=opus'})}};
 const ctx={window:{WPP:w},location:{origin:'https://web.whatsapp.com'},document:{visibilityState:'hidden'},Blob,Uint8Array,btoa,Date};vm.createContext(ctx);vm.runInContext(code,ctx);
 return {run:(cmd,p={})=>ctx.window.__hostCRM03.dispatch(cmd,p),calls,handlers,voice,w,setOwner:x=>owner=x,setAck:x=>ack=x};
}
test('lists direct and LID chats, no group, distinct IDs despite same names',async()=>{const f=fixture();const r=await f.run('LIST');assert.equal(r.status,'connected');assert.equal(r.chats.length,3);assert.equal(r.chats[0].key,k);assert.equal(r.chats[1].ambiguous,false);});
test('history explicit key, no DOM/active chat, deduplicate and exclude foreign',async()=>{const f=fixture();const r=await f.run('OPEN_CHAT',{account:me,key:k});assert.equal(r.active.messages.length,2);assert.equal(r.active.messages[1].voice,true);assert.equal(f.calls[0][1],a);const older=await f.run('READ_MORE',{account:me,key:k,before:r.active.messages[0].id});assert.equal(older.active.older,true);assert.equal(f.calls[1][2].direction,'before');});
test('account mismatch, legacy and missing keys blocked before sending',async()=>{const f=fixture();assert.equal((await f.run('SEND_TEXT',{account:b,key:k,text:'x'})).code,'ACCOUNT_CHANGED');assert.equal((await f.run('SEND_TEXT',{account:me,key:'name:foo',text:'x'})).code,'NOT_FOUND');assert.equal(f.calls.length,0);});
test('manual send uses exact ID and ack; uncertain ack never retried',async()=>{const f=fixture();assert.equal((await f.run('SEND_TEXT',{account:me,key:k,text:'hello'})).ack,1);f.setAck(0);assert.equal((await f.run('SEND_TEXT',{account:me,key:k,text:'hello'})).code,'SEND_UNCERTAIN');assert.equal(f.calls.filter(c=>c[0]==='send').length,2);});
test('event sequence increments for incoming and outgoing',async()=>{const f=fixture();await f.run('EVENTS');f.handlers['chat.new_message'](msg('a'));f.handlers['chat.new_message'](msg('b','chat',true));const e=await f.run('EVENTS',{account:me});assert.equal(e.seq,2);assert.equal(e.received,1);assert.equal(e.sent,1);});
test('audio is requested explicitly and checked by message/chat ID',async()=>{const f=fixture();const r=await f.run('AUDIO',{account:me,key:k,messageId:f.voice.id._serialized});assert.equal(r.audio.bytes,5);assert.equal((await f.run('AUDIO',{account:me,key:'wa:'+b,messageId:f.voice.id._serialized})).code,'NO_AUDIO');});
test('protected and temporary audio not exposed',async()=>{const f=fixture();f.voice.isViewOnce=true;assert.equal((await f.run('AUDIO',{account:me,key:k,messageId:f.voice.id._serialized})).code,'NO_AUDIO');const r=await f.run('OPEN_CHAT',{account:me,key:k});assert.equal(r.active.messages[1].protected,true);assert.equal(r.active.messages[1].voice,false);});
test('diagnostic excludes identifiers and content',async()=>{const f=fixture();const r=await f.run('DIAGNOSTIC');assert(!JSON.stringify(r).includes('@'));assert(!JSON.stringify(r).includes('Teste'));});
test('history merges by stable ID',()=>{const {mergeMessageRows}=require('../cache.js');assert.deepEqual(mergeMessageRows([{id:'1',timestamp:2,text:'old'}],[{id:'1',timestamp:2,text:'new'},{id:'2',timestamp:1}]).map(m=>m.id),['2','1']);});
test('archive and unarchive use exact stable id and verify result',async()=>{
 const f=fixture();f.w.chat.archive=async(id,archive)=>{f.calls.push(['archive',id,archive]);return {wid:{_serialized:id},archive}};
 assert.equal((await f.run('ARCHIVE_CHAT',{account:me,key:k})).action,'ARCHIVE_CHAT');
 assert.equal((await f.run('UNARCHIVE_CHAT',{account:me,key:k})).action,'UNARCHIVE_CHAT');
 assert.deepEqual(f.calls,[['archive',a,true],['archive',a,false]]);
 assert.equal((await f.run('ARCHIVE_CHAT',{account:b,key:k})).code,'ACCOUNT_CHANGED');
 f.w.chat.archive=async()=>({wid:{_serialized:b},archive:true});
 assert.equal((await f.run('ARCHIVE_CHAT',{account:me,key:k})).code,'ACTION_UNCERTAIN');
});
test('delete requires explicit confirmation, exact account and postcondition; never retry',async()=>{
 const f=fixture();let gone=false;
 const oldList=f.w.chat.list;f.w.chat.list=async()=>{const rows=await oldList();return gone?rows.filter(c=>c.id._serialized!==a):rows;};
 f.w.chat.delete=async(id)=>{f.calls.push(['delete',id]);gone=true;return {wid:{_serialized:id},status:200}};
 assert.equal((await f.run('DELETE_CHAT',{account:me,key:k})).code,'CONFIRM_REQUIRED');assert.equal(f.calls.length,0);
 assert.equal((await f.run('DELETE_CHAT',{account:b,key:k,confirmDelete:true})).code,'ACCOUNT_CHANGED');assert.equal(f.calls.length,0);
 assert.equal((await f.run('DELETE_CHAT',{account:me,key:k,confirmDelete:true})).action,'DELETE_CHAT');
 assert.deepEqual(f.calls,[['delete',a]]);
 assert.equal((await f.run('DELETE_CHAT',{account:me,key:k,confirmDelete:true})).code,'NOT_FOUND');
 assert.equal(f.calls.length,1);
 const g=fixture();g.w.chat.delete=async(id)=>{g.calls.push(['delete',id]);return {wid:{_serialized:id},status:200}};
 assert.equal((await g.run('DELETE_CHAT',{account:me,key:k,confirmDelete:true})).code,'ACTION_UNCERTAIN');
 assert.equal(g.calls.length,1);
});
