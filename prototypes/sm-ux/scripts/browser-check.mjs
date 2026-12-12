/* global WebSocket, setTimeout, clearTimeout */
/*
 * SM-UX — ensaios em navegador real (Microsoft Edge e Google Chrome sem interface), via
 * Chrome DevTools Protocol, sem dependências novas (WebSocket nativo do Node.js 24).
 *
 *   node prototypes/sm-ux/scripts/browser-check.mjs [--browser=edge|chrome|all]
 *
 * Complementa scripts/validate.mjs (jsdom) com o que o jsdom não reproduz: CSP efectiva,
 * foco real, layout e dimensões renderizadas, comportamento nativo das teclas.
 *
 * - Abre index.html a partir do disco (file://), o único modo representativo (SM-UX-M, UXM-11).
 * - Os eventos de teclado e rato são Input.dispatch* do CDP: chegam à página como eventos de
 *   utilizador, mas NÃO substituem um teclado, um leitor de códigos nem um ecrã táctil físicos.
 * - As sondas de rede apontam só para 127.0.0.1 (porta 9): nenhum pedido sai da máquina.
 * - Cada navegador usa um perfil temporário próprio, com nome identificável, criado em
 *   os.tmpdir() e removido no fim só depois de confirmar o caminho literal (AGENTS.md, D-128).
 * - Os navegadores correm um de cada vez (PD-65: evitar ensaios pesados em simultâneo).
 *
 * Termina com código 0 só quando todas as verificações passam em todos os navegadores pedidos.
 * Sem o Microsoft Edge, termina com código 1.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = pathToFileURL(join(ROOT, 'index.html')).href;
const PROFILE_PREFIX = join(tmpdir(), 'kil-smux-browser-');

/** Política exigida, por igualdade (UXM-04): uma origem a mais é uma falha. */
export const EXPECTED_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; font-src 'none'; media-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";

const BROWSERS = {
  edge: [process.env.EDGE_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'],
  chrome: [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe') : null,
  ],
};

const RESOLUTIONS = [
  [1280, 720],
  [1366, 768],
  [1920, 1080],
];
const TOUCH_MIN = 44;

/* ================= Cliente CDP mínimo ================= */

class Cdp {
  constructor(url) {
    this.url = url;
    this.nextId = 0;
    this.pending = new Map();
    this.listeners = [];
  }

  async open() {
    this.ws = new WebSocket(this.url);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', () => reject(new Error('ligação CDP recusada')), { once: true });
    });
    this.ws.addEventListener('message', (ev) => this.onMessage(JSON.parse(String(ev.data))));
  }

  onMessage(msg) {
    if (msg.id && this.pending.has(msg.id)) {
      const p = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) p.reject(new Error(p.method + ': ' + msg.error.message));
      else p.resolve(msg.result);
    } else if (msg.method) {
      for (const fn of this.listeners) fn(msg);
    }
  }

  send(method, params = {}, sessionId) {
    const id = ++this.nextId;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(method + ': sem resposta em 20 s'));
      }, 20000);
      this.pending.set(id, { resolve, reject, method, timer });
      this.ws.send(JSON.stringify(payload));
    });
  }

  on(fn) {
    this.listeners.push(fn);
  }

  close() {
    try {
      this.ws.close();
    } catch {
      /* já fechado */
    }
  }
}

/* ================= Arranque e encerramento do navegador ================= */

async function launch(name, exe) {
  const profile = mkdtempSync(PROFILE_PREFIX);
  console.log(`[${name}] perfil temporário criado: ${profile}`);
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--disable-default-apps',
    '--disable-client-side-phishing-detection',
    '--disable-domain-reliability',
    '--no-pings',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
    'about:blank',
  ];
  const child = spawn(exe, args, { stdio: 'ignore' });
  const exited = new Promise((resolve) => child.once('exit', resolve));
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !existsSync(portFile); i += 1) await delay(100);
  if (!existsSync(portFile)) throw new Error('DevToolsActivePort não apareceu');
  let lines = [];
  for (let i = 0; i < 50; i += 1) {
    lines = readFileSync(portFile, 'utf8').split(/\r?\n/).filter(Boolean);
    if (lines.length >= 2) break;
    await delay(100);
  }
  const cdp = new Cdp(`ws://127.0.0.1:${lines[0]}${lines[1]}`);
  await cdp.open();
  const version = await cdp.send('Browser.getVersion');
  return { name, child, exited, profile, cdp, version: version.product };
}

async function shutdown(b) {
  try {
    await b.cdp.send('Browser.close');
  } catch {
    /* o navegador pode fechar antes de responder */
  }
  b.cdp.close();
  const done = await Promise.race([b.exited.then(() => true), delay(10000).then(() => false)]);
  if (!done && process.platform === 'win32') spawnSync('taskkill', ['/PID', String(b.child.pid), '/T', '/F'], { stdio: 'ignore' });
  else if (!done) b.child.kill();
  await delay(500);
  // D-128: só remove o perfil criado por este script, confirmado pelo caminho literal.
  if (b.profile.startsWith(PROFILE_PREFIX) && existsSync(b.profile)) {
    rmSync(b.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  }
  console.log(existsSync(b.profile) ? `[${b.name}] AVISO: perfil temporário não removido: ${b.profile}` : `[${b.name}] perfil temporário removido: ${b.profile}`);
}

/* ================= Sessão de página ================= */

function pageSession(cdp, sessionId) {
  const log = { exceptions: [], consoleErrors: [], requests: [], failed: new Map(), responded: new Set(), wsCreated: [] };
  const waiters = [];
  cdp.on((msg) => {
    if (msg.sessionId !== sessionId) return;
    const p = msg.params || {};
    if (msg.method === 'Runtime.exceptionThrown') log.exceptions.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    else if (msg.method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) log.consoleErrors.push(p.args.map((a) => a.value ?? a.description).join(' '));
    else if (msg.method === 'Network.requestWillBeSent') log.requests.push({ id: p.requestId, url: p.request.url });
    else if (msg.method === 'Network.loadingFailed') log.failed.set(p.requestId, p.blockedReason || p.errorText);
    else if (msg.method === 'Network.responseReceived') log.responded.add(p.requestId);
    else if (msg.method === 'Network.webSocketCreated') log.wsCreated.push(p.url);
    for (const w of [...waiters]) {
      if (w.method === msg.method) {
        waiters.splice(waiters.indexOf(w), 1);
        w.resolve(p);
      }
    }
  });
  const send = (method, params) => cdp.send(method, params, sessionId);
  const waitEvent = (method) => new Promise((resolve) => waiters.push({ method, resolve }));
  return { send, waitEvent, log };
}

/* ================= Ensaios ================= */

async function runBrowser(b) {
  const results = [];
  const check = (group, name, ok, detail) => results.push({ group, name, ok: Boolean(ok), detail: ok ? '' : String(detail ?? '') });
  const { targetId } = await b.cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await b.cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const { send, waitEvent, log } = pageSession(b.cdp, sessionId);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  let run = 0;

  async function setViewport(w, h) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false, screenWidth: w, screenHeight: h });
  }

  async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('avaliação: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  }

  const settle = () => evaluate('new Promise((r) => setTimeout(() => r(true), 30))');

  /** Carrega a página de novo (estado limpo) na rota indicada e instala os contadores do ensaio. */
  async function load(hash) {
    run += 1;
    const loaded = waitEvent('Page.loadEventFired');
    await send('Page.navigate', { url: `${PAGE}?ensaio=${run}#${hash}` });
    await loaded;
    await evaluate(`(() => {
      window.__kd = [];
      window.addEventListener('keydown', (e) => window.__kd.push({ key: e.key, prevented: e.defaultPrevented }));
      window.__print = 0; window.__open = 0; window.__hash = 0;
      window.print = () => { window.__print += 1; };
      window.open = () => { window.__open += 1; return null; };
      window.addEventListener('hashchange', () => { window.__hash += 1; });
      return true;
    })()`);
    await settle();
  }

  const KEYS = {
    Enter: [13, 'Enter', '\r'],
    Tab: [9, 'Tab'],
    Escape: [27, 'Escape'],
    ArrowUp: [38, 'ArrowUp'],
    ArrowDown: [40, 'ArrowDown'],
    ' ': [32, 'Space', ' '],
    F1: [112, 'F1'],
    F3: [114, 'F3'],
    F4: [115, 'F4'],
    F6: [117, 'F6'],
    F7: [118, 'F7'],
    F9: [120, 'F9'],
    F10: [121, 'F10'],
  };

  async function press(key, opts = {}) {
    const [vk, code, text] = KEYS[key];
    const modifiers = opts.shift ? 8 : 0;
    await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers, text, unmodifiedText: text, autoRepeat: Boolean(opts.repeat) });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
    await settle();
  }

  /** Leitor de códigos que funciona como teclado: um carácter de cada vez e Enter. */
  async function typeCode(text) {
    for (const ch of text) {
      const vk = /[A-Z0-9]/i.test(ch) ? ch.toUpperCase().charCodeAt(0) : 189;
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, text: ch, unmodifiedText: ch, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    }
    await press('Enter');
  }

  async function click(selector, { scroll = true } = {}) {
    const box = await evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      ${scroll ? "el.scrollIntoView({ block: 'center' });" : ''}
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    if (!box) throw new Error('elemento em falta: ' + selector);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
    await settle();
  }

  const focus = (selector) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (el) el.focus(); return Boolean(el); })()`);
  const active = () =>
    evaluate(`(() => { const a = document.activeElement; if (!a || a === document.body) return 'body'; return a.id ? '#' + a.id : a.dataset.fkey ? 'fkey:' + a.dataset.fkey : a.dataset.action ? 'action:' + a.dataset.action : a.tagName.toLowerCase(); })()`);
  const inModal = () => evaluate(`(() => { const m = document.querySelector('.modal'); return Boolean(m && m.contains(document.activeElement)); })()`);
  const lastKey = () => evaluate('window.__kd[window.__kd.length - 1] || null');
  const value = (selector) => evaluate(`(document.querySelector(${JSON.stringify(selector)}) || {}).value ?? null`);
  const total = () => evaluate(`(document.querySelector('[data-total]') || { dataset: {} }).dataset.total ?? null`);
  const text = () => evaluate(`document.getElementById('app').textContent.replace(/\\u00A0/g, ' ')`);
  const hash = () => evaluate('location.hash');

  /** Elemento inteiramente visível na janela, sem rolar, e não tapado (centro e extremos). */
  const fullyVisible = (selector) =>
    evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return { ok: false, why: 'em falta' };
      const r = el.getBoundingClientRect();
      const inView = r.width > 0 && r.height > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
      const hit = (x, y) => { const e = document.elementFromPoint(x, y); return Boolean(e && (e === el || el.contains(e))); };
      const cx = r.left + r.width / 2;
      const uncovered = inView && hit(cx, r.top + 2) && hit(cx, r.top + r.height / 2) && hit(cx, r.bottom - 2);
      return { ok: inView && uncovered, why: 'topo ' + Math.round(r.top) + ', fundo ' + Math.round(r.bottom) + ' em ' + innerHeight + (inView && !uncovered ? ' (tapado ou recortado)' : '') };
    })()`);

  async function step(group, name, fn) {
    try {
      const problem = await fn();
      check(group, name, !problem, problem);
    } catch (e) {
      check(group, name, false, e.message);
    }
  }

  await setViewport(1366, 768);

  /* ---------- Fronteira §3.5: CSP efectiva, rede e armazenamento ---------- */

  await step('fronteira', 'CSP da página igual à política exigida (por igualdade)', async () => {
    await load('/painel');
    const csp = await evaluate(`(document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || ''`);
    return csp.trim() === EXPECTED_CSP ? null : 'CSP: ' + csp;
  });

  await step('fronteira', 'CSP bloqueia fetch, XHR, WebSocket, imagem https e script inline (efeito no navegador)', async () => {
    await load('/painel');
    const before = log.requests.length;
    const violations = await evaluate(`(async () => {
      const v = [];
      document.addEventListener('securitypolicyviolation', (e) => v.push(e.effectiveDirective + ' ' + e.blockedURI));
      try { await fetch('http://127.0.0.1:9/sonda'); } catch { /* bloqueado */ }
      try { const x = new XMLHttpRequest(); x.open('GET', 'http://127.0.0.1:9/sonda'); x.send(); } catch { /* bloqueado */ }
      try { new WebSocket('ws://127.0.0.1:9/sonda'); } catch { /* bloqueado */ }
      const img = new Image(); img.src = 'https://127.0.0.1:9/sonda.png'; document.body.append(img);
      const s = document.createElement('script'); s.textContent = 'window.__inline = 1'; document.body.append(s);
      await new Promise((r) => setTimeout(r, 800));
      img.remove(); s.remove();
      return { v, inline: window.__inline === 1 };
    })()`);
    const has = (d) => violations.v.some((x) => x.startsWith(d));
    const missing = [];
    if (violations.v.filter((x) => x.startsWith('connect-src')).length < 3) missing.push('connect-src (fetch, XHR, WebSocket)');
    if (!has('img-src')) missing.push('img-src (imagem https)');
    if (!has('script-src')) missing.push('script-src (inline)');
    if (violations.inline) missing.push('script inline executado');
    const leaked = log.requests.slice(before).filter((r) => !/^(file|data):/.test(r.url) && !(log.failed.get(r.id) === 'csp' && !log.responded.has(r.id)));
    if (leaked.length) missing.push('pedidos não bloqueados pela CSP: ' + leaked.map((r) => r.url).join(', '));
    return missing.length ? missing.join('; ') + ' | violações: ' + violations.v.join(', ') : null;
  });

  /* ---------- UXM-01: setas e atalhos ---------- */

  await step('teclado', 'UXM-01: ↓/↑ mudam o operador no <select> do login (sem preventDefault)', async () => {
    await load('/pos');
    await focus('[data-fkey="login-op"]');
    const before = await value('[data-fkey="login-op"]');
    await press('ArrowDown');
    const after = await value('[data-fkey="login-op"]');
    const kd = await lastKey();
    if (after === before) return `valor inalterado (${before}); preventDefault=${kd && kd.prevented}`;
    await press('ArrowUp');
    return (await value('[data-fkey="login-op"]')) === before ? null : 'ArrowUp não repôs o operador';
  });

  for (const key of ['F1', 'F3', 'F4', 'F6', 'F7', 'F9', 'F10']) {
    await step('teclado', `${key} na venda tem preventDefault (o navegador não executa a acção própria)`, async () => {
      await load('/painel?preset=ev-pos-carrinho');
      await focus('#scan');
      await press(key);
      const kd = await evaluate(`window.__kd.find((k) => k.key === ${JSON.stringify(key)}) || null`);
      return kd && kd.prevented ? null : 'defaultPrevented = ' + (kd && kd.prevented);
    });
  }

  await step('teclado', '↓/↑ no campo de leitura mudam a linha seleccionada do carrinho', async () => {
    await load('/painel?preset=ev-pos-carrinho');
    await focus('#scan');
    const sel = () => evaluate(`[...document.querySelectorAll('table.cart tbody tr')].findIndex((tr) => tr.getAttribute('aria-selected') === 'true')`);
    const a = await sel();
    await press('ArrowUp');
    const b = await sel();
    await press('ArrowDown');
    const c = await sel();
    if (b !== Math.max(0, a - 1) || c !== a) return `selecção ${a} → ${b} → ${c}`;
    return (await active()) === '#scan' ? null : 'foco saiu do campo de leitura: ' + (await active());
  });

  await step('teclado', 'leitura simulada (caracteres + Enter) acrescenta a linha e devolve o foco ao campo', async () => {
    await load('/painel?preset=ev-pos-vazio');
    await focus('#scan');
    await typeCode('DEMO-EAN-0001');
    await typeCode('DEMO-EAN-0001');
    if ((await total()) !== '700,00') return 'total ' + (await total());
    return (await active()) === '#scan' ? null : 'foco ' + (await active());
  });

  /* ---------- UXM-02: diálogos ---------- */

  async function openSupervisorByKeyboard() {
    await load('/painel?preset=ev-pos-carrinho');
    await focus('#scan');
    await press('F4');
    await focus('[data-option="desconto:banana:10"]');
    await press('Enter');
  }

  await step('dialogos', 'F1: foco inicial no campo de pesquisa', async () => {
    await load('/painel?preset=ev-pos-carrinho');
    await focus('#scan');
    await press('F1');
    return (await active()) === 'fkey:pos-search' ? null : 'foco ' + (await active());
  });

  await step('dialogos', 'F4 (desconto de linha): foco inicial dentro do diálogo', async () => {
    await load('/painel?preset=ev-pos-carrinho');
    await focus('#scan');
    await press('F4');
    return (await inModal()) ? null : 'foco fora do diálogo: ' + (await active());
  });

  await step('dialogos', 'F6 (desconto de documento): foco inicial dentro do diálogo', async () => {
    await load('/painel?preset=ev-pos-carrinho');
    await focus('#scan');
    await press('F6');
    return (await inModal()) ? null : 'foco fora do diálogo: ' + (await active());
  });

  await step('dialogos', 'supervisor: foco inicial em «Quem autoriza»; ↓/↑ mudam o supervisor', async () => {
    await openSupervisorByKeyboard();
    if (!(await evaluate(`Boolean(document.querySelector('[data-fkey="sup-who"]'))`))) return 'diálogo do supervisor não abriu';
    if ((await active()) !== 'fkey:sup-who') return 'foco ' + (await active());
    const before = await value('[data-fkey="sup-who"]');
    await press('ArrowDown');
    const after = await value('[data-fkey="sup-who"]');
    if (after === before) return 'supervisor inalterado pelo teclado (' + before + ')';
    await press('ArrowUp');
    return (await value('[data-fkey="sup-who"]')) === before ? null : 'ArrowUp não repôs';
  });

  await step('dialogos', 'supervisor: ↓ muda o motivo no <select>', async () => {
    await openSupervisorByKeyboard();
    await focus('[data-fkey="sup-reason"]');
    await press('ArrowDown');
    const v = await value('[data-fkey="sup-reason"]');
    return v ? null : 'motivo continua vazio';
  });

  await step('dialogos', 'Tab e Shift+Tab ficam confinados ao diálogo do supervisor (20 + 20 tabulações)', async () => {
    await openSupervisorByKeyboard();
    const out = [];
    for (let i = 0; i < 20; i += 1) {
      await press('Tab');
      if (!(await inModal())) out.push('Tab ' + (i + 1) + ': ' + (await active()));
    }
    for (let i = 0; i < 20; i += 1) {
      await press('Tab', { shift: true });
      if (!(await inModal())) out.push('Shift+Tab ' + (i + 1) + ': ' + (await active()));
    }
    return out.length ? out.slice(0, 4).join('; ') : null;
  });

  await step('dialogos', 'fundo inerte: o campo de leitura não recebe o foco com o diálogo aberto', async () => {
    await openSupervisorByKeyboard();
    const inert = await evaluate(`Boolean(document.querySelector('main') && document.querySelector('main').closest('[inert]'))`);
    await focus('#scan');
    const a = await active();
    if (a === '#scan') return 'o campo de leitura recebeu o foco' + (inert ? '' : ' (fundo sem inert)');
    return inert ? null : 'fundo sem inert';
  });

  await step('dialogos', 'leitura de código durante a autorização do supervisor não altera o carrinho', async () => {
    await openSupervisorByKeyboard();
    const before = await total();
    const cart = await evaluate('window.SMUX.cur().cart');
    await typeCode('DEMO-EAN-0001');
    await evaluate(`(() => { const s = document.getElementById('scan'); if (s) { s.value = 'DEMO-EAN-0001'; s.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); } return true; })()`);
    const after = await evaluate('window.SMUX.cur().cart');
    if (after !== cart || (await total()) !== before) return `carrinho ${cart} → ${after}, total ${before} → ${await total()}`;
    return (await evaluate(`Boolean(document.querySelector('.modal'))`)) ? null : 'o diálogo fechou';
  });

  await step('dialogos', 'Esc no supervisor equivale a «Recusar» e devolve o foco ao campo de leitura (invocador F4)', async () => {
    await openSupervisorByKeyboard();
    await press('Escape');
    if (await evaluate(`Boolean(document.querySelector('.modal'))`)) return 'diálogo continua aberto';
    if (!(await text()).includes('Operação não autorizada')) return 'sem a mensagem de recusa';
    return (await active()) === '#scan' ? null : 'foco ' + (await active());
  });

  await step('dialogos', 'diálogo aberto pelo botão: Esc devolve o foco ao botão invocador', async () => {
    await load('/painel?preset=ev-pos-carrinho');
    await click('[data-action="line-discount"]', { scroll: false });
    if (!(await evaluate(`Boolean(document.querySelector('.modal'))`))) return 'diálogo não abriu';
    await press('Escape');
    return (await active()) === 'action:line-discount' ? null : 'foco ' + (await active());
  });

  await step('dialogos', 'atalhos comerciais não actuam com o diálogo aberto (F10 não paga, F1 não troca de diálogo)', async () => {
    await openSupervisorByKeyboard();
    await press('F10');
    await press('F1');
    const route = await hash();
    const sup = await evaluate(`Boolean(document.querySelector('[data-fkey="sup-who"]'))`);
    return !route.includes('pagamento') && sup ? null : `rota ${route}, diálogo do supervisor ${sup}`;
  });

  await step('dialogos', 'diálogo com role="dialog", aria-modal e nome acessível do título', async () => {
    await openSupervisorByKeyboard();
    const r = await evaluate(`(() => {
      const d = document.querySelector('.modal');
      if (!d) return 'sem diálogo';
      if (d.getAttribute('role') !== 'dialog' || d.getAttribute('aria-modal') !== 'true') return 'role/aria-modal';
      const id = d.getAttribute('aria-labelledby');
      const t = id && document.getElementById(id);
      return t && t.textContent.trim() ? null : 'sem aria-labelledby para o título';
    })()`);
    return r;
  });

  await step('dialogos', 'fecho: após autorizar, o foco vai para «Confirmar fecho»', async () => {
    await load('/painel?preset=ev-fecho');
    await click('[data-action="closing-supervisor"]');
    if ((await active()) !== 'fkey:sup-who') return 'foco inicial ' + (await active());
    await focus('[data-fkey="sup-reason"]');
    await press('ArrowDown');
    await focus('[data-action="authorize"]');
    await press('Enter');
    if (await evaluate(`Boolean(document.querySelector('.modal'))`)) return 'diálogo continua aberto';
    return (await active()) === 'action:confirm-closing' ? null : 'foco ' + (await active());
  });

  /* ---------- UXM-03: total e «Pagar» visíveis ---------- */

  const SCENARIO_SALES = {
    'F-06': ['DEMO-EAN-0001', 'DEMO-EAN-0001'],
    'F-07': ['DEMO-EAN-0001', 'DEMO-EAN-0001', 'ETQ-DEMO-00042-00742-K'],
    'F-17': [],
  };
  for (const [w, h] of RESOLUTIONS) {
    for (const [id, codes] of Object.entries(SCENARIO_SALES)) {
      await step('layout', `${w}×${h}: cenário ${id} pela entrada «Cenários» — total e «Pagar» visíveis sem rolar (guia por omissão, guia aberto, carrinho cheio)`, async () => {
        await setViewport(w, h);
        await load('/cenarios');
        await click(`[data-action="start-${id}"]`);
        if (!(await hash()).startsWith('#/pos')) return 'rota ' + (await hash());
        const problems = [];
        const probe = async (label) => {
          for (const sel of ['[data-action="pay"]', '[data-total]']) {
            const v = await fullyVisible(sel);
            if (!v.ok) problems.push(`${label}: ${sel} ${v.why}`);
          }
        };
        await probe('guia por omissão');
        const toggle = await evaluate(`(() => { const b = [...document.querySelectorAll('.scenario-strip button')].find((x) => /Ver passos/.test(x.textContent)); if (b) { b.click(); return true; } return false; })()`);
        await settle();
        if (toggle) await probe('guia aberto');
        await focus('#scan');
        for (const c of codes) await typeCode(c);
        await probe('após as leituras');
        return problems.length ? problems.join('; ') : null;
      });
    }
  }

  await step('layout', '37+ pré-definições × 3 resoluções: sem rolagem horizontal; «Pagar» visível na venda', async () => {
    const presets = await (async () => {
      await load('/painel');
      return evaluate('Object.keys(window.SMUX.presets)');
    })();
    const problems = [];
    for (const [w, h] of RESOLUTIONS) {
      await setViewport(w, h);
      for (const p of presets) {
        await load('/painel?preset=' + p);
        const hs = await evaluate('document.scrollingElement.scrollWidth - innerWidth');
        if (hs > 0) problems.push(`${p} ${w}×${h}: rolagem horizontal ${hs}px`);
        if (await evaluate(`Boolean(document.querySelector('[data-action="pay"]')) && !document.querySelector('.modal')`)) {
          const v = await fullyVisible('[data-action="pay"]');
          if (!v.ok) problems.push(`${p} ${w}×${h}: Pagar ${v.why}`);
        }
      }
    }
    await setViewport(1366, 768);
    return problems.length ? problems.slice(0, 8).join('; ') + (problems.length > 8 ? ` (+${problems.length - 8})` : '') : null;
  });

  /* ---------- UXM-04/06: dimensões renderizadas ---------- */

  const POS_STATES = ['ev-pos-login', 'ev-pos-login-erro', 'ev-pos-fundo', 'ev-pos-carrinho', 'ev-pesquisa', 'ev-supervisor', 'ev-supervisor-remoto', 'ev-desconto-final', 'ev-pagamento-misto', 'ev-pagamento-incerto', 'ev-varios-pagadores', 'ev-dividir', 'ev-dividir-valores', 'ev-documento', 'ev-fecho', 'ev-relatorio', 'ev-pos-f18'];
  for (const [w, h] of [
    [1280, 720],
    [1366, 768],
  ]) {
    await step('dimensoes', `${w}×${h}: no POS todos os botões, campos e separadores visíveis medem ≥ ${TOUCH_MIN}×${TOUCH_MIN} px; «Pagar»/«Confirmar» ≥ 64 px; campo de leitura ≥ 64 px`, async () => {
      await setViewport(w, h);
      const problems = [];
      for (const p of POS_STATES) {
        await load('/painel?preset=' + p);
        const bad = await evaluate(`(() => {
          const out = [];
          for (const el of document.querySelectorAll('.shell-pos button, .shell-pos select, .shell-pos input:not([type="hidden"]):not([type="file"]), .scenario-strip button')) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            const label = (el.getAttribute('aria-label') || el.textContent || el.placeholder || el.tagName).trim().slice(0, 30);
            if (r.height < ${TOUCH_MIN} - 0.5 || r.width < ${TOUCH_MIN} - 0.5) out.push(label + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
            if ((el.classList.contains('btn-xl') || el.classList.contains('pay-btn')) && r.height < 63.5) out.push('xl ' + label + ' ' + Math.round(r.height));
            if (el.id === 'scan' && r.height < 63.5) out.push('leitura ' + Math.round(r.height));
          }
          return out;
        })()`);
        for (const b of bad) problems.push(p + ': ' + b);
      }
      await setViewport(1366, 768);
      return problems.length ? problems.slice(0, 10).join('; ') + (problems.length > 10 ? ` (+${problems.length - 10})` : '') : null;
    });
  }

  await step('dimensoes', 'faixa do cenário na retaguarda: botões ≥ 44 px', async () => {
    await load('/painel?preset=ev-stock-f18');
    const bad = await evaluate(`[...document.querySelectorAll('.scenario-strip button')].map((b) => b.getBoundingClientRect()).filter((r) => r.height < ${TOUCH_MIN} - 0.5).map((r) => Math.round(r.height))`);
    return bad.length ? 'alturas ' + bad.join(', ') : null;
  });

  /* ---------- UXM-05: linhas da tabela de produtos ---------- */

  for (const key of ['Enter', ' ']) {
    await step('teclado', `UXM-05: ${key === ' ' ? 'Espaço' : 'Enter'} numa linha focada da lista de produtos abre a ficha certa, uma só vez`, async () => {
      await load('/produtos');
      const sku = await evaluate(`(() => {
        const rows = [...document.querySelectorAll('table.table tbody tr[tabindex]')];
        const row = rows[1];
        if (!row) return null;
        row.focus();
        const cell = [...row.cells].map((c) => c.textContent.trim()).find((t) => /^DEMO-[A-Z0-9-]+$/.test(t));
        return cell || null;
      })()`);
      if (!sku) return 'linha focável em falta';
      const y = await evaluate('scrollY');
      await press(key);
      await press(key, { repeat: true });
      const h = await hash();
      const n = await evaluate('window.__hash');
      if (h !== '#/produtos/' + sku) return `rota ${h}, esperada #/produtos/${sku}`;
      if (n !== 1) return `${n} navegações (activação duplicada)`;
      return key === ' ' && (await evaluate('scrollY')) !== y ? 'Espaço rolou a página' : null;
    });
  }

  /* ---------- UXM-07: rotas e parâmetros hostis ---------- */

  await step('rotas', 'UXM-07: parâmetros e rotas hostis não lançam excepções e mostram uma tela válida', async () => {
    const hostile = ['/painel?preset=__proto__', '/painel?preset=constructor', '/painel?preset=toString', '/painel?preset=%E0%A4%A', '/empresa?x=%', '/painel?__proto__=x', '/__proto__', '/constructor', '/toString', '/hasOwnProperty', '/pos/__proto__', '/produtos/__proto__', '/documentos/constructor', '/%'];
    const problems = [];
    await load('/painel');
    for (const hsh of hostile) {
      const before = log.exceptions.length;
      await evaluate(`(location.hash = ${JSON.stringify(hsh)}, true)`);
      await settle();
      const ok = await evaluate(`Boolean(document.querySelector('[data-demo-banner]') && document.querySelector('h1'))`);
      const t = await text();
      if (log.exceptions.length > before) problems.push(hsh + ': excepção ' + log.exceptions[log.exceptions.length - 1].split('\n')[0]);
      else if (!ok) problems.push(hsh + ': sem faixa ou título');
      else if (/\[object /.test(t)) problems.push(hsh + ': texto «[object …]»');
    }
    for (const hsh of hostile.slice(0, 3)) {
      const before = log.exceptions.length;
      await load(hsh);
      if (log.exceptions.length > before) problems.push('carga directa ' + hsh + ': excepção');
    }
    return problems.length ? problems.join('; ') : null;
  });

  /* ---------- UXM-08: contraste do ícone de estado vazio ---------- */

  await step('contraste', 'UXM-08: ícone de estado vazio com contraste ≥ 3:1 (elemento gráfico) no POS e na retaguarda', async () => {
    const problems = [];
    for (const p of ['ev-produtos-vazio', 'ev-pos-vazio']) {
      await load('/painel?preset=' + p);
      const r = await evaluate(`(() => {
        const parse = (c) => (c.match(/[\\d.]+/g) || []).map(Number);
        const lum = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0);
        const out = [];
        for (const el of document.querySelectorAll('.empty-icon')) {
          let bg = null;
          for (let n = el; n && !bg; n = n.parentElement) {
            const c = parse(getComputedStyle(n).backgroundColor);
            if (c.length >= 3 && (c.length < 4 || c[3] > 0.99)) bg = c;
          }
          bg = bg || [255, 255, 255];
          const fg = parse(getComputedStyle(el).color);
          const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
          out.push(Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100);
        }
        return out;
      })()`);
      if (!r.length) problems.push(p + ': sem ícone de estado vazio');
      for (const ratio of r) if (ratio < 3) problems.push(p + ': ' + ratio + ':1');
    }
    return problems.length ? problems.join('; ') : null;
  });

  /* ---------- Regressão D1 pela interface ---------- */

  await step('fluxos', 'F-06 por teclado: leitura, F10, numerário com troco, F10, documento; impressão simulada', async () => {
    await load('/painel?preset=ev-pos-vazio');
    await focus('#scan');
    await typeCode('DEMO-EAN-0001');
    await typeCode('DEMO-EAN-0001');
    await press('F10');
    if (!(await hash()).includes('pagamento')) return 'F10 não abriu o pagamento';
    await click('[data-plan="F06"]');
    await click('[data-action="register-step"]');
    const change = await evaluate(`document.querySelector('[data-change]').dataset.change`);
    if (change !== '300,00') return 'troco ' + change;
    await press('F10');
    if (!(await hash()).includes('documento')) return 'F10 não emitiu o documento';
    const t = await text();
    if ((t.match(/SEM VALOR FISCAL — DEMONSTRAÇÃO/g) || []).length < 3) return 'faixa de demonstração';
    await click('[data-action="print"]');
    const counters = await evaluate('[window.__print, window.__open]');
    return counters[0] === 0 && counters[1] === 0 ? null : 'window.print/open chamados: ' + counters.join('/');
  });

  await step('fluxos', 'F-07 pela interface: misto, TPA incerto bloqueia, confirmação e emissão', async () => {
    await load('/painel?preset=ev-pos-vazio');
    await focus('#scan');
    for (const c of SCENARIO_SALES['F-07']) await typeCode(c);
    if ((await total()) !== '1 590,40') return 'total ' + (await total());
    await click('[data-action="pay"]', { scroll: false });
    await click('[data-plan="F07"]');
    await click('[data-action="register-step"]');
    await click('[data-action="register-incerta"]');
    if (!(await evaluate(`document.querySelector('[data-action="confirm-payment"]').disabled`))) return 'INCERTA não bloqueia';
    await press('F10');
    if ((await hash()).includes('documento')) return 'F10 emitiu com a linha INCERTA';
    await evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Confirmar resultado aprovado')).click()`);
    await settle();
    await click('[data-action="confirm-payment"]');
    return (await text()).includes('TPA-DEMO-0001') ? null : 'documento sem a referência do TPA';
  });

  await step('fluxos', 'F-17 pela interface: 5 %, 10 % com supervisor (auto-autorização recusada), desconto de documento', async () => {
    await load('/cenarios');
    await click('[data-action="start-F-17"]');
    await focus('#scan');
    await press('ArrowUp');
    await press('F4');
    await click('[data-option="desconto:agua:5"]');
    if ((await total()) !== '1 555,40') return 'após 5 %: ' + (await total());
    await focus('#scan');
    await press('ArrowDown');
    await press('F4');
    await click('[data-option="desconto:banana:10"]');
    await focus('[data-fkey="sup-reason"]');
    await press('ArrowDown');
    await focus('[data-fkey="sup-who"]');
    await press('ArrowDown');
    await click('[data-action="authorize"]');
    if (!(await text()).includes('CA-17.4')) return 'auto-autorização não recusada';
    await focus('[data-fkey="sup-who"]');
    await press('ArrowUp');
    await click('[data-action="authorize"]');
    if ((await total()) !== '1 466,36') return 'após supervisor: ' + (await total());
    if ((await active()) !== '#scan') return 'foco após autorizar: ' + (await active());
    await press('F6');
    await click('[data-option="desconto-documento:50"]');
    return (await total()) === '1 416,36' ? null : 'após desconto de documento: ' + (await total());
  });

  await step('fluxos', 'F-08 B pela interface: divisão por artigos, duas vendas; divisão por valores inactiva', async () => {
    await load('/painel?preset=ev-pos-vazio');
    await focus('#scan');
    for (const c of SCENARIO_SALES['F-07']) await typeCode(c);
    await press('F9');
    await click('[data-action="move-banana"]');
    await click('[data-action="confirm-split"]');
    await click('[data-plan="S1C"]');
    await click('[data-action="register-step"]');
    await click('[data-action="confirm-payment"]');
    await click('[data-action="next-split"]');
    await click('[data-plan="S2K"]');
    await click('[data-action="register-step"]');
    await click('[data-action="confirm-payment"]');
    const docs = await evaluate('window.SMUX.cur().docs.map((d) => d.total)');
    if (JSON.stringify(docs) !== JSON.stringify(['700,00', '890,40'])) return 'documentos ' + docs.join(', ');
    await load('/painel?preset=ev-dividir-valores');
    return (await evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent === 'Dividir por valores').disabled`)) ? null : 'divisão por valores activa';
  });

  await step('fluxos', 'F-11 e F-16 pela interface: fecho com supervisor; outra empresa não vê o documento', async () => {
    await load('/cenarios');
    await click('[data-action="start-F-11"]');
    await click('[data-action="start-closing"]');
    await click('[data-count="falta"]');
    await click('[data-action="closing-supervisor"]');
    await focus('[data-fkey="sup-reason"]');
    await press('ArrowDown');
    await click('[data-action="authorize"]');
    await click('[data-action="confirm-closing"]');
    if (!(await text()).includes('12 850,00')) return 'relatório de fecho';
    await load('/cenarios');
    await click('[data-action="start-F-16"]');
    await evaluate(`(location.hash = '#/documentos', true)`);
    await settle();
    return (await text()).includes('Documento não encontrado') ? null : 'documento da empresa A visível';
  });

  /* ---------- Consola, rede e armazenamento ---------- */

  await step('fronteira', 'sem excepções nem erros de consola durante os ensaios', async () =>
    log.exceptions.length || log.consoleErrors.length ? [...log.exceptions, ...log.consoleErrors].slice(0, 3).join(' | ') : null,
  );
  await step('fronteira', 'todos os pedidos de rede são file: ou data:, salvo as sondas bloqueadas pela CSP', async () => {
    const bad = log.requests.filter((r) => !/^(file|data):/.test(r.url) && !(log.failed.get(r.id) === 'csp' && !log.responded.has(r.id)));
    return bad.length ? bad.map((r) => r.url).slice(0, 5).join(', ') : null;
  });
  await step('fronteira', 'armazenamento do navegador vazio no fim (localStorage, sessionStorage, cookies, IndexedDB, Cache API)', async () => {
    const s = await evaluate(`(async () => ({
      ls: localStorage.length, ss: sessionStorage.length, cookie: document.cookie,
      idb: indexedDB.databases ? (await indexedDB.databases()).length : 0,
      caches: typeof caches === 'undefined' ? 0 : (await caches.keys().catch(() => [])).length,
    }))()`);
    return s.ls || s.ss || s.cookie || s.idb || s.caches ? JSON.stringify(s) : null;
  });

  await b.cdp.send('Target.closeTarget', { targetId });
  return results;
}

/* ================= Execução ================= */

const arg = (process.argv.find((a) => a.startsWith('--browser=')) || '--browser=all').split('=')[1];
const wanted = arg === 'all' ? ['edge', 'chrome'] : arg.split(',');
let failed = 0;
let ran = 0;

for (const name of wanted) {
  const exe = (BROWSERS[name] || []).filter(Boolean).find((p) => existsSync(p));
  if (!exe) {
    console.log(`\n[${name}] NÃO EXECUTADO: navegador não encontrado`);
    if (name === 'edge') failed += 1;
    continue;
  }
  let b = null;
  try {
    b = await launch(name, exe);
    console.log(`[${name}] ${b.version}`);
    const results = await runBrowser(b);
    ran += 1;
    const groups = [...new Set(results.map((r) => r.group))];
    let bad = 0;
    for (const g of groups) {
      const list = results.filter((r) => r.group === g);
      const f = list.filter((r) => !r.ok);
      bad += f.length;
      console.log(`\n[${name}] [${g}] ${list.length - f.length}/${list.length} aprovadas`);
      for (const r of f) console.log(`  FALHA: ${r.name} — ${r.detail}`);
    }
    console.log(`\n[${name}] Total: ${results.length - bad}/${results.length} verificações aprovadas.`);
    failed += bad;
  } catch (e) {
    failed += 1;
    console.error(`[${name}] erro do ensaio: ${e.message}`);
  } finally {
    if (b) await shutdown(b);
  }
}

if (!ran) console.error('Nenhum navegador executado.');
process.exitCode = failed === 0 && ran > 0 ? 0 : 1;
// Perfis já removidos acima. Se algum recurso do navegador (por exemplo, uma janela aberta por uma
// tecla F sem preventDefault) mantiver o processo vivo, sai na mesma ao fim de 2 s.
setTimeout(() => process.exit(), 2000).unref();
