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
    // Título próprio: também as rotas inexistentes ou hostis mostram uma tela válida (UXM-07).
    return h('div', { class: 'page' }, h('h1', null, 'Página não encontrada'), emptyState('Rota inexistente', 'Esta rota não existe no protótipo.', button('Ir para a visão geral', { variant: 'primary', onClick: () => navigate('/painel') })));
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

  function scenarioStrip(posMode) {
    const id = SMUX.state.scenario;
    const sc = id ? SMUX.scenarios.find((s) => s.id === id) : null;
    if (!sc) return null;
    const open = SMUX.state.scenarioGuideOpen;
    const toggle = button(open ? 'Ocultar passos' : 'Ver passos', {
      variant: 'ghost',
      size: 'sm',
      action: 'scenario-guide',
      onClick: () => {
        SMUX.state.scenarioGuideOpen = !SMUX.state.scenarioGuideOpen;
        SMUX.render();
      },
    });
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-controls', 'scenario-steps');
    return h(
      'div',
      { class: 'scenario-strip' + (posMode ? ' scenario-strip-pos' : ''), role: 'region', 'aria-label': 'Guia do cenário' },
      h('div', { class: 'scenario-strip-head' }, h('strong', null, 'Cenário ' + sc.id + ' — ' + sc.title), h('div', { class: 'scenario-strip-actions' }, toggle, button('Terminar', {
        variant: 'ghost',
        size: 'sm',
        action: 'scenario-end',
        onClick: () => {
          SMUX.state.scenario = null;
          SMUX.render();
        },
      }))),
      // No POS a lista tem altura limitada e rola por dentro, para não empurrar o «Pagar» (UXM-03).
      open ? h('ol', { id: 'scenario-steps', class: 'scenario-steps', tabindex: posMode ? '0' : null, 'aria-label': posMode ? 'Passos do cenário' : null }, sc.steps.map((st) => h('li', null, st))) : null,
    );
  }

  function posHeaderFor() {
    return SMUX.posHeader ? SMUX.posHeader() : null;
  }

  function layout(screen) {
    const route = SMUX.state.route;
    const posMode = SMUX.isPosMode(route.parts);
    const modal = SMUX.renderModal();
    const background = posMode
      ? [demoBanner(), posHeaderFor(), scenarioStrip(true), h('main', { id: 'content', class: 'pos', tabindex: '-1' }, screen)]
      : [demoBanner(), h('div', { class: 'app' }, sidebar(), h('div', { class: 'main' }, topbar(), scenarioStrip(false), h('main', { id: 'content', tabindex: '-1' }, screen)))];
    // Com um diálogo aberto, o fundo fica inerte: não recebe foco, cliques nem leituras (UXM-02).
    if (modal) for (const el of background) if (el) el.setAttribute('inert', '');
    return h('div', { class: posMode ? 'shell shell-pos' : 'shell' }, background, modal);
  }

  /* ---------- Renderização com reposição do foco ---------- */

  const FOCUSABLE = 'button:not([disabled]), select:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

  /** Controlos que recebem o foco dentro de um contentor, pela ordem do documento. */
  function focusables(container) {
    return [...container.querySelectorAll(FOCUSABLE)].filter((el) => !el.closest('[inert]') && !el.closest('[hidden]'));
  }
  SMUX.focusables = focusables;

  /** Elemento a focar depois de uma renderização (UX-04, UXM-02). */
  function focusTarget(root, restoreKey) {
    const modal = root.querySelector('.modal');
    const restore = restoreKey ? root.querySelector('[data-fkey="' + restoreKey + '"]') : null;
    const request = SMUX.state.focusRequest;
    SMUX.state.focusRequest = null;
    if (modal) {
      // Diálogo: mantém o controlo em uso; ao abrir, o controlo indicado ou o primeiro.
      if (restore && modal.contains(restore)) return restore;
      return modal.querySelector('[data-autofocus]') || focusables(modal)[0] || modal;
    }
    if (request) {
      // Diálogo fechado: volta ao invocador, ou ao destino pedido pela operação concluída.
      const wanted = root.querySelector(request);
      if (wanted && !wanted.disabled) return wanted;
    }
    const autofocus = root.querySelector('[data-autofocus]');
    if (autofocus) return autofocus;
    if (restore) return restore;
    const scan = document.getElementById('scan');
    if (scan) return scan;
    return request ? document.getElementById('content') : null;
  }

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
    const fn = SMUX.ownFunction(SMUX.screens, name);
    root.replaceChildren(layout(fn ? fn() : notFound()));
    document.body.classList.toggle('pos-mode', SMUX.isPosMode(SMUX.state.route.parts));

    const target = focusTarget(root, key);
    if (target) {
      target.focus({ preventScroll: target.id === 'content' });
      if (selection && selection[0] !== null && target.dataset && target.dataset.fkey === key && typeof target.setSelectionRange === 'function') {
        try {
          target.setSelectionRange(selection[0], selection[1]);
        } catch {
          /* campos sem selecção de texto */
        }
      }
    }
  };

  /* ---------- Atalhos (UX-04) ---------- */

  const POS_KEYS = ['F1', 'F3', 'F4', 'F6', 'F7', 'F9', 'F10'];

  /** Campo editável cujo comportamento nativo das teclas tem de ser preservado (UXM-01). */
  function isEditable(el) {
    if (!el || !el.tagName) return false;
    if (el.isContentEditable) return true;
    return el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.tagName === 'INPUT';
  }

  /** Tab e Shift+Tab circulam dentro do diálogo aberto (UXM-02). */
  function trapTab(e) {
    const modal = document.querySelector('.modal');
    if (!modal) return;
    const items = focusables(modal);
    if (!items.length) {
      e.preventDefault();
      modal.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const current = document.activeElement;
    if (!modal.contains(current)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (e.shiftKey && current === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && current === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function onKeyDown(e) {
    const st = SMUX.state;
    const parts = st.route.parts;
    if (st.pos.modal && e.key === 'Tab') {
      trapTab(e);
      return;
    }
    if (e.key === 'Escape') {
      if (st.pos.modal) {
        // Esc equivale ao botão de cancelamento do diálogo (por exemplo, «Recusar» no supervisor).
        e.preventDefault();
        SMUX.pos.cancelModal();
      } else if (parts[0] === 'pos' && parts[1]) {
        e.preventDefault();
        navigate(parts[1] === 'pagamento' && st.split.queue ? '/pos/dividir' : '/pos');
      }
      return;
    }
    if (parts[0] !== 'pos') return;
    const isArrow = e.key === 'ArrowUp' || e.key === 'ArrowDown';
    const isFKey = POS_KEYS.includes(e.key);
    if (!isFKey && !isArrow) return;
    // O campo de leitura é a excepção documentada: ↑/↓ e F-keys actuam a partir dele (UX-04).
    const editable = isEditable(e.target) && e.target.id !== 'scan';
    if (st.pos.modal) {
      // Diálogo aberto: nenhum atalho comercial; as F-keys não chegam ao navegador e as setas
      // mantêm o comportamento nativo (selecção nas listas do diálogo).
      if (isFKey) e.preventDefault();
      return;
    }
    if (isArrow) {
      if (editable || parts[1] || cur().session.status !== 'aberta') return;
      e.preventDefault();
      SMUX.pos.moveSelection(e.key === 'ArrowUp' ? -1 : 1);
      return;
    }
    // F-keys: o navegador nunca executa a acção própria (ajuda, pesquisa, menu) nas rotas do POS;
    // a partir de outros campos editáveis não disparam acções comerciais.
    e.preventDefault();
    if (editable) return;
    if (!parts[1]) {
      if (cur().session.status !== 'aberta') return;
      if (e.key === 'F1') {
        SMUX.pos.openSearch();
      } else if (e.key === 'F3') {
        SMUX.pos.readScale();
        SMUX.render();
      } else if (e.key === 'F4') SMUX.pos.openDiscount();
      else if (e.key === 'F6') SMUX.pos.openDocDiscount();
      else if (e.key === 'F9') SMUX.pos.goSplit();
      else if (e.key === 'F10') SMUX.pos.goPay();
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
