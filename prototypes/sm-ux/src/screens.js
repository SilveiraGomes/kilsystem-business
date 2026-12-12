/* global window */
/*
 * SM-UX — telas de retaguarda: visão geral, empresa, produtos, balanças, stock,
 * documentos, guia visual e «Sobre».
 */
(function () {
  'use strict';
  const SMUX = window.SMUX;
  const { h, amt, kz, cur, tenant, activeBranch, navigate, data } = Object.assign({}, SMUX, { data: SMUX.data });
  const { badge, status, alertBox, emptyState, button, illustrative, companyLogo, receipt, pageHeader, table, field } = SMUX.ui;

  /* ================= Visão geral (dashboard) ================= */

  function sessionTone(s) {
    if (s === 'aberta') return ['Aberta', 'ok'];
    if (s === 'em-fecho') return ['Em fecho', 'warn'];
    return ['Fechada', 'off'];
  }

  SMUX.screens.painel = function painel() {
    const t = tenant();
    const c = cur();
    const [sLabel, sTone] = sessionTone(c.session.status);
    const branch = activeBranch();
    return h(
      'div',
      { class: 'page' },
      pageHeader('Visão geral', 'Indicadores fictícios de ' + c.company.tradeName + ' · ' + branch.code + ' ' + branch.name, ['UI-ADM · navegação D1', 'F-11 (conjunto de referência)'], [
        button('Abrir Frente de Caixa', { variant: 'accent', onClick: () => navigate('/pos'), action: 'go-pos' }),
      ]),
      h(
        'section',
        { class: 'kpi-row', 'aria-label': 'Indicadores' },
        t.dashboard.kpis.map((k) =>
          h('article', { class: 'kpi' }, h('span', { class: 'kpi-label' }, k.label), h('span', { class: 'kpi-value' }, amt(k.value), k.unit ? h('span', { class: 'kpi-unit' }, ' ' + k.unit) : null), h('span', { class: 'kpi-note' }, k.note, ' · ', illustrative())),
        ),
      ),
      h(
        'div',
        { class: 'grid grid-2' },
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Estado dos caixas'),
          table(
            [
              { key: 'id', label: 'Posto' },
              { key: 'status', label: 'Estado' },
              { key: 'detail', label: 'Detalhe' },
            ],
            [
              { id: data.terminal, status: status(sLabel, sTone), detail: c.session.status === 'aberta' ? (c.session.operator || '') + ' desde ' + c.session.openedAt : 'Sessão demonstrativa em memória' },
              ...t.dashboard.otherTerminals.map((o) => ({ id: o.id, status: status(o.status, o.tone), detail: o.detail })),
            ],
            { label: 'Estado dos caixas' },
          ),
          h('div', { class: 'card-actions' }, button('Frente de Caixa', { onClick: () => navigate('/pos') }), button('Fecho de caixa', { onClick: () => navigate('/fecho') })),
        ),
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Stock — alertas'),
          t.dashboard.stockAlerts.length
            ? h('ul', { class: 'list' }, t.dashboard.stockAlerts.map((a) => h('li', null, status(a.text, a.tone))))
            : emptyState('Sem alertas de stock', 'Esta empresa fictícia não tem alertas.'),
          h('div', { class: 'card-actions' }, button('Produtos', { onClick: () => navigate('/produtos') }), button('Stock e saldo inicial', { onClick: () => navigate('/stock') })),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', null, 'Documentos demonstrativos desta sessão'),
        c.docs.length
          ? table(
              [
                { key: 'number', label: 'Documento' },
                { key: 'buyer', label: 'Adquirente' },
                { key: 'time', label: 'Hora' },
                { key: 'total', label: 'Total (ilustrativo)', num: true },
              ],
              c.docs.slice(-5).reverse().map((d) => ({ number: d.number, buyer: d.buyer, time: d.time, total: kz(d.total), _onClick: () => navigate('/documentos/' + d.number) })),
              { label: 'Documentos recentes' },
            )
          : emptyState('Ainda não há documentos', 'Os documentos demonstrativos emitidos na Frente de Caixa aparecem aqui. Não são gravados.', button('Iniciar uma venda', { variant: 'primary', onClick: () => navigate('/pos') })),
      ),
    );
  };

  /* ================= Empresa cliente (UI-ADM-01, UI-ADM-02) ================= */

  function onCompany(key) {
    return (event) => {
      cur().company[key] = event.target.value;
      SMUX.state.companyNotice = { tone: 'success', text: 'Alteração aplicada em memória. Não é gravada em disco; desaparece ao recarregar a página.' };
      SMUX.render();
    };
  }

  function handleLogo(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    const company = cur().company;
    const refuse = (text) => {
      SMUX.state.companyNotice = { tone: 'error', text: text + ' O logotipo anterior mantém-se (CA-01.2).' };
      input.value = '';
      SMUX.render();
    };
    if (!file) return;
    const name = file.name.toLowerCase();
    if (file.type === 'image/svg+xml' || name.endsWith('.svg')) return refuse('Ficheiro SVG recusado.');
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') return refuse('Formato recusado: só PNG ou JPEG.');
    if (file.size > data.logoLimitBytes) return refuse('Ficheiro demasiado grande (limite ilustrativo ' + data.logoLimitLabel + ').');
    const reader = new window.FileReader();
    reader.onerror = () => refuse('Não foi possível ler o ficheiro.');
    reader.onload = () => {
      const url = String(reader.result);
      const probe = new window.Image();
      probe.onload = () => {
        company.logo = { kind: 'upload', dataUrl: url, fileName: file.name, initials: company.logo.initials, tone: company.logo.tone };
        SMUX.state.companyNotice = { tone: 'success', text: 'Logotipo carregado só em memória («' + file.name + '»). Não é gravado em disco.' };
        input.value = '';
        SMUX.render();
      };
      probe.onerror = () => refuse('Imagem corrompida ou ilegível.');
      probe.src = url;
    };
    reader.readAsDataURL(file);
    return undefined;
  }

  SMUX.screens.empresa = function empresa() {
    const t = tenant();
    const c = cur();
    const co = c.company;
    const branch = activeBranch();
    const draft = co.status === 'DRAFT';
    const input = (key, attrs) => h('input', Object.assign({ class: 'input', value: co[key], 'data-fkey': 'co-' + key, oninput: onCompany(key) }, attrs || {}));
    return h(
      'div',
      { class: 'page' },
      pageHeader('Empresa cliente', 'Identidade comercial da empresa fictícia. Reflecte-se no cabeçalho, no POS e nos documentos demonstrativos.', ['UI-ADM-01', 'UI-ADM-02', 'F-01', 'SM-RQ-EMP-01 a 06']),
      SMUX.state.companyNotice ? alertBox(SMUX.state.companyNotice.tone, null, SMUX.state.companyNotice.text) : null,
      h(
        'div',
        { class: 'grid grid-2-1' },
        h(
          'div',
          { class: 'stack' },
          h(
            'section',
            { class: 'card' },
            h('h2', null, 'Cadastro comercial'),
            h(
              'div',
              { class: 'form-grid' },
              field('Razão social', input('legalName')),
              field('Nome comercial', input('tradeName')),
              field('NIF (fictício)', input('taxId', { readonly: draft ? null : true, 'aria-readonly': draft ? null : 'true' }), draft ? 'Editável em DRAFT.' : 'Só leitura fora de DRAFT (D-259).'),
              field(
                'Estado (ilustrativo)',
                h(
                  'select',
                  { class: 'input', 'data-fkey': 'co-status', onchange: onCompany('status') },
                  ['ACTIVE', 'DRAFT'].map((s) => h('option', { value: s, selected: co.status === s ? true : null }, s)),
                ),
                'Sem serviço: valor de apresentação. Fora de ACTIVE, a abertura de caixa é recusada (CA-05.2).',
              ),
              field('Morada', input('address')),
              field('Telefone', input('phone')),
              field('Correio electrónico', input('email', { type: 'email' })),
            ),
          ),
          h(
            'section',
            { class: 'card' },
            h('h2', null, 'Logotipo'),
            h(
              'div',
              { class: 'logo-editor' },
              companyLogo(co, 'xl'),
              h(
                'div',
                { class: 'stack-sm' },
                h('p', { class: 'muted' }, 'Actual: ' + co.logo.fileName),
                h('label', { class: 'btn btn-secondary file-btn' }, h('span', null, 'Carregar PNG ou JPEG…'), h('input', { type: 'file', accept: 'image/png,image/jpeg', class: 'visually-hidden', onchange: handleLogo, 'data-action': 'logo-upload' })),
                button('Repor logotipo de demonstração', {
                  variant: 'ghost',
                  onClick: () => {
                    co.logo = SMUX.clone(t.company.logo);
                    SMUX.state.companyNotice = { tone: 'info', text: 'Logotipo de demonstração reposto.' };
                    SMUX.render();
                  },
                }),
                h('p', { class: 'field-hint' }, 'SVG, ficheiros acima de ' + data.logoLimitLabel + ' (limite ilustrativo) e imagens corrompidas são recusados sem alterar o logotipo anterior. A imagem fica só na memória da página.'),
              ),
            ),
          ),
          h(
            'section',
            { class: 'card' },
            h('h2', null, 'Estabelecimento activo'),
            h(
              'div',
              { class: 'form-grid' },
              field(
                'Estabelecimento',
                h(
                  'select',
                  {
                    class: 'input',
                    'data-fkey': 'branch',
                    onchange: (e) => {
                      c.activeBranch = e.target.value;
                      SMUX.render();
                    },
                  },
                  t.branches.map((b) => h('option', { value: b.code, selected: b.code === c.activeBranch ? true : null }, b.code + ' — ' + b.name)),
                ),
              ),
              field('Sector', h('input', { class: 'input', value: branch.sector, readonly: true, 'aria-readonly': 'true' }), 'Só leitura.'),
              field('Telefone próprio', h('input', { class: 'input', value: branch.phone || '', placeholder: 'Sem telefone próprio', readonly: true, 'aria-readonly': 'true' }), branch.phone ? 'Os documentos mostram o telefone do estabelecimento.' : 'Sem telefone próprio: os documentos mostram o da empresa (CA-01.3).'),
              field('Postos', h('input', { class: 'input', value: branch.terminals.join(', ') || 'Nenhum posto configurado', readonly: true, 'aria-readonly': 'true' })),
            ),
          ),
        ),
        h(
          'aside',
          { class: 'stack' },
          h(
            'section',
            { class: 'card' },
            h('h2', null, 'Pré-visualização do cabeçalho'),
            h('p', { class: 'muted' }, 'Só dados da empresa cliente; nenhum dado do fornecedor do software no cabeçalho (CA-01.1).'),
            receipt({ company: co, branch, terminal: branch.terminals[0], title: 'CABEÇALHO DE DOCUMENTO', footer: 'Exemplo sem linhas' }),
          ),
          h(
            'section',
            { class: 'card card-note' },
            h('h2', null, 'Na operação (não simulado)'),
            h(
              'ul',
              { class: 'list' },
              h('li', null, 'O NIF é validado por política aprovada; não existe regra para Angola (PD-09).'),
              h('li', null, 'A alteração gera evento de auditoria com actor e correlação (CA-01.5, E1.07-E).'),
              h('li', null, 'Outra empresa não lê nem substitui este logotipo (CA-01.4, F-16).'),
              h('li', null, 'A 2.ª via de um documento emitido mantém a morada original (CA-01.6).'),
            ),
          ),
        ),
      ),
    );
  };

  /* ================= Produtos (UI-CAT-01, UI-CAT-02) ================= */

  function productFilterBar(products) {
    const f = SMUX.state.products;
    const categories = [...new Set(products.map((p) => p.category))];
    const set = (key) => (e) => {
      f[key] = e.target.value;
      SMUX.render();
    };
    return h(
      'div',
      { class: 'filter-bar', role: 'search' },
      h('input', { class: 'input input-search', type: 'search', placeholder: 'Pesquisar por descrição, SKU ou código', value: f.q, oninput: set('q'), 'data-fkey': 'prod-q', 'aria-label': 'Pesquisar produtos' }),
      h('select', { class: 'input', onchange: set('category'), 'aria-label': 'Categoria', 'data-fkey': 'prod-cat' }, h('option', { value: '' }, 'Todas as categorias'), categories.map((cat) => h('option', { value: cat, selected: f.category === cat ? true : null }, cat))),
      h('select', { class: 'input', onchange: set('unit'), 'aria-label': 'Unidade', 'data-fkey': 'prod-unit' }, h('option', { value: '' }, 'Todas as unidades'), ['UN', 'KG'].map((u) => h('option', { value: u, selected: f.unit === u ? true : null }, u === 'KG' ? 'KG (por peso)' : 'UN (por unidade)'))),
      h('select', { class: 'input', onchange: set('status'), 'aria-label': 'Estado', 'data-fkey': 'prod-status' }, h('option', { value: '' }, 'Todos os estados'), ['ACTIVO', 'INACTIVO'].map((s) => h('option', { value: s, selected: f.status === s ? true : null }, s))),
    );
  }

  function matches(p, f) {
    const q = f.q.trim().toLowerCase();
    if (q && !(p.desc.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.barcode || '').toLowerCase().includes(q) || (p.labelCode || '').includes(q))) return false;
    if (f.category && p.category !== f.category) return false;
    if (f.unit && p.unit !== f.unit) return false;
    if (f.status && p.status !== f.status) return false;
    return true;
  }

  function productStatus(p) {
    if (p.status === 'INACTIVO') return status('Inactivo', 'off');
    if (!p.sellable) return status('Não vendável', 'warn');
    return status('Activo', 'ok');
  }

  SMUX.screens.produtos = function produtos() {
    const products = tenant().products;
    const f = SMUX.state.products;
    const list = products.filter((p) => matches(p, f));
    return h(
      'div',
      { class: 'page' },
      pageHeader('Produtos', 'Catálogo fictício de ' + cur().company.tradeName + '. Preços ilustrativos.', ['UI-CAT-01', 'UI-CAT-02', 'F-02', 'F-03'], [
        button('Novo produto', { variant: 'primary', disabled: true, title: 'Criação real de produtos fica para a implementação (SM-1/SM-4). Veja as fichas F-02 e F-03.' }),
      ]),
      h(
        'section',
        { class: 'card' },
        productFilterBar(products),
        list.length
          ? table(
              [
                { key: 'sku', label: 'SKU' },
                { key: 'desc', label: 'Descrição' },
                { key: 'category', label: 'Categoria' },
                { key: 'unit', label: 'Unidade' },
                { key: 'code', label: 'Código / etiqueta' },
                { key: 'price', label: 'Preço (ilustrativo)', num: true },
                { key: 'status', label: 'Estado' },
              ],
              list.map((p) => ({
                sku: h('code', null, p.sku),
                desc: p.desc,
                category: p.category,
                unit: p.unit === 'KG' ? badge('Por peso', 'info') : badge('Por unidade', 'neutral'),
                code: p.barcode ? h('code', null, p.barcode) : h('span', null, p.labelRule + ' · ' + p.labelCode),
                price: kz(p.price) + ' / ' + p.priceUnit,
                status: productStatus(p),
                _onClick: () => navigate('/produtos/' + p.sku),
              })),
              { label: 'Lista de produtos' },
            )
          : emptyState(
              'Nenhum produto corresponde à pesquisa',
              'Altere os filtros ou limpe a pesquisa.',
              button('Limpar filtros', {
                variant: 'primary',
                action: 'clear-filters',
                onClick: () => {
                  SMUX.state.products = { q: '', category: '', unit: '', status: '' };
                  SMUX.render();
                },
              }),
            ),
        h('p', { class: 'table-foot' }, list.length + ' de ' + products.length + ' produtos fictícios'),
      ),
    );
  };

  /** Barras decorativas: NÃO codificam o código e não são legíveis por um leitor. */
  function decorativeBars(code) {
    const bars = [];
    for (let i = 0; i < code.length; i += 1) {
      const w = (code.charCodeAt(i) % 3) + 1;
      bars.push(h('span', { class: 'bar w' + w }), h('span', { class: 'gap w' + (((i + 1) % 2) + 1) }));
    }
    return h('div', { class: 'barcode', 'aria-hidden': 'true' }, bars);
  }

  SMUX.screens.produto = function produto() {
    const sku = SMUX.state.route.parts[1];
    const p = tenant().products.find((x) => x.sku === sku);
    if (!p) {
      return h('div', { class: 'page' }, pageHeader('Produto', null, ['UI-CAT-02']), emptyState('Produto não encontrado', 'O produto não existe nesta empresa (resposta igual à de um recurso inexistente, CA-16.2).', button('Voltar à lista', { variant: 'primary', onClick: () => navigate('/produtos') })));
    }
    const dl = (pairs) => h('dl', { class: 'dl' }, pairs.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
    return h(
      'div',
      { class: 'page' },
      pageHeader(p.desc, 'Ficha de produto fictício', ['UI-CAT-02', p.unit === 'KG' ? 'F-03' : 'F-02'].concat(p.flows || []), [
        button('Voltar à lista', { onClick: () => navigate('/produtos') }),
        button('Editar', { disabled: true, title: 'Edição real fica para a implementação.' }),
        button('Inactivar', { disabled: true, title: 'Na operação, inactivar torna o produto não vendável. Não existe opção de eliminar (CA-02.5).' }),
      ]),
      p.notSellableReason ? alertBox('warn', 'Produto não vendável', p.notSellableReason) : null,
      h(
        'div',
        { class: 'grid grid-3' },
        h('section', { class: 'card' }, h('h2', null, 'Identificação'), dl([
          ['SKU', h('code', null, p.sku)],
          ['Descrição', p.desc],
          ['Unidade', p.unit === 'KG' ? 'KG — vendido por peso (3 casas decimais, CA-03.1)' : 'UN — quantidade inteira (CA-02.2)'],
          ['Categoria', p.category],
          ['Estado', productStatus(p)],
        ])),
        h('section', { class: 'card' }, h('h2', null, 'Preço e fiscalidade'), dl([
          ['Preço', h('span', null, kz(p.price) + ' / ' + p.priceUnit + ' ', illustrative())],
          ['Vigência', p.priceFrom],
          ['IVA', 'Preço com IVA incluído (proposta DP-SM0-08, não ratificada)'],
          ['Classificação fiscal', p.taxClass || h('span', { class: 'text-danger' }, 'Em falta')],
        ])),
        h(
          'section',
          { class: 'card' },
          h('h2', null, p.barcode ? 'Código de barras' : 'Etiqueta de balança'),
          p.barcode
            ? h('div', { class: 'barcode-box' }, decorativeBars(p.barcode), h('code', { class: 'barcode-text' }, p.barcode), h('p', { class: 'field-hint' }, 'Código fictício, sem estrutura GS1 presumida. As barras são decorativas: não codificam o código.'))
            : dl([
                ['Regra', p.labelRule + ' (fictícia, só no simulador)'],
                ['Código de etiqueta', h('code', null, p.labelCode)],
                ['Tara', p.tare + ' kg'],
                ['Leitura', h('a', { href: '#/balancas', class: 'link' }, 'Abrir simulador de balança')],
              ]),
        ),
      ),
      h(
        'section',
        { class: 'card card-note' },
        h('h2', null, 'Regras que o serviço aplicará (não simuladas aqui)'),
        h(
          'ul',
          { class: 'list' },
          h('li', null, 'SKU ou código de barras repetido na mesma empresa é recusado; o mesmo SKU noutra empresa é aceite (CA-02.1, F-16).'),
          h('li', null, 'Produto UN só aceita quantidades inteiras; «1,5» é recusado (CA-02.2).'),
          h('li', null, 'Sem classificação fiscal o produto não fica vendável (CA-02.3).'),
          h('li', null, 'Só regras de etiqueta aprovadas e activas; dois produtos não partilham o mesmo código na mesma regra (CA-03.2, CA-03.3).'),
        ),
      ),
    );
  };

  /* ================= Balanças (simulador, UI-ADM-04, UI-POS-11) ================= */

  SMUX.screens.balancas = function balancas() {
    const sc = SMUX.state.scale;
    const preset = data.scalePresets[sc.preset];
    const st = data.scaleStatuses[sc.status];
    const display = st.display || (sc.status === 'desligada' ? '-----' : preset.net);
    const setStatus = (key) => () => {
      sc.status = key;
      sc.label = null;
      sc.notice = null;
      SMUX.render();
    };
    const emit = (invalid) => () => {
      if (!st.accept) {
        sc.notice = { tone: 'error', text: st.reason };
      } else {
        sc.label = invalid ? preset.invalidLabel : preset.label;
        sc.notice = { tone: invalid ? 'warn' : 'success', text: invalid ? 'Etiqueta com controlo inválido emitida (para demonstrar a recusa CA-04.2).' : 'Etiqueta fictícia emitida.' };
      }
      SMUX.render();
    };
    const sendToPos = () => {
      SMUX.state.pendingScan = sc.label;
      navigate('/pos');
    };
    return h(
      'div',
      { class: 'page' },
      pageHeader('Balanças', 'Simulador visual. Nenhum protocolo real é presumido (DP-SM0-12, DP-SM0-13).', ['UI-ADM-04', 'UI-POS-11', 'F-03', 'F-04', 'SM-RQ-BAL-01 a 08']),
      h(
        'div',
        { class: 'grid grid-2' },
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Simulador BAL-SIM-01'),
          h(
            'div',
            { class: 'segmented', role: 'group', 'aria-label': 'Produto na balança' },
            Object.entries(data.scalePresets).map(([key, p]) =>
              button(p.product, {
                variant: sc.preset === key ? 'primary' : 'secondary',
                onClick: () => {
                  sc.preset = key;
                  sc.label = null;
                  sc.notice = null;
                  SMUX.render();
                },
              }),
            ),
          ),
          h(
            'div',
            { class: 'scale-device scale-' + st.tone },
            h('div', { class: 'scale-top' }, h('span', null, preset.product), status(st.label, st.tone)),
            h('div', { class: 'scale-display', 'aria-live': 'polite' }, amt(display), h('span', { class: 'scale-unit' }, ' kg')),
            h(
              'div',
              { class: 'scale-readings' },
              h('div', null, h('span', null, 'Bruto'), h('strong', null, amt(preset.gross) + ' kg')),
              h('div', null, h('span', null, 'Tara'), h('strong', null, amt(preset.tare) + ' kg')),
              h('div', null, h('span', null, 'Líquido'), h('strong', null, amt(preset.net) + ' kg')),
              h('div', null, h('span', null, 'Preço/kg'), h('strong', null, kz(preset.unitPrice))),
              h('div', null, h('span', null, 'Montante'), h('strong', null, kz(preset.amount)), illustrative()),
            ),
          ),
          h(
            'div',
            { class: 'segmented', role: 'group', 'aria-label': 'Estado simulado' },
            Object.entries(data.scaleStatuses).map(([key, s]) => button(s.label, { variant: sc.status === key ? 'primary' : 'secondary', onClick: setStatus(key), action: 'scale-' + key })),
          ),
          sc.notice ? alertBox(sc.notice.tone, null, sc.notice.text) : null,
          h(
            'div',
            { class: 'card-actions' },
            button('Emitir etiqueta', { variant: 'primary', onClick: emit(false), action: 'emit-label' }),
            button('Emitir etiqueta com controlo inválido', { onClick: emit(true) }),
          ),
        ),
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Etiqueta fictícia'),
          sc.label
            ? h(
                'div',
                { class: 'stack' },
                h(
                  'div',
                  { class: 'scale-label' },
                  h('div', { class: 'scale-label-head' }, cur().company.tradeName),
                  h('div', { class: 'scale-label-product' }, preset.product),
                  h('div', { class: 'scale-label-grid' }, h('span', null, 'Líquido'), h('strong', null, amt(preset.net) + ' kg'), h('span', null, 'Preço/kg'), h('strong', null, amt(preset.unitPrice)), h('span', null, 'Total'), h('strong', null, kz(preset.amount))),
                  h('code', { class: 'scale-label-code' }, sc.label),
                  h('div', { class: 'scale-label-foot' }, 'Formato fictício R-DEMO-01 · sem valor fiscal'),
                ),
                button('Enviar ao POS (leitura simulada)', { variant: 'accent', onClick: sendToPos, action: 'send-label' }),
                h('p', { class: 'field-hint' }, 'O POS recebe o código como um leitor que funciona como teclado. É preciso ter o caixa aberto.'),
              )
            : emptyState('Nenhuma etiqueta emitida', st.accept ? 'Emita uma etiqueta com a balança estável.' : st.reason),
        ),
      ),
      h(
        'div',
        { class: 'grid grid-2' },
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Regras de etiqueta (UI-ADM-04)'),
          table(
            [
              { key: 'rule', label: 'Regra' },
              { key: 'fields', label: 'Campos' },
              { key: 'products', label: 'Produtos associados' },
              { key: 'state', label: 'Estado' },
            ],
            [
              {
                rule: h('code', null, 'R-DEMO-01'),
                fields: 'Prefixo ETQ-DEMO · código de produto (5) · peso em gramas (5) · controlo (1)',
                products: '00042 Banana (demo) · 00043 Tomate (demo)',
                state: status('Activa (fictícia)', 'ok'),
              },
            ],
            { label: 'Regras de etiqueta' },
          ),
          h('p', { class: 'field-hint' }, 'Regra definida só no simulador; não representa nenhum fabricante nem norma. A regra real sai da documentação do equipamento escolhido (DP-SM0-12). Peso manual: proibido por omissão (PI-08).'),
        ),
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Equipamentos do posto (UI-POS-11)'),
          table(
            [
              { key: 'eq', label: 'Equipamento' },
              { key: 'kind', label: 'Tipo' },
              { key: 'state', label: 'Estado' },
            ],
            [
              { eq: 'LEI-SIM-01', kind: 'Leitor (funciona como teclado)', state: status('Pronto', 'ok') },
              { eq: 'BAL-SIM-01', kind: 'Balança (simulador)', state: status(st.label, st.tone) },
              {
                eq: 'IMP-SIM-01',
                kind: 'Impressora térmica 80 mm (simulador)',
                state: SMUX.state.printerFail ? status('Falha simulada', 'error') : status('Pronta', 'ok'),
              },
              { eq: 'GAV-SIM-01', kind: 'Gaveta (simulador)', state: status(SMUX.state.drawer === 'aberta' ? 'Aberta' : 'Fechada', 'ok') },
            ],
            { label: 'Equipamentos do posto' },
          ),
          h(
            'div',
            { class: 'card-actions' },
            button(SMUX.state.printerFail ? 'Repor impressora' : 'Simular falha da impressora', {
              onClick: () => {
                SMUX.state.printerFail = !SMUX.state.printerFail;
                SMUX.render();
              },
              action: 'toggle-printer',
            }),
          ),
          h('p', { class: 'field-hint' }, 'Só simuladores até haver modelos homologados (DP-SM0-13).'),
        ),
      ),
    );
  };

  /* ================= Stock: saldos, movimentos e saldo inicial (UI-STK-01, 02, 09) ================= */

  SMUX.screens.stock = function stock() {
    const c = cur();
    const st = c.stock;
    const t = tenant();
    const f18 = st.mode === 'f18' && t.id === 'A';
    const stage = f18 ? data.openingBalanceStages[st.stage] : null;
    const view = f18 ? stage : t.referenceStock;
    const setNotice = (tone, text) => {
      st.notice = { tone, text };
      SMUX.render();
    };
    const balanceTable = table(
      [
        { key: 'sku', label: 'SKU' },
        { key: 'desc', label: 'Produto' },
        { key: 'location', label: 'Local' },
        { key: 'balance', label: 'Saldo', num: true },
        { key: 'status', label: 'Situação' },
      ],
      view.balances.map((b) => ({ sku: h('code', null, b.sku), desc: b.desc, location: b.location, balance: b.balance === '—' ? '—' : amt(b.balance) + ' ' + b.unit, status: b.status })),
      { label: 'Saldos por produto e local' },
    );
    const movementTable = view.movements.length
      ? table(
          [
            { key: 'type', label: 'Tipo' },
            { key: 'sku', label: 'SKU' },
            { key: 'qty', label: 'Quantidade', num: true },
            { key: 'balance', label: 'Saldo', num: true },
            { key: 'reason', label: 'Motivo / origem' },
            { key: 'actors', label: 'Actores' },
            { key: 'state', label: 'Estado' },
          ],
          view.movements.map((m) => ({ type: h('code', null, m.type), sku: m.sku, qty: amt(m.qty), balance: amt(m.balance), reason: m.reason, actors: m.actors, state: m.state })),
          { label: 'Movimentos', dense: true },
        )
      : emptyState('Sem movimentos', 'Ainda não há movimentos de stock para esta empresa neste cenário.');

    let f18Panel = null;
    if (f18) {
      const actions = [];
      if (st.stage === 0) {
        actions.push(
          button('Registar saldo inicial de 48 UN (Gestor Demo C)', {
            variant: 'primary',
            action: 'register-opening',
            onClick: () => {
              st.stage = 1;
              setNotice('success', 'Saldo inicial registado com o motivo «Abertura da demonstração». Aguarda aprovação de outro actor.');
            },
          }),
        );
      }
      if (st.stage === 1) {
        actions.push(
          button('Aprovar como Supervisor Demo B (simulado)', {
            variant: 'primary',
            action: 'approve-opening',
            onClick: () => {
              st.stage = 2;
              setNotice('success', 'Movimento OPENING_BALANCE aprovado. Os dois actores ficam no histórico (CA-18.1).');
            },
          }),
          button('Aprovar como Gestor Demo C', { action: 'approve-self', onClick: () => setNotice('error', 'Recusado: quem regista não aprova (CA-18.1).') }),
        );
      }
      if (st.stage >= 2) {
        actions.push(
          button('Registar segundo saldo inicial', { action: 'second-opening', onClick: () => setNotice('error', 'Recusado: só existe um OPENING_BALANCE por produto e local. Correcções são ajustes de inventário (CA-18.2).') }),
          button('Ir à Frente de Caixa', { variant: 'accent', onClick: () => navigate('/pos') }),
        );
      }
      f18Panel = h(
        'section',
        { class: 'card card-accent' },
        h('h2', null, 'Cenário F-18 — etapa ' + (st.stage + 1) + ' de 4: ' + stage.title),
        h('p', null, 'Política proposta BLOQUEAR por omissão (DP-SM0-20, não ratificada): a venda de «Banana (demo)» sem saldo é recusada na Frente de Caixa, sem documento nem movimento (CA-18.3). A venda de 2 águas deixa o saldo em 46 (CA-18.4).'),
        st.notice ? alertBox(st.notice.tone, null, st.notice.text) : null,
        h('div', { class: 'card-actions' }, actions),
      );
    }

    return h(
      'div',
      { class: 'page' },
      pageHeader('Stock', f18 ? 'Cenário F-18: saldo inicial e venda sem stock.' : 'Saldos estáticos de referência. As vendas do protótipo não movimentam estes saldos.', ['UI-STK-01', 'UI-STK-02', 'UI-STK-09', 'F-18'], [
        t.id === 'A'
          ? button(f18 ? 'Ver saldos de referência' : 'Iniciar cenário F-18', {
              variant: f18 ? 'secondary' : 'primary',
              action: 'toggle-f18',
              onClick: () => {
                st.mode = f18 ? 'referencia' : 'f18';
                st.stage = 0;
                st.notice = null;
                SMUX.state.scenario = f18 ? null : 'F-18';
                SMUX.render();
              },
            })
          : null,
      ]),
      f18Panel,
      h('section', { class: 'card' }, h('h2', null, 'Saldos por produto e local'), balanceTable),
      h('section', { class: 'card' }, h('h2', null, 'Movimentos'), movementTable),
    );
  };

  /* ================= Documentos demonstrativos (UI-POS-07, reimpressão) ================= */

  SMUX.screens.documentos = function documentos() {
    const c = cur();
    const number = SMUX.state.route.parts[1];
    if (number) {
      const d = c.docs.find((x) => x.number === number);
      if (!d) {
        return h('div', { class: 'page' }, pageHeader('Documento', null, ['UI-POS-07']), emptyState('Documento não encontrado', 'Não existe nesta empresa (resposta igual à de um recurso inexistente, CA-16.2).', button('Voltar', { variant: 'primary', onClick: () => navigate('/documentos') })));
      }
      return h(
        'div',
        { class: 'page' },
        pageHeader('Documento ' + d.number, 'Pré-visualização para impressora térmica', ['UI-POS-07', d.ref || 'F-06'], [button('Voltar', { onClick: () => navigate('/documentos') })]),
        h('div', { class: 'doc-view' }, SMUX.documentReceipt(d, true), h('div', { class: 'stack' }, alertBox('info', '2.ª via', 'A reimpressão é marcada «2.ª VIA» e mantém os dados do momento da emissão (CA-01.6, SM-RQ-EMP-04).'))),
      );
    }
    const q = SMUX.state.docSearch.trim().toUpperCase();
    const found = q ? c.docs.filter((d) => d.number.toUpperCase() === q) : c.docs;
    return h(
      'div',
      { class: 'page' },
      pageHeader('Documentos demonstrativos', 'Emitidos nesta sessão da página, só em memória. Sem valor fiscal.', ['UI-POS-07', 'F-06', 'F-16']),
      h(
        'section',
        { class: 'card' },
        h(
          'div',
          { class: 'filter-bar', role: 'search' },
          h('input', {
            class: 'input input-search',
            type: 'search',
            placeholder: 'Número exacto, por exemplo DEMO-CX01-0001',
            value: SMUX.state.docSearch,
            'data-fkey': 'doc-q',
            'aria-label': 'Pesquisar documento por número',
            oninput: (e) => {
              SMUX.state.docSearch = e.target.value;
              SMUX.render();
            },
          }),
        ),
        found.length
          ? table(
              [
                { key: 'number', label: 'Documento' },
                { key: 'ref', label: 'Cenário' },
                { key: 'buyer', label: 'Adquirente' },
                { key: 'time', label: 'Hora' },
                { key: 'total', label: 'Total (ilustrativo)', num: true },
              ],
              found.map((d) => ({ number: h('code', null, d.number), ref: d.ref || '—', buyer: d.buyer, time: d.time, total: kz(d.total), _onClick: () => navigate('/documentos/' + d.number) })),
              { label: 'Documentos' },
            )
          : q
            ? emptyState('Documento não encontrado', 'Nenhum documento com esse número nesta empresa. A resposta é a mesma para um documento de outra empresa e para um inexistente (CA-16.2).')
            : emptyState('Ainda não há documentos', 'Conclua uma venda na Frente de Caixa para ver aqui o documento demonstrativo.', button('Abrir Frente de Caixa', { variant: 'primary', onClick: () => navigate('/pos') })),
      ),
    );
  };

  /* ================= Guia visual (componentes vivos) ================= */

  SMUX.screens.guia = function guia() {
    const swatch = (name, cls, note) => h('div', { class: 'swatch' }, h('span', { class: 'swatch-chip ' + cls }), h('strong', null, name), h('span', { class: 'muted' }, note));
    const co = cur().company;
    return h(
      'div',
      { class: 'page' },
      pageHeader('Guia visual', 'Componentes vivos do protótipo. Detalhe em docs/tasks/SM-UX-design.md.', ['Entregável 3']),
      alertBox('warn', 'Cores de referência provisórias', 'O guia oficial da marca do fornecedor do software não está disponível no repositório. Azul e laranja são referências de design, a substituir pelos valores oficiais (dependência registada).'),
      h(
        'section',
        { class: 'card' },
        h('h2', null, 'Cores'),
        h(
          'div',
          { class: 'swatches' },
          swatch('Azul estrutura', 'sw-blue', 'navegação, acções primárias'),
          swatch('Azul escuro', 'sw-blue-dark', 'cabeçalho do POS'),
          swatch('Laranja acção', 'sw-accent', 'acção principal (Pagar)'),
          swatch('Tinta', 'sw-ink', 'texto'),
          swatch('Texto secundário', 'sw-muted', 'legendas'),
          swatch('Fundo', 'sw-canvas', 'superfície'),
          swatch('Sucesso', 'sw-ok', 'estado'),
          swatch('Aviso', 'sw-warn', 'estado'),
          swatch('Erro', 'sw-error', 'estado'),
          swatch('Faixa de demonstração', 'sw-demo', 'UX-01'),
        ),
      ),
      h(
        'div',
        { class: 'grid grid-2' },
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Tipografia'),
          h('div', { class: 'type-sample type-display' }, 'Total 1 590,40 Kz'),
          h('div', { class: 'type-sample type-h1' }, 'Título de página 24'),
          h('div', { class: 'type-sample type-h2' }, 'Título de secção 16'),
          h('div', { class: 'type-sample' }, 'Texto de retaguarda 14 — Segoe UI / system-ui'),
          h('div', { class: 'type-sample type-pos' }, 'Linha do POS 18 — algarismos tabulares 0,742 kg'),
          h('div', { class: 'type-sample type-mono' }, 'Talão térmico 12 — Consolas'),
        ),
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Botões e atalhos'),
          h('div', { class: 'card-actions' }, button('Primária', { variant: 'primary' }), button('Secundária'), button('Discreta', { variant: 'ghost' }), button('Perigo', { variant: 'danger' }), button('Inactiva', { disabled: true })),
          h('div', { class: 'card-actions' }, button('Pagar', { variant: 'accent', size: 'xl', kbd: 'F10' }), button('Pesquisar', { size: 'lg', kbd: 'F1' })),
          h('p', { class: 'field-hint' }, 'Alvo táctil mínimo de 48 px no POS; atalho visível em cada botão.'),
        ),
      ),
      h(
        'div',
        { class: 'grid grid-2' },
        h(
          'section',
          { class: 'card' },
          h('h2', null, 'Estados e mensagens'),
          h('div', { class: 'card-actions' }, status('Aberta', 'ok'), status('Instável', 'warn'), status('Falha', 'error'), status('Fechada', 'off')),
          h('div', { class: 'card-actions' }, badge('Por peso', 'info'), badge('Por unidade'), badge('D2', 'warn'), badge('Produto final', 'off'), illustrative()),
          alertBox('info', 'Informação', 'Mensagem neutra.'),
          alertBox('success', 'Sucesso', 'Operação simulada concluída.'),
          alertBox('warn', 'Aviso', 'Requer atenção.'),
          alertBox('error', 'Erro', 'Mensagem genérica, sem dados sensíveis (D-154).'),
        ),
        h('section', { class: 'card' }, h('h2', null, 'Estado vazio e documento'), emptyState('Sem resultados', 'Estado vazio com acção.', button('Acção', { variant: 'primary' })), receipt({ company: co, branch: activeBranch(), title: 'EXEMPLO', total: '0,00' })),
      ),
    );
  };

  /* ================= Sobre, licença e suporte (UI-SYS-01) ================= */

  SMUX.screens.sobre = function sobre() {
    return h(
      'div',
      { class: 'page' },
      pageHeader('Sobre, licença e suporte', 'Única tela com a identidade do fornecedor do software (UX-02).', ['UI-SYS-01', 'SM-RQ-EMP-03']),
      h(
        'div',
        { class: 'grid grid-2' },
        h(
          'section',
          { class: 'card' },
          h('div', { class: 'vendor-mark', 'data-vendor': 'true' }, h('span', { class: 'vendor-name' }, 'KIL SYSTEM'), h('span', { class: 'vendor-product' }, 'KIL BUSINESS')),
          h('p', { class: 'muted' }, 'Logótipo oficial KIL SYSTEM não disponível no repositório: apresenta-se só o nome em texto. Não foi recriado nem substituído (dependência registada).'),
          h('dl', { class: 'dl' }, [
            [h('dt', null, 'Produto'), h('dd', null, 'KIL BUSINESS — protótipo navegável Supermercado/POS (SM-UX, D1)')],
            [h('dt', null, 'Natureza'), h('dd', null, 'Demonstração apenas (D-285, DP-SM0-29 (a)); sem valor fiscal; não validado pela AGT')],
            [h('dt', null, 'Licença'), h('dd', null, 'Não integrada: sem contrato do servidor de licenciamento (D-009, DP-SM0-28)')],
            [h('dt', null, 'Suporte'), h('dd', null, 'Contactos de suporte por definir pelo responsável; não inventados')],
          ]),
        ),
        h(
          'section',
          { class: 'card card-note' },
          h('h2', null, 'Fronteira do protótipo (SM-0-dependencies §3.5)'),
          h(
            'ul',
            { class: 'list' },
            h('li', null, 'Sem ligação à API local nem a qualquer serviço; política de segurança da página com connect-src ‘none’.'),
            h('li', null, 'Sem autenticação, RBAC, persistência, contratos operacionais nem biblioteca criptográfica.'),
            h('li', null, 'Dados fictícios só em memória; nada é gravado em disco.'),
            h('li', null, 'Montantes pré-calculados e marcados «ilustrativo»; nenhuma fórmula monetária.'),
            h('li', null, 'Documentos sem valor fiscal: sem certificação AGT, QR, hash nem séries reais.'),
          ),
        ),
      ),
    );
  };

})();
