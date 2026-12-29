// WA-JS adapter, executed in the authenticated WhatsApp Web MAIN world.
(() => {
'use strict';
if(window.__hostCRM03?.version==='0.3.1') return;
const w=window.WPP, version='0.3.1', individual=id=>typeof id==='string'&&/^\d+(?:[.:]\d+)?@(c\.us|lid)$/.test(id);
const wid=x=>typeof x==='string'?x:(typeof x?._serialized==='string'?x._serialized:'');
const str=(x,n=6000)=>typeof x==='string'?x.slice(0,n):'';
const err=(code,error)=>({ok:false,code,error});
const errorCodes={NO_ACCOUNT:'Não foi possível identificar a conta.',ACCOUNT_CHANGED:'Conta diferente da base local. Use outro perfil Chrome.',NOT_FOUND:'Conversa não localizada na sessão atual.',BAD_KEY:'Identidade do contato inválida.',WAJS_CALL_FAILED:'Falha na operação WA-JS. Consulte o diagnóstico.',SEND_UNCERTAIN:'Envio não confirmado. Verifique no WhatsApp antes de reenviar.',NO_AUDIO:'Áudio indisponível ou protegido.',TOO_LARGE:'Áudio acima de 8 MB. Abra no WhatsApp.',LOADING:'Aguardando o motor WA-JS.',LOGIN:'Autentique a sessão do WhatsApp.',BAD_TEXT:'Mensagem inválida.',BUSY:'Operação em andamento.',ACTION_UNCERTAIN:'Ação não confirmada. Confira no WhatsApp antes de repetir.',UNSUPPORTED:'Função indisponível no motor WA-JS.'};
const fail=code=>err(code,errorCodes[code]||'Falha na operação.');
const status=()=>{if(!w?.loader?.isReady)return 'loading';return w.conn?.isAuthenticated?.()?'connected':'login';};
const account=()=>wid(w.conn.getMyUserWid());
let seq=0,received=0,sent=0,owner='',listener=null,unreadListener=null,sendBusy=false;
function events(a){
 if(owner===a&&listener)return;
 if(listener){w.off('chat.new_message',listener);w.off('chat.unread_count_changed',unreadListener);}
 owner=a;seq=received=sent=0;
 listener=m=>{seq++;if(m?.id?.fromMe===true)sent++;else if(m?.id?.fromMe===false)received++;};
 unreadListener=()=>seq++;
 w.on('chat.new_message',listener);w.on('chat.unread_count_changed',unreadListener);
}
function chatId(key){return typeof key==='string'&&key.startsWith('wa:')&&individual(key.slice(3))?key.slice(3):'';}
function typeLabel(type){return ({ptt:'[Áudio de voz]',audio:'[Áudio]',image:'[Imagem]',video:'[Vídeo]',document:'[Documento]',sticker:'[Figurinha]',location:'[Localização]',vcard:'[Contato]'})[type]||'[Mensagem não textual]';}
function visibleText(m){if(m?.isViewOnce||m?.isViewOnceV2||m?.isViewOnceV2Extension||m?.isEphemeral)return '[Mensagem protegida ou temporária]';return m?.type==='chat'?str(m.body):str(m?.caption)||typeLabel(m?.type);}
function stamp(t){return Number.isFinite(t)&&t>0?new Date(t*1000).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'';}
function formatMessage(m){
 const id=wid(m?.id);if(!id)return null;
 const protectedMsg=!!(m.isViewOnce||m.isViewOnceV2||m.isViewOnceV2Extension||m.isEphemeral);
 return {id,text:visibleText(m),direction:m.id?.fromMe===true?'out':m.id?.fromMe===false?'in':'unknown',stamp:stamp(Number(m.t)),timestamp:Number(m.t)||0,media:m.type!=='chat',voice:m.type==='ptt'&&!protectedMsg,protected:protectedMsg};
}
async function list(){
 const chats=await w.chat.list({onlyUsers:true});if(!Array.isArray(chats))throw Error('list');
 const result=new Map();
 for(const c of chats){const id=wid(c.id);if(!individual(id))continue;const num=id.endsWith('@c.us')?id.split('@')[0]:'';
 const name=str(c.formattedTitle||c.name||c.contact?.name||c.contact?.pushname,180).trim()||num||'Contato WhatsApp';
 let last=null;try{last=c.lastMessage||(typeof c.msgs?.last==='function'?c.msgs.last():null);}catch{}
 const msg=last&&typeof last==='object'?visibleText(last):'';
 result.set(id,{key:'wa:'+id,name,number:num,preview:str(msg,220),time:stamp(Number(c.t)),timestamp:Number(c.t)||0,unread:Math.max(0,Number(c.unreadCount)||0),stable:true,ambiguous:false,rank:result.size});}
 return [...result.values()];
}
async function getChat(key){const id=chatId(key);if(!id)return null;return (await list()).find(c=>c.key===key)||null;}
async function read(key,before){
 const id=chatId(key);if(!id)return fail('BAD_KEY');
 const c=await getChat(key);if(!c)return fail('NOT_FOUND');
 if(before&&typeof before!=='string')return fail('BAD_KEY');
 if(before&&(!before.includes(id)||before.length>250))return fail('BAD_KEY');
 const options={count:50,...(before?{direction:'before',id:before}:{})};
 const raw=await w.chat.getMessages(id,options);if(!Array.isArray(raw))throw Error('history');
 const unique=new Map();
 for(const m of raw){const normalized=formatMessage(m);if(!normalized||normalized.id===before)continue;const remote=wid(m.id?.remote);if(remote&&remote!==id)continue;unique.set(normalized.id,normalized);}
 const messages=[...unique.values()].sort((a,b)=>a.timestamp-b.timestamp);
 return {ok:true,active:{key,name:c.name,verified:true,composer:true,messages,older:!!before,hasMore:raw.length>=50}};
}
async function dispatch(command,p={}){
 if(location.origin!=='https://web.whatsapp.com')return err('WRONG_ORIGIN','Origem incorreta.');
 if(w?.version!=='4.8.6')return err('VERSION_CONFLICT','Versão WA-JS incompatível.');
 try{
 const s=status(),base={ok:true,status:s,adapter:version,engine:'WA-JS '+w.version};
 if(command==='DIAGNOSTIC')return {...base,diagnostic:{version,engine:w.version,status:s,visibility:document.visibilityState,events:{seq,received,sent},functions:{list:typeof w.chat?.list==='function',history:typeof w.chat?.getMessages==='function',send:typeof w.chat?.sendTextMessage==='function',audio:typeof w.chat?.downloadMedia==='function'}}};
 if(s!=='connected')return ['EVENTS','SNAPSHOT','LIST','STATUS'].includes(command)?{...base,chats:[],active:null}:fail(s==='login'?'LOGIN':'LOADING');
 const a=account();if(!individual(a))return fail('NO_ACCOUNT');if(p.account&&p.account!==a)return fail('ACCOUNT_CHANGED');
 events(a);Object.assign(base,{account:a,seq});
 if(command==='EVENTS'||command==='STATUS')return {...base,received,sent};
 if(command==='LIST'||command==='SNAPSHOT'){
   const chats=await list();let active=null;
   if(p.key){const r=await read(p.key);if(r.ok)active=r.active;else if(r.code!=='NOT_FOUND'&&r.code!=='BAD_KEY')return r;}
   if(account()!==a)return fail('ACCOUNT_CHANGED');return {...base,chats,active};
 }
 if(!p.account||p.account!==a)return fail('ACCOUNT_CHANGED');
 if(command==='OPEN_CHAT'||command==='READ_MORE'){
  const r=await read(p.key,command==='READ_MORE'?p.before:undefined);return account()!==a?fail('ACCOUNT_CHANGED'):r.ok?{...base,...r}:r;
 }
 if(['ARCHIVE_CHAT','UNARCHIVE_CHAT','DELETE_CHAT'].includes(command)){
  if(sendBusy)return fail('BUSY');sendBusy=true;
  try{
   const id=chatId(p.key);if(!id||!await getChat(p.key))return fail('NOT_FOUND');
   if(account()!==a)return fail('ACCOUNT_CHANGED');
   if(command==='DELETE_CHAT'){
    if(p.confirmDelete!==true)return err('CONFIRM_REQUIRED','Confirmação de exclusão obrigatória.');
    if(typeof w.chat.delete!=='function')return fail('UNSUPPORTED');
    const result=await w.chat.delete(id);
    if(account()!==a||wid(result?.wid)!==id||Number(result?.status)!==200)return fail('ACTION_UNCERTAIN');
    // The API returns status 200 by default when no delete promise is exposed.
    // Confirm that the conversation is actually absent; no repeat on uncertainty.
    if(await getChat(p.key)){if(typeof setTimeout==='function')await new Promise(resolve=>setTimeout(resolve,350));if(account()!==a||await getChat(p.key))return fail('ACTION_UNCERTAIN');}
   }else{
    if(typeof w.chat.archive!=='function')return fail('UNSUPPORTED');
    const archive=command==='ARCHIVE_CHAT',result=await w.chat.archive(id,archive);
    if(account()!==a||wid(result?.wid)!==id||result?.archive!==archive)return fail('ACTION_UNCERTAIN');
   }
   if(account()!==a)return fail('ACTION_UNCERTAIN');
   seq++;return {...base,seq,action:command,key:p.key};
  }catch{return fail('ACTION_UNCERTAIN');}finally{sendBusy=false;}
 }
 if(command==='SEND_TEXT'){
  if(sendBusy)return fail('BUSY');sendBusy=true;
  try{const id=chatId(p.key);if(!id||!await getChat(p.key))return fail('NOT_FOUND');
  if(typeof p.text!=='string'||!p.text.trim()||p.text.length>6000)return fail('BAD_TEXT');
  if(account()!==a)return fail('ACCOUNT_CHANGED');
  const r=await w.chat.sendTextMessage(id,p.text,{waitForAck:true,linkPreview:false,detectMentioned:false,createChat:false});
   if(!r?.id||Number(r.ack)<1||!Number.isFinite(Number(r.ack)))return fail('SEND_UNCERTAIN');
   return {...base,ok:true,sentId:r.id,ack:r.ack};
  }catch{return fail('SEND_UNCERTAIN');}finally{sendBusy=false;}
 }
 if(command==='AUDIO'){
  const id=chatId(p.key);if(!id||typeof p.messageId!=='string'||!p.messageId.includes(id)||!await getChat(p.key))return fail('NO_AUDIO');
  // Verify type and chat using getMessageById rather than accepting arbitrary media.
  const m=await w.chat.getMessageById(p.messageId);
  if(!m||wid(m.id)!==p.messageId||wid(m.id?.remote)!==id||m.type!=='ptt'||m.isViewOnce||m.isViewOnceV2||m.isViewOnceV2Extension||m.isEphemeral)return fail('NO_AUDIO');
  const blob=await w.chat.downloadMedia(p.messageId);if(!(blob instanceof Blob)||!blob.size)return fail('NO_AUDIO');if(blob.size>8*1024*1024)return fail('TOO_LARGE');
  if(!/^audio\/(ogg|opus|mpeg|mp4|webm|wav|aac)(?:;.*)?$/i.test(blob.type))return fail('NO_AUDIO');
  const buffer=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<buffer.length;i+=8192)binary+=String.fromCharCode(...buffer.subarray(i,i+8192));
  if(account()!==a)return fail('ACCOUNT_CHANGED');return {...base,audio:{mime:blob.type,data:btoa(binary),bytes:blob.size}};
 }
 return err('INVALID_COMMAND','Comando inválido.');
 }catch{return fail(command==='SEND_TEXT'?'SEND_UNCERTAIN':'WAJS_CALL_FAILED');}
}
window.__hostCRM03={version,dispatch};
})();
