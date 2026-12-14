const path=require('path');const {spawn}=require('child_process');
const main=path.join(__dirname,'..','iptv','iptvnator','backend','main.cjs');
async function run(port, stdio, tag){
  const env={...process.env,PORT:String(port),BACKEND_URL:'/api',CLIENT_URL:'http://127.0.0.1:'+(port-1),IPTVNATOR_MAX_DOCUMENT_MB:'64',NODE_ENV:'production',ELECTRON_RUN_AS_NODE:'1'};
  delete env.IPTVNATOR_STORAGE;
  const c=spawn(process.execPath,[main],{env,stdio,windowsHide:true});
  if(c.stdout) c.stdout.on('data',d=>process.stdout.write('['+tag+' out] '+d));
  if(c.stderr) c.stderr.on('data',d=>process.stdout.write('['+tag+' err] '+d));
  c.on('exit',(code,sig)=>console.log(tag,'exit',code,sig));
  await new Promise(r=>setTimeout(r,6000));
  try{const r=await fetch('http://127.0.0.1:'+port+'/health');console.log(tag,'health',r.status,await r.text());}catch(e){console.log(tag,'health failed',e.message);}
  c.kill();
}
(async()=>{
  await run(5101, ['ignore','pipe','pipe'], 'stdin-ignore');
  await run(5102, ['pipe','ignore','ignore'], 'stdout-ignore');
  await run(5103, ['ignore','ignore','ignore'], 'all-ignore');
  process.exit(0);
})();