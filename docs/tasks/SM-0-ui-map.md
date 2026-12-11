# SM-0 — Mapa de telas (sem implementação visual)

- Estado: **proposta.** Parte de [SM-0](SM-0.md). Lista telas, finalidade, conteúdo mínimo, acções, permissões e requisitos. **Não** define aspecto visual, componentes nem código, e **não** altera `apps/desktop` (missão §9).
- Revisto na [SM-0-R1](SM-0-R1.md):
  - classes de tela nas entregas aprovadas pela D-285: **D1** demonstração inicial, **D2** demonstração expandida, **PF** produto final;
  - autorização por segundo actor (C-07); permissão própria para limites (C-07);
  - divisão por valores (C-02); saldo inicial (C-05);
  - rastreabilidade de UI-STK-06 a 08 (RV-SM0M-23).
- Ponto de partida (verificado): `apps/desktop/src/renderer/navigation.ts` define as áreas demonstrativas «Visão geral», «Empresas», «Estabelecimentos», «Utilizadores», «Vendas», «Stock», «Contabilidade», «Configurações». As telas abaixo encaixam nessas áreas; o POS é proposto como modo de ecrã inteiro aberto a partir de «Vendas».

## 1. Regras transversais

| ID | Regra |
| --- | --- |
| UX-01 | Em demonstração, faixa permanente «SEM VALOR FISCAL — DEMONSTRAÇÃO» em todas as telas de venda e em todos os documentos e pré-visualizações. |
| UX-02 | O cabeçalho comercial mostra o logotipo e o nome comercial **da empresa cliente** activa; a marca KIL aparece só em UI-SYS-01 e na identificação do software. |
| UX-03 | Ocultar uma acção sem permissão é só conveniência: o serviço recusa sempre (D-161). A recusa mostra uma mensagem genérica (D-154). |
| UX-04 | O POS funciona por teclado e leitor: o foco volta sempre ao campo de leitura; atalhos para pagar, suspender, pesquisar e pedir supervisor. |
| UX-05 | Toda a tela mostra o estabelecimento e, no POS, o posto, o operador e o estado da sessão de caixa. |
| UX-06 | Os montantes são apresentados com duas casas e separadores portugueses; as quantidades por peso com três casas. A apresentação nunca recalcula valores (o serviço calcula). |
| UX-07 | Nenhuma tela lê ou escreve dados fora do tenant do contexto derivado da sessão; o renderer não acede ao serviço nem a equipamentos senão pela API mínima (E1.06-S1, E1.08). |
| UX-08 | Estados de equipamentos (leitor, balança, impressora, gaveta) visíveis no POS, sem bloquear a venda quando o equipamento não é necessário. |

## 2. Telas

### 2.1 POS (área «Vendas», modo de ecrã inteiro)

| ID | Tela | Conteúdo mínimo | Acções | Permissões (candidatas) | Fluxos |
| --- | --- | --- | --- | --- | --- |
| UI-POS-00 | Autenticação no posto | nome de utilizador, palavra-passe, posto | entrar; sair | — (E1.07-B/C) | F-05 |
| UI-POS-01 | Abertura de caixa | posto, operador, contagem do fundo por denominação | confirmar abertura | `pos.cash_sessions.open` | F-05 |
| UI-POS-02 | Venda | campo de leitura; linhas (produto, quantidade/peso, preço, desconto, total); total; adquirente; estado dos equipamentos; faixa UX-01 | ler/pesquisar; alterar quantidade; ler peso; desconto de linha e de documento; anular linha; suspender; anular venda; dividir conta; pagar | `pos.sales.create`, `pos.sales.discount`, `pos.sales.void`, `pos.sales.suspend` | F-04, F-06, F-07, F-09, F-12, F-17, F-18 |
| UI-POS-03 | Pagamento | total, em falta, linhas de pagamento (modalidade, montante, referência, pagador opcional), troco | acrescentar/remover linha; confirmar; voltar à venda | `pos.sales.create` | F-06, F-07, F-08 |
| UI-POS-04 | Vendas suspensas | lista (referência, operador, hora, total) | retomar; anular (supervisor) | `pos.sales.suspend` | F-09 |
| UI-POS-05 | Pesquisa de documento e devolução | pesquisa por número/data; linhas e quantidade ainda devolvível; motivo; destino do artigo; reembolso | pedir devolução | `pos.returns.create` | F-10 |
| UI-POS-06 | Autorização por segundo actor (diálogo) | operação, valor, motivo, identificação do supervisor; a sessão do operador mantém-se | autorizar; recusar | conforme a operação (`pos.returns.authorize`, `pos.sales.discount_override`, `pos.sales.void`, …); autorização de uso único ligada à operação ([SM-0 §9](SM-0.md#9-operações-e-permissões-proposta)); mecanismo pendente (DP-SM0-26): desenhar as variantes «credencial no posto» e «aprovação noutro posto» | F-09, F-10, F-11, F-12, F-17 |
| UI-POS-07 | Documento (pré-visualização e impressão) | modelo neutro com cabeçalho do cliente, linhas, resumo por taxa, pagamentos, marca de demonstração ou menções fiscais | imprimir; reimprimir «2.ª via» | `pos.sales.create`, `pos.reports.read` | F-06 |
| UI-POS-08 | Fecho de caixa | contagem por modalidade, esperado, divergência, vendas suspensas pendentes | iniciar fecho; confirmar | `pos.cash_sessions.close` | F-11 |
| UI-POS-09 | Sangria e reforço | montante, motivo | registar | `pos.cash.movements` | — |
| UI-POS-10 | Divisão de conta | D1: divisão **por artigos** (linhas da venda e vendas de destino, pagadores). PF: variante **por valores** (partes, adquirente por parte, soma exacta), desenhada mas inactiva até à SM-RQ-PAG-09 | mover linhas; confirmar divisão | `pos.sales.create` | F-08 |
| UI-POS-11 | Equipamentos do posto | estado e teste de cada porta | testar; reabrir ligação | `equipment.configure` (teste) | — |

### 2.2 Empresa e estabelecimento (áreas «Empresas», «Estabelecimentos», «Configurações»)

| ID | Tela | Conteúdo mínimo | Acções | Permissões | Fluxos |
| --- | --- | --- | --- | --- | --- |
| UI-ADM-01 | Cadastro comercial da empresa | razão social, nome comercial, NIF (só leitura fora de `DRAFT`, D-259), contactos, morada, logotipo, pré-visualização do cabeçalho | editar; carregar logotipo | `company.update` ou `company.branding.update` | F-01 |
| UI-ADM-02 | Perfil do estabelecimento | nome, código, sector (só leitura), contactos e morada próprios | editar | `branches.update` ou `branches.profile.update` | F-01 |
| UI-ADM-03 | Postos e equipamentos | postos do estabelecimento; perfil de equipamento por posto | criar posto; associar perfis aprovados | `equipment.configure` | — |
| UI-ADM-04 | Regras de etiqueta de balança | regras aprovadas e activas, campos, produtos associados | activar/desactivar regra aprovada | `equipment.configure` | F-03, F-04 |
| UI-ADM-05 | Modalidades de pagamento e limites | modalidades, referência obrigatória, limites de desconto, de divergência e de reembolso em numerário | editar | `pos.limits.manage` (permissão própria, candidata; **não** `catalog.prices.manage`, para que quem altera preços não alargue os próprios limites) | F-17 |

### 2.3 Catálogo (área «Stock», ou área própria «Catálogo» a decidir no design)

| ID | Tela | Conteúdo mínimo | Acções | Permissões | Fluxos |
| --- | --- | --- | --- | --- | --- |
| UI-CAT-01 | Lista de produtos | pesquisa, filtros (categoria, estado, unidade), SKU, código, preço | abrir; activar/inactivar | `catalog.products.read` | F-02 |
| UI-CAT-02 | Ficha de produto | identificação, unidade, códigos, categoria, classificação fiscal, embalagens, regra de etiqueta | criar; editar; inactivar | `catalog.products.manage` | F-02, F-03 |
| UI-CAT-03 | Categorias | árvore | criar; mover; inactivar | `catalog.products.manage` | — |
| UI-CAT-04 | Preços e promoções | listas, vigência, promoção (tipo aprovado) | alterar preço; criar promoção | `catalog.prices.manage`, `catalog.promotions.manage` | F-02, F-03 |
| UI-CAT-05 | Importação | escolha de ficheiro XLSX/CSV, modelo, pré-visualização, erros por linha | validar; confirmar | `catalog.import` | F-14 |
| UI-CAT-06 | Exportação | conjunto, formato (Excel, CSV, PDF) | exportar | `catalog.export` | — |

### 2.4 Stock e compras (área «Stock»)

| ID | Tela | Classe | Permissões | Fluxos |
| --- | --- | --- | --- | --- |
| UI-STK-01 | Saldos por produto e local | D1 | `catalog.products.read` | F-18 |
| UI-STK-02 | Movimentos (histórico com origem) | D1 | `catalog.products.read` | F-06, F-10, F-13, F-18 |
| UI-STK-03 | Recepção de mercadorias | D2 | `purchases.receipts.create` | F-13 |
| UI-STK-04 | Perdas e quebras | D2 | `stock.losses.create` | — |
| UI-STK-05 | Fornecedores | D2 | `purchases.suppliers.manage` | F-13 |
| UI-STK-06 | Inventário | D2 | `stock.counts.manage`, `stock.adjustments.approve` | — |
| UI-STK-07 | Transferências | D2 | `stock.transfers.manage` | — |
| UI-STK-08 | Encomendas | D2 | `purchases.orders.manage` | — |
| UI-STK-09 | Saldo inicial | D1 | `stock.opening_balances.create`, `stock.adjustments.approve` | F-18 |

### 2.5 Relatórios e sistema

| ID | Tela | Classe | Permissões | Fluxos |
| --- | --- | --- | --- | --- |
| UI-REL-01 | Relatório de caixa (intermédio e de fecho) | D1 | `pos.reports.read` | F-11 |
| UI-REL-02 | Vendas por período, operador, produto, categoria | D2 | `pos.reports.read` | — |
| UI-REL-03 | Stock e valorização | D2 / PF (valorização) | `pos.reports.read` | — |
| UI-SYS-01 | Sobre, licença e suporte (identidade KIL SYSTEM) | D1 | — | — |

## 3. Navegação proposta

```text
Visão geral
Empresas ──────────── UI-ADM-01
Estabelecimentos ──── UI-ADM-02 · UI-ADM-03 · UI-ADM-04
Utilizadores ──────── (E1.07-D3/D4: perfis e atribuições; fora da SM-0)
Vendas ────────────── [Abrir POS] → UI-POS-00 … UI-POS-11 · UI-REL-01 · UI-REL-02
Stock ─────────────── UI-CAT-01…06 · UI-STK-01…09 · UI-REL-03
Contabilidade ─────── (fase própria)
Configurações ─────── UI-ADM-05 · UI-SYS-01
```

## 4. Rastreabilidade requisitos → telas

| Requisito | Telas |
| --- | --- |
| SM-RQ-ARQ-01, 02, 09, 10 | todas (UX-03, UX-05, UX-07) |
| SM-RQ-ARQ-04 | UI-POS-00, UI-POS-01, UI-ADM-03 |
| SM-RQ-ARQ-03, 05 a 08, 14 | sem tela própria: requisitos estruturais verificados por revisão e testes (SM-0 §17.1) |
| SM-RQ-ARQ-11 | UI-POS-06 (actor do supervisor); auditoria sem tela no MVP |
| SM-RQ-EMP-01, 05 | UI-ADM-01 |
| SM-RQ-EMP-02 | UI-ADM-02 |
| SM-RQ-EMP-03 | UI-SYS-01, UI-POS-07 (identificação do software só na fase fiscal) |
| SM-RQ-EMP-04 | UI-POS-07 (2.ª via) |
| SM-RQ-EMP-06 | sem tela própria: revisão de modelos, *fixtures* e exemplos |
| SM-RQ-PRD-01 a 06, 12 a 14 | UI-CAT-01, UI-CAT-02, UI-CAT-03 |
| SM-RQ-PRD-08 | UI-CAT-02 (embalagens), UI-STK-03 (recepção) |
| SM-RQ-PRD-09 a 11 | UI-CAT-04, UI-POS-02, UI-ADM-05 (PRD-11: F-17) |
| SM-RQ-PRD-15 | UI-CAT-05 |
| SM-RQ-PRD-16 | UI-CAT-06 |
| SM-RQ-BAL-01 a 05, 07 | UI-ADM-04, UI-CAT-02, UI-POS-02, UI-POS-11 |
| SM-RQ-BAL-06 | sem tela própria: política aritmética verificada pelos vectores de SM-0 §11.3 |
| SM-RQ-BAL-08 | UI-POS-02, UI-POS-06 (D2) |
| SM-RQ-PRD-07 | UI-CAT-02 (variantes, D2) |
| SM-RQ-DEV-05 | UI-POS-05 (reembolso, D2) |
| SM-RQ-STK-08 | UI-REL-03 (custos e margens, D2) |
| SM-RQ-STK-09 | UI-STK-03, UI-CAT-02 (lotes e validade, D2) |
| SM-RQ-CX-01 | UI-POS-01 |
| SM-RQ-CX-02, 05 | UI-POS-08, UI-REL-01 |
| SM-RQ-CX-03 | UI-POS-06 (autorização por segundo actor) |
| SM-RQ-CX-04 | UI-POS-09 |
| SM-RQ-VND-01, 02, 04, 05 | UI-POS-02 |
| SM-RQ-VND-03 | UI-POS-02, UI-POS-04 |
| SM-RQ-PAG-01, 02, 06 a 08 | UI-POS-03, UI-ADM-05 |
| SM-RQ-PAG-03, 04 | UI-POS-03, UI-POS-10 |
| SM-RQ-PAG-09 | UI-POS-10, variante «por valores» (PF; desenhada, inactiva até à fonte fiscal PI-12) |
| SM-RQ-DEV-01 a 04 | UI-POS-05, UI-POS-06 |
| SM-RQ-STK-01, 02, 10 | UI-STK-01, UI-STK-02 |
| SM-RQ-STK-04, 05, 07 | UI-STK-03, UI-STK-04, UI-STK-05 |
| SM-RQ-STK-02 (transferências) | UI-STK-07 |
| SM-RQ-STK-03 | UI-STK-06 |
| SM-RQ-STK-06 | UI-STK-08 |
| SM-RQ-STK-11, 12 | UI-STK-09, UI-STK-02, UI-POS-02 (recusa da venda sem stock) |
| SM-RQ-EQP-01 a 06 | UI-POS-11, UI-ADM-03 |
| SM-RQ-FIS-01, 03 | sem tela própria: jurisdição e proibição de valores fiscais fictícios, verificadas por revisão |
| SM-RQ-FIS-02, 04, 05 | UI-POS-07 (UX-01) |
| SM-RQ-FIS-06 | UI-POS-05 |
| SM-RQ-REL-01 a 03 | UI-REL-01 a 03 |
| Requisitos só PF (crédito, AGT, SAF-T, TPA integrado, contagem cega…) e os D2 sem tela listada (variantes, embalagens na venda, lotes, valorização) | sem tela nas demonstrações, ou tela da entrega correspondente marcada acima |

## 5. Questões para o design das telas

- POS em ecrã inteiro ou janela; resolução mínima do posto do piloto.
- Ecrã tácil ou só teclado e leitor.
- Variantes a desenhar enquanto não houver decisão:
  - DP-SM0-19: vários pagadores (mecanismo 2) e divisão por artigos (mecanismo 3) na D1; a divisão por valores (mecanismo 4) desenhada como variante inactiva do produto final;
  - DP-SM0-04: modelo de documento de demonstração;
  - DP-SM0-26: mecanismo de autorização por segundo actor.
- No protótipo da SM-UX os valores são **pré-calculados e marcados «ilustrativo»**; o protótipo não faz aritmética e por isso não depende das DP-SM0-05 e 06 ([SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional)).
- Acessibilidade (contraste, tamanho de letra no POS) e idioma (português de Angola).
