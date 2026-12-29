const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),Commercial=require('../commercial.js');
test('Kanban selection does not replace DOM; refresh preserves horizontal and per-lane scroll',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../crm.js'),'utf8'),start=source.indexOf('let pipelineMarkup='),end=source.indexOf('let agendaDate=',start);
 const el=()=>({innerHTML:'',textContent:'',value:'',classList:{toggle(){}}}),ids=Object.fromEntries(['bulkToolbar','bulkCount','bulkStage','pipelineStats'].map(k=>[k,el()]));
 const board={html:'',writes:0,scrollLeft:0,scrollTop:0,lanes:[],checks:[],querySelectorAll(q){return q==='.lane'?this.lanes:this.checks;},get innerHTML(){return this.html;},set innerHTML(html){this.writes++;this.html=html;this.scrollLeft=0;this.scrollTop=0;this.lanes=[...html.matchAll(/<section class="lane" data-stage="([^"]+)"/g)].map(m=>({dataset:{stage:m[1]},body:{scrollTop:0},querySelector(){return this.body;}}));this.checks=[...html.matchAll(/data-select-kind="([^"]+)" data-select-id="([^"]+)"/g)].map(m=>{const wrap={selected:false,classList:{toggle(_,checked){wrap.selected=checked;}}};return {dataset:{selectKind:m[1],selectId:m[2]},checked:false,closest(){return wrap;}};});}};ids.pipeline=board;
 const db={contacts:{a:{key:'a',name:'Alice',timestamp:200},b:{key:'b',name:'Bruno',timestamp:100}},meta:{},...Commercial.initial()};const o=Commercial.createOrEdit(db,null,'a',{title:'Venda',stageId:'new',unitId:'windel'});
 const context={Commercial,db,unitFilter:'all',Date,pipelineSelection:new Map(),pipelineDragging:false,visibleOpps:()=>Object.values(db.opportunities).filter(o=>Commercial.matches(o,context.unitFilter)),sortedContacts:()=>Object.values(db.contacts),$:id=>ids[id],E:s=>String(s??''),displayName:c=>c.name,avatar:()=>'',meta:()=>({}),badgeFor:()=>'',dueLabel:()=>''};
 vm.createContext(context);vm.runInContext(source.slice(start,end)+'\nrenderPipeline()',context);assert.match(board.innerHTML,/data-select-kind="contact" data-select-id="b"/);assert.match(board.innerHTML,/data-preview-contact="b"/);assert(board.innerHTML.indexOf('data-preview-contact="a"')<board.innerHTML.indexOf('data-preview-contact="b"'));
 board.scrollLeft=320;board.lanes[0].body.scrollTop=660;board.lanes[1].body.scrollTop=123;const first=board.checks[0];context.pipelineSelection.set('contact:b',{kind:'contact',id:'b'});context.pipelineSelection.set('opportunity:'+o.id,{kind:'opportunity',id:o.id});vm.runInContext('updatePipelineSelection()',context);
 assert.equal(board.writes,1);assert.equal(board.checks[0],first);assert.equal(ids.bulkCount.textContent,'2 selecionados');assert(board.checks.every(b=>b.checked&&b.closest().selected));assert.equal(board.scrollLeft,320);assert.equal(board.lanes[0].body.scrollTop,660);
 vm.runInContext('renderPipeline()',context);assert.equal(board.writes,1);
 db.contacts.b.preview='Última mensagem atualizada';db.contacts.b.timestamp=300;db.contacts.b.time='12:03';db.contacts.b.unread=2;vm.runInContext('renderPipeline()',context);assert.equal(board.writes,2);assert(board.innerHTML.indexOf('data-preview-contact="b"')<board.innerHTML.indexOf('data-preview-contact="a"'));assert.match(board.innerHTML,/2 não lidas/);assert.equal(board.scrollLeft,320);assert.equal(board.lanes[0].body.scrollTop,660);assert.equal(board.lanes[1].body.scrollTop,123);assert(board.checks.every(b=>b.checked));
 context.unitFilter='windel';vm.runInContext('renderPipeline()',context);assert.equal(context.pipelineSelection.size,1);assert.equal(ids.bulkCount.textContent,'1 selecionado');
});
test('voice message renders explicit transcribe action, saved text with source, and no controls on protected message',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../crm.js'),'utf8'),start=source.indexOf('function transcriptFor('),end=source.indexOf('let liveKeys=',start);
 const context={db:{account:'acc'},selectedKey:'chat',transcriptRows:{},transcriptBusy:new Set(),transToken:(...a)=>JSON.stringify(a),E:s=>String(s??'').replace(/</g,'&lt;')};
 vm.createContext(context);vm.runInContext(source.slice(start,end),context);
 assert.match(vm.runInContext('voiceUI({voice:true,id:"m"},true)',context),/data-transcribe="m"/);
 assert.equal(vm.runInContext('voiceUI({voice:true,id:"m",protected:true},true)',context),'');
 context.transcriptRows.m={text:'<fala>',provider:'local'};const html=vm.runInContext('voiceUI({voice:true,id:"m"},false)',context);assert.match(html,/Transcrição · API local/);assert.match(html,/&lt;fala>/);assert.doesNotMatch(html,/data-transcribe=/);
});
test('dragging a new contact opens a short confirmation with optional title and unit; existing cards move directly',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../crm.js'),'utf8');
 const html=fs.readFileSync(path.join(__dirname,'../crm.html'),'utf8');
 const start=source.indexOf('function requestBulk('),end=source.indexOf("$('bulkClear').addEventListener",start);
 const ids={};for(const id of ['bulkContext','bulkDialogTitle','bulkTitle','bulkUnit','bulkFeedback','bulkDialog'])ids[id]={value:'',textContent:'',innerHTML:'',open:false,showModal(){this.open=true;}};
 const applied=[];const context={Commercial,db:Commercial.initial(),bulkPlan:null,$:id=>ids[id],E:s=>String(s??''),applyBulk:(items,stage)=>applied.push({items,stage})};vm.createContext(context);vm.runInContext(source.slice(start,end),context);
 vm.runInContext("requestBulk([{kind:'contact',id:'c'}],'proposal')",context);
 assert.equal(ids.bulkDialog.open,true);assert.equal(ids.bulkDialogTitle.textContent,'Mover contato');assert.match(ids.bulkContext.textContent,/Proposta enviada/);assert.equal(ids.bulkTitle.value,'');assert.match(ids.bulkUnit.innerHTML,/Sem unidade/);assert.equal(context.bulkPlan.stage,'proposal');
 assert.doesNotMatch(html.match(/<input id="bulkTitle"[^>]+>/)[0],/\brequired\b/);
 assert.doesNotMatch(html.match(/<input id="opTitle"[^>]+>/)[0],/\brequired\b/);
 ids.bulkDialog.open=false;vm.runInContext("requestBulk([{kind:'opportunity',id:'o'}],'won')",context);assert.equal(ids.bulkDialog.open,false);assert.equal(applied[0].stage,'won');
});
test('official design markup and operational Kanban controls are present',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../crm.html'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../host-ds.css'),'utf8');
 assert.match(html,/src="assets\/HOST_LOGO_OFICIAL.png"/);assert.match(html,/id="sidebarToggle"/);assert.match(html,/id="pipelineSearch"/);
 for(const f of ['all','unread','today','overdue','pending'])assert.ok(html.includes('data-pipeline-filter="'+f+'"'));
 assert.match(css,/#0D3B66/);assert.match(css,/#6A35D9/);assert.match(css,/PlusJakartaSans.woff/);assert.match(css,/rail\.collapsed/);
 assert.ok(fs.existsSync(path.join(__dirname,'../assets/HOST_LOGO_OFICIAL.png')));
});
test('column selection checks only its cards and toggles independently; navigation and individual move are available',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../crm.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../crm.html'),'utf8');
 const start=src.indexOf('function selectLane('),end=src.indexOf('let individualMove=',start);
 const map=new Map([['contact:outside',{kind:'contact',id:'outside'}]]);
 const boxes=[{dataset:{selectKind:'contact',selectId:'a'}},{dataset:{selectKind:'opportunity',selectId:'b'}}];
 const ctx={pipelineSelection:map,pipelineToken:(kind,id)=>kind+':'+id,updatePipelineSelection(){},lane:{querySelectorAll:()=>boxes}};
 vm.createContext(ctx);vm.runInContext(src.slice(start,end)+'selectLane(lane,true)',ctx);
 assert.equal(map.size,3);vm.runInContext('selectLane(lane,false)',ctx);assert.deepEqual([...map.keys()],['contact:outside']);
 for(const id of ['pipelineJump','pipelineLeft','pipelineRight','moveDestination','moveForm'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(src,/data-move-kind=/);assert.match(src,/data-lane-select=/);assert.match(src,/requestBulk\(\[item\],stage\)/);
});
