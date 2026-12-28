
const account='5511000000002@c.us', key='wa:5511000000000@c.us';
const old='name:contato antigo';
const contacts=[{key,name:'Contato Teste',number:'5511000000000',stable:true,ambiguous:false,unread:1,preview:'Olá',time:'10:00'}];
const messages=[{id:'false_5511000000000@c.us_x',direction:'in',text:'Olá teste',timestamp:100,stamp:'10:00'},{id:'true_5511000000000@c.us_y',direction:'out',text:'[Áudio de voz]',voice:true,timestamp:101,stamp:'10:01'}];
let seq=1;
const store={'hostCRM.v1':{contacts:{[old]:{key:old,name:'Contato antigo'}},meta:{[old]:{stage:'negotiation',company:'Empresa antiga',notes:'Nota antiga'}}}};
globalThis.testStore=store;
globalThis.sent=[];
globalThis.chrome={storage:{local:{get:async()=>store,set:async o=>Object.assign(store,o)}},runtime:{sendMessage:async msg=>{
 const base={ok:true,status:'connected',account,seq};
 if(msg.command==='EVENTS')return base;
 if(msg.command==='SNAPSHOT')return {...base,chats:contacts,active:msg.payload.key===key?{key,name:'Contato Teste',verified:true,composer:true,messages,hasMore:true}:null};
 if(msg.command==='OPEN_CHAT')return {...base,active:{key,name:'Contato Teste',verified:true,composer:true,messages,hasMore:true}};
 if(msg.command==='SEND_TEXT'){sent.push(msg.payload);seq++;messages.push({id:'true_5511000000000@c.us_z',direction:'out',text:msg.payload.text,timestamp:102,stamp:'10:02'});return {...base,ack:1,sentId:'z'};}
 if(msg.command==='READ_MORE')return {...base,active:{key,name:'Contato Teste',verified:true,composer:true,older:true,messages:[{id:'false_5511000000000@c.us_o',direction:'in',text:'Anterior',timestamp:99}],hasMore:false}};
 if(msg.command==='AUDIO')return {...base,audio:{data:'dm9pY2U=',mime:'audio/ogg',bytes:5}};
 return base;
}}};
