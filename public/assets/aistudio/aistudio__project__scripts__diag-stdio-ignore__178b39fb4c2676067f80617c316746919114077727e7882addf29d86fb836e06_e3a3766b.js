const path=require('path');const {spawn}=require('child_process');
const main=path.join(__dirname,'iptv','iptvnator','backend','main.cjs');
const env={...process.env,PORT:'5098',BACKEND_URL:'/api',CLIENT_URL:'http://127.0.0.1:5097',IPTVNATOR_MAX_DOCUMENT_MB:'64',NODE_ENV:'production',ELECTRON_RUN_AS_NODE:'1'};
delete env.IPTVNATOR_STORAGE;
const c=spawn(process.execPath,[main],{env,stdio:'ignore',windowsHide:true});
c.on('exit',(code,sig)=>console.log('exit',code,sig));
c.on('error',(e)=>console.log('error',e.message));
setTimeout(async()=>{try{const r=await fetch('http://127.0.0.1:5098/health');console.log('health',r.status,await r.text());}catch(e){console.log('health failed',e.message);} c.kill();process.exit(0);},7000);