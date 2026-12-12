/* global window */
/*
 * SM-UX — Frente de Caixa (POS) em modo de ecrã inteiro.
 *
 * O carrinho, os pagamentos, a divisão e o fecho TRANSITAM entre resultados pré-calculados
 * (fixtures.js). Nenhuma função deste ficheiro soma, multiplica ou arredonda montantes.
 * As transacções são simuladas: nada é gravado nem enviado.
 */
(function () {
  'use strict';
  const SMUX = window.SMUX;
  const data = SMUX.data;
  const { h, amt, kz, pad, clock, clone, cur, tenant, activeBranch, cartState, navigate } = SMUX;
  const { badge, status, alertBox, emptyState, button, illustrative, companyLogo, receipt, table, field } = SMUX.ui;

  /* ---------- Utilitários de estado ---------- */

  function message(tone, text, detail) {
    SMUX.state.pos.message = { tone, text, detail: detail || null };
  }

  function sessionOpen() {
    return cur().session.status === 'aberta';
  }

  function isF18() {
    return tenant().id === 'A' && cur().stock.mode === 'f18';
  }

  function findProduct(sku) {
    return tenant().products.find((p) => p.sku === sku);
  }

  /** Venda em curso: o carrinho ou, durante a divisão por artigos, a venda da fila. */
  function currentSale() {
    const sp = SMUX.state.split;
    if (sp.queue) {
      const key = sp.queue[sp.index];
      const s = tenant().split[key];
      return { lines: s.lines, total: s.total, grossTotal: s.total, discountTotal: '0,00', docDiscount: '', items: s.items, paymentSet: s.paymentSet, buyer: s.buyer, payer: s.payer, label: s.label + ' de ' + sp.queue.length, ref: 'F-08 B' };
    }
    const cs = cartState();
    return Object.assign({ buyer: 'Consumidor final', label: null }, cs);
  }

  function applyTransition(action) {
    const t = tenant();
    const c = cur();
    const next = (t.cartTransitions[c.cart] || {})[action];
    if (!next) return false;
    c.cart = next;
    const lines = t.cartStates[next].lines;
    const base = action.split(':')[action.startsWith('desconto') ? 1 : 0];
    let idx = lines.length - 1;
    for (let i = 0; i < lines.length; i += 1) if (lines[i].id === base) idx = i;
    if (action === 'banana' && next === 'a2bb') idx = lines.length - 1;
    SMUX.state.pos.selected = Math.max(0, idx);
    return true;
  }

  /* ---------- Leitura de códigos (leitor como teclado) ---------- */

  function processScan(rawCode, source) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return;
    if (SMUX.state.pos.modal) {
      // Com um diálogo aberto nenhuma leitura altera a venda (UXM-02); o fundo já está inerte.
      message('warn', 'Leitura ignorada: há um diálogo aberto.', 'Conclua ou cancele o diálogo e leia de novo. Nenhuma linha acrescentada.');
      return;
    }
    if (!sessionOpen()) {
      message('error', 'Caixa sem sessão aberta.', 'Abra o caixa antes de vender (F-05).');
      return;
    }
    const t = tenant();
    const entry = t.scanCodes[code];
    if (!entry) {
      message('error', 'Código não encontrado.', 'Verifique o código e leia de novo. Nenhuma linha acrescentada.');
      return;
    }
    if (entry.kind === 'label-invalid' || entry.kind === 'label-unknown') {
      message('error', entry.reason);
      return;
    }
    if (entry.kind === 'not-sellable') {
      const p = findProduct(entry.sku);
      message('error', 'Produto não disponível para venda.', p ? p.notSellableReason : null);
      return;
    }
    if (entry.kind === 'outside-scenario') {
      const p = findProduct(entry.sku);
      message('info', '«' + (p ? p.desc : entry.sku) + '» existe no catálogo, mas não faz parte dos cenários de venda.', 'O protótipo não calcula montantes: use Água (DEMO-EAN-0001) ou a etiqueta da Banana.');
      return;
    }
    if (entry.sku === 'DEMO-BANANA' && isF18()) {
      message('error', 'Venda recusada: «Banana (demo)» sem saldo em ' + activeBranch().code + '.', 'Política BLOQUEAR (proposta DP-SM0-20). Nenhum documento nem movimento criado (CA-18.3).');
      return;
    }
    const before = cur().cart;
    if (!applyTransition(entry.action)) {
      message('info', 'Leitura fora dos cenários ilustrativos.', 'Esta combinação de artigos não tem resultado pré-calculado. Siga os cenários F-06, F-07, F-08 ou F-17.');
      return;
    }
    const cs = cartState();
    if (cs.warning) {
      message('warn', 'Etiqueta já lida nesta venda.', cs.warning);
    } else if (entry.kind === 'label') {
      message('success', (source === 'scale' ? 'Peso lido da balança: ' : 'Etiqueta lida: ') + 'Banana (demo) 0,742 kg × 1 200,00 Kz/kg = 890,40 Kz', 'Montante ilustrativo pré-calculado (F-04).');
    } else if (before !== 'vazio' && cs.lines.length === tenant().cartStates[before].lines.length) {
      message('success', 'Quantidade actualizada na linha existente (fusão de linhas, CA-06.7).');
    } else {
      const p = findProduct(entry.sku);
      message('success', 'Acrescentado: ' + (p ? p.desc : entry.sku));
    }
  }

  function readScale() {
    const sc = SMUX.state.scale;
    const st = data.scaleStatuses[sc.status];
    if (!st.accept) {
      message('error', st.reason);
      return;
    }
    if (tenant().id !== 'A') {
      message('error', 'Sem balança configurada para esta empresa.');
      return;
    }
    processScan(data.scalePresets[sc.preset].label, 'scale');
  }

  /* ---------- Acções da venda ---------- */

  /** Selector estável do elemento que abriu o diálogo, para lhe devolver o foco (UXM-02). */
  function invokerSelector(el) {
    if (!el || !el.dataset) return null;
    if (el.dataset.fkey) return '[data-fkey="' + el.dataset.fkey + '"]';
    if (el.dataset.action) return '[data-action="' + el.dataset.action + '"]';
    return null;
  }

  function openModal(modal) {
    const p = SMUX.state.pos;
    // Um diálogo que abre outro (desconto → supervisor) mantém o invocador original.
    if (!p.modal) p.modalReturn = invokerSelector(window.document.activeElement);
    p.modal = modal;
    SMUX.render();
  }

  function openSearch() {
    openModal({ type: 'search', q: '' });
  }

  /** Fecha o diálogo sem renderizar. Por omissão o foco volta ao invocador. */
  function dismissModal(focus) {
    const p = SMUX.state.pos;
    SMUX.state.focusRequest = focus === undefined ? p.modalReturn : focus;
    p.modal = null;
    p.modalReturn = null;
  }

  /** Cancelamento: o foco volta ao elemento que abriu o diálogo. */
  function closeModal() {
    dismissModal();
    SMUX.render();
  }

  /** Operação concluída no diálogo: o foco segue a regra geral (campo de leitura, UX-04). */
  function finishModal(focus) {
    dismissModal(focus || null);
  }

  /** Esc e clique fora: o mesmo que o botão de cancelamento do diálogo. */
  function cancelModal() {
    const cancel = window.document.querySelector('.modal [data-modal-cancel]');
    if (cancel) cancel.click();
    else closeModal();
  }

  function openDiscount() {
    const cs = cartState();
    if (!cs.lines.length) {
      message('info', 'Carrinho vazio: seleccione uma linha antes de aplicar desconto.');
      SMUX.render();
      return;
    }
    const line = cs.lines[SMUX.state.pos.selected] || cs.lines[0];
    openModal({ type: 'discount', lineId: line.id, error: null });
  }

  function openDocDiscount() {
    openModal({ type: 'doc-discount', error: null });
  }

  function chooseDiscount(option) {
    const modal = SMUX.state.pos.modal;
    if (option.invalid) {
      modal.error = 'Recusado: desconto negativo, acima de 100 % ou maior do que a linha (CA-17.3).';
      SMUX.render();
      return;
    }
    const next = (tenant().cartTransitions[cur().cart] || {})[option.action];
    if (!next) {
      modal.error = 'Este desconto já foi aplicado ou não está previsto neste ponto do cenário F-17.';
      SMUX.render();
      return;
    }
    if (option.withinLimit) {
      applyTransition(option.action);
      finishModal();
      message('success', 'Desconto de ' + option.label + ' aplicado dentro do limite do operador (5 %, ilustrativo).', 'Valores de SM-0-flows F-17.');
      SMUX.render();
      return;
    }
    const line = cartState().lines.find((l) => l.id === modal.lineId);
    openModal({
      type: 'supervisor',
      context: 'discount',
      action: option.action,
      operation: 'Desconto de linha ' + option.label + ' — ' + (line ? line.desc : ''),
      value: option.value + ' Kz (linha passa a ' + option.result + ' Kz)',
      variant: 'posto',
      supervisor: tenant().supervisors[0].id,
      reason: '',
      remote: 'idle',
      error: null,
    });
  }

  function chooseDocDiscount(option) {
    const next = (tenant().cartTransitions[cur().cart] || {})[option.action];
    if (!next) {
      SMUX.state.pos.modal.error = 'No cenário F-17 o desconto de documento aplica-se depois dos descontos de linha (água 5 % e banana 10 %).';
      SMUX.render();
      return;
    }
    applyTransition(option.action);
    finishModal();
    message('success', 'Desconto de documento de 50,00 aplicado e repartido pelas linhas (22,68 + 27,32).', 'Repartição pelo maior resto, valores de SM-0-flows F-17 (ARIT-DEMO-1, proposta).');
    SMUX.render();
  }

  function authorize(modal) {
    if (!modal.reason) {
      modal.error = 'Indique o motivo.';
      SMUX.render();
      return;
    }
    const sup = tenant().supervisors.find((s) => s.id === modal.supervisor);
    if (!sup || !sup.canAuthorize) {
      modal.error = 'Recusado: o operador não autoriza a própria operação (CA-17.4). É precisa outra pessoa com permissão.';
      SMUX.render();
      return;
    }
    if (modal.context === 'closing') {
      // O botão «Pedir supervisor» desaparece: o foco segue para a acção seguinte do fecho.
      finishModal('[data-action="confirm-closing"]');
      SMUX.state.closing.authorizedBy = sup.name;
      SMUX.state.closing.reason = modal.reason;
      SMUX.render();
      return;
    }
    finishModal();
    applyTransition(modal.action);
    message('success', 'Autorizado por ' + sup.name + ' (supervisor simulado).', 'Autorização de uso único, ligada a esta operação; a sessão do operador mantém-se. Na operação o evento regista os dois actores e o motivo.');
    SMUX.render();
  }

  function goPay() {
    if (!cartState().lines.length) {
      message('info', 'Carrinho vazio: não há nada a pagar.');
      SMUX.render();
      return;
    }
    SMUX.state.payment = { planId: null, done: 0, incerta: false, notice: null, buyer: 'cf' };
    navigate('/pos/pagamento');
  }

  function goSplit() {
    const sp = tenant().split;
    if (!sp || !sp.from.includes(cur().cart)) {
      message('info', 'A divisão por artigos do cenário F-08 parte da venda com 2 águas e banana (1 590,40).');
      SMUX.render();
      return;
    }
    SMUX.state.split = { moved: false, queue: null, index: 0, tab: 'artigos' };
    navigate('/pos/dividir');
  }

  function moveSelection(delta) {
    const n = cartState().lines.length;
    if (!n) return;
    const p = SMUX.state.pos;
    p.selected = Math.min(n - 1, Math.max(0, p.selected + delta));
    SMUX.render();
  }

  /* ---------- Cabeçalho do POS ---------- */

  function posHeader() {
    const c = cur();
    const branch = activeBranch();
    const s = c.session;
    const sessionLabel = { aberta: ['Sessão aberta', 'ok'], fechada: ['Sessão fechada', 'off'], 'em-fecho': ['Em fecho', 'warn'] }[s.status];
    const sc = data.scaleStatuses[SMUX.state.scale.status];
    return h(
      'header',
      { class: 'pos-header' },
      h('div', { class: 'pos-brand' }, companyLogo(c.company, 'md'), h('div', null, h('div', { class: 'pos-trade', 'data-company': 'true' }, c.company.tradeName), h('div', { class: 'pos-legal' }, c.company.legalName))),
      h(
        'dl',
        { class: 'pos-context' },
        h('div', null, h('dt', null, 'Estabelecimento'), h('dd', null, branch.code + ' · ' + branch.name)),
        h('div', null, h('dt', null, 'Posto'), h('dd', null, data.terminal)),
        h('div', null, h('dt', null, 'Operador'), h('dd', null, s.operator || '—')),
        h('div', null, h('dt', null, 'Sessão'), h('dd', null, status(sessionLabel[0], sessionLabel[1]))),
      ),
      h(
        'div',
        { class: 'pos-equipment', 'aria-label': 'Estado dos equipamentos' },
        status('Leitor', 'ok'),
        status('Balança: ' + sc.label, sc.tone),
        status(SMUX.state.printerFail ? 'Impressora: falha' : 'Impressora', SMUX.state.printerFail ? 'error' : 'ok'),
        status(SMUX.state.drawer === 'aberta' ? 'Gaveta aberta' : 'Gaveta', 'ok'),
      ),
      button('Sair do POS', { variant: 'ghost-inverse', onClick: () => navigate('/painel'), action: 'exit-pos' }),
    );
  }

  /* ---------- UI-POS-00 / UI-POS-01: autenticação simulada e abertura ---------- */

  function openingScreen() {
    const t = tenant();
    const c = cur();
    const lg = SMUX.state.login;
    const branch = activeBranch();
    if (!branch.posEnabled) {
      return h('div', { class: 'pos-page' }, h('h1', null, 'Frente de Caixa'), emptyState('Sem postos neste estabelecimento', branch.code + ' não tem postos de caixa configurados. Os cenários de venda estão definidos para LOJA-01.', button('Mudar de estabelecimento', { variant: 'primary', onClick: () => navigate('/empresa') })));
    }
    if (lg.step === 'fundo') {
      return h(
        'div',
        { class: 'pos-center' },
        h(
          'section',
          { class: 'card card-pos' },
          h('h1', null, 'Abertura de caixa'),
          h('p', { class: 'refs' }, h('span', { class: 'ref' }, 'UI-POS-01'), h('span', { class: 'ref' }, 'F-05'), h('span', { class: 'ref' }, 'SM-RQ-CX-01')),
          h('p', null, data.terminal + ' · ' + branch.code + ' · ' + (t.operators.find((o) => o.id === lg.operator) || {}).name),
          table(
            [
              { key: 'd', label: 'Denominação', num: true },
              { key: 'q', label: 'Quantidade', num: true },
              { key: 'a', label: 'Montante', num: true },
            ],
            data.openingCount.rows.map((r) => ({ d: amt(r.denomination), q: r.quantity, a: amt(r.amount) })).concat([{ d: 'Fundo inicial', q: '', a: h('strong', null, kz(data.openingCount.total)), _class: 'row-total' }]),
            { label: 'Contagem do fundo por denominação' },
          ),
          h('p', { class: 'field-hint' }, 'Contagem pré-preenchida do cenário F-05 ', illustrative(), '. O protótipo não soma denominações.'),
          h(
            'div',
            { class: 'card-actions' },
            button('Voltar', {
              onClick: () => {
                lg.step = 'login';
                SMUX.render();
              },
            }),
            button('Confirmar abertura', {
              variant: 'accent',
              size: 'lg',
              action: 'confirm-opening',
              onClick: () => {
                const op = t.operators.find((o) => o.id === lg.operator);
                c.session = { status: 'aberta', operator: op.name, openedAt: clock(), closedReport: null };
                lg.step = 'login';
                lg.error = null;
                SMUX.state.drawer = 'fechada';
                message('success', 'Sessão de caixa aberta com fundo de 10 000,00 Kz.', 'Na operação: evento CashSessionOpened com actor, posto e fundo (CA-05.5). Aqui: simulado, sem registo.');
                SMUX.render();
              },
            }),
          ),
        ),
      );
    }
    const enter = () => {
      const op = t.operators.find((o) => o.id === lg.operator);
      if (c.company.status !== 'ACTIVE') {
        lg.error = 'Abertura recusada: a empresa não está ACTIVE (CA-05.2, D-159). Estado ilustrativo alterado em «Empresa cliente».';
      } else if (!op.allowed) {
        lg.error = 'Abertura recusada: sem permissão para abrir caixa em ' + branch.code + '. Uma concessão noutro estabelecimento não vale (CA-05.3, D-153).';
      } else {
        lg.error = null;
        lg.step = 'fundo';
      }
      SMUX.render();
    };
    return h(
      'div',
      { class: 'pos-center' },
      h(
        'section',
        { class: 'card card-pos' },
        h('h1', null, 'Entrar no posto'),
        h('p', { class: 'refs' }, h('span', { class: 'ref' }, 'UI-POS-00'), h('span', { class: 'ref' }, 'F-05')),
        alertBox('info', 'Autenticação simulada', 'Sem credenciais, sem sessão real e sem permissões: escolha um operador fictício. A autenticação operacional depende da E1.07 e da E1.08.'),
        SMUX.state.pendingScan ? alertBox('info', 'Etiqueta recebida da balança', 'Abra o caixa para a ler (' + SMUX.state.pendingScan + ').') : null,
        c.session.closedReport ? alertBox('success', 'Sessão anterior encerrada', 'Uma sessão fechada não é reaberta (CA-11.4). Pode abrir uma sessão nova.') : null,
        lg.error ? alertBox('error', null, lg.error) : null,
        h(
          'div',
          { class: 'form-grid' },
          field(
            'Operador (fictício)',
            h(
              'select',
              {
                class: 'input input-lg',
                'data-fkey': 'login-op',
                onchange: (e) => {
                  lg.operator = e.target.value;
                  lg.error = null;
                  SMUX.render();
                },
              },
              t.operators.map((o) => h('option', { value: o.id, selected: o.id === lg.operator ? true : null }, o.name + ' — ' + o.grant)),
            ),
          ),
          field('Posto', h('select', { class: 'input input-lg' }, h('option', null, data.terminal + ' — ' + branch.code))),
          field('Palavra-passe', h('input', { class: 'input input-lg', type: 'password', disabled: true, placeholder: 'Não pedida: autenticação simulada' })),
        ),
        h(
          'div',
          { class: 'card-actions' },
          button('Entrar (simulado)', { variant: 'primary', size: 'lg', onClick: enter, action: 'login' }),
          button('Simular posto já com sessão aberta', {
            variant: 'ghost',
            action: 'sim-busy',
            onClick: () => {
              lg.error = 'Abertura recusada: ' + data.terminal + ' já tem uma sessão aberta (Operador Demo X desde 07:58). Quem e desde quando só é visível a quem tem permissão (CA-05.1).';
              SMUX.render();
            },
          }),
        ),
      ),
    );
  }

  /* ---------- UI-POS-02: venda ---------- */

  function cartTable(cs) {
    if (!cs.lines.length) {
      return emptyState('Carrinho vazio', 'Leia um código de barras ou uma etiqueta de balança, ou toque num produto rápido.', h('div', { class: 'hint-codes' }, h('code', null, 'DEMO-EAN-0001'), h('code', null, 'ETQ-DEMO-00042-00742-K')));
    }
    const sel = SMUX.state.pos.selected;
    return h(
      'table',
      { class: 'cart', 'aria-label': 'Linhas da venda' },
      h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Produto'), h('th', { class: 'num' }, 'Qtd / peso'), h('th', { class: 'num' }, 'Preço'), h('th', { class: 'num' }, 'Descontos'), h('th', { class: 'num' }, 'Valor'))),
      h(
        'tbody',
        null,
        cs.lines.map((l, i) =>
          h(
            'tr',
            {
              class: i === sel ? 'selected' : null,
              'aria-selected': i === sel ? 'true' : 'false',
              onclick: () => {
                SMUX.state.pos.selected = i;
                SMUX.render();
              },
            },
            h('td', { class: 'muted' }, String(i + 1)),
            h('td', null, h('div', { class: 'cart-desc' }, l.desc), h('div', { class: 'cart-sub' }, l.sku, l.note ? ' · ' + l.note : '', l.authorizedBy ? ' · autorizado por ' + l.authorizedBy : '')),
            h('td', { class: 'num' }, amt(l.qty) + ' ' + (l.unit === 'KG' ? 'kg' : 'UN')),
            h('td', { class: 'num' }, amt(l.unitPrice) + (l.unit === 'KG' ? '/kg' : '')),
            h(
              'td',
              { class: 'num' },
              l.lineDiscount ? h('div', null, amt(l.lineDiscount) + ' (' + l.lineDiscountLabel + ')') : null,
              l.docDiscount ? h('div', { class: 'cart-sub' }, 'doc. ' + amt(l.docDiscount)) : null,
              !l.lineDiscount && !l.docDiscount ? '—' : null,
            ),
            h('td', { class: 'num cart-amount' }, amt(l.amount)),
          ),
        ),
      ),
    );
  }

  function saleScreen() {
    const t = tenant();
    const cs = cartState();
    const msg = SMUX.state.pos.message;
    const scan = h('input', {
      id: 'scan',
      class: 'scan-input',
      type: 'text',
      autocomplete: 'off',
      spellcheck: 'false',
      placeholder: 'Ler código de barras ou etiqueta — Enter',
      'aria-label': 'Campo de leitura',
      'data-fkey': 'scan',
      onkeydown: (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          // processScan recusa a leitura se houver um diálogo aberto (UXM-02).
          processScan(e.target.value);
          e.target.value = '';
          SMUX.render();
        }
      },
    });
    return h(
      'div',
      { class: 'pos-main pos-main-sale' },
      h(
        'section',
        { class: 'pos-left' },
        h('h1', { class: 'visually-hidden' }, 'Frente de Caixa — venda'),
        h('div', { class: 'scan-bar' }, scan, button('Adicionar', {
          variant: 'primary',
          size: 'lg',
          onClick: () => {
            const input = window.document.getElementById('scan');
            processScan(input ? input.value : '');
            SMUX.render();
          },
        })),
        msg ? h('div', { class: 'pos-message', 'data-pos-message': msg.tone }, alertBox(msg.tone, msg.text, msg.detail)) : null,
        h('div', { class: 'cart-wrap' }, cartTable(cs)),
        cs.policyNote ? h('p', { class: 'field-hint' }, cs.policyNote) : null,
      ),
      // Coluna direita: o total no topo e o «Pagar» na base ficam sempre à vista; os produtos
      // rápidos e as acções secundárias rolam entre os dois quando a altura não chega (UXM-03).
      h(
        'aside',
        { class: 'pos-right pos-right-sale' },
        h(
          'section',
          { class: 'totals', 'aria-label': 'Totais' },
          h('div', { class: 't-row' }, h('span', null, 'Artigos'), h('span', null, amt(cs.items))),
          h('div', { class: 't-row' }, h('span', null, 'Total bruto'), h('span', null, amt(cs.grossTotal))),
          h('div', { class: 't-row' }, h('span', null, 'Descontos'), h('span', null, amt(cs.discountTotal))),
          cs.docDiscount ? h('div', { class: 't-row' }, h('span', null, 'dos quais de documento'), h('span', null, amt(cs.docDiscount))) : null,
          h('div', { class: 't-total' }, h('span', null, 'Total'), h('span', { class: 't-total-value', 'data-total': cs.total }, kz(cs.total))),
          h('div', { class: 't-foot' }, illustrative(), h('span', null, 'Adquirente: Consumidor final')),
        ),
        h(
          'div',
          { class: 'pos-right-scroll' },
          h(
            'section',
            { class: 'quick', 'aria-label': 'Produtos rápidos' },
            t.quickProducts.map((q) =>
              h(
                'button',
                {
                  type: 'button',
                  class: 'quick-tile',
                  'data-code': q.code,
                  onclick: () => {
                    processScan(q.code);
                    SMUX.render();
                  },
                },
                h('strong', null, q.label),
                h('span', null, amt(q.detail)),
              ),
            ),
          ),
          posActions(cs),
        ),
        h('div', { class: 'pay-bar' }, button('Pagar', { kbd: 'F10', variant: 'accent', size: 'xl', extraClass: 'pay-btn', onClick: goPay, action: 'pay', keys: 'F10' })),
      ),
    );
  }

  function posActions(cs) {
    return h(
      'section',
      { class: 'pos-actions', 'aria-label': 'Acções' },
      button('Pesquisar', { kbd: 'F1', size: 'lg', onClick: openSearch, action: 'search', keys: 'F1' }),
      button('Ler balança', { kbd: 'F3', size: 'lg', onClick: () => { readScale(); SMUX.render(); }, action: 'read-scale', keys: 'F3' }),
      button('Desconto de linha', { kbd: 'F4', size: 'lg', onClick: openDiscount, action: 'line-discount', keys: 'F4' }),
      button('Desconto de documento', { kbd: 'F6', size: 'lg', onClick: openDocDiscount, action: 'doc-discount', keys: 'F6' }),
      button('Suspender', { kbd: 'F7', size: 'lg', disabled: true, title: 'Suspensão e retoma: demonstração expandida (D2, F-09)' }),
      button('Dividir conta', { kbd: 'F9', size: 'lg', onClick: goSplit, action: 'split', keys: 'F9' }),
      button('Anular venda', {
        size: 'lg',
        variant: 'secondary',
        disabled: !cs.lines.length,
        title: 'Na operação exige supervisor e motivo (F-12). Aqui só limpa o carrinho simulado.',
        onClick: () => {
          cur().cart = 'vazio';
          SMUX.state.pos.selected = 0;
          message('info', 'Venda em curso anulada (simulado).', 'Sem número, sem documento e sem movimento de stock. Na operação exige supervisor e motivo (F-12, D2).');
          SMUX.render();
        },
      }),
    );
  }

  function blockedClosing() {
    return h('div', { class: 'pos-page' }, h('h1', null, 'Frente de Caixa'), emptyState('Caixa em fecho', 'Novas vendas bloqueadas enquanto o fecho decorre (F-11).', button('Continuar o fecho', { variant: 'primary', onClick: () => navigate('/fecho') })));
  }

  SMUX.screens.pos = function pos() {
    const s = cur().session.status;
    if (s === 'em-fecho') return blockedClosing();
    if (s !== 'aberta') return openingScreen();
    if (SMUX.state.pendingScan) {
      const code = SMUX.state.pendingScan;
      SMUX.state.pendingScan = null;
      processScan(code, 'label');
    }
    return saleScreen();
  };

  /* ---------- Modais: pesquisa, descontos, supervisor ---------- */

  /**
   * Diálogo modal (UXM-02): role="dialog", aria-modal e nome dado pelo título; o fundo fica
   * inerte (app.js), o foco entra no controlo marcado com data-autofocus ou no primeiro, Tab
   * circula dentro, e Esc ou o clique fora equivalem ao botão de cancelamento.
   */
  function modalFrame(title, refs, body, footer) {
    return h(
      'div',
      { class: 'modal-backdrop', onclick: (e) => { if (e.target === e.currentTarget) cancelModal(); } },
      h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'modal-title', tabindex: '-1' }, h('header', { class: 'modal-head' }, h('h2', { id: 'modal-title' }, title), refs ? h('div', { class: 'refs' }, refs.map((r) => h('span', { class: 'ref' }, r))) : null), h('div', { class: 'modal-body' }, body), h('footer', { class: 'modal-foot' }, footer)),
    );
  }

  function searchModal(modal) {
    const q = modal.q.trim().toLowerCase();
    const results = tenant().products.filter((p) => !q || p.desc.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q));
    const pick = (p) => () => {
      finishModal();
      if (!p.sellable) {
        message('error', 'Produto não disponível para venda.', p.notSellableReason);
      } else if (p.unit === 'KG') {
        if (p.sku === 'DEMO-BANANA') processScan('ETQ-DEMO-00042-00742-K');
        else message('info', 'Produto por peso: leia a etiqueta ou use a balança (F3).', '«' + p.desc + '» não faz parte dos cenários de venda.');
      } else if (p.scenario) {
        processScan(p.barcode);
      } else {
        message('info', '«' + p.desc + '» existe no catálogo, mas não faz parte dos cenários de venda.', 'Use Água ou Banana.');
      }
      SMUX.render();
    };
    return modalFrame(
      'Pesquisar produto',
      ['UI-POS-02', 'F1'],
      [
        h('input', {
          class: 'input input-lg',
          type: 'search',
          placeholder: 'Descrição, SKU ou código',
          value: modal.q,
          'data-fkey': 'pos-search',
          'data-autofocus': 'true',
          'aria-label': 'Pesquisar produto',
          oninput: (e) => {
            modal.q = e.target.value;
            SMUX.render();
          },
        }),
        results.length
          ? h(
              'ul',
              { class: 'result-list' },
              results.map((p) =>
                h(
                  'li',
                  null,
                  h(
                    'button',
                    { type: 'button', class: 'result', onclick: pick(p) },
                    h('span', null, h('strong', null, p.desc), h('span', { class: 'cart-sub' }, ' ' + p.sku)),
                    h('span', null, kz(p.price) + ' / ' + p.priceUnit, ' ', !p.sellable ? badge('Não vendável', 'warn') : p.unit === 'KG' ? badge('Por peso', 'info') : null),
                  ),
                ),
              ),
            )
          : emptyState('Nenhum produto encontrado', 'Tente outra descrição ou leia o código.'),
      ],
      [button('Fechar', { kbd: 'Esc', onClick: closeModal, cancel: true, fkey: 'modal-cancel' })],
    );
  }

  function discountModal(modal) {
    const cs = cartState();
    const line = cs.lines.find((l) => l.id === modal.lineId);
    const options = (tenant().discountOptions[modal.lineId] || []);
    return modalFrame(
      'Desconto de linha',
      ['UI-POS-02', 'F-17', 'SM-RQ-PRD-11'],
      [
        h('p', null, h('strong', null, line ? line.desc : ''), line ? ' · valor actual ' + kz(line.amount) : ''),
        h('p', { class: 'field-hint' }, 'Limite do operador: 5 % por linha (ilustrativo, definido por pos.limits.manage). Acima do limite é pedido o supervisor simulado. Montante livre indisponível: o protótipo não calcula.'),
        modal.error ? alertBox('error', null, modal.error) : null,
        options.length
          ? h(
              'div',
              { class: 'option-list' },
              options.map((o) =>
                h(
                  'button',
                  { type: 'button', class: 'option', 'data-option': o.action, 'data-fkey': 'opt-' + o.action, onclick: () => chooseDiscount(o) },
                  h('strong', null, o.label),
                  h('span', null, o.invalid ? 'Exemplo de valor inválido' : 'Desconto ' + amt(o.value) + ' → linha ' + amt(o.result)),
                  o.invalid ? badge('Recusado', 'error') : o.withinLimit ? badge('Dentro do limite', 'ok') : badge('Requer supervisor', 'warn'),
                ),
              ),
            )
          : emptyState('Sem descontos previstos para esta linha', 'No cenário F-17 os descontos são na água (5 %) e na banana (10 %).'),
      ],
      [button('Cancelar', { kbd: 'Esc', onClick: closeModal, cancel: true, fkey: 'modal-cancel' })],
    );
  }

  function docDiscountModal(modal) {
    const options = tenant().docDiscountOptions;
    return modalFrame(
      'Desconto de documento',
      ['UI-POS-02', 'F-17'],
      [
        h('p', { class: 'field-hint' }, 'Dentro do limite do operador (5 % do documento, ilustrativo). A repartição pelas linhas é pré-calculada (maior resto, F-17).'),
        modal.error ? alertBox('error', null, modal.error) : null,
        options.length
          ? h('div', { class: 'option-list' }, options.map((o) => h('button', { type: 'button', class: 'option', 'data-option': o.action, 'data-fkey': 'opt-' + o.action, onclick: () => chooseDocDiscount(o) }, h('strong', null, amt(o.label)), badge('Dentro do limite', 'ok'))))
          : emptyState('Sem desconto de documento previsto', 'Esta empresa fictícia não tem cenário de desconto.'),
      ],
      [button('Cancelar', { kbd: 'Esc', onClick: closeModal, cancel: true, fkey: 'modal-cancel' })],
    );
  }

  function supervisorModal(modal) {
    const t = tenant();
    const reasons = modal.context === 'closing' ? ['Erro de contagem confirmado', 'Troco entregue a mais', 'Outro (descrever na operação)'] : ['Produto com defeito de aspecto', 'Perecível em fim de dia', 'Outro (descrever na operação)'];
    const reasonSelect = field(
      'Motivo',
      h(
        'select',
        {
          class: 'input',
          'data-fkey': 'sup-reason',
          // Na aprovação noutro posto o motivo é o primeiro campo do diálogo.
          'data-autofocus': modal.variant === 'remoto' ? 'true' : null,
          onchange: (e) => {
            modal.reason = e.target.value;
            modal.error = null;
            SMUX.render();
          },
        },
        h('option', { value: '' }, 'Seleccione…'),
        reasons.map((r) => h('option', { value: r, selected: modal.reason === r ? true : null }, r)),
      ),
    );
    const tabs = h(
      'div',
      { class: 'tabs', role: 'tablist' },
      [
        ['posto', 'Credencial no posto'],
        ['remoto', 'Aprovação noutro posto'],
      ].map(([key, label]) =>
        h(
          'button',
          {
            type: 'button',
            role: 'tab',
            class: 'tab' + (modal.variant === key ? ' active' : ''),
            'aria-selected': modal.variant === key ? 'true' : 'false',
            'data-fkey': 'sup-tab-' + key,
            onclick: () => {
              modal.variant = key;
              modal.error = null;
              SMUX.render();
            },
          },
          label,
        ),
      ),
    );
    let body;
    if (modal.variant === 'posto') {
      body = [
        field(
          'Quem autoriza',
          h(
            'select',
            {
              class: 'input',
              'data-fkey': 'sup-who',
              // Primeiro campo do diálogo: recebe o foco ao abrir (SM-UX-design §2.5, UXM-02).
              'data-autofocus': 'true',
              onchange: (e) => {
                modal.supervisor = e.target.value;
                modal.error = null;
                SMUX.render();
              },
            },
            t.supervisors.map((s) => h('option', { value: s.id, selected: modal.supervisor === s.id ? true : null }, s.name + ' — ' + s.role)),
          ),
        ),
        field('Credencial', h('input', { class: 'input', type: 'password', disabled: true, placeholder: 'Não pedida: supervisor simulado (D-286)' })),
        reasonSelect,
      ];
    } else {
      body = [
        h('div', { class: 'remote-box' }, status(modal.remote === 'idle' ? 'Pedido por enviar' : 'Pedido enviado a SUP-SIM-01 — a aguardar', modal.remote === 'idle' ? 'off' : 'warn'), h('p', { class: 'field-hint' }, 'Variante em estudo (DP-SM0-26): o supervisor aprova noutro posto; o operador não sai da venda.')),
        reasonSelect,
      ];
    }
    const refuse = () => {
      message('info', 'Operação não autorizada. A venda mantém-se como estava.');
      closeModal();
    };
    const footer = [button('Recusar', { kbd: 'Esc', onClick: refuse, cancel: true, fkey: 'modal-cancel', action: 'refuse' })];
    if (modal.variant === 'posto') {
      footer.push(button('Autorizar (simulado)', { variant: 'primary', onClick: () => authorize(modal), action: 'authorize', fkey: 'sup-authorize' }));
    } else if (modal.remote === 'idle') {
      footer.push(button('Enviar pedido (simulado)', { variant: 'primary', fkey: 'sup-send', onClick: () => { if (!modal.reason) { modal.error = 'Indique o motivo.'; } else { modal.remote = 'sent'; modal.error = null; } SMUX.render(); } }));
    } else {
      footer.push(button('Simular aprovação por ' + t.supervisors[0].name, { variant: 'primary', fkey: 'sup-approve', onClick: () => { modal.supervisor = t.supervisors[0].id; authorize(modal); } }));
    }
    return modalFrame(
      'Autorização por segundo actor',
      ['UI-POS-06', modal.context === 'closing' ? 'CA-11.3' : 'CA-17.4', 'SM-RQ-CX-03'],
      [
        alertBox('warn', 'Supervisor simulado', 'Demonstração apenas: sem autenticação operacional nem permissões reais. Mecanismo real pendente (DP-SM0-26, D4, E1.07-E).'),
        h('dl', { class: 'dl' }, h('dt', null, 'Operação'), h('dd', null, modal.operation), h('dt', null, 'Valor'), h('dd', null, modal.value), h('dt', null, 'Pedido por'), h('dd', null, cur().session.operator || '—')),
        tabs,
        modal.error ? alertBox('error', null, modal.error) : null,
        body,
      ],
      footer,
    );
  }

  SMUX.renderModal = function renderModal() {
    const modal = SMUX.state.pos.modal;
    if (!modal) return null;
    if (modal.type === 'search') return searchModal(modal);
    if (modal.type === 'discount') return discountModal(modal);
    if (modal.type === 'doc-discount') return docDiscountModal(modal);
    if (modal.type === 'supervisor') return supervisorModal(modal);
    return null;
  };

  /* ---------- UI-POS-03: pagamento ---------- */

  function plansFor(sale) {
    const sets = tenant().paymentSets;
    const specific = sale.paymentSet && sets[sale.paymentSet] ? sets[sale.paymentSet] : [];
    const generic = [
      { id: 'EXC', ref: 'F-06', title: 'Numerário — valor exacto', subtitle: 'Recebe ' + sale.total + '; troco 0,00', steps: [{ method: 'Numerário', amount: sale.total, remaining: '0,00', change: '0,00', payer: sale.payer }], change: '0,00', drawer: true },
      { id: 'EXK', ref: 'F-06', title: 'Cartão — valor exacto', subtitle: 'TPA manual, referência fictícia', steps: [{ method: 'Cartão', amount: sale.total, remaining: '0,00', change: '0,00', reference: 'TPA-DEMO-0009', payer: sale.payer }], change: '0,00', drawer: false },
    ];
    return specific.concat(sale.label ? [] : generic);
  }

  function finalize(plan) {
    const c = cur();
    const sale = currentSale();
    c.counter += 1;
    const number = 'DEMO-CX01-' + pad(c.counter, 4);
    const doc = {
      number,
      ref: sale.label ? 'F-08 B' : plan.ref,
      lines: clone(sale.lines),
      total: sale.total,
      docDiscount: sale.docDiscount || '',
      policyNote: sale.policyNote || '',
      payments: plan.steps.map((s) => ({ method: s.method, amount: s.amount, reference: s.reference || '', payer: s.payer || '' })),
      change: plan.change,
      buyer: sale.buyer,
      time: clock(),
      operator: c.session.operator,
      terminal: data.terminal,
      company: clone(c.company),
      branch: clone(activeBranch()),
      drawer: plan.drawer,
    };
    c.docs.push(doc);
    SMUX.state.lastDoc = number;
    SMUX.state.drawer = plan.drawer ? 'aberta' : 'fechada';
    if (isF18() && c.cart === 'a2' && c.stock.stage === 2) c.stock.stage = 3;
    const sp = SMUX.state.split;
    if (sp.queue) {
      sp.index += 1;
      if (sp.index >= sp.queue.length) {
        SMUX.state.split = { moved: false, queue: null, index: 0 };
        c.cart = 'vazio';
      }
    } else {
      c.cart = 'vazio';
    }
    SMUX.state.pos.selected = 0;
    SMUX.state.pos.message = null;
    SMUX.state.payment = { planId: null, done: 0, incerta: false, notice: null, buyer: 'cf' };
    navigate('/pos/documento');
  }

  SMUX.screens['pos-pagamento'] = function pagamento() {
    const sale = currentSale();
    const pay = SMUX.state.payment;
    if (!sale.lines.length) {
      return h('div', { class: 'pos-page' }, h('h1', null, 'Pagamento'), emptyState('Nada a pagar', 'O carrinho está vazio.', button('Voltar à venda', { variant: 'primary', onClick: () => navigate('/pos') })));
    }
    const plans = plansFor(sale);
    const plan = plans.find((p) => p.id === pay.planId) || null;
    const steps = plan && plan.steps ? plan.steps : [];
    const doneSteps = steps.slice(0, pay.done);
    const next = steps[pay.done];
    const remaining = pay.done === 0 ? sale.total : doneSteps[doneSteps.length - 1].remaining;
    const complete = plan && steps.length > 0 && pay.done === steps.length && !pay.incerta;

    const choose = (p) => () => {
      if (p.inactive) return;
      if (p.split) {
        goSplit();
        return;
      }
      SMUX.state.payment = { planId: p.id, done: 0, incerta: false, notice: null, buyer: 'cf' };
      SMUX.render();
    };
    const registerStep = (incerta) => () => {
      pay.done += 1;
      pay.incerta = Boolean(incerta);
      pay.notice = incerta ? { tone: 'warn', text: 'Resultado do TPA incerto: a linha fica INCERTA e impede a finalização até confirmar ou cancelar (CA-07.4). Nunca é repetida automaticamente.' } : null;
      SMUX.render();
    };

    const planCards = h(
      'div',
      { class: 'plan-list' },
      plans.map((p) =>
        h(
          'button',
          {
            type: 'button',
            class: 'plan' + (p.id === pay.planId ? ' active' : '') + (p.inactive ? ' inactive' : ''),
            disabled: p.inactive ? true : null,
            'aria-disabled': p.inactive ? 'true' : null,
            'data-plan': p.id,
            onclick: choose(p),
          },
          h('span', { class: 'plan-ref' }, p.ref),
          h('strong', null, p.title),
          h('span', { class: 'plan-sub' }, p.subtitle),
          p.inactive ? badge('Produto final — inactivo', 'off') : null,
        ),
      ),
    );

    const lineRows = doneSteps.map((s, i) => ({
      payer: s.payer || '—',
      method: s.method,
      reference: s.reference || '—',
      amount: amt(s.amount),
      state: pay.incerta && i === doneSteps.length - 1 ? status('INCERTA', 'warn') : status('Registada', 'ok'),
    }));

    return h(
      'div',
      { class: 'pos-main pos-main-pay' },
      h(
        'section',
        { class: 'pos-left' },
        h('div', { class: 'section-head' }, h('h1', null, 'Pagamento' + (sale.label ? ' — ' + sale.label : '')), h('div', { class: 'refs' }, ['UI-POS-03', 'F-06', 'F-07', 'F-08'].map((r) => h('span', { class: 'ref' }, r)))),
        h('p', { class: 'muted' }, 'Escolha um plano de pagamento do cenário. Montante livre indisponível: o protótipo não calcula troco nem valores em falta.'),
        planCards,
        plan && steps.length
          ? h(
              'section',
              { class: 'card' },
              h('h2', null, 'Linhas de pagamento'),
              lineRows.length
                ? table(
                    [
                      { key: 'payer', label: 'Pagador (etiqueta não fiscal)' },
                      { key: 'method', label: 'Modalidade' },
                      { key: 'reference', label: 'Referência' },
                      { key: 'amount', label: 'Montante', num: true },
                      { key: 'state', label: 'Estado' },
                    ],
                    lineRows,
                    { label: 'Linhas de pagamento' },
                  )
                : emptyState('Sem linhas de pagamento', 'Registe a primeira linha do plano.'),
              pay.notice ? alertBox(pay.notice.tone, null, pay.notice.text) : null,
              h(
                'div',
                { class: 'card-actions' },
                next && !pay.incerta ? button('Registar: ' + (next.payer ? next.payer + ' · ' : '') + next.method + ' ' + amt(next.amount) + (next.reference ? ' · ' + next.reference : ''), { variant: 'primary', size: 'lg', onClick: registerStep(false), action: 'register-step' }) : null,
                next && !pay.incerta && next.method === 'Cartão' ? button('Registar cartão com resultado incerto', { onClick: registerStep(true), action: 'register-incerta' }) : null,
                next && !pay.incerta && next.method === 'Cartão' && plan.cardOverAttempt
                  ? button('Tentar cartão de ' + amt(plan.cardOverAttempt.amount), {
                      variant: 'ghost',
                      action: 'card-over',
                      onClick: () => {
                        pay.notice = { tone: 'error', text: 'Recusado: o cartão não pode exceder o valor em falta (' + amt(plan.cardOverAttempt.remainingAt) + '). O excesso só é aceite em numerário (CA-07.3).' };
                        SMUX.render();
                      },
                    })
                  : null,
                pay.incerta ? button('Confirmar resultado aprovado', { variant: 'primary', onClick: () => { pay.incerta = false; pay.notice = { tone: 'success', text: 'Resultado do TPA confirmado manualmente.' }; SMUX.render(); } }) : null,
                pay.incerta ? button('Cancelar linha incerta', { onClick: () => { pay.done -= 1; pay.incerta = false; pay.notice = { tone: 'info', text: 'Linha incerta cancelada.' }; SMUX.render(); } }) : null,
                pay.done > 0 && !pay.incerta ? button('Remover última linha', { variant: 'ghost', onClick: () => { pay.done -= 1; pay.notice = null; SMUX.render(); } }) : null,
                plan.multiPayer
                  ? button('Pagador 2 pede factura com o seu NIF', {
                      variant: 'ghost',
                      action: 'payer-nif',
                      onClick: () => {
                        pay.notice = { tone: 'info', text: 'Um documento tem um só adquirente. Para facturas separadas com NIF próprio é preciso dividir por artigos (variante B, CA-08A.2).' };
                        SMUX.render();
                      },
                    })
                  : null,
              ),
            )
          : null,
      ),
      h(
        'aside',
        { class: 'pos-right' },
        h(
          'section',
          { class: 'totals', 'aria-label': 'Resumo do pagamento' },
          h('div', { class: 't-row' }, h('span', null, 'Adquirente'), h('span', null, sale.buyer)),
          h('div', { class: 't-row' }, h('span', null, 'Total'), h('span', null, kz(sale.total))),
          h('div', { class: 't-total' }, h('span', null, 'Em falta'), h('span', { class: 't-total-value', 'data-remaining': remaining }, kz(remaining))),
          h('div', { class: 't-row t-change' }, h('span', null, 'Troco'), h('span', { 'data-change': complete ? plan.change : '' }, complete ? kz(plan.change) : '—')),
          h('div', { class: 't-foot' }, illustrative(), h('span', null, 'Um documento, um adquirente')),
        ),
        h(
          'section',
          { class: 'pos-actions pos-actions-2' },
          button('Voltar à venda', { kbd: 'Esc', size: 'lg', onClick: () => navigate(sale.label ? '/pos/dividir' : '/pos') }),
          button('Confirmar e emitir', { kbd: 'F10', variant: 'accent', size: 'xl', extraClass: 'pay-btn', disabled: !complete, onClick: () => finalize(plan), action: 'confirm-payment', keys: 'F10' }),
        ),
        h('p', { class: 'field-hint' }, 'Emite um documento demonstrativo sem valor fiscal, só em memória. Nenhuma transacção comercial é executada.'),
      ),
    );
  };

  SMUX.confirmPaymentShortcut = function confirmPaymentShortcut() {
    const sale = currentSale();
    const plan = plansFor(sale).find((p) => p.id === SMUX.state.payment.planId);
    if (plan && plan.steps && SMUX.state.payment.done === plan.steps.length && !SMUX.state.payment.incerta) finalize(plan);
  };

  /* ---------- UI-POS-10: divisão de conta ---------- */

  SMUX.screens['pos-dividir'] = function dividir() {
    const t = tenant();
    const sp = SMUX.state.split;
    const def = t.split;
    if (!def || (!sp.queue && !def.from.includes(cur().cart))) {
      return h('div', { class: 'pos-page' }, h('h1', null, 'Dividir conta'), emptyState('Nada para dividir', 'A divisão por artigos do F-08 parte da venda com 2 águas e banana.', button('Voltar à venda', { variant: 'primary', onClick: () => navigate('/pos') })));
    }
    const tab = sp.tab || 'artigos';
    const tabs = h(
      'div',
      { class: 'tabs', role: 'tablist' },
      h('button', { type: 'button', role: 'tab', class: 'tab' + (tab === 'artigos' ? ' active' : ''), 'aria-selected': tab === 'artigos' ? 'true' : 'false', onclick: () => { sp.tab = 'artigos'; SMUX.render(); } }, 'Por artigos (D1)'),
      h('button', { type: 'button', role: 'tab', class: 'tab tab-future' + (tab === 'valores' ? ' active' : ''), 'aria-selected': tab === 'valores' ? 'true' : 'false', 'data-tab': 'valores', onclick: () => { sp.tab = 'valores'; SMUX.render(); } }, 'Por valores — produto final'),
    );
    let content;
    if (tab === 'valores') {
      content = h(
        'section',
        { class: 'card card-future', 'data-future': 'true' },
        h('div', { class: 'future-head' }, badge('Produto final — inactivo', 'off'), h('h2', null, 'Divisão por valores (mecanismo 4)')),
        h('p', null, 'Desenhada, mas não activa nesta demonstração. Só será activada com fonte fiscal confirmada (PI-12) e decisão do responsável (SM-RQ-PAG-09).'),
        h(
          'div',
          { class: 'future-preview', 'aria-hidden': 'true' },
          h('div', { class: 'future-part' }, h('span', null, 'Parte 1'), h('span', null, 'adquirente · montante')),
          h('div', { class: 'future-part' }, h('span', null, 'Parte 2'), h('span', null, 'adquirente · montante')),
          h('div', { class: 'future-part' }, h('span', null, 'Soma exacta'), h('span', null, 'um documento por parte')),
        ),
        h('ul', { class: 'list' }, h('li', null, 'Requisitos mínimos: soma exacta, um documento por parte, stock baixado uma vez, todas as partes ou nenhuma.'), h('li', null, 'Na D1, «dividir por valores» é resolvido com a variante A: um documento e cada pagador paga a sua parte.')),
        h('div', { class: 'card-actions' }, button('Usar variante A (vários pagadores)', { variant: 'primary', onClick: () => { SMUX.state.payment = { planId: 'F08A', done: 0, incerta: false, notice: null, buyer: 'cf' }; navigate('/pos/pagamento'); } }), button('Dividir por valores', { disabled: true, title: 'Inactivo: produto final (SM-RQ-PAG-09)' })),
      );
    } else if (!sp.moved) {
      const cs = cartState();
      content = h(
        'div',
        { class: 'grid grid-2' },
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Venda original — ' + kz(def.originalTotal)),
          h(
            'ul',
            { class: 'split-lines' },
            cs.lines.map((l) =>
              h(
                'li',
                null,
                h('span', null, h('strong', null, l.desc), h('span', { class: 'cart-sub' }, ' ' + amt(l.qty) + ' ' + (l.unit === 'KG' ? 'kg' : 'UN'))),
                h('span', { class: 'num' }, amt(l.amount)),
                button('Mover para a venda 2 →', {
                  size: 'sm',
                  action: 'move-' + l.id,
                  onClick: () => {
                    if (l.id === def.movable) {
                      sp.moved = true;
                      sp.notice = null;
                    } else {
                      sp.notice = 'No cenário F-08 B move-se a banana para a venda nova.';
                    }
                    SMUX.render();
                  },
                }),
              ),
            ),
          ),
          sp.notice ? alertBox('info', null, sp.notice) : null,
        ),
        h('section', { class: 'card' }, h('h2', null, 'Venda 2'), emptyState('Sem linhas', 'Mova os artigos que o segundo pagador vai levar. Cada venda terá o seu documento e o seu adquirente.')),
      );
    } else {
      const saleCard = (s) =>
        h(
          'section',
          { class: 'card' },
          h('h2', null, s.label + ' — ' + kz(s.total)),
          h('dl', { class: 'dl' }, h('dt', null, 'Pagador'), h('dd', null, s.payer), h('dt', null, 'Adquirente'), h('dd', null, s.buyer)),
          h('ul', { class: 'split-lines' }, s.lines.map((l) => h('li', null, h('span', null, l.desc), h('span', { class: 'num' }, amt(l.amount))))),
        );
      content = h(
        'div',
        { class: 'stack' },
        h('div', { class: 'grid grid-2' }, saleCard(def.sale1), saleCard(def.sale2)),
        alertBox('success', 'Linhas conservadas', 'Soma das vendas: 700,00 + 890,40 = 1 590,40, igual ao total original; nenhuma linha duplicada nem perdida (CA-08B.1, CA-08B.2). Valores pré-calculados.'),
        h(
          'div',
          { class: 'card-actions' },
          button('Desfazer', { onClick: () => { sp.moved = false; SMUX.render(); } }),
          button('Confirmar divisão e pagar a venda 1', {
            variant: 'accent',
            size: 'lg',
            action: 'confirm-split',
            onClick: () => {
              SMUX.state.split = { moved: true, queue: ['sale1', 'sale2'], index: 0, tab: 'artigos' };
              SMUX.state.payment = { planId: null, done: 0, incerta: false, notice: null, buyer: 'cf' };
              navigate('/pos/pagamento');
            },
          }),
        ),
      );
    }
    return h(
      'div',
      { class: 'pos-page' },
      h('div', { class: 'section-head' }, h('h1', null, 'Dividir conta'), h('div', { class: 'refs' }, ['UI-POS-10', 'F-08 B', 'SM-RQ-PAG-04', 'SM-RQ-PAG-09 (PF)'].map((r) => h('span', { class: 'ref' }, r)))),
      sp.queue ? alertBox('info', 'Divisão confirmada', 'A pagar: ' + tenant().split[sp.queue[sp.index]].label + '.') : null,
      tabs,
      content,
      h('div', { class: 'card-actions' }, button('Voltar à venda', { kbd: 'Esc', onClick: () => navigate('/pos') })),
    );
  };

  /* ---------- UI-POS-07: documento demonstrativo ---------- */

  SMUX.documentReceipt = function documentReceipt(d, reprint) {
    return receipt({
      company: d.company,
      branch: d.branch,
      terminal: d.terminal,
      title: 'VENDA DEMONSTRATIVA',
      number: d.number,
      series: 'DEMO (demonstração)',
      time: d.time,
      operator: d.operator,
      buyer: d.buyer,
      lines: d.lines,
      docDiscount: d.docDiscount,
      total: d.total,
      payments: d.payments,
      change: d.change,
      reprint,
      footer: 'Valores ilustrativos pré-calculados. Sem certificação, sem QR, sem hash, sem série fiscal.' + (d.policyNote ? ' ' + d.policyNote : ''),
    });
  };

  SMUX.screens['pos-documento'] = function documento() {
    const c = cur();
    const d = c.docs.find((x) => x.number === SMUX.state.lastDoc);
    if (!d) {
      return h('div', { class: 'pos-page' }, h('h1', null, 'Documento demonstrativo'), emptyState('Sem documento para mostrar', 'Conclua uma venda para ver o documento demonstrativo.', button('Voltar à venda', { variant: 'primary', onClick: () => navigate('/pos') })));
    }
    const sp = SMUX.state.split;
    const pending = sp.queue ? tenant().split[sp.queue[sp.index]] : null;
    const notice = SMUX.state.printNotice;
    return h(
      'div',
      { class: 'pos-main pos-main-doc' },
      h('section', { class: 'pos-left doc-stage' }, SMUX.documentReceipt(d, Boolean(SMUX.state.reprint))),
      h(
        'aside',
        { class: 'pos-right' },
        h('div', { class: 'section-head' }, h('h1', null, 'Documento ' + d.number), h('div', { class: 'refs' }, ['UI-POS-07', 'F-06', 'SM-RQ-FIS-02', 'SM-RQ-FIS-04'].map((r) => h('span', { class: 'ref' }, r)))),
        alertBox('success', 'Venda simulada concluída', 'Documento demonstrativo guardado só na memória da página.'),
        d.drawer ? alertBox('info', 'Gaveta aberta (simulada)', 'Abre porque houve numerário (CA-06.5).') : alertBox('info', 'Gaveta não abre', 'Pagamento sem numerário (CA-06.5).'),
        notice ? alertBox(notice.tone, null, notice.text) : null,
        h(
          'div',
          { class: 'pos-actions pos-actions-2' },
          button('Imprimir (simulado)', {
            size: 'lg',
            action: 'print',
            onClick: () => {
              SMUX.state.reprint = false;
              SMUX.state.printNotice = SMUX.state.printerFail
                ? { tone: 'error', text: 'Falha da impressora simulada. O documento continua emitido e pode ser reimpresso como 2.ª via (CA-06.4).' }
                : { tone: 'success', text: 'Enviado à impressora térmica simulada.' };
              SMUX.render();
            },
          }),
          button('Reimprimir 2.ª via', {
            size: 'lg',
            action: 'reprint',
            onClick: () => {
              SMUX.state.reprint = true;
              SMUX.state.printNotice = { tone: 'info', text: 'Pré-visualização da 2.ª via com os dados do momento da emissão.' };
              SMUX.render();
            },
          }),
          pending
            ? button('Pagar ' + pending.label.toLowerCase(), { kbd: 'F10', variant: 'accent', size: 'xl', extraClass: 'pay-btn', action: 'next-split', onClick: () => { SMUX.state.printNotice = null; SMUX.state.reprint = false; navigate('/pos/pagamento'); } })
            : button('Nova venda', { kbd: 'F10', variant: 'accent', size: 'xl', extraClass: 'pay-btn', action: 'new-sale', onClick: () => { SMUX.state.printNotice = null; SMUX.state.reprint = false; navigate('/pos'); } }),
        ),
      ),
    );
  };

  /* ---------- UI-POS-08 e UI-REL-01: fecho de caixa ---------- */

  function closingReport(ref, report) {
    const count = ref.counts[report.count];
    const rows = [
      ['Fundo inicial', amt(ref.float)],
      ...ref.cashReceived.map((r) => ['Numerário ' + r.ref, amt(r.amount)]),
      ['Troco entregue', amt(ref.change)],
      ['Reembolsos (F-10)', amt(ref.refunds)],
      ['Sangrias / reforços', amt(ref.withdrawals) + ' / ' + amt(ref.reinforcements)],
      ['Esperado em numerário', amt(ref.expectedCash), 'r-strong'],
      ['Contado em numerário', amt(count.counted)],
      ['Divergência', count.divergenceLabel, count.overLimit ? 'r-strong' : null],
      ...ref.card.map((r) => ['Cartão ' + r.ref + ' ' + r.reference, amt(r.amount)]),
      ['Total cartão (TPA manual)', amt(ref.cardTotal), 'r-strong'],
      ['Documentos', ref.documents],
      ['Total de vendas', amt(ref.salesTotal)],
      ['Anulações', ref.voids],
      ['Devoluções', amt(ref.returns)],
      ['Descontos', amt(ref.discounts)],
      ['Vendas suspensas pendentes', ref.suspended],
    ];
    if (report.authorizedBy) rows.push(['Divergência autorizada por', report.authorizedBy], ['Motivo', report.reason]);
    const c = cur();
    return receipt({ company: c.company, branch: activeBranch(), terminal: data.terminal, title: 'RELATÓRIO DE FECHO (DEMONSTRATIVO)', operator: report.operator, time: report.time, rows, footer: 'Conjunto de referência F-11 (F-06, F-07, F-08 A, F-09, F-10). Valores ilustrativos; emitido de novo dá os mesmos valores (CA-11.5).' });
  }

  SMUX.screens.fecho = function fecho() {
    const t = tenant();
    const c = cur();
    const ref = t.closing;
    const cl = SMUX.state.closing;
    const head = h('div', { class: 'section-head' }, h('h1', null, 'Fecho de caixa'), h('div', { class: 'refs' }, ['UI-POS-08', 'UI-REL-01', 'F-11', 'SM-RQ-CX-02', 'SM-RQ-CX-05'].map((r) => h('span', { class: 'ref' }, r))));
    if (!ref) {
      return h('div', { class: 'pos-page' }, head, emptyState('Sem conjunto de referência', 'Esta empresa fictícia não tem cenário de fecho de caixa.', button('Voltar ao painel', { variant: 'primary', onClick: () => navigate('/painel') })));
    }
    if (c.session.status === 'fechada') {
      if (c.session.closedReport) {
        return h(
          'div',
          { class: 'pos-page' },
          head,
          h(
            'div',
            { class: 'doc-view' },
            closingReport(ref, c.session.closedReport),
            h(
              'div',
              { class: 'stack' },
              alertBox('success', 'Sessão fechada', 'Uma sessão fechada não é reaberta; correcções posteriores são ajustes auditados (CA-11.4).'),
              SMUX.state.closingReprint ? alertBox('info', 'Relatório emitido de novo', 'Os valores são os mesmos (CA-11.5).') : null,
              h('div', { class: 'card-actions' }, button('Emitir relatório de novo', { onClick: () => { SMUX.state.closingReprint = true; SMUX.render(); }, action: 'reprint-report' }), button('Abrir nova sessão', { variant: 'primary', onClick: () => navigate('/pos') })),
            ),
          ),
        );
      }
      return h('div', { class: 'pos-page' }, head, emptyState('Nenhuma sessão de caixa aberta', 'Abra o caixa (F-05) para poder fechá-lo.', button('Abrir caixa', { variant: 'primary', onClick: () => navigate('/pos'), action: 'go-open' })));
    }
    const summary = table(
      [
        { key: 'k', label: 'Modalidade / movimento' },
        { key: 'v', label: 'Montante', num: true },
      ],
      [
        { k: 'Fundo inicial', v: amt(ref.float) },
        { k: 'Numerário recebido (F-06, F-07, F-08 A, F-09)', v: amt(ref.cashReceivedTotal) },
        { k: 'Troco entregue', v: amt(ref.change) },
        { k: 'Reembolsos (F-10)', v: amt(ref.refunds) },
        { k: 'Sangrias / reforços', v: amt(ref.withdrawals) + ' / ' + amt(ref.reinforcements) },
        { k: h('strong', null, 'Esperado em numerário'), v: h('strong', null, kz(ref.expectedCash)), _class: 'row-total' },
        { k: 'Cartão (TPA manual)', v: kz(ref.cardTotal) },
      ],
      { label: 'Esperado por modalidade' },
    );
    if (cl.stage === 'idle' || c.session.status === 'aberta') {
      return h(
        'div',
        { class: 'pos-page' },
        head,
        alertBox('info', 'Conjunto de referência', 'O fecho usa os valores pré-calculados do F-11 (F-06, F-07, F-08 A, F-09 e F-10). Não soma as vendas feitas nesta sessão da página.'),
        h('div', { class: 'grid grid-2' }, h('section', { class: 'card' }, h('h2', null, 'Esperado ', illustrative()), summary), h('section', { class: 'card' }, h('h2', null, 'Antes de fechar'), h('ul', { class: 'list' }, h('li', null, 'Vendas suspensas pendentes: 0 (suspensão é D2).'), h('li', null, 'Ao iniciar o fecho, o POS bloqueia novas vendas.'), h('li', null, 'Divergência acima de ' + amt(ref.divergenceLimit) + ' Kz (limite ilustrativo) exige supervisor e motivo.')))),
        h('div', { class: 'card-actions' }, button('Voltar ao POS', { onClick: () => navigate('/pos') }), button('Iniciar fecho', { variant: 'accent', size: 'lg', action: 'start-closing', onClick: () => { c.session.status = 'em-fecho'; cl.stage = 'contagem'; cl.count = null; cl.authorizedBy = null; cl.reason = ''; SMUX.render(); } })),
      );
    }
    const count = cl.count ? ref.counts[cl.count] : null;
    const canConfirm = count && (!count.overLimit || cl.authorizedBy);
    return h(
      'div',
      { class: 'pos-page' },
      head,
      alertBox('warn', 'Caixa em fecho', 'Novas vendas bloqueadas.'),
      h(
        'div',
        { class: 'grid grid-2' },
        h('section', { class: 'card' }, h('h2', null, 'Esperado ', illustrative()), summary),
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Contagem do operador'),
          h('p', { class: 'field-hint' }, 'Escolha uma contagem pré-definida. O protótipo não soma notas nem calcula a divergência.'),
          h('div', { class: 'option-list' }, Object.entries(ref.counts).map(([key, ct]) => h('button', { type: 'button', class: 'option' + (cl.count === key ? ' active' : ''), 'data-count': key, onclick: () => { cl.count = key; cl.authorizedBy = null; cl.reason = ''; SMUX.render(); } }, h('strong', null, ct.label), h('span', null, 'Numerário ' + amt(ct.counted) + ' · Cartão ' + amt(ct.cardCounted))))),
          count
            ? h(
                'div',
                { class: 'stack' },
                table(
                  [
                    { key: 'k', label: '' },
                    { key: 'v', label: 'Montante', num: true },
                  ],
                  [
                    { k: 'Esperado em numerário', v: amt(ref.expectedCash) },
                    { k: 'Contado', v: amt(count.counted) },
                    { k: h('strong', null, 'Divergência'), v: h('strong', { 'data-divergence': count.divergence }, count.divergenceLabel), _class: count.overLimit ? 'row-warn' : 'row-total' },
                  ],
                  { label: 'Divergência' },
                ),
                count.overLimit && !cl.authorizedBy ? alertBox('warn', 'Acima do limite ilustrativo de ' + amt(ref.divergenceLimit) + ' Kz', 'É preciso supervisor e motivo (CA-11.3).') : null,
                cl.authorizedBy ? alertBox('success', 'Divergência autorizada', cl.authorizedBy + ' — ' + cl.reason + ' (supervisor simulado).') : null,
                count.overLimit && !cl.authorizedBy
                  ? button('Pedir supervisor', {
                      variant: 'primary',
                      action: 'closing-supervisor',
                      onClick: () => openModal({ type: 'supervisor', context: 'closing', operation: 'Fecho de caixa com ' + count.divergenceLabel.toLowerCase(), value: count.divergence + ' Kz', variant: 'posto', supervisor: tenant().supervisors[0].id, reason: '', remote: 'idle', error: null }),
                    })
                  : null,
              )
            : null,
        ),
      ),
      h(
        'div',
        { class: 'card-actions' },
        button('Confirmar fecho', {
          variant: 'accent',
          size: 'lg',
          disabled: !canConfirm,
          action: 'confirm-closing',
          onClick: () => {
            c.session = { status: 'fechada', operator: null, openedAt: null, closedReport: { count: cl.count, authorizedBy: cl.authorizedBy, reason: cl.reason, operator: c.session.operator, time: clock() } };
            SMUX.state.closing = { stage: 'idle', count: null, reason: '', authorizedBy: null, error: null };
            SMUX.state.closingReprint = false;
            SMUX.render();
          },
        }),
      ),
    );
  };

  SMUX.posHeader = posHeader;
  SMUX.pos = { processScan, readScale, openSearch, openDiscount, openDocDiscount, goPay, goSplit, moveSelection, closeModal, cancelModal, currentSale, finalize, plansFor };
})();
