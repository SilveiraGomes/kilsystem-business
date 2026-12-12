# SM-UX — Design e protótipo navegável Supermercado/POS (D1)

- Estado: **integrado na `main` pelo PR #80 (merge `2664fc6`), integração ratificada pela [D-288](../decisions.md).** Revisto pela [SM-UX-M](SM-UX-M.md) (GO condicionado), corrigido pela [SM-UX-R1](SM-UX-R1.md) (UXM-01 a UXM-08, [D-287](../decisions.md)) e confirmado pela revisão incremental [SM-UX-R1-M](SM-UX-R1-M.md) (GO). Fecho documental na [SM-UX-M-INT](SM-UX-M-INT.md). As secções seguintes descrevem a entrega original (`e278296`); as alterações da correcção estão na SM-UX-R1.
- Mandato: «KIL BUSINESS — SM-UX — Design e protótipo navegável Supermercado/POS — D1», decisão do responsável de 2026-12-11, ao abrigo da [D-286](../decisions.md) (5): GO para a SM-UX isolada, dentro da fronteira de [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional). Executor: Claude Code.
- Proibições respeitadas:
  - nenhuma alteração a `apps/desktop`, `services`, `packages/database`, migrações ou outros módulos de produção;
  - nenhuma dependência nova;
  - não inicia a SM-1 nem código comercial de produção;
  - não declara conformidade AGT.
- Regra de leitura: **(verificado)** = executado ou lido nesta sessão; **(não verificado)** = não confirmado, com o motivo.
- Documentos da entrega: este registo; [SM-UX-design](SM-UX-design.md) (mapa de navegação e guia visual); [`prototypes/sm-ux/README.md`](../../prototypes/sm-ux/README.md) (execução no Windows).

## 1. Preparação (verificado)

| Verificação | Resultado |
| --- | --- |
| `origin` | `https://github.com/SilveiraGomes/kilsystem-business.git` |
| `git fetch origin` | executado em 2026-12-11. A `main` avançou de `c4b89f4` (base do mandato, PR #78) para `f5204b1` (PR #79, SM-0-M-INT e D-286), que contém `c4b89f4` |
| Base da branch | `origin/main` = `f5204b1`: o mandato pede a `main` actualizada, e a D-286 que dá o GO só existe a partir deste commit |
| Worktree | isolada, `C:/KIL-WT/sm-ux`, branch nova `feat/sm-ux-supermarket-demo`; a árvore principal (`C:/KIL-BUSINESS`) não foi alterada |
| Node.js | `v24.22.3` isolado, igual a `.node-version`; `pnpm.cmd install --frozen-lockfile` com saída 0 |
| Leitura | `AGENTS.md`, `docs/architecture.md` (índice e secções de segurança do Electron e de isolamento), SM-0 (índice e §9, §11, §17, §18), SM-0-ui-map, SM-0-flows, SM-0-decisions, SM-0-dependencies (incluindo §3.5), SM-0-R1, SM-0-M-INT, D-284 a D-286 e o início de `project-status.md` |
| Recursos gráficos da marca | `git ls-files` sem nenhuma imagem no repositório e sem guia de marca. Não foram recriados nem substituídos (§6, DEP-UX-01 e DEP-UX-02) |
| `gh` | não instalado nesta máquina: o PR não é aberto por esta sessão (descrição em §10) |

## 2. Decisões de implementação dentro do mandato

| Tema | Escolha | Justificação |
| --- | --- | --- |
| Directório | `prototypes/sm-ux/`, fora de `apps/`, `services/` e `packages/` | O directório sugerido pelo mandato. Não está no `pnpm-workspace.yaml` nem no `tsconfig.json` e não tem `package.json`: nada do workspace o importa e ele não importa nada |
| Tecnologia | HTML, CSS e JavaScript clássico (sem módulos, sem compilação, sem dependências) | Abre com duplo clique a partir do disco no Windows. Fica impossível importar por engano código de produção, porque não há resolução de módulos. Também não exige dependências novas (AGENTS.md) |
| Barreira de rede | `Content-Security-Policy` com `default-src 'none'` e `connect-src 'none'` | O navegador recusa qualquer pedido, mesmo que alguém o acrescente ao código |
| Estado | um objecto JavaScript em memória; o recarregamento repõe tudo | Nenhum dado empresarial é gravado em disco nem no armazenamento do navegador |
| Montantes | texto pré-calculado nas *fixtures*; o carrinho, o pagamento, a divisão e o fecho **transitam** entre resultados prontos | Nenhuma fórmula monetária no protótipo. A coerência dos valores é conferida fora da página, em `scripts/validate.mjs`, com inteiros de cêntimos |
| Resumo por taxa | bloco reservado, sem base nem imposto | Os valores dependem das DP-SM0-06 e 07, que estão por decidir (mandato §3). Os descontos do F-17 aparecem com os valores publicados na SM-0-flows, com a menção «ARIT-DEMO-1 (proposta, não ratificada)» |
| Validação | `scripts/validate.mjs`, com o `jsdom` que já é devDependency da raiz | Fica fora do `pnpm check`, para não acoplar o protótipo à suite de produção (`vitest` só inclui `tests/**`) |
| Evidência | `scripts/capture-evidence.mjs` com o Microsoft Edge sem interface e perfil temporário próprio | Capturas reproduzíveis a partir das pré-definições |

Nenhuma destas escolhas é uma decisão arquitectural do produto. A integração futura em `apps/desktop` exige autorização própria (SM-0-dependencies §4).

## 3. Entregáveis

| N.º | Entregável | Onde |
| --- | --- | --- |
| 1 | Protótipo navegável executável localmente | [`prototypes/sm-ux/index.html`](../../prototypes/sm-ux/index.html) |
| 2 | Mapa de navegação D1 | [SM-UX-design §1](SM-UX-design.md#1-mapa-de-navegação-d1) |
| 3 | Guia visual: cores, tipografia, densidade, componentes | [SM-UX-design §2](SM-UX-design.md#2-guia-visual) e a tela viva «Guia visual» (`#/guia`) |
| 4 | Evidência visual das principais telas | [`prototypes/sm-ux/evidence/`](../../prototypes/sm-ux/evidence/) (35 capturas; índice em §8) |
| 5 | Instruções de execução no Windows | [`prototypes/sm-ux/README.md`](../../prototypes/sm-ux/README.md) |
| 6 | Matriz de rastreabilidade UI × F | §4 e §5 |
| 7 | Decisões e dependências pendentes | §6 |
| 8 | Limitações e conformidade com a §3.5 | §7 |

## 4. Rastreabilidade: telas UI da SM-0

Legenda: **Interactivo** = navegável e com estados simulados; **Visual** = desenhado e visível, sem interacção própria; **Não incluído** = fora da D1 ou fora do mandato. As capturas são as de §8.

| ID | Tela | Cobertura | Onde no protótipo | Fluxos | Captura |
| --- | --- | --- | --- | --- | --- |
| UI-POS-00 | Autenticação no posto | Interactivo (simulada: escolha de operador fictício, sem credenciais) | `#/pos` com a sessão fechada | F-05 | 09 |
| UI-POS-01 | Abertura de caixa | Interactivo (contagem pré-preenchida) | `#/pos` | F-05 | 10 |
| UI-POS-02 | Venda | Interactivo | `#/pos` | F-04, F-06, F-07, F-17, F-18 | 11–15, 18, 35 |
| UI-POS-03 | Pagamento | Interactivo (planos pré-calculados) | `#/pos/pagamento` | F-06, F-07, F-08 | 19–22 |
| UI-POS-04 | Vendas suspensas | Não incluído (D2): botão F7 visível e inactivo | — | F-09 | 12 |
| UI-POS-05 | Devolução | Não incluído (D2). O reembolso do F-10 só entra como valor de referência no fecho | — | F-10 | 28 |
| UI-POS-06 | Autorização por segundo actor | Interactivo, **supervisor simulado** (D-286 (2)); variantes «credencial no posto» e «aprovação noutro posto» (DP-SM0-26) | diálogo em `#/pos` e `#/fecho` | F-17, F-11 | 16, 17 |
| UI-POS-07 | Documento | Interactivo (imprimir simulado, falha simulada, 2.ª via) | `#/pos/documento`, `#/documentos` | F-06 | 25, 26 |
| UI-POS-08 | Fecho de caixa | Interactivo (contagens pré-definidas) | `#/fecho` | F-11 | 27 |
| UI-POS-09 | Sangria e reforço | Não incluído (CX-04 é D2); valores 0,00 no fecho | — | — | 27 |
| UI-POS-10 | Divisão de conta | Interactivo por artigos; **por valores visível e inactivo** | `#/pos/dividir` | F-08 | 23, 24 |
| UI-POS-11 | Equipamentos do posto | Interactivo (estados simulados; falha de impressora) | cabeçalho do POS; `#/balancas` | F-04 | 07, 12 |
| UI-ADM-01 | Cadastro comercial da empresa | Interactivo (edição e logotipo só em memória) | `#/empresa` | F-01 | 02 |
| UI-ADM-02 | Perfil do estabelecimento | Interactivo (estabelecimento activo; telefone próprio ou da empresa) | `#/empresa` | F-01 | 03 |
| UI-ADM-03 | Postos e equipamentos | Visual parcial: postos do estabelecimento e tabela de equipamentos; sem associação de perfis | `#/empresa`, `#/balancas` | — | 07 |
| UI-ADM-04 | Regras de etiqueta de balança | Visual (regra fictícia `R-DEMO-01`) | `#/balancas` | F-03, F-04 | 07 |
| UI-ADM-05 | Modalidades e limites | Não incluído como tela; os limites ilustrativos aparecem no contexto do desconto e do fecho | diálogos | F-17, F-11 | 16, 27 |
| UI-CAT-01 | Lista de produtos | Interactivo (pesquisa, filtros, estado vazio) | `#/produtos` | F-02 | 04, 05 |
| UI-CAT-02 | Ficha de produto | Visual (unidade e peso, código, categoria, preço, etiqueta) | `#/produtos/<SKU>` | F-02, F-03 | 06 |
| UI-CAT-03 | Categorias | Não incluído (só filtro por categoria) | `#/produtos` | — | 04 |
| UI-CAT-04 | Preços e promoções | Visual parcial: preço e vigência na ficha; promoções fora | `#/produtos/<SKU>` | F-02, F-03 | 06 |
| UI-CAT-05, 06 | Importação, exportação | Não incluído (D2) | — | F-14 | — |
| UI-STK-01 | Saldos | Interactivo (cenário F-18; saldos de referência estáticos fora dele) | `#/stock` | F-18 | 31 |
| UI-STK-02 | Movimentos | Interactivo (cenário F-18) | `#/stock` | F-18 | 31 |
| UI-STK-03 a 08 | Recepção, perdas, fornecedores, inventário, transferências, encomendas | Não incluído (D2) | — | F-13 | — |
| UI-STK-09 | Saldo inicial | Interactivo (registo, aprovação por outro actor, recusas) | `#/stock` | F-18 | 31 |
| UI-REL-01 | Relatório de caixa | Interactivo (emitir de novo dá os mesmos valores) | `#/fecho` | F-11 | 28 |
| UI-REL-02, 03 | Relatórios de vendas e de stock | Não incluído (D2 / PF) | — | — | — |
| UI-SYS-01 | Sobre, licença e suporte | Visual (única tela com a identidade KIL SYSTEM, só em texto) | `#/sobre` | — | 34 |
| — | Visão geral (dashboard) | Interactivo (indicadores fictícios, estado dos caixas, navegação) | `#/painel` | F-11 (valores) | 01, 29 |

Regras transversais: **UX-01** faixa em todas as telas e documentos; **UX-02** marca do cliente; **UX-04** foco no campo de leitura e atalhos; **UX-05** estabelecimento, posto, operador e sessão no cabeçalho; **UX-06** duas casas nos montantes e três nos pesos, sem recálculo; **UX-08** equipamentos visíveis sem bloquear a venda. Todas são verificadas pela validação (§9). **UX-03** e **UX-07** dependem do serviço: aqui só se mostram mensagens genéricas e não há serviço.

## 5. Rastreabilidade: fluxos F da SM-0

| Fluxo | Cenário no protótipo | Critérios demonstrados | Critérios só descritos (dependem do serviço) |
| --- | --- | --- | --- |
| F-01 | «Iniciar F-01» → `#/empresa` | CA-01.1 (cabeçalho só com dados do cliente); CA-01.2 (SVG, ficheiro grande, formato e imagem corrompida recusados sem alterar o logotipo); CA-01.3 (telefone da LOJA-02) | CA-01.4 a 01.6 (outro tenant, auditoria, 2.ª via com morada antiga) |
| F-02 | «Iniciar F-02» → ficha da água | lista, pesquisa, ficha, código, categoria, preço ilustrativo; produto inactivo e não vendável (CA-02.3, 02.5) | CA-02.1, 02.2 (unicidade e quantidade inteira pelo serviço) |
| F-03 | «Iniciar F-03» → ficha da banana | unidade KG, regra `R-DEMO-01`, código 00042, tara 0 | CA-03.1 a 03.3 |
| F-04 | «Iniciar F-04» → simulador | linha «Banana (demo) 0,742 kg × 1 200,00 Kz/kg = 890,40 Kz» (CA-04.1); controlo inválido (04.2); etiqueta desconhecida e produto inactivo (04.3); leitura repetida com aviso (04.4); balança instável ou negativa recusada (04.6) | CA-04.5 (preço codificado, DP-SM0-12) |
| F-05 | «Iniciar F-05» → `#/pos` | fundo de 10 000,00 por denominações; recusas CA-05.1 (posto ocupado), 05.2 (empresa fora de `ACTIVE`), 05.3 (concessão noutro estabelecimento) | CA-05.4, 05.5 (reinício e evento) |
| F-06 | «Iniciar F-06» | fusão de linhas (CA-06.7); 1 000,00 com troco 300,00; documento com cliente, linhas e «SEM VALOR FISCAL» (forma do CA-06.1); falha de impressão e 2.ª via (06.4); gaveta só com numerário (06.5) | CA-06.1 (numeração real), 06.2, 06.3, 06.6 |
| F-07 | «Iniciar F-07» | 1 000,00 + 590,40 `TPA-DEMO-0001` num documento (CA-07.1); finalização só com o total coberto (07.2); cartão acima do em falta recusado (07.3); linha `INCERTA` bloqueia (07.4) | CA-07.5 (repartição no fecho real) |
| F-08 | «Iniciar F-08» | variante A: 800,00 + 790,40, um documento, pedido de NIF remete para B (CA-08A.1, 08A.2); variante B: duas vendas e dois documentos, banana com `DEMO-NIF-0002`, soma conservada (08B.1, 08B.2); mecanismo 4 visível e inactivo | CA-08B.3 (repartição de desconto antes da divisão) |
| F-11 | «Iniciar F-11» | bloqueio de vendas; esperado 12 850,00 e cartão 1 380,80 (valores do exemplo, CA-11.1); relatório (11.2); falta acima do limite exige supervisor e motivo (11.3); sessão fechada não reabre (11.4); relatório reproduzível (11.5) | cálculo real a partir das vendas da sessão |
| F-16 | «Iniciar F-16» | outra empresa fictícia com cabeçalho, catálogo (mesmo SKU, descrição e preço próprios), stock e documentos próprios; documento da primeira «não encontrado», com a mesma resposta de um inexistente (forma de CA-16.1, 16.2) | isolamento real por tenant derivado da sessão (AGENTS.md; UX-07) |
| F-17 | «Iniciar F-17» | 5 % na água (665,00); 10 % na banana com supervisor simulado (801,36); auto-autorização recusada (CA-17.4); valores inválidos recusados (17.3); desconto de documento 50,00 repartido 22,68 + 27,32; total 1 416,36 (17.1, 17.2, 17.7); documento com descontos sem valores negativos (17.6) | CA-17.5, 17.8; imposto por linha (não apresentado, §2) |
| F-18 | «Iniciar F-18» → `#/stock` | `OPENING_BALANCE` com dois actores; quem regista não aprova (CA-18.1); segundo saldo recusado (18.2); banana sem saldo recusada (18.3); venda de 2 águas deixa 46 (18.4) | CA-18.5, 18.6 |

**Fora deste protótipo** (não pedidos no mandato ou fora da D1): F-09 (suspensão, D2), F-10 (devolução, D2), F-12 (anulação com supervisor; o botão «Anular venda» só limpa o carrinho simulado e diz que na operação exige supervisor), F-13, F-14 e F-15.

## 6. Decisões e dependências pendentes

Nada do que segue é decidido por esta tarefa. As variantes desenhadas são hipóteses de trabalho (SM-0-decisions §1).

| ID | Assunto | Estado no protótipo | Quem decide |
| --- | --- | --- | --- |
| DEP-UX-01 | Guia oficial da marca KIL (azul e laranja exactos, tipografia) | paleta **provisória** em *tokens* substituíveis; não existe no repositório | Responsável / titular da marca |
| DEP-UX-02 | Logótipo oficial KIL SYSTEM | **não recriado**; «Sobre» mostra só o nome em texto | Responsável / titular da marca |
| DP-SM0-04 | Modelo do documento de demonstração | variante (a): cabeçalho do cliente, faixa no início e no fim, série «DEMO», sem QR, *hash* nem certificação | Responsável |
| DP-SM0-19 | Mecanismos de pagamento | 1, 2 e 3 interactivos; 4 visível e inactivo | Responsável |
| DP-SM0-26 | Mecanismo de autorização por segundo actor | duas variantes desenhadas: «credencial no posto» e «aprovação noutro posto» | Responsável (depende de E1.07-C/E, D4, E1.08) |
| DP-SM0-12 | Estrutura da etiqueta; confirmação na leitura repetida; preço codificado | formato fictício `ETQ-DEMO-…`; leitura repetida cria linha e aviso, sem confirmação | Responsável, com o equipamento escolhido |
| DP-SM0-13 | Equipamentos homologados | só simuladores (`*-SIM-01`) | Responsável |
| DP-SM0-14 | Valores dos limites | desconto de 5 % e divergência de 20,00 Kz, **ilustrativos** | Responsável |
| DP-SM0-06, 07, 08 | Arredondamento, tabela de IVA, preço com IVA | resumo por taxa reservado; «IVA incluído» mostrado como proposta | Responsável, com fonte (PI-07) |
| DP-SM0-16 | Formato da numeração | `DEMO-CX01-0001`, ilustrativo e só em memória | Responsável |
| DP-SM0-20 | Política de stock negativo | `BLOQUEAR`, apresentada como proposta não ratificada | Responsável |
| DP-SM0-03 | Formatos e limite do logotipo | PNG e JPEG; SVG recusado; limite ilustrativo de 512 KB | Responsável |
| UX-P-01 | Mapa de atalhos do POS | F1, F3, F4, F6, F7, F9, F10, Esc; F5 e F12 evitados no navegador | Responsável, depois de ensaio com operadores |
| UX-P-02 | Área do catálogo: «Stock» ou «Produtos/Catálogo» (SM-0-ui-map §2.3) | entrada própria «Produtos» | Responsável |
| UX-P-03 | POS em ecrã inteiro ou janela; resolução mínima; ecrã táctil (SM-0-ui-map §5) | ecrã inteiro; desenhado para 1366–1440 px, verificado a 1280 × 720; alvos tácteis de 48/64 px. SM-UX-R1: mínimo de 44 px em todo o POS; verificado também a 1366 × 768 e 1920 × 1080 | Responsável, com o equipamento do piloto |
| UX-P-04 | Manter as 35 capturas PNG (cerca de 3,4 MB) no repositório | mantidas em `prototypes/sm-ux/evidence/`; **decidido pela D-287 (4)**: ficam no repositório, actualizadas, com 5 capturas novas (SM-UX-R1) | Decidido (D-287) |
| UX-P-05 | Integração do design em `apps/desktop` | **não iniciada**; exige autorização própria | Responsável |

## 7. Limitações e conformidade com a fronteira §3.5

### 7.1 Conformidade

| SM-0-dependencies §3.5 — protótipo da SM-UX | Estado | Evidência |
| --- | --- | --- |
| Telas fora de `apps/desktop` | **Cumprido** | tudo em `prototypes/sm-ux/`; diff da branch em §9 |
| Sem *imports* do serviço local nem de pacotes de persistência | **Cumprido** | scripts clássicos sem `import`/`require`; validação «sem imports», «sem pacotes @kil/*», «sem caminhos de produção» |
| Dados fictícios de SM-0-flows §1 | **Cumprido** | `src/fixtures.js`; dados acrescentados marcados «(demo)», com códigos `DEMO-*`, NIF `DEMO-NIF-*` e endereços `.invalid` |
| Valores pré-calculados e marcados «ilustrativo», sem aritmética | **Cumprido** | montantes em texto; validação «nenhum valor numérico nas fixtures» e «sem conversão/arredondamento numérico»; coerência conferida com inteiros de cêntimos só no script de validação |
| Faixa «SEM VALOR FISCAL — DEMONSTRAÇÃO» | **Cumprido** | em todas as telas e duas vezes em cada documento; verificado em todas as rotas, cenários e pré-definições |
| Nunca: gravação em disco de dados de empresas | **Cumprido** | sem armazenamento do navegador, cookies, descargas nem `createObjectURL`; o logotipo carregado fica em memória (`data:`) |
| Nunca: perfis ou permissões simulados em código de produção | **Cumprido** | operador e supervisor fictícios só nas *fixtures* do protótipo; nenhum ficheiro de produção alterado |
| Nunca: ligação ao serviço | **Cumprido** | CSP `connect-src 'none'`; armadilhas de rede no jsdom com zero chamadas |
| Nunca: identidade KIL no lugar do cliente | **Cumprido** | verificado em todas as rotas excepto `#/sobre`; documentos sem dados KIL |
| Mandato: sem biblioteca criptográfica | **Cumprido** | validação «sem criptografia» |
| Mandato: sem documentos com valor fiscal; sem AGT, QR, *hash* nem séries reais | **Cumprido** | modelo DP-SM0-04 (a); resumo por taxa reservado |
| Mandato: sem contas, permissões ou autoridade empresarial reais | **Cumprido** | autenticação e supervisor simulados, rotulados como tal |

### 7.2 Limitações

- **Não é um sistema operacional.** Não há transacções comerciais, numeração real, stock real nem persistência. Recarregar a página apaga tudo.
- **Combinações limitadas.** O carrinho só aceita as sequências pré-calculadas dos cenários (água, banana e as suas combinações, descontos do F-17). Fora delas, informa que não há resultado ilustrativo. Não há montante livre de pagamento nem quantidade livre.
- **Fecho e painel com valores de referência.** O fecho usa o conjunto do F-11 e não soma as vendas feitas na sessão; o painel é estático. Ambos o dizem na tela.
- **Stock estático** fora do cenário F-18.
- **Isolamento simulado.** A troca de empresa no F-16 simula outra sessão. Na operação, a empresa vem do contexto autenticado (AGENTS.md); o protótipo não demonstra isolamento técnico.
- **Imposto não apresentado.** O resumo por taxa fica reservado até às DP-SM0-06 e 07.
- **Código de barras decorativo.** As barras da ficha não codificam o código.
- **Hora do documento** lida do relógio local, só para apresentação.
- **Não verificado:**
  - uso com teclado físico, leitor de códigos real e ecrã táctil reais: os atalhos e as leituras foram exercitados com eventos sintéticos no jsdom, e as capturas no Edge sem interface;
  - leitores de ecrã;
  - Chrome e Firefox: só o Microsoft Edge 158 (capturas) e o jsdom 25 foram usados;
  - a confirmação, num navegador real, de que F1, F3 e F10 não disparam a acção do próprio navegador.
- *Actualização SM-UX-R1:* o ensaio em navegador real (`scripts/browser-check.mjs`, Edge e Chrome sem interface) passou a verificar o teclado, o foco, o `preventDefault` das teclas F, a CSP com efeito e as dimensões renderizadas. Continuam não verificados o equipamento físico, os leitores de ecrã, o Firefox e os aceleradores do navegador com interface ([SM-UX-R1 §6](SM-UX-R1.md#6-limitações-residuais-e-não-executado)).

## 8. Evidência visual

Capturas de `scripts/capture-evidence.mjs` (Microsoft Edge 158 sem interface, 1440 px de largura salvo indicação), em [`prototypes/sm-ux/evidence/`](../../prototypes/sm-ux/evidence/).

| Captura | Conteúdo | IDs |
| --- | --- | --- |
| 01-visao-geral | indicadores, caixas, alertas, documentos vazios | Visão geral |
| 02-empresa-cliente | cadastro, logotipo, pré-visualização do cabeçalho | UI-ADM-01, F-01 |
| 03-empresa-loja02-telefone | LOJA-02 sem telefone: documento com o da empresa | UI-ADM-02, CA-01.3 |
| 04-produtos-lista | lista com unidade e peso, estados | UI-CAT-01 |
| 05-produtos-estado-vazio | pesquisa sem resultados | UI-CAT-01 |
| 06-produto-por-peso | ficha da banana, regra de etiqueta | UI-CAT-02, F-03 |
| 07-balanca-etiqueta | simulador estável, etiqueta, regras, equipamentos | UI-ADM-04, UI-POS-11, F-04 |
| 08-balanca-instavel | estado instável, sem etiqueta | CA-04.6 |
| 09-pos-autenticacao-erro | autenticação simulada, concessão noutro estabelecimento | UI-POS-00, CA-05.3 |
| 10-pos-abertura-fundo | fundo por denominações | UI-POS-01, F-05 |
| 11-pos-carrinho-vazio | carrinho vazio com códigos de demonstração | UI-POS-02 |
| 12-pos-venda-f07 | 2 águas e banana, 1 590,40 | UI-POS-02, F-04, F-07 |
| 13-pos-etiqueta-invalida | recusa por controlo inválido | CA-04.2 |
| 14-pos-f18-sem-saldo | banana recusada sem saldo | CA-18.3 |
| 15-pos-pesquisa | pesquisa (F1) | UI-POS-02 |
| 16-supervisor-credencial-no-posto | supervisor simulado, variante 1 | UI-POS-06, F-17 |
| 17-supervisor-outro-posto | supervisor simulado, variante 2 | UI-POS-06, DP-SM0-26 |
| 18-descontos-f17 | linhas 642,32 e 774,04, total 1 416,36 | F-17 |
| 19-pagamento-numerario-troco | 1 000,00, troco 300,00 | UI-POS-03, F-06 |
| 20-pagamento-misto | numerário e cartão | F-07 |
| 21-pagamento-tpa-incerto | linha INCERTA bloqueia | CA-07.4 |
| 22-varios-pagadores | Pagador 1 e Pagador 2, um documento | F-08 A |
| 23-divisao-por-artigos | duas vendas, soma conservada | UI-POS-10, F-08 B |
| 24-divisao-por-valores-inactiva | mecanismo 4 visível e inactivo | SM-RQ-PAG-09 (PF) |
| 25-documento-f07 | documento demonstrativo | UI-POS-07 |
| 26-documento-f17-descontos | descontos por linha e de documento | UI-POS-07, CA-17.6 |
| 27-fecho-divergencia | falta acima do limite | UI-POS-08, CA-11.3 |
| 28-relatorio-fecho | relatório com autorização | UI-REL-01 |
| 29-f16-outra-empresa | outra empresa fictícia | F-16 |
| 30-f16-documento-nao-encontrado | documento da primeira empresa «não encontrado» | CA-16.2 |
| 31-stock-f18-saldo-inicial | saldo inicial pendente de aprovação | UI-STK-09, F-18 |
| 32-cenarios | selecção de cenários | — |
| 33-guia-visual | componentes vivos | entregável 3 |
| 34-sobre-licenca | identidade KIL SYSTEM em texto | UI-SYS-01 |
| 35-pos-venda-1280x720 | POS a 1280 × 720 | UX-P-03 |

As 35 capturas foram regeneradas pela SM-UX-R1 sobre o código corrigido; as versões originais continuam no commit `e278296`. As capturas 36 a 40 (cenários com o guia recolhido e aberto em três resoluções, diálogo do supervisor a 1280 × 720) estão descritas na [SM-UX-R1 §5](SM-UX-R1.md#5-evidência-visual).

## 9. Validação

Executada em 2026-12-11 na worktree `C:/KIL-WT/sm-ux`, com Node.js `v24.22.3`.

| Verificação | Resultado |
| --- | --- |
| `node prototypes/sm-ux/scripts/validate.mjs` | **saída 0: 337/337** verificações aprovadas. Fronteira 157 (padrões proibidos em 8 ficheiros da página, CSP, ausência no workspace e no `tsconfig.json`); legibilidade 32 (25 pares de contraste WCAG, tamanhos mínimos, alvo táctil, sem efeitos); fixtures 44 (linhas, descontos, totais, transições, pagamentos, divisão, fecho, abertura, balança e repartição do F-17, com inteiros de cêntimos); fluxos 102 (16 rotas × 2 estados de sessão, ligações da navegação, 12 cenários, 37 pré-definições, F-01 a F-18, atalhos, estados vazios); carga 2. Zero chamadas de rede ou de armazenamento e zero erros de JavaScript |
| Mutação da validação | 3 defeitos introduzidos e repostos: total errado em `fixtures.js` (4 falhas detectadas); `fetch` e faixa removida em `core.js` (94 falhas). Os dois ficheiros foram repostos a partir de cópias, com SHA-256 confirmado igual ao original, e a validação voltou a 337/337 |
| ESLint dos ficheiros do protótipo | `pnpm.cmd exec eslint prototypes` com saída 0 durante o desenvolvimento; o `pnpm lint` (`eslint .`) do `check` abrange `prototypes/` e passou nos dois `check` abaixo |
| Capturas | 35 PNG gerados; perfil temporário `%TEMP%\kil-smux-evidence-*` criado e removido pelo script, com remoção confirmada |
| Revisão visual das capturas | feita pela autoria nesta sessão. Corrigidos: subtítulos que não quebravam, cabeçalho do POS a 1280 px, alinhamento das colunas numéricas |
| `git diff --check` | limpo (saída 0), com os ficheiros novos incluídos por `git add -N`. Nos 13 ficheiros de texto: zero bytes CR, zero BOM e zero caracteres de controlo. Há ainda 35 PNG |
| `pnpm.cmd check` #1 | **saída 1.** `lint` e `typecheck` passaram. Nos testes: 2 *timeouts* de 5 s em testes que esta branch não altera, `[ED-D05]` (`crypto-primitives-ed25519-differential`) e `[R-S08]` (`installation-recovery`), com 2.175 aprovados e 2 falhas esperadas. Isolados, os dois passam (2 ficheiros, 3 testes, 4,7 s) |
| `pnpm.cmd check` #2 | **saída 0 em 319 s.** 38/38 ficheiros de teste, 2.177 aprovados e 2 falhas esperadas, 13 *builds*, zero *timeouts*. Houve 39 avisos PD-65 (33 repetições e 6 desistências) e os 9 caminhos `kil-business-infra-*` não existiam no fim |

**Não executado:** revisão independente SM-UX-M; ensaio manual com teclado, leitor, ecrã táctil e leitor de ecrã; outros navegadores (§7.2).

## 10. Publicação e descrição do PR

Branch `feat/sm-ux-supermarket-demo`, publicada no `origin` sem merge. A confirmação do *push* (`git rev-parse HEAD` igual a `git ls-remote origin refs/heads/feat/sm-ux-supermarket-demo`) fica no relatório de entrega, porque não pode constar do próprio commit. Pedido de integração para abrir pelo responsável: <https://github.com/SilveiraGomes/kilsystem-business/compare/main...feat/sm-ux-supermarket-demo>.

```markdown
## SM-UX — protótipo navegável Supermercado/POS (D1)

Protótipo isolado e demonstrativo da D1, ao abrigo da D-286 (5) e da
fronteira de SM-0-dependencies §3.5.

- `prototypes/sm-ux/`: HTML, CSS e JavaScript sem dependências nem
  compilação; abre a partir do disco no Windows. CSP sem rede
  (`connect-src 'none'`); estado só em memória; montantes pré-calculados
  e marcados «ilustrativo»; faixa «SEM VALOR FISCAL — DEMONSTRAÇÃO».
- Telas: empresa cliente e logotipo, visão geral, produtos, balanças
  (simulador), stock e saldo inicial, Frente de Caixa (abertura, venda,
  descontos com supervisor simulado, pagamentos 1–3, divisão por artigos,
  divisão por valores inactiva), documento demonstrativo, fecho e relatório,
  sobre e licença.
- Cenários F-01 a F-08, F-11, F-16, F-17 e F-18.
- `scripts/validate.mjs` (337 verificações: fronteira, fixtures,
  legibilidade, navegação e fluxos em jsdom) e `scripts/capture-evidence.mjs`
  (35 capturas).
- `docs/tasks/SM-UX.md` (rastreabilidade, pendências, conformidade) e
  `docs/tasks/SM-UX-design.md` (mapa de navegação e guia visual).

Sem alterações a `apps/desktop`, `services`, `packages`, migrações ou
dependências. Não inicia a SM-1. Cores KIL provisórias: guia de marca e
logótipo oficiais não disponíveis (DEP-UX-01, DEP-UX-02).

Gate seguinte: revisão independente SM-UX-M (isolamento, identidade
comercial do cliente, fidelidade aos requisitos, navegação).
**Não fazer merge sem o GO expresso do responsável.**

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

## 11. Gate seguinte

Revisão independente **SM-UX-M**, com especial atenção a:
- isolamento do protótipo (§7.1, `scripts/validate.mjs`);
- identidade comercial do cliente;
- fidelidade aos requisitos (§4, §5);
- qualidade da navegação (capturas e execução local).

A SM-1 e qualquer código comercial de produção continuam sem autorização.

*Actualização:* a SM-UX-M concluiu com GO condicionado (UXM-01 a UXM-13). A correcção [SM-UX-R1](SM-UX-R1.md) ([D-287](../decisions.md)) trata UXM-01 a UXM-08. O gate seguinte é a revisão incremental independente desses oito achados e a decisão expressa do responsável sobre o PR #80.
