/* global window, document */
/*
 * SM-UX — núcleo do protótipo: construção de elementos, estado em memória, encaminhamento
 * e componentes partilhados.
 *
 * - O estado vive só nesta página (objecto JavaScript). Não há armazenamento do navegador,
 *   cookies, pedidos de rede nem gravação em disco.
 * - Todo o texto é inserido com textContent; nunca se injecta HTML.
 * - Os montantes são texto pré-calculado; as funções de formato só trocam espaços por
 *   espaços inseparáveis e acrescentam «Kz».
 */
(function () {
  'use strict';
  const SMUX = (window.SMUX = window.SMUX || {});
  const data = SMUX.data;

  /* ---------- Construção de elementos ---------- */

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value === undefined || value === null || value === false) continue;
        if (key === 'class') el.className = value;
        else if (key === 'text') el.textContent = value;
        else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
        else if (key === 'dataset') Object.assign(el.dataset, value);
        else if (value === true) el.setAttribute(key, '');
        else el.setAttribute(key, String(value));
      }
    }
    appendChildren(el, children);
    return el;
  }

  function appendChildren(el, children) {
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      el.append(child instanceof window.Node ? child : document.createTextNode(String(child)));
    }
  }

  /* ---------- Formato (apresentação apenas, sem aritmética) ---------- */

  const NBSP = '\u00A0';
  function amt(text) {
    return String(text).replace(/ /g, NBSP);
  }
  function kz(text) {
    return amt(text) + NBSP + 'Kz';
  }
  function pad(value, size) {
    return String(value).padStart(size, '0');
  }
  function clock() {
    const now = new Date();
    return pad(now.getHours(), 2) + ':' + pad(now.getMinutes(), 2);
  }

  /* ---------- Estado em memória ---------- */

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function tenantState(tenant) {
    return {
      company: clone(tenant.company),
      activeBranch: tenant.branches[0].code,
      session: { status: 'fechada', operator: null, openedAt: null, closedReport: null },
      cart: 'vazio',
      docs: [],
      counter: 0,
      stock: { mode: 'referencia', stage: 0, notice: null },
    };
  }

  function initialState() {
    return {
      tenantId: 'A',
      t: { A: tenantState(data.tenants.A), B: tenantState(data.tenants.B) },
      route: { path: '/painel', parts: ['painel'], query: {} },
      scenario: null,
      scenarioGuideOpen: false,
      login: { operator: 'op-a', step: 'login', error: null },
      pos: { selected: 0, message: null, modal: null, modalReturn: null },
      focusRequest: null,
      payment: { planId: null, done: 0, incerta: false, notice: null, buyer: 'cf' },
      split: { moved: false, queue: null, index: 0 },
      lastDoc: null,
      scale: { preset: 'banana', status: 'estavel', label: null, notice: null },
      printerFail: false,
      drawer: 'fechada',
      closing: { stage: 'idle', count: null, reason: '', authorizedBy: null, error: null },
      products: { q: '', category: '', unit: '', status: '' },
      docSearch: '',
      companyNotice: null,
      flash: null,
    };
  }

  SMUX.state = initialState();
  SMUX.resetState = function resetState() {
    SMUX.state = initialState();
  };

  function cur() {
    return SMUX.state.t[SMUX.state.tenantId];
  }
  function tenant() {
    return data.tenants[SMUX.state.tenantId];
  }
  function activeBranch() {
    const code = cur().activeBranch;
    return tenant().branches.find((b) => b.code === code) || tenant().branches[0];
  }
  function cartState() {
    return tenant().cartStates[cur().cart];
  }

  /* ---------- Encaminhamento ---------- */

  SMUX.screens = {};
  SMUX.routes = [];

  /** Descodifica um componente do endereço; com «%» mal formado devolve o texto tal como veio (UXM-07). */
  function safeDecode(text) {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  }

  function parseHash(hash) {
    const raw = (hash || '').replace(/^#/, '') || '/painel';
    const [pathPart, queryPart] = raw.split('?');
    // Sem protótipo: «__proto__», «constructor» e afins são só chaves de texto (UXM-07).
    const query = Object.create(null);
    if (queryPart) {
      for (const pair of queryPart.split('&')) {
        const [k, v] = pair.split('=');
        if (k) query[safeDecode(k)] = safeDecode(v || '');
      }
    }
    const path = pathPart.startsWith('/') ? pathPart : '/' + pathPart;
    return { path, parts: path.split('/').filter(Boolean), query };
  }

  /** Procura numa tabela de funções só pelas chaves próprias (UXM-07). */
  function ownFunction(table, key) {
    return Object.prototype.hasOwnProperty.call(table, key) && typeof table[key] === 'function' ? table[key] : null;
  }

  /** Rotas do modo de ecrã inteiro do POS (sem barra lateral). */
  function isPosMode(parts) {
    return parts[0] === 'pos' || parts[0] === 'fecho';
  }

  function navigate(path) {
    if (window.location.hash !== '#' + path) {
      window.location.hash = path;
    }
    SMUX.state.route = parseHash('#' + path);
    SMUX.render();
  }

  function onHashChange() {
    const route = parseHash(window.location.hash);
    if (route.query.preset && SMUX.applyPreset) {
      const target = SMUX.applyPreset(route.query.preset);
      if (target) {
        navigate(target);
        return;
      }
    }
    SMUX.state.route = route;
    SMUX.render();
  }

  /* ---------- Componentes partilhados ---------- */

  function badge(text, tone) {
    return h('span', { class: 'badge badge-' + (tone || 'neutral') }, text);
  }

  const STATUS_ICON = { ok: '●', warn: '▲', error: '■', off: '○', info: 'i' };
  function status(text, tone) {
    return h('span', { class: 'status status-' + tone }, h('span', { class: 'status-icon', 'aria-hidden': 'true' }, STATUS_ICON[tone] || '●'), text);
  }

  function alertBox(tone, title, body) {
    return h(
      'div',
      { class: 'alert alert-' + tone, role: tone === 'error' ? 'alert' : 'status' },
      title ? h('strong', { class: 'alert-title' }, title) : null,
      body ? h('div', { class: 'alert-body' }, body) : null,
    );
  }

  function emptyState(title, body, action) {
    return h('div', { class: 'empty-state', 'data-empty': 'true' }, h('div', { class: 'empty-icon', 'aria-hidden': 'true' }, '∅'), h('strong', null, title), body ? h('p', null, body) : null, action || null);
  }

  function button(label, opts) {
    const o = opts || {};
    return h(
      'button',
      {
        type: 'button',
        class: 'btn ' + (o.variant ? 'btn-' + o.variant : 'btn-secondary') + (o.size ? ' btn-' + o.size : '') + (o.extraClass ? ' ' + o.extraClass : ''),
        onclick: o.onClick,
        disabled: o.disabled,
        title: o.title,
        'aria-label': o.ariaLabel,
        'data-action': o.action,
        'data-fkey': o.fkey,
        'data-modal-cancel': o.cancel ? 'true' : null,
        'data-autofocus': o.autofocus ? 'true' : null,
        'aria-keyshortcuts': o.keys,
      },
      o.kbd ? h('kbd', null, o.kbd) : null,
      h('span', null, label),
    );
  }

  function illustrative() {
    return h('span', { class: 'tag-illustrative', title: 'Valor pré-calculado, apenas ilustrativo' }, 'ilustrativo');
  }

  /** Logotipo da empresa cliente (gerado para a demonstração ou carregado em memória). */
  function companyLogo(company, size) {
    const cls = 'logo logo-' + (size || 'md');
    if (company.logo.kind === 'upload' && company.logo.dataUrl) {
      return h('img', { class: cls + ' logo-img', src: company.logo.dataUrl, alt: 'Logotipo de ' + company.tradeName });
    }
    return h('span', { class: cls + ' logo-generated tone-' + company.logo.tone, role: 'img', 'aria-label': 'Logotipo de ' + company.tradeName }, company.logo.initials);
  }

  function demoBanner() {
    return h('div', { class: 'demo-banner', role: 'note', 'data-demo-banner': 'true' }, h('strong', null, data.banner), h('span', null, ' · Dados fictícios · Montantes ilustrativos pré-calculados · Nada é gravado nem enviado'));
  }

  /** Telefone apresentado no documento: o do estabelecimento ou, sem ele, o da empresa (CA-01.3). */
  function documentPhone(company, branch) {
    return branch.phone || company.phone;
  }

  function rowLR(left, right, cls) {
    return h('div', { class: 'r-row' + (cls ? ' ' + cls : '') }, h('span', null, left), h('span', null, right));
  }

  /**
   * Pré-visualização de documento para impressora térmica (UI-POS-07).
   * Modelo neutro com a identidade da empresa cliente (DP-SM0-04 (a)): sem certificação
   * AGT, sem QR, sem hash e sem série real.
   */
  function receipt(opts) {
    const o = opts;
    const company = o.company;
    const branch = o.branch;
    const children = [
      h('div', { class: 'r-banner' }, data.banner),
      h('div', { class: 'r-head' }, companyLogo(company, 'sm'), h('div', { class: 'r-trade' }, company.tradeName)),
      h('div', { class: 'r-center' }, company.legalName),
      h('div', { class: 'r-center' }, 'NIF ' + company.taxId),
      h('div', { class: 'r-center' }, branch.address || company.address),
      h('div', { class: 'r-center' }, 'Tel. ' + documentPhone(company, branch)),
      h('div', { class: 'r-center' }, branch.code + ' · ' + branch.name + (o.terminal ? ' · ' + o.terminal : '')),
      h('hr'),
    ];
    if (o.title) children.push(h('div', { class: 'r-title' }, o.title));
    if (o.number) children.push(rowLR('Documento', o.number));
    if (o.series) children.push(rowLR('Série', o.series));
    if (o.time) children.push(rowLR('Hora', o.time));
    if (o.operator) children.push(rowLR('Operador', o.operator));
    if (o.buyer) children.push(rowLR('Adquirente', o.buyer));
    if (o.reprint) children.push(h('div', { class: 'r-title' }, '2.ª VIA'));
    children.push(h('hr'));
    for (const l of o.lines || []) {
      children.push(h('div', { class: 'r-line-desc' }, l.desc));
      children.push(rowLR(amt(l.qty) + ' ' + l.unit + ' × ' + amt(l.unitPrice), amt(l.gross)));
      if (l.lineDiscount) children.push(rowLR('  Desconto de linha ' + l.lineDiscountLabel, amt(l.lineDiscount), 'r-muted'));
      if (l.docDiscount) children.push(rowLR('  Parte do desconto de documento', amt(l.docDiscount), 'r-muted'));
      if (l.lineDiscount || l.docDiscount) children.push(rowLR('  Valor da linha', amt(l.amount), 'r-muted'));
    }
    for (const row of o.rows || []) children.push(rowLR(row[0], row[1], row[2]));
    if (o.total) {
      children.push(h('hr'));
      if (o.docDiscount) children.push(rowLR('Desconto de documento', amt(o.docDiscount)));
      children.push(rowLR('TOTAL (ilustrativo)', kz(o.total), 'r-total'));
      children.push(h('div', { class: 'r-tax' }, 'Resumo por taxa: reservado. Base e imposto dependem das DP-SM0-06 e DP-SM0-07 e não são apresentados nesta demonstração.'));
    }
    if (o.payments && o.payments.length) {
      children.push(h('hr'));
      for (const p of o.payments) {
        children.push(rowLR((p.payer ? p.payer + ' · ' : '') + p.method + (p.reference ? ' ' + p.reference : ''), amt(p.amount)));
      }
      if (o.change) children.push(rowLR('Troco', amt(o.change)));
    }
    if (o.footer) children.push(h('hr'), h('div', { class: 'r-center r-muted' }, o.footer));
    children.push(h('div', { class: 'r-banner' }, data.banner));
    return h('div', { class: 'receipt', 'data-receipt': 'true', 'aria-label': 'Pré-visualização para impressora térmica de 80 mm' }, children);
  }

  function pageHeader(title, subtitle, refs, actions) {
    return h(
      'header',
      { class: 'page-header' },
      h('div', null, h('h1', null, title), subtitle ? h('p', { class: 'page-subtitle' }, subtitle) : null, refs ? h('div', { class: 'refs' }, refs.map((r) => h('span', { class: 'ref' }, r))) : null),
      actions ? h('div', { class: 'page-actions' }, actions) : null,
    );
  }

  function table(columns, rows, opts) {
    const o = opts || {};
    return h(
      'table',
      { class: 'table' + (o.dense ? ' table-dense' : ''), 'aria-label': o.label },
      h('thead', null, h('tr', null, columns.map((c) => h('th', { class: c.num ? 'num' : null, scope: 'col' }, c.label)))),
      h(
        'tbody',
        null,
        rows.map((r) => h('tr', rowAttrs(r), columns.map((c) => h('td', { class: c.num ? 'num' : null }, r[c.key])))),
      ),
    );
  }

  /**
   * Linha activável: focável, abre com clique, Enter ou Espaço (UXM-05, WCAG 2.1.1).
   * Só reage à própria linha e ignora a repetição automática da tecla.
   */
  function rowAttrs(r) {
    if (!r._onClick) return { class: r._class || null };
    return {
      class: r._class || null,
      tabindex: '0',
      onclick: r._onClick,
      onkeydown: (e) => {
        if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        e.preventDefault();
        if (!e.repeat) r._onClick();
      },
    };
  }

  function field(label, control, hint) {
    return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint ? h('span', { class: 'field-hint' }, hint) : null);
  }

  Object.assign(SMUX, {
    h,
    amt,
    kz,
    pad,
    clock,
    clone,
    cur,
    tenant,
    activeBranch,
    cartState,
    parseHash,
    ownFunction,
    isPosMode,
    navigate,
    onHashChange,
    ui: { badge, status, alertBox, emptyState, button, illustrative, companyLogo, demoBanner, receipt, pageHeader, table, field, documentPhone, rowLR },
  });
})();
