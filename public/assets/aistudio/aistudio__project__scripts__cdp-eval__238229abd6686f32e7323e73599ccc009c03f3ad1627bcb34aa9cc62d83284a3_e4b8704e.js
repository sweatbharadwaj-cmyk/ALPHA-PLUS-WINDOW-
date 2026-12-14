// Evaluate a JavaScript file in a CDP page target of the running Shwett Plus app.
// Usage: node scripts/cdp-eval.js <expression-file.js> [url-substring]
const fs = require('fs');

const exprFile = process.argv[2];
const urlPart = process.argv[3] || '127.0.0.1:5078';
if (!exprFile) { console.error('usage: node scripts/cdp-eval.js <expr-file> [url-substring]'); process.exit(2); }
const expression = fs.readFileSync(exprFile, 'utf8');

(async () => {
  const list = await (await fetch('http://127.0.0.1:9223/json/list')).json();
  const target = list.find((t) => String(t.url).includes(urlPart))
    || list.find((t) => t.type === 'page');
  if (!target) throw new Error('no page target');
  console.error('target:', target.url);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const send = (method, params = {}) => new Promise((res, rej) => {
    const mine = ++id;
    const handler = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id !== mine) return;
      ws.removeEventListener('message', handler);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: mine, method, params }));
  });
  await send('Runtime.enable');
  const result = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  });
  if (result.exceptionDetails) {
    console.error('EXCEPTION:', JSON.stringify(result.exceptionDetails, null, 2).slice(0, 2000));
    process.exit(1);
  }
  console.log(JSON.stringify(result.result && result.result.value, null, 2));
  ws.close();
  process.exit(0);
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
