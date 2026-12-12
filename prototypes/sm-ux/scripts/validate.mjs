/*
 * SM-UX — validação do protótipo (fora do `pnpm check`, sem dependências novas).
 *
 * Executar a partir da raiz do repositório, com o Node.js de `.node-version`:
 *   node prototypes/sm-ux/scripts/validate.mjs
 *
 * 1. Fronteira §3.5 (estática): sem rede, armazenamento, imports do repositório, HTML
 *    injectado nem aritmética monetária nas fontes da página; CSP restritiva.
 * 2. Coerência das fixtures: os montantes pré-calculados são conferidos AQUI, com inteiros
 *    de cêntimos. A aritmética existe só neste script de validação, nunca no protótipo.
 * 3. Legibilidade: contraste WCAG dos pares de cores e tamanhos mínimos.
 * 4. Navegação e fluxos (jsdom, devDependency já existente na raiz): todas as rotas,
 *    cenários e pré-definições; fluxos F-01 a F-18; estados vazios e de erro; atalhos;
 *    armadilhas de rede e de armazenamento que têm de ficar a zero.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPO = join(ROOT, '..', '..');
const checks = [];

function check(group, name, ok, detail) {
  checks.push({ group, name, ok: Boolean(ok), detail: ok ? '' : String(detail ?? '') });
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const rel = (p) => relative(ROOT, p).split(sep).join('/');
const read = (p) => readFileSync(p, 'utf8');

/* ================= 1. Fronteira estática ================= */

const allFiles = walk(ROOT);
const pageFiles = allFiles.filter((f) => /^(index\.html|src\/.+\.js|assets\/.+\.css)$/.test(rel(f)));
const SCRIPT_ORDER = ['fixtures', 'core', 'screens', 'pos', 'scenarios', 'app'];

check('fronteira', 'ficheiros da página encontrados (index.html, 6 scripts, 1 folha de estilo)', pageFiles.length === 8, pageFiles.map(rel).join(', '));

const forbidden = [
  [/\bfetch\s*\(/, 'fetch()'],
  [/XMLHttpRequest/, 'XMLHttpRequest'],
  [/WebSocket/, 'WebSocket'],
  [/EventSource/, 'EventSource'],
  [/sendBeacon/, 'navigator.sendBeacon'],
  [/localStorage|sessionStorage|indexedDB|caches\./, 'armazenamento do navegador'],
  [/document\.cookie/, 'cookies'],
  [/\bimport\s*\(|^\s*import\s|\brequire\s*\(/m, 'imports/require'],
  [/@kil\//, 'pacotes @kil/*'],
  [/apps\/desktop|services\/local-api|packages\/(database|crypto-primitives|shared-types|licensing)/, 'caminhos de produção'],
  [/https?:\/\/|wss?:\/\//, 'URL externo'],
  [/innerHTML|outerHTML|insertAdjacentHTML|document\.write/, 'HTML injectado'],
  [/\beval\s*\(|new Function\s*\(/, 'eval/Function'],
  [/crypto\.subtle|crypto-primitives/, 'criptografia'],
  [/navigator\.(serial|usb|hid|bluetooth)/, 'acesso a equipamentos reais'],
  [/showSaveFilePicker|createObjectURL|download\s*=/, 'gravação de ficheiros'],
  [/window\.open\s*\(/, 'janelas externas'],
  [/parseFloat|parseInt|Number\(|toFixed|Math\.(round|floor|ceil|trunc)|Intl\.NumberFormat|toLocaleString/, 'conversão/arredondamento numérico (indício de aritmética monetária)'],
];

for (const file of pageFiles) {
  const src = read(file);
  for (const [re, label] of forbidden) {
    if (rel(file) === 'index.html' && label === 'URL externo') continue; // verificado abaixo
    check('fronteira', `${rel(file)}: sem ${label}`, !re.test(src), (src.match(re) || [''])[0]);
  }
}

const html = read(join(ROOT, 'index.html'));
const csp = (html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/) || [])[1] || '';
check('fronteira', 'CSP presente', csp.length > 0, 'sem meta CSP');
for (const directive of ["default-src 'none'", "connect-src 'none'", "script-src 'self'", "form-action 'none'", "frame-src 'none'", "object-src 'none'"]) {
  check('fronteira', `CSP contém ${directive}`, csp.includes(directive), csp);
}
// Por igualdade (UXM-04): qualquer origem acrescentada (por exemplo «img-src https:») falha.
// A eficácia no navegador é verificada por scripts/browser-check.mjs.
const EXPECTED_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; font-src 'none'; media-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";
check('fronteira', 'CSP igual à política exigida (sem origens a mais)', csp.trim() === EXPECTED_CSP, csp);
const browserCheck = read(join(ROOT, 'scripts', 'browser-check.mjs'));
check('fronteira', 'browser-check.mjs exige a mesma política', browserCheck.includes(JSON.stringify(EXPECTED_CSP).slice(1, -1)) || browserCheck.includes(EXPECTED_CSP), 'política divergente entre os dois scripts');
check('fronteira', 'index.html sem recursos externos', !/(src|href)="(https?:)?\/\//.test(html), 'recurso externo');
const scriptSrcs = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
check('fronteira', 'scripts locais pela ordem esperada', JSON.stringify(scriptSrcs) === JSON.stringify(SCRIPT_ORDER.map((n) => `src/${n}.js`)), scriptSrcs.join(', '));
check('fronteira', 'sem package.json no protótipo (não é pacote do workspace)', !existsSync(join(ROOT, 'package.json')), 'package.json encontrado');
const workspace = read(join(REPO, 'pnpm-workspace.yaml'));
check('fronteira', 'pnpm-workspace.yaml não inclui prototypes/', !/prototypes/.test(workspace), workspace);
const tsconfig = read(join(REPO, 'tsconfig.json'));
check('fronteira', 'tsconfig.json não inclui prototypes/', !/prototypes/.test(tsconfig), 'prototypes em tsconfig');

/* ================= 3. Legibilidade (CSS) ================= */

const css = read(join(ROOT, 'assets', 'styles.css'));
const vars = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

function luminance(hex) {
  const v = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const pairs = [
  ['ink', 'paper', 4.5], ['ink', 'canvas', 4.5], ['muted', 'paper', 4.5], ['muted', 'canvas', 4.5], ['muted', 'off-bg', 4.5],
  ['inverse', 'blue-700', 4.5], ['inverse', 'blue-800', 4.5], ['inverse', 'accent-600', 4.5], ['inverse', 'accent-700', 4.5], ['inverse-muted', 'blue-800', 4.5],
  ['inverse', 'error', 4.5], ['blue-700', 'paper', 4.5], ['blue-800', 'blue-100', 4.5], ['blue-700', 'blue-50', 4.5],
  ['demo-ink', 'demo-bg', 7], ['ok', 'ok-bg', 4.5], ['warn', 'warn-bg', 4.5], ['error', 'error-bg', 4.5], ['off', 'off-bg', 4.5], ['info', 'info-bg', 4.5],
  ['ink', 'accent-100', 4.5], ['ok', 'paper', 4.5], ['warn', 'paper', 4.5], ['error', 'paper', 4.5], ['off', 'paper', 4.5],
];
for (const [fg, bg, min] of pairs) {
  const ratio = contrast(vars[fg], vars[bg]);
  check('legibilidade', `contraste --${fg} sobre --${bg} ≥ ${min}:1 (${ratio.toFixed(2)})`, ratio >= min, `${vars[fg]} / ${vars[bg]}`);
}
const px = (name) => Number.parseInt(vars[name], 10);
check('legibilidade', 'texto mínimo ≥ 12 px', px('fs-xs') >= 12, vars['fs-xs']);
check('legibilidade', 'texto de retaguarda ≥ 14 px', px('fs-base') >= 14, vars['fs-base']);
check('legibilidade', 'linhas do POS ≥ 18 px', px('fs-pos') >= 18, vars['fs-pos']);
check('legibilidade', 'total do POS ≥ 40 px', px('fs-total') >= 40, vars['fs-total']);
check('legibilidade', 'alvo táctil ≥ 44 px (WCAG 2.5.5)', px('touch-h') >= 44, vars['touch-h']);
check('legibilidade', 'alvo táctil mínimo do POS ≥ 44 px (--touch-min; medição real em browser-check.mjs)', px('touch-min') >= 44, vars['touch-min']);
{
  // UXM-08: o ícone dos estados vazios é um elemento gráfico (WCAG 1.4.11, ≥ 3:1).
  const rule = (css.match(/\.empty-icon\s*\{([^}]*)\}/) || [])[1] || '';
  const token = (rule.match(/color:\s*var\(--([\w-]+)\)/) || [])[1];
  const ok = token && vars[token] && contrast(vars[token], vars.paper) >= 3 && contrast(vars[token], vars.canvas) >= 3;
  check('legibilidade', 'ícone de estado vazio com contraste ≥ 3:1 sobre a superfície e o fundo', ok, token ? `--${token} ${vars[token]}` : 'cor sem token');
}
check('legibilidade', 'sem gradientes nem animações', !/linear-gradient|radial-gradient|conic-gradient|@keyframes|animation\s*:|transition\s*:/.test(css), 'efeito encontrado');
check('legibilidade', 'fontes do sistema (sem @font-face nem @import)', !/@font-face|@import/.test(css), 'fonte externa');

/* ================= 4. jsdom: carregar a página ================= */

const trapped = [];
const jsErrors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (e) => jsErrors.push(e.message));
virtualConsole.on('error', (e) => jsErrors.push(String(e)));

const dom = new JSDOM(html, { url: pathToFileURL(join(ROOT, 'index.html')).href, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole });
const { window } = dom;
const doc = window.document;

const trap = (name) =>
  function trappedApi() {
    trapped.push(name);
    throw new Error('Acesso de rede bloqueado pela validação: ' + name);
  };
window.fetch = trap('fetch');
window.XMLHttpRequest = trap('XMLHttpRequest');
window.WebSocket = trap('WebSocket');
window.EventSource = trap('EventSource');
window.navigator.sendBeacon = trap('sendBeacon');
for (const store of ['localStorage', 'sessionStorage', 'indexedDB']) {
  Object.defineProperty(window, store, { configurable: true, get: () => { trapped.push(store); return undefined; } });
}
// Impressão e janelas só simuladas: regra explícita, não um efeito acidental do jsdom (UXM-04).
window.print = trap('window.print');
window.open = trap('window.open');
window.SMUX_NO_AUTOSTART = true;
for (const name of SCRIPT_ORDER) {
  try {
    window.eval(read(join(ROOT, 'src', `${name}.js`)));
  } catch (e) {
    jsErrors.push(`${name}.js: ${e.message}`);
  }
}
const SMUX = window.SMUX;
check('carga', 'scripts carregados sem erros', jsErrors.length === 0 && SMUX && typeof SMUX.start === 'function', jsErrors.join(' | '));
SMUX.start();

/* ================= 2. Coerência das fixtures (inteiros de cêntimos) ================= */

const MONEY = /^\d{1,3}( \d{3})*,\d{2}$/;
function cents(text) {
  if (text === '' || text === undefined || text === null) return 0n;
  if (!MONEY.test(text)) throw new Error('montante mal formado: ' + JSON.stringify(text));
  return BigInt(text.replace(/ /g, '').replace(',', ''));
}
function milli(text) {
  const m = /^(\d+)(?:,(\d{1,3}))?$/.exec(text);
  if (!m) throw new Error('quantidade mal formada: ' + text);
  return BigInt(m[1]) * 1000n + BigInt((m[2] || '').padEnd(3, '0'));
}
const fmt = (c) => {
  const neg = c < 0n;
  const v = (neg ? -c : c).toString().padStart(3, '0');
  const int = v.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (neg ? '-' : '') + int + ',' + v.slice(-2);
};
const sum = (list) => list.reduce((a, b) => a + b, 0n);

function moneyFieldsAreText(value, path, problems) {
  if (Array.isArray(value)) value.forEach((v, i) => moneyFieldsAreText(v, `${path}[${i}]`, problems));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) moneyFieldsAreText(v, `${path}.${k}`, problems);
  else if (typeof value === 'number' && !/\.(id|logoLimitBytes)$/.test(path)) problems.push(path);
}
const numericProblems = [];
moneyFieldsAreText(SMUX.data, 'data', numericProblems);
check('fixtures', 'nenhum valor numérico nas fixtures além de identificadores e do limite de ficheiro (montantes são texto)', numericProblems.length === 0, numericProblems.join(', '));

function fixtureCheck(name, fn) {
  try {
    const problem = fn();
    check('fixtures', name, !problem, problem);
  } catch (e) {
    check('fixtures', name, false, e.message);
  }
}

for (const [tid, t] of Object.entries(SMUX.data.tenants)) {
  for (const [sid, s] of Object.entries(t.cartStates)) {
    fixtureCheck(`tenant ${tid}, carrinho ${sid}: linhas, descontos e totais coerentes`, () => {
      for (const l of s.lines) {
        const q = milli(l.qty);
        const gross = cents(l.unitPrice) * q;
        if (gross % 1000n !== 0n) return `${l.id}: quantidade × preço não é exacto ao cêntimo`;
        if (gross / 1000n !== cents(l.gross)) return `${l.id}: ${l.qty} × ${l.unitPrice} ≠ ${l.gross}`;
        if (l.unit === 'UN' && q % 1000n !== 0n) return `${l.id}: quantidade UN não inteira`;
        if (cents(l.gross) - cents(l.lineDiscount) - cents(l.docDiscount) !== cents(l.amount)) return `${l.id}: bruto − descontos ≠ valor`;
      }
      if (sum(s.lines.map((l) => cents(l.amount))) !== cents(s.total)) return 'soma das linhas ≠ total';
      if (sum(s.lines.map((l) => cents(l.gross))) !== cents(s.grossTotal)) return 'soma dos brutos ≠ total bruto';
      if (cents(s.grossTotal) - cents(s.discountTotal) !== cents(s.total)) return 'bruto − descontos ≠ total';
      if (sum(s.lines.map((l) => cents(l.docDiscount))) !== cents(s.docDiscount)) return 'repartição ≠ desconto de documento';
      return null;
    });
  }
  for (const [from, actions] of Object.entries(t.cartTransitions)) {
    for (const [action, to] of Object.entries(actions)) {
      fixtureCheck(`tenant ${tid}: transição ${from} --${action}--> ${to} existe`, () => (t.cartStates[from] && t.cartStates[to] ? null : 'estado em falta'));
    }
  }
  for (const [setId, plans] of Object.entries(t.paymentSets)) {
    for (const plan of plans.filter((p) => p.steps)) {
      fixtureCheck(`tenant ${tid}, pagamento ${setId}/${plan.id}: em falta, troco e regra do cartão`, () => {
        const totals = {
          T700: '700,00', T1590: '1 590,40', split1: '700,00', split2: '890,40',
        };
        let remaining = cents(totals[setId]);
        let paid = 0n;
        for (const step of plan.steps) {
          if (step.method !== 'Numerário' && cents(step.amount) > remaining) return 'cartão acima do valor em falta (INV-07)';
          paid += cents(step.amount);
          remaining = remaining - cents(step.amount);
          if (remaining < 0n) remaining = 0n;
          if (cents(step.remaining) !== remaining) return `em falta ${step.remaining} ≠ ${fmt(remaining)}`;
        }
        const change = paid - cents(totals[setId]);
        if (cents(plan.change) !== (change > 0n ? change : 0n)) return `troco ${plan.change} ≠ ${fmt(change)}`;
        if (plan.drawer !== plan.steps.some((s) => s.method === 'Numerário')) return 'gaveta sem numerário ou numerário sem gaveta';
        return null;
      });
    }
  }
  if (t.split) {
    fixtureCheck(`tenant ${tid}: divisão por artigos conserva total e linhas`, () => {
      const sp = t.split;
      if (cents(sp.sale1.total) + cents(sp.sale2.total) !== cents(sp.originalTotal)) return 'venda 1 + venda 2 ≠ total original';
      const original = t.cartStates[sp.from[0]].lines.map((l) => l.id).sort().join();
      const moved = [...sp.sale1.lines, ...sp.sale2.lines].map((l) => l.id).sort().join();
      return original === moved ? null : 'linhas perdidas ou duplicadas';
    });
  }
  if (t.closing) {
    fixtureCheck(`tenant ${tid}: fecho de caixa F-11 (CA-11.1)`, () => {
      const c = t.closing;
      if (sum(c.cashReceived.map((r) => cents(r.amount))) !== cents(c.cashReceivedTotal)) return 'numerário recebido';
      const expected = cents(c.float) + cents(c.cashReceivedTotal) - cents(c.change) - cents(c.refunds) - cents(c.withdrawals) + cents(c.reinforcements);
      if (expected !== cents(c.expectedCash)) return `esperado ${c.expectedCash} ≠ ${fmt(expected)}`;
      if (sum(c.card.map((r) => cents(r.amount))) !== cents(c.cardTotal)) return 'total cartão';
      if (cents(c.cashReceivedTotal) - cents(c.change) + cents(c.cardTotal) !== cents(c.salesTotal)) return 'total de vendas';
      for (const [k, ct] of Object.entries(c.counts)) {
        const d = cents(c.expectedCash) - cents(ct.counted);
        if (cents(ct.divergence) !== (d < 0n ? -d : d)) return `divergência ${k}`;
        if (ct.overLimit !== (cents(ct.divergence) > cents(c.divergenceLimit))) return `limite ${k}`;
        if (cents(ct.cardCounted) !== cents(c.cardTotal)) return `cartão contado ${k}`;
      }
      const kpis = Object.fromEntries(t.dashboard.kpis.map((k) => [k.label, k.value]));
      if (kpis['Vendas demonstrativas'] !== c.salesTotal || kpis['Numerário esperado'] !== c.expectedCash || kpis['Cartão (TPA manual)'] !== c.cardTotal) return 'indicadores do painel ≠ conjunto F-11';
      return null;
    });
  }
}
fixtureCheck('abertura de caixa F-05: denominações × quantidade e fundo', () => {
  const o = SMUX.data.openingCount;
  for (const r of o.rows) if (cents(r.denomination) * BigInt(r.quantity) !== cents(r.amount)) return r.denomination;
  return sum(o.rows.map((r) => cents(r.amount))) === cents(o.total) ? null : 'fundo';
});
for (const [k, p] of Object.entries(SMUX.data.scalePresets)) {
  fixtureCheck(`balança ${k}: bruto − tara = líquido; líquido × preço = montante`, () => {
    if (milli(p.gross) - milli(p.tare) !== milli(p.net)) return 'peso líquido';
    const m = milli(p.net) * cents(p.unitPrice);
    return m % 1000n === 0n && m / 1000n === cents(p.amount) ? null : 'montante';
  });
}
fixtureCheck('F-17: desconto de documento 50,00 repartido pelo maior resto (22,68 + 27,32)', () => {
  const s = SMUX.data.tenants.A.cartStates.d3;
  const base = SMUX.data.tenants.A.cartStates.d2.lines.map((l) => cents(l.amount));
  const total = sum(base);
  const shares = base.map((b) => (b * cents(s.docDiscount)) / total);
  const rem = base.map((b) => (b * cents(s.docDiscount)) % total);
  let missing = cents(s.docDiscount) - sum(shares);
  const order = rem.map((r, i) => [r, i]).sort((a, b) => (b[0] > a[0] ? 1 : b[0] < a[0] ? -1 : a[1] - b[1]));
  for (const [, i] of order) if (missing > 0n) { shares[i] += 1n; missing -= 1n; }
  const given = s.lines.map((l) => cents(l.docDiscount));
  return shares.every((v, i) => v === given[i]) ? null : `esperado ${shares.map(fmt)} vs ${given.map(fmt)}`;
});

/* ================= 4. jsdom: navegação ================= */

const $ = (sel) => doc.querySelector(sel);
const $$ = (sel) => [...doc.querySelectorAll(sel)];
const norm = (s) => s.replace(/\u00A0/g, ' ');
const appText = () => norm(doc.getElementById('app').textContent);
const receiptText = () => norm($('[data-receipt]').textContent);
const go = (path) => SMUX.navigate(path);
const click = (sel) => {
  const el = typeof sel === 'string' ? $(sel) : sel;
  if (!el) throw new Error('elemento em falta: ' + sel);
  el.click();
};
const key = (k, target) => (target || doc.activeElement || doc.body).dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const scan = (code) => {
  const input = $('#scan');
  if (!input) throw new Error('campo de leitura em falta');
  input.value = code;
  key('Enter', input);
};
const setSelect = (sel, value) => {
  const el = $(sel);
  el.value = value;
  el.dispatchEvent(new window.Event('change', { bubbles: true }));
};
const totalText = () => ($('[data-total]') || {}).dataset?.total;
const reset = () => SMUX.resetState();
const openSession = () => {
  SMUX.cur().session = { status: 'aberta', operator: 'Operador Demo A', openedAt: '08:00', closedReport: null };
};
const BANNER = SMUX.data.banner;

function flow(name, fn) {
  try {
    const problem = fn();
    check('fluxos', name, !problem, problem);
  } catch (e) {
    check('fluxos', name, false, e.message);
  }
}

function assertCommon(route) {
  const t = appText();
  if (!$('[data-demo-banner]') || !t.includes(BANNER)) return 'faixa «SEM VALOR FISCAL — DEMONSTRAÇÃO» em falta';
  if (!$('[data-company]') || !$('[data-company]').textContent.includes(SMUX.cur().company.tradeName)) return 'identidade da empresa cliente em falta no cabeçalho';
  if (!$('h1')) return 'sem título h1';
  if (t.includes('Página não encontrada')) return 'rota não encontrada';
  if (route !== '/sobre' && /KIL/.test(t)) return 'identidade KIL fora de UI-SYS-01';
  return null;
}

const ROUTES = ['/painel', '/empresa', '/produtos', '/produtos/DEMO-AGUA-15', '/produtos/DEMO-BANANA', '/balancas', '/stock', '/pos', '/pos/pagamento', '/pos/dividir', '/pos/documento', '/fecho', '/documentos', '/cenarios', '/guia', '/sobre'];
for (const r of ROUTES) {
  for (const sess of ['fechada', 'aberta']) {
    flow(`rota ${r} (caixa ${sess}): renderiza com faixa, identidade do cliente e título`, () => {
      reset();
      if (sess === 'aberta') openSession();
      go(r);
      return assertCommon(r);
    });
  }
}
flow('todas as ligações da navegação levam a telas existentes', () => {
  reset();
  go('/painel');
  const hrefs = $$('a.nav-link').map((a) => a.getAttribute('href').slice(1));
  for (const h of hrefs) {
    go(h);
    const p = assertCommon(h);
    if (p) return `${h}: ${p}`;
  }
  return hrefs.length === 11 ? null : `esperadas 11 ligações, encontradas ${hrefs.length}`;
});
flow('rota inexistente mostra estado de erro sem quebrar', () => {
  reset();
  go('/nao-existe');
  return appText().includes('Página não encontrada') && $('[data-demo-banner]') ? null : 'sem estado de erro';
});
flow('KIL SYSTEM aparece só em UI-SYS-01 (Sobre)', () => {
  reset();
  go('/sobre');
  return $('[data-vendor]') && appText().includes('KIL SYSTEM') ? null : 'identidade do fornecedor em falta em /sobre';
});

for (const sc of SMUX.scenarios) {
  flow(`cenário ${sc.id} inicia e mostra o guia`, () => {
    reset();
    SMUX.startScenario(sc.id);
    const p = assertCommon(SMUX.state.route.path);
    if (p) return p;
    return appText().includes('Cenário ' + sc.id) ? null : 'faixa do cenário em falta';
  });
}
for (const id of Object.keys(SMUX.presets)) {
  flow(`pré-definição ${id} renderiza`, () => {
    const target = SMUX.applyPreset(id);
    go(target);
    return assertCommon(target);
  });
}

/* ---------- Fluxos funcionais ---------- */

flow('F-01: edição do nome comercial reflecte-se no cabeçalho e na pré-visualização', () => {
  reset();
  go('/empresa');
  const input = $('[data-fkey="co-tradeName"]');
  input.focus();
  input.value = 'Mercado Exemplo Bairro';
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  if (!$('[data-company]').textContent.includes('Mercado Exemplo Bairro')) return 'cabeçalho não reflecte';
  if (!receiptText().includes('Mercado Exemplo Bairro')) return 'pré-visualização não reflecte';
  if (doc.activeElement !== $('[data-fkey="co-tradeName"]')) return 'foco perdido durante a edição';
  if (receiptText().includes('KIL')) return 'dados KIL no cabeçalho do documento';
  return null;
});
flow('F-01: SVG e ficheiro demasiado grande recusados sem alterar o logotipo (CA-01.2)', () => {
  reset();
  go('/empresa');
  const before = JSON.stringify(SMUX.cur().company.logo);
  const upload = (file) => {
    const input = $('[data-action="logo-upload"]');
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new window.Event('change', { bubbles: true }));
  };
  upload(new window.File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'logo.svg', { type: 'image/svg+xml' }));
  if (!appText().includes('SVG recusado')) return 'SVG não recusado';
  upload(new window.File([new Uint8Array(600000)], 'grande.png', { type: 'image/png' }));
  if (!appText().includes('demasiado grande')) return 'ficheiro grande não recusado';
  upload(new window.File(['x'], 'doc.gif', { type: 'image/gif' }));
  if (!appText().includes('só PNG ou JPEG')) return 'formato não recusado';
  return JSON.stringify(SMUX.cur().company.logo) === before ? null : 'logotipo alterado';
});
flow('F-01: LOJA-02 sem telefone usa o telefone da empresa no documento (CA-01.3)', () => {
  reset();
  go('/empresa');
  setSelect('[data-fkey="branch"]', 'LOJA-02');
  return receiptText().includes('+244 000 000 000') ? null : 'telefone da empresa em falta';
});
flow('F-02/F-03: pesquisa de produtos e estado vazio', () => {
  reset();
  go('/produtos');
  const q = $('[data-fkey="prod-q"]');
  q.focus();
  q.value = 'banana';
  q.dispatchEvent(new window.Event('input', { bubbles: true }));
  if (!appText().includes('Banana (demo)') || appText().includes('Arroz')) return 'filtro por texto';
  q.value = 'zzz';
  $('[data-fkey="prod-q"]').value = 'zzz';
  $('[data-fkey="prod-q"]').dispatchEvent(new window.Event('input', { bubbles: true }));
  if (!$('[data-empty]')) return 'estado vazio em falta';
  click('[data-action="clear-filters"]');
  return $$('table.table tbody tr').length === 8 ? null : 'limpar filtros';
});
flow('F-05: abertura com erros (CA-05.2, CA-05.3) e abertura válida', () => {
  reset();
  go('/pos');
  setSelect('[data-fkey="login-op"]', 'op-d');
  click('[data-action="login"]');
  if (!appText().includes('CA-05.3')) return 'CA-05.3 não mostrado';
  click('[data-action="sim-busy"]');
  if (!appText().includes('CA-05.1')) return 'CA-05.1 não mostrado';
  setSelect('[data-fkey="login-op"]', 'op-a');
  SMUX.cur().company.status = 'DRAFT';
  click('[data-action="login"]');
  if (!appText().includes('CA-05.2')) return 'CA-05.2 não mostrado';
  SMUX.cur().company.status = 'ACTIVE';
  click('[data-action="login"]');
  if (!appText().includes('10 000,00')) return 'fundo não mostrado';
  click('[data-action="confirm-opening"]');
  if (SMUX.cur().session.status !== 'aberta') return 'sessão não aberta';
  return doc.activeElement && doc.activeElement.id === 'scan' ? null : 'foco não está no campo de leitura';
});
flow('F-06: duas leituras fundem a linha; numerário 1 000,00 com troco 300,00; documento', () => {
  reset();
  openSession();
  go('/pos');
  if (!$('[data-empty]')) return 'carrinho vazio sem estado vazio';
  scan('DEMO-EAN-0001');
  scan('demo-ean-0001');
  if (totalText() !== '700,00') return `total ${totalText()}`;
  if ($$('table.cart tbody tr').length !== 1) return 'linha não fundida (CA-06.7)';
  key('F10');
  if (SMUX.state.route.path !== '/pos/pagamento') return 'F10 não abriu o pagamento';
  click('[data-plan="F06"]');
  click('[data-action="register-step"]');
  if ($('[data-change]').dataset.change !== '300,00') return 'troco';
  key('F10');
  if (SMUX.state.route.path !== '/pos/documento') return 'documento não emitido';
  const r = receiptText();
  if ((r.match(/SEM VALOR FISCAL — DEMONSTRAÇÃO/g) || []).length < 2) return 'marca de demonstração';
  if (!r.includes('Mercado Exemplo Demo, Lda.') || !r.includes('DEMO-NIF-0001')) return 'identidade do cliente';
  if (/KIL/.test(r)) return 'identidade KIL no documento';
  if (!r.includes('1 000,00') || !r.includes('Troco')) return 'pagamento ou troco';
  if (SMUX.state.drawer !== 'aberta') return 'gaveta (CA-06.5)';
  SMUX.state.printerFail = true;
  click('[data-action="print"]');
  if (!appText().includes('CA-06.4')) return 'falha de impressão';
  click('[data-action="reprint"]');
  return receiptText().includes('2.ª VIA') ? null : '2.ª via';
});
flow('F-04: etiqueta inválida, desconhecida, repetida e balança instável', () => {
  reset();
  openSession();
  go('/pos');
  scan('ETQ-DEMO-00042-00742-X');
  if (!appText().includes('CA-04.2') || SMUX.cur().cart !== 'vazio') return 'controlo inválido';
  scan('ETQ-DEMO-00099-00500-K');
  if (!appText().includes('CA-04.3')) return 'etiqueta desconhecida';
  scan('XYZ-123');
  if (!appText().includes('Código não encontrado')) return 'código desconhecido';
  scan('DEMO-EAN-0005');
  if (!appText().includes('não disponível para venda')) return 'produto inactivo';
  SMUX.state.scale.status = 'instavel';
  key('F3');
  if (!appText().includes('CA-04.6')) return 'balança instável';
  SMUX.state.scale.status = 'estavel';
  scan('DEMO-EAN-0001');
  scan('DEMO-EAN-0001');
  key('F3');
  if (totalText() !== '1 590,40') return `total ${totalText()}`;
  scan('ETQ-DEMO-00042-00742-K');
  return SMUX.cur().cart === 'a2bb' && appText().includes('CA-04.4') ? null : 'leitura repetida';
});
flow('F-04: etiqueta emitida no simulador é lida no POS', () => {
  reset();
  openSession();
  go('/balancas');
  click('[data-action="emit-label"]');
  click('[data-action="send-label"]');
  return SMUX.state.route.path === '/pos' && totalText() === '890,40' ? null : `rota ${SMUX.state.route.path}, total ${totalText()}`;
});
flow('F-07: misto 1 000,00 + 590,40; cartão acima do em falta; TPA incerto', () => {
  reset();
  openSession();
  go('/pos');
  for (const q of $$('.quick-tile')) q.click();
  scan('DEMO-EAN-0001');
  if (doc.activeElement.id !== 'scan') return 'foco não volta ao campo de leitura (UX-04)';
  if (totalText() !== '1 590,40') return `total ${totalText()}`;
  click('[data-action="pay"]');
  click('[data-plan="F07"]');
  click('[data-action="register-step"]');
  if ($('[data-remaining]').dataset.remaining !== '590,40') return 'em falta';
  click('[data-action="card-over"]');
  if (!appText().includes('CA-07.3')) return 'cartão acima do em falta';
  click('[data-action="register-incerta"]');
  if (!$('[data-action="confirm-payment"]').disabled) return 'INCERTA não bloqueia (CA-07.4)';
  $$('button').find((b) => b.textContent.includes('Confirmar resultado aprovado')).click();
  click('[data-action="confirm-payment"]');
  const r = receiptText();
  return r.includes('TPA-DEMO-0001') && r.includes('590,40') ? null : 'documento sem as duas linhas';
});
flow('F-08 A: vários pagadores, um documento; pedido de NIF remete para a variante B', () => {
  reset();
  openSession();
  SMUX.cur().cart = 'a2b';
  go('/pos/pagamento');
  click('[data-plan="F08A"]');
  click('[data-action="payer-nif"]');
  if (!appText().includes('CA-08A.2')) return 'aviso CA-08A.2';
  click('[data-action="register-step"]');
  click('[data-action="register-step"]');
  click('[data-action="confirm-payment"]');
  const r = receiptText();
  return r.includes('Pagador 1') && r.includes('Pagador 2') && SMUX.cur().docs.length === 1 ? null : 'documento';
});
flow('F-08 B: divisão por artigos cria duas vendas e dois documentos', () => {
  reset();
  openSession();
  SMUX.cur().cart = 'a2b';
  go('/pos');
  key('F9');
  if (!$('[data-empty]')) return 'venda 2 sem estado vazio';
  click('[data-action="move-agua"]');
  if (!appText().includes('move-se a banana')) return 'aviso de linha';
  click('[data-action="move-banana"]');
  click('[data-action="confirm-split"]');
  click('[data-plan="S1C"]');
  click('[data-action="register-step"]');
  click('[data-action="confirm-payment"]');
  click('[data-action="next-split"]');
  click('[data-plan="S2K"]');
  click('[data-action="register-step"]');
  click('[data-action="confirm-payment"]');
  const docs = SMUX.cur().docs;
  if (docs.length !== 2 || docs[0].total !== '700,00' || docs[1].total !== '890,40') return 'dois documentos';
  if (!docs[1].buyer.includes('DEMO-NIF-0002')) return 'adquirente da venda 2';
  return SMUX.cur().cart === 'vazio' ? null : 'carrinho não limpo';
});
flow('F-08: divisão por valores visível, diferenciada e inactiva', () => {
  reset();
  openSession();
  SMUX.cur().cart = 'a2b';
  go('/pos/pagamento');
  if (!$('[data-plan="F08C"]').disabled) return 'plano por valores activo';
  go('/pos/dividir');
  click('[data-tab="valores"]');
  if (!$('[data-future]')) return 'painel inactivo em falta';
  return $$('button').find((b) => b.textContent === 'Dividir por valores').disabled ? null : 'botão activo';
});
flow('F-17: descontos, supervisor simulado e repartição do desconto de documento', () => {
  reset();
  openSession();
  SMUX.cur().cart = 'a2b';
  go('/pos');
  key('F4');
  click('[data-option="invalido:120"]');
  if (!appText().includes('CA-17.3')) return 'desconto inválido não recusado';
  click('[data-option="desconto:agua:5"]');
  if (totalText() !== '1 555,40') return `após 5 %: ${totalText()}`;
  key('ArrowDown');
  key('F4');
  click('[data-option="desconto:banana:10"]');
  if (!appText().includes('Autorização por segundo actor')) return 'supervisor não pedido';
  click('[data-action="authorize"]');
  if (!appText().includes('Indique o motivo')) return 'motivo obrigatório';
  setSelect('[data-fkey="sup-reason"]', 'Perecível em fim de dia');
  setSelect('[data-fkey="sup-who"]', 'op-a');
  click('[data-action="authorize"]');
  if (!appText().includes('CA-17.4')) return 'auto-autorização não recusada';
  setSelect('[data-fkey="sup-who"]', 'sup-b');
  click('[data-action="authorize"]');
  if (totalText() !== '1 466,36') return `após supervisor: ${totalText()}`;
  key('F6');
  click('[data-option="desconto-documento:50"]');
  if (totalText() !== '1 416,36') return `após desconto de documento: ${totalText()}`;
  return appText().includes('642,32') && appText().includes('774,04') ? null : 'linhas finais';
});
flow('F-11: fecho com falta acima do limite exige supervisor; relatório reproduzível', () => {
  reset();
  openSession();
  go('/fecho');
  click('[data-action="start-closing"]');
  if (SMUX.cur().session.status !== 'em-fecho') return 'fecho não iniciado';
  go('/pos');
  if (!appText().includes('Novas vendas bloqueadas')) return 'POS não bloqueado';
  go('/fecho');
  click('[data-count="falta"]');
  if (!$('[data-action="confirm-closing"]').disabled) return 'confirmação sem supervisor';
  click('[data-action="closing-supervisor"]');
  setSelect('[data-fkey="sup-reason"]', 'Erro de contagem confirmado');
  click('[data-action="authorize"]');
  click('[data-action="confirm-closing"]');
  const r1 = receiptText();
  if (!r1.includes('12 850,00') || !r1.includes('1 380,80') || !r1.includes('Supervisor Demo B')) return 'relatório';
  click('[data-action="reprint-report"]');
  if (receiptText() !== r1) return 'relatório não reproduzível (CA-11.5)';
  go('/pos');
  return appText().includes('não é reaberta') ? null : 'sessão fechada reaberta';
});
flow('F-16: outra empresa não vê produtos, etiquetas nem documentos da primeira', () => {
  reset();
  SMUX.startScenario('F-16');
  if (SMUX.data.tenants.A && SMUX.state.t.A.docs.length !== 1) return 'documento da empresa A em falta';
  if (!$('[data-company]').textContent.includes('Comércio Teste')) return 'cabeçalho da empresa B';
  go('/produtos');
  if (!appText().includes('(demo B)') || appText().includes('Banana')) return 'catálogo cruzado';
  go('/documentos');
  if (!appText().includes('Documento não encontrado')) return 'pesquisa do número da empresa A';
  go('/documentos/DEMO-CX01-0001');
  if (!appText().includes('Documento não encontrado')) return 'acesso directo ao documento da empresa A';
  openSession();
  go('/pos');
  scan('ETQ-DEMO-00042-00742-K');
  if (!appText().includes('Código não encontrado')) return 'etiqueta da empresa A aceite';
  scan('DEMO-EAN-0001');
  return totalText() === '380,00' ? null : `preço da empresa B: ${totalText()}`;
});
flow('F-18: saldo inicial com dois actores; banana sem saldo recusada; água fica em 46', () => {
  reset();
  openSession();
  go('/stock');
  click('[data-action="toggle-f18"]');
  click('[data-action="register-opening"]');
  click('[data-action="approve-self"]');
  if (!appText().includes('CA-18.1')) return 'auto-aprovação';
  click('[data-action="approve-opening"]');
  click('[data-action="second-opening"]');
  if (!appText().includes('CA-18.2')) return 'segundo saldo inicial';
  go('/pos');
  scan('ETQ-DEMO-00042-00742-K');
  if (!appText().includes('CA-18.3') || SMUX.cur().cart !== 'vazio') return 'banana sem saldo aceite';
  scan('DEMO-EAN-0001');
  scan('DEMO-EAN-0001');
  key('F10');
  click('[data-plan="F06"]');
  click('[data-action="register-step"]');
  key('F10');
  go('/stock');
  return appText().includes('46 UN') && appText().includes('SALE') ? null : 'saldo 46 em falta';
});
flow('atalhos: F1 abre a pesquisa, Esc fecha, foco volta ao campo de leitura', () => {
  reset();
  openSession();
  go('/pos');
  key('F1');
  if (!$('.modal')) return 'F1';
  if (doc.activeElement !== $('[data-fkey="pos-search"]')) return 'foco na pesquisa';
  key('Escape');
  if ($('.modal')) return 'Esc';
  return doc.activeElement.id === 'scan' ? null : 'foco';
});
flow('estados vazios: carrinho, documentos, etiqueta, pagamento e fecho sem sessão', () => {
  reset();
  const empties = [];
  for (const r of ['/documentos', '/balancas', '/pos/pagamento', '/pos/documento', '/fecho']) {
    go(r);
    if (!$('[data-empty]')) empties.push(r);
  }
  return empties.length ? 'sem estado vazio: ' + empties.join(', ') : null;
});

/* ---------- SM-UX-R1: teclado, diálogos, linhas, rotas, guia do cenário ---------- */

const keyEvent = (k, target, extra) => {
  const ev = new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra });
  (target || doc.activeElement || doc.body).dispatchEvent(ev);
  return ev;
};
const salePos = (cart) => {
  reset();
  openSession();
  SMUX.cur().cart = cart || 'a2b';
  go('/pos');
  $('#scan').focus();
};
const modalOpen = () => Boolean($('.modal'));
const inModal = () => Boolean($('.modal') && $('.modal').contains(doc.activeElement));
const openSupervisor = () => {
  salePos('a2b');
  SMUX.state.pos.selected = 1;
  key('F4', $('#scan'));
  click('[data-option="desconto:banana:10"]');
};

for (const k of ['F1', 'F3', 'F4', 'F6', 'F7', 'F9', 'F10']) {
  flow(`UXM-04: ${k} na venda tem preventDefault (o navegador não executa a acção própria)`, () => {
    salePos('a2b');
    return keyEvent(k, $('#scan')).defaultPrevented ? null : 'defaultPrevented = false';
  });
}
flow('UXM-01: ↓ num <select> do login não tem preventDefault e não mexe no carrinho', () => {
  reset();
  go('/pos');
  const sel = $('[data-fkey="login-op"]');
  sel.focus();
  return keyEvent('ArrowDown', sel).defaultPrevented ? 'setas bloqueadas no <select>' : null;
});
flow('UXM-01: ↓/↑ no campo de leitura mudam a linha seleccionada (com preventDefault)', () => {
  salePos('a2b');
  SMUX.state.pos.selected = 0;
  const ev = keyEvent('ArrowDown', $('#scan'));
  if (!ev.defaultPrevented || SMUX.state.pos.selected !== 1) return `selecção ${SMUX.state.pos.selected}, preventDefault ${ev.defaultPrevented}`;
  keyEvent('ArrowUp', $('#scan'));
  return SMUX.state.pos.selected === 0 && doc.activeElement.id === 'scan' ? null : 'ArrowUp ou foco';
});
flow('UXM-01: com o diálogo do supervisor, ↓ em «Quem autoriza» e em «Motivo» não tem preventDefault', () => {
  openSupervisor();
  for (const f of ['sup-who', 'sup-reason']) {
    const el = $(`[data-fkey="${f}"]`);
    el.focus();
    if (keyEvent('ArrowDown', el).defaultPrevented) return f + ': setas bloqueadas';
  }
  return SMUX.cur().cart === 'a2b' ? null : 'carrinho alterado';
});
flow('UXM-01: F-keys num campo editável do diálogo não disparam acções comerciais', () => {
  salePos('a2b');
  key('F1', $('#scan'));
  const ev = keyEvent('F10', $('[data-fkey="pos-search"]'));
  return ev.defaultPrevented && SMUX.state.route.path === '/pos' && modalOpen() ? null : `rota ${SMUX.state.route.path}`;
});

for (const [k, expected] of [
  ['F1', (a) => a.dataset.fkey === 'pos-search'],
  ['F4', (a) => Boolean(a.closest('.modal'))],
  ['F6', (a) => Boolean(a.closest('.modal'))],
]) {
  flow(`UXM-02: ${k} abre o diálogo com o foco dentro dele`, () => {
    salePos('a2b');
    key(k, $('#scan'));
    return modalOpen() && expected(doc.activeElement) ? null : 'foco em ' + (doc.activeElement.id || doc.activeElement.dataset.fkey || doc.activeElement.tagName);
  });
}
flow('UXM-02: supervisor — foco em «Quem autoriza», role="dialog", aria-modal e título como nome', () => {
  openSupervisor();
  const d = $('.modal');
  if (doc.activeElement !== $('[data-fkey="sup-who"]')) return 'foco inicial';
  if (d.getAttribute('role') !== 'dialog' || d.getAttribute('aria-modal') !== 'true') return 'role/aria-modal';
  const t = doc.getElementById(d.getAttribute('aria-labelledby') || '');
  return t && t.textContent.includes('Autorização') ? null : 'aria-labelledby';
});
flow('UXM-02: fundo inerte com o diálogo aberto (faixa, cabeçalho, conteúdo)', () => {
  openSupervisor();
  const shell = $('.shell');
  const notInert = [...shell.children].filter((el) => !el.classList.contains('modal-backdrop') && !el.hasAttribute('inert'));
  return notInert.length ? 'sem inert: ' + notInert.map((e) => e.className || e.tagName).join(', ') : null;
});
flow('UXM-02: Tab e Shift+Tab circulam dentro do diálogo; foco fora volta para dentro', () => {
  openSupervisor();
  const items = SMUX.focusables($('.modal'));
  const first = items[0];
  const last = items[items.length - 1];
  last.focus();
  keyEvent('Tab', last);
  if (doc.activeElement !== first) return 'Tab no último não voltou ao primeiro';
  keyEvent('Tab', first, { shiftKey: true });
  if (doc.activeElement !== last) return 'Shift+Tab no primeiro não foi ao último';
  $('#scan').focus();
  keyEvent('Tab', doc.activeElement);
  return inModal() ? null : 'Tab a partir do fundo não entrou no diálogo';
});
flow('UXM-02: leitura durante a autorização do supervisor não altera o carrinho', () => {
  openSupervisor();
  const input = $('#scan');
  input.value = 'DEMO-EAN-0001';
  keyEvent('Enter', input);
  SMUX.pos.processScan('ETQ-DEMO-00042-00742-K');
  if (SMUX.cur().cart !== 'a2b') return 'carrinho alterado para ' + SMUX.cur().cart;
  return modalOpen() && $('[data-fkey="sup-who"]') ? null : 'o diálogo fechou';
});
flow('UXM-02: atalhos comerciais não actuam com o diálogo aberto', () => {
  openSupervisor();
  key('F10', $('[data-fkey="sup-who"]'));
  key('F1', $('[data-fkey="sup-who"]'));
  return SMUX.state.route.path === '/pos' && $('[data-fkey="sup-who"]') ? null : 'acção comercial executada';
});
flow('UXM-02: Esc no supervisor equivale a «Recusar»; o foco volta ao campo de leitura (invocador F4)', () => {
  openSupervisor();
  key('Escape', $('[data-fkey="sup-who"]'));
  if (modalOpen()) return 'diálogo aberto';
  if (!appText().includes('Operação não autorizada')) return 'sem mensagem de recusa';
  return doc.activeElement.id === 'scan' ? null : 'foco em ' + (doc.activeElement.dataset.action || doc.activeElement.tagName);
});
flow('UXM-02: diálogo aberto por botão devolve o foco ao botão ao cancelar', () => {
  salePos('a2b');
  const btn = $('[data-action="line-discount"]');
  btn.focus();
  btn.click();
  if (!modalOpen()) return 'diálogo não abriu';
  key('Escape');
  return doc.activeElement === $('[data-action="line-discount"]') ? null : 'foco em ' + (doc.activeElement.id || doc.activeElement.tagName);
});
flow('UXM-02: desconto concluído devolve o foco ao campo de leitura (UX-04)', () => {
  salePos('a2b');
  SMUX.state.pos.selected = 0;
  key('F4', $('#scan'));
  click('[data-option="desconto:agua:5"]');
  return !modalOpen() && doc.activeElement.id === 'scan' && totalText() === '1 555,40' ? null : `foco ${doc.activeElement.id}, total ${totalText()}`;
});
flow('UXM-02: fecho — após autorizar, o foco passa para «Confirmar fecho»', () => {
  reset();
  openSession();
  go('/fecho');
  click('[data-action="start-closing"]');
  click('[data-count="falta"]');
  $('[data-action="closing-supervisor"]').focus();
  click('[data-action="closing-supervisor"]');
  if (doc.activeElement !== $('[data-fkey="sup-who"]')) return 'foco inicial';
  setSelect('[data-fkey="sup-reason"]', 'Erro de contagem confirmado');
  click('[data-action="authorize"]');
  return doc.activeElement === $('[data-action="confirm-closing"]') ? null : 'foco em ' + (doc.activeElement.dataset.action || doc.activeElement.tagName);
});

for (const [k, label] of [
  ['Enter', 'Enter'],
  [' ', 'Espaço'],
]) {
  flow(`UXM-05: ${label} numa linha de produtos abre a ficha certa, uma só vez; repetição ignorada`, () => {
    reset();
    go('/produtos');
    const row = $$('table.table tbody tr[tabindex]')[1];
    const sku = [...row.cells].map((c) => c.textContent.trim()).find((t) => /^DEMO-[A-Z0-9-]+$/.test(t));
    row.focus();
    const ev = keyEvent(k, row);
    if (!ev.defaultPrevented) return 'sem preventDefault';
    if (SMUX.state.route.path !== '/produtos/' + sku) return `rota ${SMUX.state.route.path}, esperada /produtos/${sku}`;
    go('/produtos');
    const again = $$('table.table tbody tr[tabindex]')[1];
    keyEvent(k, again, { repeat: true });
    return SMUX.state.route.path === '/produtos' ? null : 'repetição automática activou a linha';
  });
}

flow('UXM-07: parâmetros mal formados e chaves especiais não lançam excepções', () => {
  const problems = [];
  for (const hsh of ['#/painel?preset=__proto__', '#/painel?preset=constructor', '#/painel?preset=toString', '#/painel?preset=%E0%A4%A', '#/empresa?x=%', '#/painel?__proto__=x', '#/__proto__', '#/constructor', '#/toString', '#/hasOwnProperty', '#/pos/__proto__', '#/%']) {
    try {
      reset();
      window.location.hash = hsh;
      SMUX.onHashChange();
      if (!$('[data-demo-banner]') || !$('h1')) problems.push(hsh + ': sem faixa ou título');
      if (/\[object /.test(appText())) problems.push(hsh + ': «[object …]»');
    } catch (e) {
      problems.push(hsh + ': ' + e.message);
    }
  }
  if (SMUX.applyPreset('__proto__') !== null || SMUX.applyPreset('constructor') !== null) problems.push('applyPreset aceita chaves herdadas');
  return problems.length ? problems.join('; ') : null;
});

flow('UXM-03: cenário no POS começa com o guia recolhido; na retaguarda, aberto', () => {
  reset();
  SMUX.startScenario('F-06');
  if (SMUX.state.scenarioGuideOpen || !$('.scenario-strip') || $('#scenario-steps')) return 'F-06: guia aberto no POS';
  const toggle = $('[data-action="scenario-guide"]');
  if (toggle.getAttribute('aria-expanded') !== 'false') return 'aria-expanded';
  click(toggle);
  if (!$('#scenario-steps') || $('[data-action="scenario-guide"]').getAttribute('aria-expanded') !== 'true') return 'guia não abre';
  reset();
  SMUX.startScenario('F-01');
  return SMUX.state.scenarioGuideOpen && $('#scenario-steps') ? null : 'F-01: guia fechado na retaguarda';
});
flow('UXM-03: um só «Pagar» na venda, fora da área que rola', () => {
  salePos('a2b');
  const pays = $$('[data-action="pay"]');
  if (pays.length !== 1) return `${pays.length} botões «Pagar»`;
  return pays[0].closest('.pay-bar') && !pays[0].closest('.pos-right-scroll') ? null : '«Pagar» dentro da área que rola';
});

check('fronteira', 'nenhuma chamada de rede, armazenamento, impressão ou janela durante a execução', trapped.length === 0, trapped.join(', '));
check('carga', 'sem erros de JavaScript durante a execução', jsErrors.length === 0, jsErrors.join(' | '));

/* ================= Relatório ================= */

const groups = [...new Set(checks.map((c) => c.group))];
let failed = 0;
for (const g of groups) {
  const list = checks.filter((c) => c.group === g);
  const bad = list.filter((c) => !c.ok);
  failed += bad.length;
  console.log(`\n[${g}] ${list.length - bad.length}/${list.length} aprovadas`);
  for (const c of bad) console.log(`  FALHA: ${c.name}${c.detail ? ' — ' + c.detail : ''}`);
}
console.log(`\nTotal: ${checks.length - failed}/${checks.length} verificações aprovadas.`);
window.close();
process.exitCode = failed === 0 ? 0 : 1;
