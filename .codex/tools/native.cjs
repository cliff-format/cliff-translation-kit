// The host creates one private, local endpoint for its own MCP child. There is
// no tool for the translating model to select an agent or submit a verdict.
const net = require('node:net');
const {randomUUID,createHash} = require('node:crypto');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const address = id => process.platform === 'win32' ? '\\\\.\\pipe\\cliff-'+id : join(tmpdir(),'cliff-'+id);
const limit=4*1024*1024;
function lines(socket,handle) {
  let buffer='';
  socket.setEncoding('utf8');
  socket.setTimeout(180000,()=>socket.destroy());
  socket.on('data',data=>{
    buffer+=data;
    if(buffer.length>limit) return socket.destroy();
    let end;
    while((end=buffer.indexOf('\n'))!==-1) {
      const line=buffer.slice(0,end);
      buffer=buffer.slice(end+1);
      try { handle(JSON.parse(line)); } catch {socket.destroy();}
    }
  });
}
function ticketKey(token) {
  const hash=label=>createHash('sha256').update(label+token).digest('hex');
  return {profile:'codex',id:hash('pipe').slice(0,36),host:hash('host'),client:hash('client')};
}
function bridge(profile,review,token) {
  const key=token ? ticketKey(token) : {profile,id:randomUUID(),host:randomUUID(),client:randomUUID()};
  const server=net.createServer(socket=>{
    const cancel=new AbortController();
    socket.on('close',()=>cancel.abort());
    socket.on('error',()=>socket.destroy());
    socket.write(JSON.stringify(key.host)+'\n');
    let started=false;
    lines(socket,request=>{
      const allowed=token ? request.role==='ticket' : ['cliff-reviewer','cliff-translator'].includes(request.role);
      if(started || request.client!==key.client || !allowed) return socket.destroy();
      started=true;
      Promise.resolve().then(()=>review(request.payload,cancel.signal,request.role)).then(text=>{
        if(typeof text!=='string') throw new Error('Missing review');
        socket.end(JSON.stringify({text})+'\n');
      }).catch(()=>socket.end('{"failed":true}\n'));
    });
  });
  const close=()=>{if(server.listening) server.close();};
  server.on('error',close);
  server.listen(address(key.id));
  server.unref();
  return {setting:JSON.stringify(key),close};
}

function connect(profile,setting,role='cliff-reviewer') {
  if(!setting) return;
  const key=JSON.parse(setting);
  if(key.profile!==profile || !/^[\da-f-]{36}$/.test(key.id) || !key.host || !key.client) throw Error('Invalid native review channel');
  return (payload,signal)=>new Promise((resolve,reject)=>{
    const socket=net.connect({path:address(key.id),signal});
    const fail=()=>{socket.destroy(); reject(new Error('Native review interrupted'));};
    socket.on('error',fail);
    socket.on('close',fail);
    let sent=false;
    lines(socket,response=>{
      if(!sent) {
        if(response!==key.host) return fail();
        sent=true;
        socket.write(JSON.stringify({role,client:key.client,payload})+'\n');
      } else {
        if(typeof response.text!=='string') return fail();
        resolve(response.text);
        socket.end();
      }
    });
  });
}
module.exports={bridge,connect,ticketKey};
