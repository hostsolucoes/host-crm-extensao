// OpenAI-compatible speech-to-text. Explicit user-selected endpoint, no automatic upload.
'use strict';
const Transcription=(()=>{
 const OPENAI='https://api.openai.com/v1/audio/transcriptions';
 function config(provider,endpoint,model){
  if(!['local','openai'].includes(provider))throw Error('Escolha um motor de transcrição.');
  const url=new URL(provider==='openai'?OPENAI:String(endpoint||'').trim());
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.search||url.hash)throw Error('Informe uma URL HTTP/HTTPS de transcrição sem credenciais, parâmetros ou fragmentos.');
  if(url.protocol==='http:'&&!/^(localhost|127\.0\.0\.1|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2[0-9]|3[01])\.\d+\.\d+)$/.test(url.hostname))throw Error('Use HTTPS fora da rede privada ou do computador local.');
  const normalized=String(model||'').trim();if(!normalized||normalized.length>150)throw Error('Informe o modelo de transcrição.');
  return {provider,endpoint:url.href,model:normalized,origin:url.origin,permission:url.protocol+'//'+url.hostname+'/*'};
 }
 function payload(audio,model){
  const type=String(audio?.mime||'').split(';')[0].toLowerCase();
  const ext={'audio/ogg':'ogg','audio/opus':'ogg','audio/mpeg':'mp3','audio/mp4':'m4a','audio/webm':'webm','audio/wav':'wav','audio/aac':'aac'}[type];
  if(!ext||!audio?.data)throw Error('Formato de áudio indisponível.');
  const bytes=Uint8Array.from(atob(audio.data),c=>c.charCodeAt(0));
  if(!bytes.length||bytes.length>8*1024*1024)throw Error('Áudio vazio ou superior ao limite de 8 MB.');
  const body=new FormData();body.append('file',new Blob([bytes],{type}),'audio.'+ext);body.append('model',model);return body;
 }
 async function transcribe(settings,key,audio,fetcher=fetch){
  const c=config(settings.provider,settings.endpoint,settings.model);
  if(c.provider==='openai'&&!key)throw Error('Informe sua chave de API OpenAI nas configurações.');
  if(key&&c.endpoint.startsWith('http:')&&!['localhost','127.0.0.1','[::1]'].includes(new URL(c.endpoint).hostname))throw Error('Use HTTPS para enviar uma chave a um servidor remoto.');
  const headers=key?{Authorization:'Bearer '+key}:{};
  const res=await fetcher(c.endpoint,{method:'POST',headers,body:payload(audio,c.model),redirect:'error',credentials:'omit',signal:AbortSignal.timeout(180000)});
  if(!res.ok)throw Error('O motor de transcrição retornou HTTP '+res.status+'. Verifique a configuração e os créditos.');
  let result;try{result=await res.json();}catch{throw Error('O motor deve retornar JSON com o campo text.');}
  const text=typeof result?.text==='string'?result.text.trim():'';
  if(!text)throw Error('O motor não retornou texto. Verifique se há fala no áudio.');
  if(text.length>100000)throw Error('A transcrição excede o tamanho permitido.');
  return {text,provider:c.provider,model:c.endpoint==='http://127.0.0.1:8765/v1/audio/transcriptions'&&c.model==='env'&&typeof result.model==='string'?result.model.slice(0,150):c.model,createdAt:Date.now()};
 }
 return {OPENAI,config,payload,transcribe};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Transcription;
