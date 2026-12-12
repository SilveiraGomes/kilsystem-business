/* global window */
/*
 * SM-UX — fixtures fictícias em memória.
 *
 * Regras (SM-0-dependencies §3.5):
 * - todos os dados são fictícios (SM-0-flows §1); nenhum representa pessoas, empresas,
 *   NIF, códigos GS1, fabricantes ou equipamentos reais;
 * - todos os montantes são cadeias de texto PRÉ-CALCULADAS e ilustrativas: o protótipo
 *   nunca faz aritmética monetária, só apresenta estes valores;
 * - nada aqui é gravado em disco nem enviado para fora da página.
 */
(function () {
  'use strict';
  const SMUX = (window.SMUX = window.SMUX || {});

  /** Linha de carrinho pré-calculada (todos os campos são texto de apresentação). */
  function line(id, sku, desc, qty, unit, unitPrice, gross, extra) {
    return Object.assign(
      { id, sku, desc, qty, unit, unitPrice, gross, lineDiscount: '', lineDiscountLabel: '', docDiscount: '', amount: gross },
      extra || {},
    );
  }

  const AGUA_A = { sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo)' };
  const BANANA = { sku: 'DEMO-BANANA', desc: 'Banana (demo)' };

  const agua1 = line('agua', AGUA_A.sku, AGUA_A.desc, '1', 'UN', '350,00', '350,00');
  const agua2 = line('agua', AGUA_A.sku, AGUA_A.desc, '2', 'UN', '350,00', '700,00');
  const banana = line('banana', BANANA.sku, BANANA.desc, '0,742', 'KG', '1 200,00', '890,40');
  const banana2 = line('banana-2', BANANA.sku, BANANA.desc, '0,742', 'KG', '1 200,00', '890,40', {
    note: 'Segunda leitura da mesma etiqueta (CA-04.4)',
  });

  /*
   * Estados do carrinho do tenant A. Cada estado é um resultado completo e pré-calculado,
   * retirado de SM-0-flows (F-04, F-06, F-07, F-08, F-17) ou derivado de forma trivial e
   * conferido por scripts/validate.mjs. O protótipo só transita entre estados.
   */
  const cartStatesA = {
    vazio: { lines: [], grossTotal: '0,00', discountTotal: '0,00', docDiscount: '', total: '0,00', items: 'Sem artigos', paymentSet: null },
    a1: { lines: [agua1], grossTotal: '350,00', discountTotal: '0,00', docDiscount: '', total: '350,00', items: '1 UN', paymentSet: 'generico' },
    a2: { lines: [agua2], grossTotal: '700,00', discountTotal: '0,00', docDiscount: '', total: '700,00', items: '2 UN', paymentSet: 'T700', ref: 'F-06' },
    b1: { lines: [banana], grossTotal: '890,40', discountTotal: '0,00', docDiscount: '', total: '890,40', items: '0,742 kg', paymentSet: 'generico', ref: 'F-04' },
    a1b: { lines: [agua1, banana], grossTotal: '1 240,40', discountTotal: '0,00', docDiscount: '', total: '1 240,40', items: '1 UN + 0,742 kg', paymentSet: 'generico' },
    b1a1: { lines: [banana, agua1], grossTotal: '1 240,40', discountTotal: '0,00', docDiscount: '', total: '1 240,40', items: '1 UN + 0,742 kg', paymentSet: 'generico' },
    a2b: { lines: [agua2, banana], grossTotal: '1 590,40', discountTotal: '0,00', docDiscount: '', total: '1 590,40', items: '2 UN + 0,742 kg', paymentSet: 'T1590', ref: 'F-07' },
    b1a2: { lines: [banana, agua2], grossTotal: '1 590,40', discountTotal: '0,00', docDiscount: '', total: '1 590,40', items: '2 UN + 0,742 kg', paymentSet: 'T1590', ref: 'F-07' },
    a2bb: {
      lines: [agua2, banana, banana2], grossTotal: '2 480,80', discountTotal: '0,00', docDiscount: '', total: '2 480,80',
      items: '2 UN + 1,484 kg', paymentSet: 'generico', warning: 'A mesma etiqueta foi lida duas vezes: duas linhas e um aviso (CA-04.4). A exigência de confirmação depende da DP-SM0-12.',
    },
    d1: {
      lines: [line('agua', AGUA_A.sku, AGUA_A.desc, '2', 'UN', '350,00', '700,00', { lineDiscount: '35,00', lineDiscountLabel: '5 %', amount: '665,00' }), banana],
      grossTotal: '1 590,40', discountTotal: '35,00', docDiscount: '', total: '1 555,40', items: '2 UN + 0,742 kg', paymentSet: 'generico', ref: 'F-17',
    },
    d1b: {
      lines: [agua2, line('banana', BANANA.sku, BANANA.desc, '0,742', 'KG', '1 200,00', '890,40', { lineDiscount: '89,04', lineDiscountLabel: '10 %', amount: '801,36', authorizedBy: 'Supervisor Demo B' })],
      grossTotal: '1 590,40', discountTotal: '89,04', docDiscount: '', total: '1 501,36', items: '2 UN + 0,742 kg', paymentSet: 'generico', ref: 'F-17',
    },
    d2: {
      lines: [
        line('agua', AGUA_A.sku, AGUA_A.desc, '2', 'UN', '350,00', '700,00', { lineDiscount: '35,00', lineDiscountLabel: '5 %', amount: '665,00' }),
        line('banana', BANANA.sku, BANANA.desc, '0,742', 'KG', '1 200,00', '890,40', { lineDiscount: '89,04', lineDiscountLabel: '10 %', amount: '801,36', authorizedBy: 'Supervisor Demo B' }),
      ],
      grossTotal: '1 590,40', discountTotal: '124,04', docDiscount: '', total: '1 466,36', items: '2 UN + 0,742 kg', paymentSet: 'generico', ref: 'F-17',
    },
    d3: {
      lines: [
        line('agua', AGUA_A.sku, AGUA_A.desc, '2', 'UN', '350,00', '700,00', { lineDiscount: '35,00', lineDiscountLabel: '5 %', docDiscount: '22,68', amount: '642,32' }),
        line('banana', BANANA.sku, BANANA.desc, '0,742', 'KG', '1 200,00', '890,40', { lineDiscount: '89,04', lineDiscountLabel: '10 %', docDiscount: '27,32', amount: '774,04', authorizedBy: 'Supervisor Demo B' }),
      ],
      grossTotal: '1 590,40', discountTotal: '174,04', docDiscount: '50,00', total: '1 416,36', items: '2 UN + 0,742 kg', paymentSet: 'generico', ref: 'F-17',
      policyNote: 'Repartição do desconto de documento pelo maior resto (22,68 + 27,32 = 50,00), valores de SM-0-flows F-17, política ARIT-DEMO-1 (proposta, não ratificada).',
    },
  };

  /* Transições do carrinho: estado → acção → estado seguinte. Fora desta tabela não há venda. */
  const cartTransitionsA = {
    vazio: { agua: 'a1', banana: 'b1' },
    a1: { agua: 'a2', banana: 'a1b' },
    a2: { banana: 'a2b' },
    b1: { agua: 'b1a1' },
    a1b: { agua: 'a2b' },
    b1a1: { agua: 'b1a2' },
    a2b: { banana: 'a2bb', 'desconto:agua:5': 'd1', 'desconto:banana:10': 'd1b' },
    d1: { 'desconto:banana:10': 'd2' },
    d1b: { 'desconto:agua:5': 'd2' },
    d2: { 'desconto-documento:50': 'd3' },
  };

  /* Opções de desconto apresentadas por linha (só valores pré-calculados do F-17). */
  const discountOptionsA = {
    agua: [
      { action: 'desconto:agua:5', label: '5 %', value: '35,00', result: '665,00', withinLimit: true },
      { action: 'invalido:120', label: '120 %', value: '—', result: '—', invalid: true },
    ],
    banana: [
      { action: 'desconto:banana:10', label: '10 %', value: '89,04', result: '801,36', withinLimit: false },
      { action: 'invalido:negativo', label: '−5 %', value: '—', result: '—', invalid: true },
    ],
  };

  const docDiscountOptionsA = [
    { action: 'desconto-documento:50', label: '50,00 Kz (3,41 % de 1 466,36)', withinLimit: true },
  ];

  /* Planos de pagamento pré-calculados por conjunto (UI-POS-03). */
  const paymentSetsA = {
    T700: [
      {
        id: 'F06', ref: 'F-06', title: 'Numerário com troco', subtitle: 'Paga 1 000,00 em numerário; troco 300,00',
        steps: [{ method: 'Numerário', amount: '1 000,00', remaining: '0,00', change: '300,00' }],
        change: '300,00', drawer: true,
      },
    ],
    T1590: [
      {
        id: 'F07', ref: 'F-07', title: 'Pagamento misto — um pagador', subtitle: 'Numerário 1 000,00 + Cartão 590,40 (TPA manual)',
        steps: [
          { method: 'Numerário', amount: '1 000,00', remaining: '590,40', change: '0,00' },
          { method: 'Cartão', amount: '590,40', remaining: '0,00', change: '0,00', reference: 'TPA-DEMO-0001' },
        ],
        change: '0,00', drawer: true,
        cardOverAttempt: { amount: '1 000,00', remainingAt: '590,40' },
      },
      {
        id: 'F08A', ref: 'F-08 A', title: 'Vários pagadores — um documento', subtitle: 'Pagador 1: 800,00 numerário · Pagador 2: 790,40 cartão',
        steps: [
          { method: 'Numerário', amount: '800,00', remaining: '790,40', change: '0,00', payer: 'Pagador 1' },
          { method: 'Cartão', amount: '790,40', remaining: '0,00', change: '0,00', reference: 'TPA-DEMO-0002', payer: 'Pagador 2' },
        ],
        change: '0,00', drawer: true, multiPayer: true,
      },
      { id: 'F08B', ref: 'F-08 B', title: 'Dividir por artigos — dois documentos', subtitle: 'Mover a banana para uma venda nova', split: true },
      { id: 'F08C', ref: 'PF', title: 'Dividir por valores', subtitle: 'Produto final (SM-RQ-PAG-09) — inactivo nesta demonstração', inactive: true },
    ],
    split1: [
      {
        id: 'S1C', ref: 'F-08 B', title: 'Pagador 1 — numerário', subtitle: 'Venda 1: 700,00 em numerário exacto',
        steps: [{ method: 'Numerário', amount: '700,00', remaining: '0,00', change: '0,00', payer: 'Pagador 1' }],
        change: '0,00', drawer: true,
      },
    ],
    split2: [
      {
        id: 'S2K', ref: 'F-08 B', title: 'Pagador 2 — cartão', subtitle: 'Venda 2: 890,40 por cartão (TPA manual)',
        steps: [{ method: 'Cartão', amount: '890,40', remaining: '0,00', change: '0,00', reference: 'TPA-DEMO-0003', payer: 'Pagador 2' }],
        change: '0,00', drawer: false,
      },
    ],
  };

  /* Divisão por artigos (F-08 variante B, UI-POS-10). */
  const splitA = {
    from: ['a2b', 'b1a2'],
    movable: 'banana',
    sale1: { label: 'Venda 1', payer: 'Pagador 1', buyer: 'Consumidor final', lines: [agua2], total: '700,00', items: '2 UN', paymentSet: 'split1' },
    sale2: { label: 'Venda 2', payer: 'Pagador 2', buyer: 'DEMO-NIF-0002 (adquirente fictício)', lines: [banana], total: '890,40', items: '0,742 kg', paymentSet: 'split2' },
    originalTotal: '1 590,40',
  };

  const productsA = [
    {
      sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo)', unit: 'UN', category: 'Bebidas', price: '350,00', priceUnit: 'UN',
      barcode: 'DEMO-EAN-0001', status: 'ACTIVO', sellable: true, taxClass: 'Ilustrativa (DP-SM0-07)', priceFrom: 'Vigente desde o início da demonstração',
      packaging: '—', scenario: true, flows: ['F-02', 'F-06', 'F-07', 'F-17', 'F-18'],
    },
    {
      sku: 'DEMO-BANANA', desc: 'Banana (demo)', unit: 'KG', category: 'Frutas', price: '1 200,00', priceUnit: 'kg',
      barcode: '', status: 'ACTIVO', sellable: true, taxClass: 'Ilustrativa (DP-SM0-07)', priceFrom: 'Vigente desde o início da demonstração',
      labelRule: 'R-DEMO-01', labelCode: '00042', tare: '0,000', scenario: true, flows: ['F-03', 'F-04', 'F-07', 'F-17', 'F-18'],
    },
    {
      sku: 'DEMO-ARROZ-1', desc: 'Arroz agulha 1 kg (demo)', unit: 'UN', category: 'Mercearia', price: '1 150,00', priceUnit: 'UN',
      barcode: 'DEMO-EAN-0002', status: 'ACTIVO', sellable: true, taxClass: 'Ilustrativa (DP-SM0-07)', priceFrom: 'Vigente desde o início da demonstração',
    },
    {
      sku: 'DEMO-LEITE-1', desc: 'Leite UHT 1 L (demo)', unit: 'UN', category: 'Laticínios', price: '690,00', priceUnit: 'UN',
      barcode: 'DEMO-EAN-0003', status: 'ACTIVO', sellable: true, taxClass: 'Ilustrativa (DP-SM0-07)', priceFrom: 'Vigente desde o início da demonstração',
    },
    {
      sku: 'DEMO-PAO-FORMA', desc: 'Pão de forma (demo)', unit: 'UN', category: 'Padaria', price: '850,00', priceUnit: 'UN',
      barcode: 'DEMO-EAN-0004', status: 'ACTIVO', sellable: true, taxClass: 'Ilustrativa (DP-SM0-07)', priceFrom: 'Vigente desde o início da demonstração',
    },
    {
      sku: 'DEMO-TOMATE', desc: 'Tomate (demo)', unit: 'KG', category: 'Legumes', price: '900,00', priceUnit: 'kg',
      barcode: '', status: 'ACTIVO', sellable: true, taxClass: 'Ilustrativa (DP-SM0-07)', priceFrom: 'Vigente desde o início da demonstração',
      labelRule: 'R-DEMO-01', labelCode: '00043', tare: '0,015',
    },
    {
      sku: 'DEMO-SUMO-1', desc: 'Sumo de laranja 1 L (demo)', unit: 'UN', category: 'Bebidas', price: '990,00', priceUnit: 'UN',
      barcode: 'DEMO-EAN-0006', status: 'ACTIVO', sellable: false, taxClass: '', priceFrom: 'Vigente desde o início da demonstração',
      notSellableReason: 'Sem classificação fiscal: o produto não fica vendável (CA-02.3).',
    },
    {
      sku: 'DEMO-DETERG-1', desc: 'Detergente 1 L (demo)', unit: 'UN', category: 'Limpeza', price: '1 490,00', priceUnit: 'UN',
      barcode: 'DEMO-EAN-0005', status: 'INACTIVO', sellable: false, taxClass: 'Ilustrativa (DP-SM0-07)', priceFrom: 'Vigente desde o início da demonstração',
      notSellableReason: 'Produto inactivo: não vendável. Não existe opção de eliminar (CA-02.5).',
    },
  ];

  /* Códigos lidos no POS (leitor que funciona como teclado). */
  const scanCodesA = {
    'DEMO-EAN-0001': { kind: 'product', action: 'agua', sku: 'DEMO-AGUA-15' },
    'ETQ-DEMO-00042-00742-K': { kind: 'label', action: 'banana', sku: 'DEMO-BANANA', weight: '0,742' },
    'ETQ-DEMO-00042-00742-X': { kind: 'label-invalid', reason: 'Etiqueta recusada: controlo inválido. Nenhuma linha acrescentada (CA-04.2).' },
    'ETQ-DEMO-00099-00500-K': { kind: 'label-unknown', reason: 'Etiqueta não reconhecida. Nenhuma linha acrescentada (CA-04.3).' },
    'ETQ-DEMO-00043-01240-K': { kind: 'outside-scenario', sku: 'DEMO-TOMATE' },
    'DEMO-EAN-0002': { kind: 'outside-scenario', sku: 'DEMO-ARROZ-1' },
    'DEMO-EAN-0003': { kind: 'outside-scenario', sku: 'DEMO-LEITE-1' },
    'DEMO-EAN-0004': { kind: 'outside-scenario', sku: 'DEMO-PAO-FORMA' },
    'DEMO-EAN-0005': { kind: 'not-sellable', sku: 'DEMO-DETERG-1' },
    'DEMO-EAN-0006': { kind: 'not-sellable', sku: 'DEMO-SUMO-1' },
  };

  /* Simulador de balança: leituras pré-definidas (sem protocolo real, DP-SM0-13). */
  const scalePresets = {
    banana: {
      sku: 'DEMO-BANANA', product: 'Banana (demo)', gross: '0,742', tare: '0,000', net: '0,742', unitPrice: '1 200,00', amount: '890,40',
      label: 'ETQ-DEMO-00042-00742-K', invalidLabel: 'ETQ-DEMO-00042-00742-X', ref: 'F-04',
    },
    tomate: {
      sku: 'DEMO-TOMATE', product: 'Tomate (demo)', gross: '1,255', tare: '0,015', net: '1,240', unitPrice: '900,00', amount: '1 116,00',
      label: 'ETQ-DEMO-00043-01240-K', invalidLabel: 'ETQ-DEMO-00043-01240-X', ref: 'F-03',
    },
  };

  const scaleStatuses = {
    estavel: { label: 'Estável', tone: 'ok', accept: true },
    instavel: { label: 'Instável', tone: 'warn', accept: false, reason: 'Peso instável: leitura recusada até estabilizar (CA-04.6).' },
    negativo: { label: 'Peso negativo', tone: 'error', accept: false, reason: 'Peso negativo: nunca aceite (CA-04.6).', display: '−0,020' },
    desligada: { label: 'Sem ligação', tone: 'off', accept: false, reason: 'Balança sem ligação: a venda de artigos por unidade continua (UX-08).' },
  };

  /* Abertura de caixa (F-05): contagem pré-preenchida por denominação. */
  const openingCount = {
    rows: [
      { denomination: '5 000,00', quantity: '1', amount: '5 000,00' },
      { denomination: '2 000,00', quantity: '2', amount: '4 000,00' },
      { denomination: '1 000,00', quantity: '1', amount: '1 000,00' },
    ],
    total: '10 000,00',
  };

  /* Fecho de caixa (F-11): conjunto de referência F-06, F-07, F-08 A, F-09 e F-10. */
  const closingReference = {
    float: '10 000,00',
    cashReceived: [
      { ref: 'F-06', amount: '1 000,00' },
      { ref: 'F-07', amount: '1 000,00' },
      { ref: 'F-08 A', amount: '800,00' },
      { ref: 'F-09', amount: '700,00' },
    ],
    cashReceivedTotal: '3 500,00',
    change: '300,00',
    refunds: '350,00',
    withdrawals: '0,00',
    reinforcements: '0,00',
    expectedCash: '12 850,00',
    card: [
      { ref: 'F-07', amount: '590,40', reference: 'TPA-DEMO-0001' },
      { ref: 'F-08 A', amount: '790,40', reference: 'TPA-DEMO-0002' },
    ],
    cardTotal: '1 380,80',
    documents: '4',
    salesTotal: '4 580,80',
    voids: '0',
    returns: '1 (350,00)',
    discounts: '0,00',
    suspended: '0',
    divergenceLimit: '20,00',
    counts: {
      exacto: { label: 'Contagem igual ao esperado', counted: '12 850,00', cardCounted: '1 380,80', divergence: '0,00', divergenceLabel: 'Sem divergência', overLimit: false },
      falta: { label: 'Contagem com falta de 50,00', counted: '12 800,00', cardCounted: '1 380,80', divergence: '50,00', divergenceLabel: 'Falta de 50,00', overLimit: true },
    },
  };

  /* F-18: saldo inicial e venda sem stock, por etapas. */
  const openingBalanceStages = [
    {
      id: 0, title: 'Sem saldo inicial',
      balances: [
        { sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo)', location: 'Loja', balance: '—', unit: 'UN', status: 'Sem saldo inicial' },
        { sku: 'DEMO-BANANA', desc: 'Banana (demo)', location: 'Loja', balance: '—', unit: 'kg', status: 'Sem saldo inicial' },
      ],
      movements: [],
    },
    {
      id: 1, title: 'Saldo inicial registado, a aguardar aprovação',
      balances: [
        { sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo)', location: 'Loja', balance: '—', unit: 'UN', status: 'Pendente de aprovação (48 UN)' },
        { sku: 'DEMO-BANANA', desc: 'Banana (demo)', location: 'Loja', balance: '—', unit: 'kg', status: 'Sem saldo inicial' },
      ],
      movements: [
        { type: 'OPENING_BALANCE', sku: 'DEMO-AGUA-15', qty: '+48', balance: '—', reason: 'Abertura da demonstração', actors: 'Registado: Gestor Demo C · Aprovação pendente', state: 'Pendente' },
      ],
    },
    {
      id: 2, title: 'Saldo inicial aprovado',
      balances: [
        { sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo)', location: 'Loja', balance: '48', unit: 'UN', status: 'Disponível' },
        { sku: 'DEMO-BANANA', desc: 'Banana (demo)', location: 'Loja', balance: '—', unit: 'kg', status: 'Sem saldo inicial' },
      ],
      movements: [
        { type: 'OPENING_BALANCE', sku: 'DEMO-AGUA-15', qty: '+48', balance: '48', reason: 'Abertura da demonstração', actors: 'Registado: Gestor Demo C · Aprovado: Supervisor Demo B', state: 'Aprovado' },
      ],
    },
    {
      id: 3, title: 'Depois da venda de 2 águas',
      balances: [
        { sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo)', location: 'Loja', balance: '46', unit: 'UN', status: 'Disponível' },
        { sku: 'DEMO-BANANA', desc: 'Banana (demo)', location: 'Loja', balance: '—', unit: 'kg', status: 'Sem saldo inicial' },
      ],
      movements: [
        { type: 'OPENING_BALANCE', sku: 'DEMO-AGUA-15', qty: '+48', balance: '48', reason: 'Abertura da demonstração', actors: 'Registado: Gestor Demo C · Aprovado: Supervisor Demo B', state: 'Aprovado' },
        { type: 'SALE', sku: 'DEMO-AGUA-15', qty: '−2', balance: '46', reason: 'Venda demonstrativa', actors: 'Operador Demo A', state: 'Registado' },
      ],
    },
  ];

  /* Saldos estáticos de referência (fora do F-18): não são movimentados pelas vendas do protótipo. */
  const referenceStockA = {
    balances: [
      { sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo)', location: 'Loja', balance: '120', unit: 'UN', status: 'Disponível' },
      { sku: 'DEMO-BANANA', desc: 'Banana (demo)', location: 'Loja', balance: '25,000', unit: 'kg', status: 'Disponível' },
      { sku: 'DEMO-ARROZ-1', desc: 'Arroz agulha 1 kg (demo)', location: 'Loja', balance: '60', unit: 'UN', status: 'Disponível' },
      { sku: 'DEMO-LEITE-1', desc: 'Leite UHT 1 L (demo)', location: 'Loja', balance: '80', unit: 'UN', status: 'Disponível' },
      { sku: 'DEMO-PAO-FORMA', desc: 'Pão de forma (demo)', location: 'Loja', balance: '30', unit: 'UN', status: 'Disponível' },
      { sku: 'DEMO-TOMATE', desc: 'Tomate (demo)', location: 'Loja', balance: '3,500', unit: 'kg', status: 'Saldo baixo' },
      { sku: 'DEMO-SUMO-1', desc: 'Sumo de laranja 1 L (demo)', location: 'Loja', balance: '24', unit: 'UN', status: 'Não vendável' },
      { sku: 'DEMO-DETERG-1', desc: 'Detergente 1 L (demo)', location: 'Loja', balance: '0', unit: 'UN', status: 'Inactivo' },
    ],
    movements: [
      { type: 'OPENING_BALANCE', sku: 'DEMO-AGUA-15', qty: '+120', balance: '120', reason: 'Abertura da demonstração', actors: 'Registado: Gestor Demo C · Aprovado: Supervisor Demo B', state: 'Aprovado' },
      { type: 'OPENING_BALANCE', sku: 'DEMO-BANANA', qty: '+25,000', balance: '25,000', reason: 'Abertura da demonstração', actors: 'Registado: Gestor Demo C · Aprovado: Supervisor Demo B', state: 'Aprovado' },
      { type: 'OPENING_BALANCE', sku: 'DEMO-TOMATE', qty: '+3,500', balance: '3,500', reason: 'Abertura da demonstração', actors: 'Registado: Gestor Demo C · Aprovado: Supervisor Demo B', state: 'Aprovado' },
    ],
  };

  const dashboardA = {
    kpis: [
      { label: 'Vendas demonstrativas', value: '4 580,80', unit: 'Kz', note: 'Conjunto de referência F-11 (4 documentos)' },
      { label: 'Numerário esperado', value: '12 850,00', unit: 'Kz', note: 'Inclui fundo de 10 000,00' },
      { label: 'Cartão (TPA manual)', value: '1 380,80', unit: 'Kz', note: '2 referências TPA-DEMO' },
      { label: 'Produtos activos', value: '7', unit: '', note: '1 inactivo · 1 não vendável' },
    ],
    stockAlerts: [
      { sku: 'DEMO-TOMATE', text: 'Tomate (demo): saldo baixo (3,500 kg)', tone: 'warn' },
      { sku: 'DEMO-SUMO-1', text: 'Sumo de laranja 1 L (demo): sem classificação fiscal, não vendável', tone: 'warn' },
      { sku: 'DEMO-DETERG-1', text: 'Detergente 1 L (demo): inactivo', tone: 'off' },
    ],
    otherTerminals: [
      { id: 'CAIXA-02', status: 'Fechada', tone: 'off', detail: 'Última sessão encerrada (ilustrativo)' },
      { id: 'CAIXA-03', status: 'Por configurar', tone: 'warn', detail: 'Sem perfil de equipamento aprovado (DP-SM0-13)' },
    ],
  };

  /* ---------- Tenant B (F-16: isolamento entre empresas) ---------- */
  const AGUA_B = { sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo B)' };
  const cartStatesB = {
    vazio: { lines: [], grossTotal: '0,00', discountTotal: '0,00', docDiscount: '', total: '0,00', items: 'Sem artigos', paymentSet: null },
    a1: { lines: [line('agua', AGUA_B.sku, AGUA_B.desc, '1', 'UN', '380,00', '380,00')], grossTotal: '380,00', discountTotal: '0,00', docDiscount: '', total: '380,00', items: '1 UN', paymentSet: 'generico' },
    a2: { lines: [line('agua', AGUA_B.sku, AGUA_B.desc, '2', 'UN', '380,00', '760,00')], grossTotal: '760,00', discountTotal: '0,00', docDiscount: '', total: '760,00', items: '2 UN', paymentSet: 'generico' },
  };

  const tenants = {
    A: {
      id: 'A',
      company: {
        legalName: 'Mercado Exemplo Demo, Lda.',
        tradeName: 'Mercado Exemplo',
        taxId: 'DEMO-NIF-0001',
        address: 'Rua Fictícia, n.º 1, Luanda',
        phone: '+244 000 000 000',
        email: 'contacto@exemplo.invalid',
        status: 'ACTIVE',
        logo: { kind: 'generated', initials: 'ME', tone: 'teal', fileName: 'logo-exemplo.png (imagem gerada para a demonstração)' },
      },
      branches: [
        { code: 'LOJA-01', name: 'Loja Demo Centro', sector: 'SUPERMARKET', phone: '+244 000 000 001', address: 'Rua Fictícia, n.º 1, Luanda', terminals: ['CAIXA-01'], posEnabled: true },
        { code: 'LOJA-02', name: 'Loja Demo Norte', sector: 'SUPERMARKET', phone: '', address: 'Rua Fictícia, n.º 2, Luanda', terminals: [], posEnabled: false },
      ],
      operators: [
        { id: 'op-a', name: 'Operador Demo A', role: 'Operador', grant: 'BRANCH em LOJA-01', allowed: true },
        { id: 'op-d', name: 'Operador Demo D', role: 'Operador', grant: 'BRANCH em LOJA-02', allowed: false },
      ],
      supervisors: [
        { id: 'sup-b', name: 'Supervisor Demo B', role: 'Supervisor', canAuthorize: true },
        { id: 'op-a', name: 'Operador Demo A', role: 'Operador (o próprio requerente)', canAuthorize: false },
      ],
      manager: 'Gestor Demo C',
      products: productsA,
      scanCodes: scanCodesA,
      cartStates: cartStatesA,
      cartTransitions: cartTransitionsA,
      discountOptions: discountOptionsA,
      docDiscountOptions: docDiscountOptionsA,
      paymentSets: paymentSetsA,
      split: splitA,
      referenceStock: referenceStockA,
      dashboard: dashboardA,
      closing: closingReference,
      quickProducts: [
        { label: 'Água 1,5 L', code: 'DEMO-EAN-0001', detail: '350,00 / UN' },
        { label: 'Banana — etiqueta', code: 'ETQ-DEMO-00042-00742-K', detail: '0,742 kg' },
      ],
    },
    B: {
      id: 'B',
      company: {
        legalName: 'Comércio Teste Demo, Lda.',
        tradeName: 'Comércio Teste',
        taxId: 'DEMO-NIF-0010',
        address: 'Avenida Exemplo, n.º 20, Benguela',
        phone: '+244 000 000 010',
        email: 'geral@teste.invalid',
        status: 'ACTIVE',
        logo: { kind: 'generated', initials: 'CT', tone: 'plum', fileName: 'logotipo gerado para a demonstração' },
      },
      branches: [
        { code: 'LOJA-01', name: 'Loja Teste Única', sector: 'SUPERMARKET', phone: '', address: 'Avenida Exemplo, n.º 20, Benguela', terminals: ['CAIXA-01'], posEnabled: true },
      ],
      operators: [{ id: 'op-e', name: 'Operador Demo E', role: 'Operador', grant: 'BRANCH em LOJA-01', allowed: true }],
      supervisors: [{ id: 'sup-f', name: 'Supervisor Demo F', role: 'Supervisor', canAuthorize: true }],
      manager: 'Gestor Demo G',
      products: [
        {
          sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo B)', unit: 'UN', category: 'Bebidas', price: '380,00', priceUnit: 'UN',
          barcode: 'DEMO-EAN-0001', status: 'ACTIVO', sellable: true, taxClass: 'Ilustrativa (DP-SM0-07)', priceFrom: 'Vigente desde o início da demonstração',
          scenario: true, flows: ['F-16'],
        },
      ],
      scanCodes: { 'DEMO-EAN-0001': { kind: 'product', action: 'agua', sku: 'DEMO-AGUA-15' } },
      cartStates: cartStatesB,
      cartTransitions: { vazio: { agua: 'a1' }, a1: { agua: 'a2' } },
      discountOptions: {},
      docDiscountOptions: [],
      paymentSets: {},
      split: null,
      referenceStock: {
        balances: [{ sku: 'DEMO-AGUA-15', desc: 'Água mineral 1,5 L (demo B)', location: 'Loja', balance: '36', unit: 'UN', status: 'Disponível' }],
        movements: [{ type: 'OPENING_BALANCE', sku: 'DEMO-AGUA-15', qty: '+36', balance: '36', reason: 'Abertura da demonstração', actors: 'Registado: Gestor Demo G · Aprovado: Supervisor Demo F', state: 'Aprovado' }],
      },
      dashboard: {
        kpis: [
          { label: 'Vendas demonstrativas', value: '0,00', unit: 'Kz', note: 'Sem documentos de referência' },
          { label: 'Produtos activos', value: '1', unit: '', note: 'Mesmo SKU da outra empresa, dados próprios' },
        ],
        stockAlerts: [],
        otherTerminals: [],
      },
      closing: null,
      quickProducts: [{ label: 'Água 1,5 L (B)', code: 'DEMO-EAN-0001', detail: '380,00 / UN' }],
    },
  };

  SMUX.data = {
    notice: 'Todos os dados são fictícios e todos os montantes são ilustrativos e pré-calculados. Nada é gravado nem enviado.',
    banner: 'SEM VALOR FISCAL — DEMONSTRAÇÃO',
    tenants,
    scalePresets,
    scaleStatuses,
    openingCount,
    openingBalanceStages,
    terminal: 'CAIXA-01',
    logoLimitLabel: '512 KB',
    logoLimitBytes: 524288,
  };
})();
