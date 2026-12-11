/* global window, document */
/*
 * SM-UX — estrutura da aplicação: barra lateral, cabeçalho comercial do cliente,
 * modo de ecrã inteiro do POS, encaminhamento, atalhos de teclado e foco.
 */
(function () {
  'use strict';
  const SMUX = window.SMUX;
  const { h, cur, tenant, activeBranch, navigate } = SMUX;
  const { status, emptyState, button, companyLogo, demoBanner } = SMUX.ui;

  const NAV = [
    { path: '/painel', label: 'Visão geral', match: ['painel'] },
    { path: '/empresa', label: 'Empresa cliente', match: ['empresa'] },
    { path: '/produtos', label: 'Produtos', match: ['produtos'] },
    { path: '/balancas', label: 'Balanças', match: ['balancas'] },
    { path: '/stock', label: 'Stock', match: ['stock'] },
    { path: '/pos', label: 'Frente de Caixa', match: ['pos'], accent: true },
    { path: '/fecho', label: 'Fecho de caixa', match: ['fecho'] },
    { path: '/documentos', label: 'Documentos', match: ['documentos'] },
    { path: '/cenarios', label: 'Cenários', match: ['cenarios'], sep: true },
    { path: '/guia', label: 'Guia visual', match: ['guia'] },
    { path: '/sobre', label: 'Sobre e licença', match: ['sobre'] },
  ];

  function screenFor(route) {
    const [a, b] = route.parts;
    if (a === 'produtos' && b) return 'produto';
    if (a === 'pos' && b) return 'pos-' + b;
    return a || 'painel';
  }

  function notFound() {
    return h('div', { class: 'page' }, emptyState('Página não encontrada', 'Esta rota não existe no protótipo.', button('Ir para a visão geral', { variant: 'primary', onClick: () => navigate('/painel') })));
  }

  function sidebar() {
    const first = SMUX.state.route.parts[0] || 'painel';
    const co = cur().company;
    return h(
      'aside',
      { class: 'sidebar' },
      h('div', { class: 'side-brand' }, companyLogo(co, 'sm'), h('div', null, h('div', { class: 'side-trade' }, co.tradeName), h('div', { class: 'side-sub' }, 'Retaguarda'))),
      h(
        'nav',
        { 'aria-label': 'Navegação principal' },
        h(
          'ul',
          { class: 'nav' },
          NAV.map((item) =>
            h(
              'li',
              { class: item.sep ? 'nav-sep' : null },
              h('a', { href: '#' + item.path, class: 'nav-link' + (item.match.includes(first) ? ' active' : '') + (item.accent ? ' nav-accent' : ''), 'aria-current': item.match.includes(first) ? 'page' : null }, item.label),
            ),
          ),
        ),
      ),
      h('div', { class: 'side-foot' }, h('span', null, 'Protótipo SM-UX · D1'), h('a', { href: '#/cenarios', class: 'link-inverse' }, 'Sessão simulada: ' + co.tradeName)),
    );
  }

  function topbar() {
    const c = cur();
    const branch = activeBranch();
    const sess = { aberta: ['Caixa aberto', 'ok'], fechada: ['Caixa fechado', 'off'], 'em-fecho': ['Caixa em fecho', 'warn'] }[c.session.status];
    return h(
      'header',
      { class: 'topbar' },
      h('div', { class: 'top-identity' }, companyLogo(c.company, 'md'), h('div', null, h('div', { class: 'top-trade', 'data-company': 'true' }, c.company.tradeName), h('div', { class: 'top-legal' }, c.company.legalName + ' · NIF ' + c.company.taxId))),
      h(
        'dl',
        { class: 'top-context' },
        h('div', null, h('dt', null, 'Estabelecimento'), h('dd', null, branch.code + ' · ' + branch.name)),
        h('div', null, h('dt', null, 'Utilizador fictício'), h('dd', null, tenant().manager)),
        h('div', null, h('dt', null, 'Posto ' + SMUX.data.terminal), h('dd', null, status(sess[0], sess[1]))),
      ),
    );
  }

  function scenarioStrip() {
    const id = SMUX.state.scenario;
    const sc = id ? SMUX.scenarios.find((s) => s.id === id) : null;
    if (!sc) return null;
    return h(
      'div',
      { class: 'scenario-strip', role: 'region', 'aria-label': 'Guia do cenário' },
      h('div', { class: 'scenario-strip-head' }, h('strong', null, 'Cenário ' + sc.id + ' — ' + sc.title), h('div', { class: 'scenario-strip-actions' }, button(SMUX.state.scenarioGuideOpen ? 'Ocultar passos' : 'Ver passos', {
        variant: 'ghost',
        size: 'sm',
        onClick: () => {
          SMUX.state.scenarioGuideOpen = !SMUX.state.scenarioGuideOpen;
          SMUX.render();
        },
      }), button('Terminar', {
        variant: 'ghost',
        size: 'sm',
        onClick: () => {
          SMUX.state.scenario = null;
          SMUX.render();
        },
      }))),
      SMUX.state.scenarioGuideOpen ? h('ol', { class: 'scenario-steps' }, sc.steps.map((st) => h('li', null, st))) : null,
    );
  }

  function posHeaderFor() {
    return SMUX.posHeader ? SMUX.posHeader() : null;
  }

  function layout(screen) {
    const route = SMUX.state.route;
    const posMode = route.parts[0] === 'pos' || route.parts[0] === 'fecho';
    if (posMode) {
      return h('div', { class: 'shell shell-pos' }, demoBanner(), posHeaderFor(), scenarioStrip(), h('main', { id: 'content', class: 'pos', tabindex: '-1' }, screen), SMUX.renderModal());
    }
    return h('div', { class: 'shell' }, demoBanner(), h('div', { class: 'app' }, sidebar(), h('div', { class: 'main' }, topbar(), scenarioStrip(), h('main', { id: 'content', tabindex: '-1' }, screen))), SMUX.renderModal());
  }

  /* ---------- Renderização com reposição do foco ---------- */

  SMUX.render = function render() {
    const root = document.getElementById('app');
    if (!root) return;
    const active = document.activeElement;
    const key = active && active.dataset ? active.dataset.fkey : null;
    let selection = null;
    if (key) {
      try {
        selection = [active.selectionStart, active.selectionEnd];
      } catch {
        /* campos sem selecção de texto */
      }
    }
    const name = screenFor(SMUX.state.route);
    const fn = SMUX.screens[name];
    root.replaceChildren(layout(fn ? fn() : notFound()));
    document.body.classList.toggle('pos-mode', SMUX.state.route.parts[0] === 'pos' || SMUX.state.route.parts[0] === 'fecho');

    const autofocus = root.querySelector('[data-autofocus]');
    const restore = key ? root.querySelector('[data-fkey="' + key + '"]') : null;
    const target = autofocus && !(restore && root.querySelector('.modal') && root.querySelector('.modal').contains(restore)) ? autofocus : restore;
    if (target) {
      target.focus();
      if (selection && selection[0] !== null && typeof target.setSelectionRange === 'function') {
        try {
          target.setSelectionRange(selection[0], selection[1]);
        } catch {
          /* campos sem selecção de texto */
        }
      }
    } else if (!SMUX.state.pos.modal) {
      const scan = document.getElementById('scan');
      if (scan) scan.focus();
    }
  };

  /* ---------- Atalhos (UX-04) ---------- */

  const POS_KEYS = ['F1', 'F3', 'F4', 'F6', 'F7', 'F9', 'F10'];

  function onKeyDown(e) {
    const st = SMUX.state;
    const parts = st.route.parts;
    if (e.key === 'Escape') {
      if (st.pos.modal) {
        e.preventDefault();
        SMUX.pos.closeModal();
      } else if (parts[0] === 'pos' && parts[1]) {
        e.preventDefault();
        navigate(parts[1] === 'pagamento' && st.split.queue ? '/pos/dividir' : '/pos');
      }
      return;
    }
    if (parts[0] !== 'pos') return;
    const isArrow = e.key === 'ArrowUp' || e.key === 'ArrowDown';
    if (!POS_KEYS.includes(e.key) && !isArrow) return;
    e.preventDefault();
    if (st.pos.modal) return;
    if (!parts[1]) {
      if (cur().session.status !== 'aberta') return;
      if (e.key === 'F1') {
        st.pos.modal = { type: 'search', q: '' };
        SMUX.render();
      } else if (e.key === 'F3') {
        SMUX.pos.readScale();
        SMUX.render();
      } else if (e.key === 'F4') SMUX.pos.openDiscount();
      else if (e.key === 'F6') SMUX.pos.openDocDiscount();
      else if (e.key === 'F9') SMUX.pos.goSplit();
      else if (e.key === 'F10') SMUX.pos.goPay();
      else if (e.key === 'ArrowUp') SMUX.pos.moveSelection(-1);
      else if (e.key === 'ArrowDown') SMUX.pos.moveSelection(1);
    } else if (parts[1] === 'pagamento' && e.key === 'F10') {
      SMUX.confirmPaymentShortcut();
    } else if (parts[1] === 'documento' && e.key === 'F10') {
      const btn = document.querySelector('[data-action="new-sale"], [data-action="next-split"]');
      if (btn) btn.click();
    }
  }

  SMUX.start = function start() {
    window.addEventListener('hashchange', SMUX.onHashChange);
    document.addEventListener('keydown', onKeyDown);
    SMUX.onHashChange();
  };

  if (!window.SMUX_NO_AUTOSTART) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', SMUX.start);
    else SMUX.start();
  }
})();
