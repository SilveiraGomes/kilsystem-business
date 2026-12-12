/* global window */
/*
 * SM-UX — cenários navegáveis (SM-0-flows) e pré-definições de estado.
 *
 * Cada cenário repõe o estado em memória e abre a tela de partida. As pré-definições
 * «ev-*» servem para a evidência visual (scripts/capture-evidence.mjs) e podem ser abertas
 * com #/<rota>?preset=<id>.
 */
(function () {
  'use strict';
  const SMUX = window.SMUX;
  const { h, navigate } = SMUX;
  const { badge, button, pageHeader, alertBox } = SMUX.ui;

  function fresh(tenantId) {
    SMUX.resetState();
    if (tenantId) SMUX.state.tenantId = tenantId;
  }

  function openSession() {
    const c = SMUX.cur();
    c.session = { status: 'aberta', operator: SMUX.tenant().operators[0].name, openedAt: '08:00', closedReport: null };
  }

  function withCart(cart) {
    openSession();
    SMUX.cur().cart = cart;
  }

  const scenarios = [
    {
      id: 'F-01', title: 'Empresa cliente e identidade', screens: ['UI-ADM-01', 'UI-ADM-02'], actor: 'Gestor Demo C (fictício)',
      covers: 'CA-01.1, CA-01.2, CA-01.3 (CA-01.4 a 01.6 descritos, não simulados)',
      steps: ['Altere o nome comercial ou a morada: o cabeçalho, o POS e os documentos reflectem a mudança.', 'Carregue um logotipo PNG ou JPEG; experimente um SVG para ver a recusa.', 'Mude para LOJA-02 (sem telefone próprio): o documento passa a mostrar o telefone da empresa.'],
      start: () => { fresh(); return '/empresa'; },
    },
    {
      id: 'F-02', title: 'Produto por unidade', screens: ['UI-CAT-01', 'UI-CAT-02'], actor: 'Gestor Demo C (fictício)',
      covers: 'Ficha, código, categoria, preço ilustrativo; CA-02.1 a 02.5 descritos',
      steps: ['Pesquise «água» na lista de produtos.', 'Abra a ficha «Água mineral 1,5 L (demo)».', 'Veja o produto inactivo e o não vendável na lista (filtro Estado).'],
      start: () => { fresh(); return '/produtos/DEMO-AGUA-15'; },
    },
    {
      id: 'F-03', title: 'Produto vendido por peso', screens: ['UI-CAT-02', 'UI-ADM-04'], actor: 'Gestor Demo C (fictício)',
      covers: 'Unidade KG, regra R-DEMO-01, código de etiqueta 00042, tara 0',
      steps: ['Abra a ficha «Banana (demo)».', 'Siga para o simulador de balança.'],
      start: () => { fresh(); return '/produtos/DEMO-BANANA'; },
    },
    {
      id: 'F-04', title: 'Leitura de etiqueta de balança', screens: ['UI-POS-02', 'UI-POS-11'], actor: 'Operador Demo A',
      covers: 'CA-04.1, 04.2, 04.3, 04.4, 04.6',
      steps: ['Com a balança estável, emita a etiqueta da banana (0,742 kg).', 'Envie-a ao POS: aparece «Banana (demo) 0,742 kg × 1 200,00 Kz/kg = 890,40 Kz».', 'Emita uma etiqueta com controlo inválido e veja a recusa.', 'Ponha a balança instável e use «Ler balança» (F3) no POS.'],
      start: () => { fresh(); openSession(); return '/balancas'; },
    },
    {
      id: 'F-05', title: 'Abertura de caixa', screens: ['UI-POS-00', 'UI-POS-01'], actor: 'Operador Demo A',
      covers: 'CA-05.1, 05.2, 05.3 (variantes de erro), 05.5 descrito',
      steps: ['Escolha «Operador Demo A» e entre (autenticação simulada).', 'Confira o fundo de 10 000,00 por denominações e confirme.', 'Variantes: «Operador Demo D» (concessão noutro estabelecimento) e «posto já com sessão aberta».'],
      start: () => { fresh(); return '/pos'; },
    },
    {
      id: 'F-06', title: 'Venda com pagamento único', screens: ['UI-POS-02', 'UI-POS-03', 'UI-POS-07'], actor: 'Operador Demo A',
      covers: 'CA-06.1 (forma), 06.4, 06.5, 06.7',
      steps: ['Leia DEMO-EAN-0001 duas vezes: a linha funde-se em quantidade 2 (700,00).', 'Pagar (F10) → «Numerário com troco»: 1 000,00, troco 300,00.', 'Confirme: a gaveta abre e o documento demonstrativo aparece.', 'Simule a falha da impressora em «Balanças» e reimprima como 2.ª via.'],
      start: () => { fresh(); openSession(); return '/pos'; },
    },
    {
      id: 'F-07', title: 'Pagamento misto (um pagador)', screens: ['UI-POS-02', 'UI-POS-03'], actor: 'Operador Demo A',
      covers: 'CA-07.1, 07.2, 07.3, 07.4',
      steps: ['Leia 2 águas e a etiqueta da banana: total 1 590,40.', 'Pagar → «Pagamento misto»: numerário 1 000,00 (falta 590,40), cartão 590,40 TPA-DEMO-0001.', 'Experimente «Tentar cartão de 1 000,00» e o resultado incerto do TPA.'],
      start: () => { fresh(); openSession(); return '/pos'; },
    },
    {
      id: 'F-08', title: 'Conta dividida entre dois pagadores', screens: ['UI-POS-03', 'UI-POS-10'], actor: 'Operador Demo A',
      covers: 'Variante A (CA-08A.1, 08A.2), variante B (CA-08B.1, 08B.2), mecanismo 4 inactivo',
      steps: ['Variante A: plano «Vários pagadores — um documento» (800,00 + 790,40).', 'Variante B: «Dividir por artigos»; mova a banana; pague a venda 1 (700,00) e a venda 2 (890,40, NIF DEMO-NIF-0002).', 'Separador «Por valores»: produto final, visível mas inactivo.'],
      start: () => { fresh(); withCart('a2b'); return '/pos/pagamento'; },
    },
    {
      id: 'F-11', title: 'Fecho de caixa e relatório', screens: ['UI-POS-08', 'UI-REL-01'], actor: 'Operador Demo A; Supervisor Demo B',
      covers: 'CA-11.1 (valores do exemplo), 11.2, 11.3, 11.4, 11.5',
      steps: ['Inicie o fecho: o POS bloqueia novas vendas.', 'Escolha «Contagem com falta de 50,00»: acima do limite ilustrativo pede supervisor e motivo.', 'Confirme e veja o relatório; emita-o de novo.'],
      start: () => { fresh(); openSession(); return '/fecho'; },
    },
    {
      id: 'F-16', title: 'Isolamento entre empresas', screens: ['todas'], actor: 'Sessões simuladas de duas empresas fictícias',
      covers: 'CA-16.1, CA-16.2 (forma visual)',
      steps: ['Abra a sessão simulada de «Comércio Teste Demo, Lda.»: cabeçalho, produtos, stock e documentos mudam todos.', 'O mesmo SKU DEMO-AGUA-15 tem descrição e preço próprios.', 'Em «Documentos», pesquise DEMO-CX01-0001 emitido na outra empresa: «não encontrado».'],
      note: 'Na operação, a empresa vem do contexto autenticado e validado; nunca de uma escolha do cliente (AGENTS.md, UX-07). Aqui a troca é só uma simulação de outra sessão.',
      start: () => {
        fresh();
        withCart('a2');
        SMUX.pos.finalize(SMUX.tenant().paymentSets.T700[0]);
        SMUX.state.tenantId = 'B';
        SMUX.state.docSearch = 'DEMO-CX01-0001';
        return '/painel';
      },
    },
    {
      id: 'F-17', title: 'Descontos de linha e de documento', screens: ['UI-POS-02', 'UI-POS-06'], actor: 'Operador Demo A; Supervisor Demo B (simulado)',
      covers: 'CA-17.1 (ordem), 17.2, 17.3, 17.4, 17.6, 17.7',
      steps: ['Seleccione a água → Desconto de linha (F4) → 5 %: 665,00.', 'Seleccione a banana → 10 %: acima do limite, pede o supervisor simulado; tente autorizar como Operador Demo A.', 'Desconto de documento (F6) 50,00 → água 642,32, banana 774,04, total 1 416,36.'],
      start: () => { fresh(); withCart('a2b'); return '/pos'; },
    },
    {
      id: 'F-18', title: 'Saldo inicial e venda sem stock', screens: ['UI-STK-09', 'UI-STK-02', 'UI-POS-02'], actor: 'Gestor Demo C; Supervisor Demo B; Operador Demo A',
      covers: 'CA-18.1, 18.2, 18.3, 18.4',
      steps: ['Registe o saldo inicial de 48 UN de água; tente aprovar como quem registou.', 'Aprove como Supervisor Demo B; tente um segundo saldo inicial.', 'No POS, leia a etiqueta da banana: recusada sem saldo. Venda 2 águas (numerário 1 000,00) e volte ao stock: saldo 46.'],
      start: () => {
        fresh();
        openSession();
        SMUX.cur().stock.mode = 'f18';
        return '/stock';
      },
    },
  ];

  SMUX.scenarios = scenarios;

  function startScenario(sc) {
    const target = sc.start();
    SMUX.state.scenario = sc.id;
    // No POS o guia começa recolhido, para o total e o «Pagar» ficarem à vista (UXM-03);
    // na retaguarda, onde a página rola, começa aberto.
    SMUX.state.scenarioGuideOpen = !SMUX.isPosMode(SMUX.parseHash('#' + target).parts);
    navigate(target);
  }

  /* Pré-definições para evidência visual e ligações directas. */
  const presets = {
    'ev-painel': () => { fresh(); openSession(); return '/painel'; },
    'ev-empresa': () => { fresh(); return '/empresa'; },
    'ev-empresa-loja02': () => { fresh(); SMUX.cur().activeBranch = 'LOJA-02'; return '/empresa'; },
    'ev-produtos': () => { fresh(); return '/produtos'; },
    'ev-produtos-vazio': () => { fresh(); SMUX.state.products.q = 'zzz'; return '/produtos'; },
    'ev-produto-agua': () => { fresh(); return '/produtos/DEMO-AGUA-15'; },
    'ev-produto-banana': () => { fresh(); return '/produtos/DEMO-BANANA'; },
    'ev-balanca': () => { fresh(); SMUX.state.scale.label = 'ETQ-DEMO-00042-00742-K'; SMUX.state.scale.notice = { tone: 'success', text: 'Etiqueta fictícia emitida.' }; return '/balancas'; },
    'ev-balanca-instavel': () => { fresh(); SMUX.state.scale.status = 'instavel'; return '/balancas'; },
    'ev-pos-login': () => { fresh(); return '/pos'; },
    'ev-pos-login-erro': () => { fresh(); SMUX.state.login.operator = 'op-d'; SMUX.state.login.error = 'Abertura recusada: sem permissão para abrir caixa em LOJA-01. Uma concessão noutro estabelecimento não vale (CA-05.3, D-153).'; return '/pos'; },
    'ev-pos-fundo': () => { fresh(); SMUX.state.login.step = 'fundo'; return '/pos'; },
    'ev-pos-vazio': () => { fresh(); openSession(); return '/pos'; },
    'ev-pos-carrinho': () => { fresh(); openSession(); SMUX.pos.processScan('DEMO-EAN-0001'); SMUX.pos.processScan('DEMO-EAN-0001'); SMUX.pos.processScan('ETQ-DEMO-00042-00742-K'); return '/pos'; },
    'ev-pos-erro': () => { fresh(); withCart('a2'); SMUX.pos.processScan('ETQ-DEMO-00042-00742-X'); return '/pos'; },
    'ev-pos-f18': () => { fresh(); openSession(); SMUX.cur().stock.mode = 'f18'; SMUX.cur().stock.stage = 2; SMUX.state.scenario = 'F-18'; SMUX.pos.processScan('ETQ-DEMO-00042-00742-K'); return '/pos'; },
    'ev-pesquisa': () => { fresh(); openSession(); SMUX.state.pos.modal = { type: 'search', q: 'a' }; return '/pos'; },
    'ev-supervisor': () => {
      fresh();
      withCart('d1');
      SMUX.state.pos.selected = 1;
      SMUX.state.pos.modal = { type: 'supervisor', context: 'discount', action: 'desconto:banana:10', operation: 'Desconto de linha 10 % — Banana (demo)', value: '89,04 Kz (linha passa a 801,36 Kz)', variant: 'posto', supervisor: 'sup-b', reason: 'Perecível em fim de dia', remote: 'idle', error: null };
      SMUX.state.scenario = 'F-17';
      return '/pos';
    },
    'ev-supervisor-remoto': () => {
      fresh();
      withCart('d1');
      SMUX.state.pos.modal = { type: 'supervisor', context: 'discount', action: 'desconto:banana:10', operation: 'Desconto de linha 10 % — Banana (demo)', value: '89,04 Kz (linha passa a 801,36 Kz)', variant: 'remoto', supervisor: 'sup-b', reason: 'Perecível em fim de dia', remote: 'sent', error: null };
      return '/pos';
    },
    'ev-desconto-final': () => { fresh(); withCart('d3'); SMUX.state.scenario = 'F-17'; return '/pos'; },
    'ev-pagamento-misto': () => { fresh(); withCart('a2b'); SMUX.state.payment = { planId: 'F07', done: 2, incerta: false, notice: null, buyer: 'cf' }; return '/pos/pagamento'; },
    'ev-pagamento-parcial': () => { fresh(); withCart('a2b'); SMUX.state.payment = { planId: 'F07', done: 1, incerta: false, notice: null, buyer: 'cf' }; return '/pos/pagamento'; },
    'ev-pagamento-incerto': () => {
      fresh();
      withCart('a2b');
      SMUX.state.payment = { planId: 'F07', done: 2, incerta: true, notice: { tone: 'warn', text: 'Resultado do TPA incerto: a linha fica INCERTA e impede a finalização até confirmar ou cancelar (CA-07.4). Nunca é repetida automaticamente.' }, buyer: 'cf' };
      return '/pos/pagamento';
    },
    'ev-varios-pagadores': () => { fresh(); withCart('a2b'); SMUX.state.payment = { planId: 'F08A', done: 2, incerta: false, notice: null, buyer: 'cf' }; return '/pos/pagamento'; },
    'ev-troco': () => { fresh(); withCart('a2'); SMUX.state.payment = { planId: 'F06', done: 1, incerta: false, notice: null, buyer: 'cf' }; return '/pos/pagamento'; },
    'ev-dividir': () => { fresh(); withCart('a2b'); SMUX.state.split = { moved: true, queue: null, index: 0, tab: 'artigos' }; return '/pos/dividir'; },
    'ev-dividir-valores': () => { fresh(); withCart('a2b'); SMUX.state.split = { moved: false, queue: null, index: 0, tab: 'valores' }; return '/pos/dividir'; },
    'ev-documento': () => { fresh(); withCart('a2b'); SMUX.pos.finalize(SMUX.tenant().paymentSets.T1590[0]); return '/pos/documento'; },
    'ev-documento-f17': () => {
      fresh();
      withCart('d3');
      const plan = SMUX.pos.plansFor(SMUX.pos.currentSale()).find((p) => p.id === 'EXC');
      SMUX.pos.finalize(plan);
      return '/pos/documento';
    },
    'ev-fecho': () => {
      fresh();
      openSession();
      SMUX.cur().session.status = 'em-fecho';
      SMUX.state.closing = { stage: 'contagem', count: 'falta', reason: '', authorizedBy: null, error: null };
      return '/fecho';
    },
    'ev-relatorio': () => {
      fresh();
      SMUX.cur().session = { status: 'fechada', operator: null, openedAt: null, closedReport: { count: 'falta', authorizedBy: 'Supervisor Demo B', reason: 'Erro de contagem confirmado', operator: 'Operador Demo A', time: '18:05' } };
      return '/fecho';
    },
    'ev-f16': () => { const t = scenarios.find((s) => s.id === 'F-16').start(); SMUX.state.scenario = 'F-16'; return t; },
    'ev-f16-doc': () => { scenarios.find((s) => s.id === 'F-16').start(); SMUX.state.scenario = 'F-16'; return '/documentos'; },
    'ev-stock-f18': () => { fresh(); SMUX.cur().stock.mode = 'f18'; SMUX.cur().stock.stage = 1; SMUX.state.scenario = 'F-18'; return '/stock'; },
    'ev-cenarios': () => { fresh(); return '/cenarios'; },
    'ev-guia': () => { fresh(); return '/guia'; },
    'ev-sobre': () => { fresh(); return '/sobre'; },
  };

  /* Evidência da SM-UX-R1: cenários com a faixa do guia, recolhida e aberta (UXM-03). */
  const withScenario = (id, cart, guideOpen) => () => {
    fresh();
    withCart(cart);
    SMUX.state.scenario = id;
    SMUX.state.scenarioGuideOpen = guideOpen;
    return '/pos';
  };
  presets['ev-cenario-f06'] = withScenario('F-06', 'a2', false);
  presets['ev-cenario-f07-guia'] = withScenario('F-07', 'a2b', true);
  presets['ev-cenario-f17-guia'] = withScenario('F-17', 'a2b', true);

  SMUX.presets = presets;
  SMUX.applyPreset = function applyPreset(id) {
    const fn = SMUX.ownFunction(presets, id);
    return fn ? fn() : null;
  };

  SMUX.screens.cenarios = function cenarios() {
    const tenantName = SMUX.cur().company.legalName;
    return h(
      'div',
      { class: 'page' },
      pageHeader('Cenários de demonstração', 'Fluxos aprovados da SM-0 (SM-0-flows). Cada cenário repõe o estado em memória e abre a tela de partida.', ['Entregável 1', 'D1'], [
        button('Repor demonstração', {
          variant: 'ghost',
          action: 'reset',
          onClick: () => {
            SMUX.resetState();
            navigate('/cenarios');
          },
        }),
      ]),
      alertBox('info', 'Sessão simulada: ' + tenantName, 'Os montantes são pré-calculados. Fora das sequências descritas o protótipo informa que a combinação não tem resultado ilustrativo, em vez de calcular.'),
      h(
        'div',
        { class: 'scenario-grid' },
        scenarios.map((sc) =>
          h(
            'article',
            { class: 'card scenario-card', id: 'cenario-' + sc.id },
            h('header', { class: 'scenario-head' }, badge(sc.id, 'info'), h('h2', null, sc.title)),
            h('dl', { class: 'dl dl-compact' }, h('dt', null, 'Actor'), h('dd', null, sc.actor), h('dt', null, 'Telas'), h('dd', null, sc.screens.join(', ')), h('dt', null, 'Cobre'), h('dd', null, sc.covers)),
            h('ol', { class: 'scenario-steps' }, sc.steps.map((st) => h('li', null, st))),
            sc.note ? h('p', { class: 'field-hint' }, sc.note) : null,
            h('div', { class: 'card-actions' }, button('Iniciar ' + sc.id, { variant: 'primary', action: 'start-' + sc.id, onClick: () => startScenario(sc) })),
          ),
        ),
      ),
    );
  };

  SMUX.startScenario = function startScenarioById(id) {
    const sc = scenarios.find((s) => s.id === id);
    if (sc) startScenario(sc);
  };
})();
