# SM-UX-M — Revisão independente do protótipo navegável Supermercado/POS (D1)

- Estado: **revisão concluída — veredicto GO condicionado** (ver §1). Documento de revisão; **não altera** o protótipo, não regista decisões e não autoriza merge, operação nem a SM-1.
- Objecto revisto: [SM-UX](SM-UX.md), [SM-UX-design](SM-UX-design.md) e o código de [`prototypes/sm-ux/`](../../prototypes/sm-ux/README.md) (PR #80, Draft), contra [SM-0](SM-0.md), [SM-0-flows](SM-0-flows.md), [SM-0-ui-map](SM-0-ui-map.md), [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional), D-285 e D-286.
- Escala de gravidade (a do repositório): **Bloqueante**, **Alto**, **Médio**, **Baixo**, **Informativo**.
- Regra de leitura: **(verificado)** = executado ou lido nesta revisão; **(não verificado)** = não confirmado, com o motivo. Nada do que a autoria afirma foi aceite sem repetição.
- **Método dos ensaios no navegador (declaração honesta):** conduzidos por **scripts próprios do revisor** através do Chrome DevTools Protocol (WebSocket nativo do Node 24) sobre Microsoft Edge 158.0.4370.61 e Google Chrome 158.0.8127.108 **sem interface** (`--headless=new`), com perfis temporários próprios. Os eventos de teclado e rato são `Input.dispatchKeyEvent` / `Input.dispatchMouseEvent` / `Input.dispatchTouchEvent` (chegam ao navegador como eventos de utilizador, ao contrário dos eventos sintéticos do jsdom da autoria), **mas não são um teclado, um rato nem um ecrã táctil físicos**. Os scripts e as capturas ficaram numa pasta temporária que foi removida no fim (D-128); o método e os resultados ficam descritos aqui. Não há capturas versionadas por esta revisão.

## Metadados

| Campo | Valor |
| --- | --- |
| Branch revista | `feat/sm-ux-supermarket-demo` (PR #80, Draft) |
| Commit revisto | `e27829613741821578e41f90d9a2f44c780f4f33` (confirmado em `origin` pelo agente principal; `HEAD` da worktree de revisão igual, verificado com `git rev-parse HEAD`) |
| Base | `f5204b1bf0de8a8d20b5916f58b64f2e36f8a7b3` = `origin/main` (`git merge-base origin/main HEAD`, `git rev-parse origin/main` e `git ls-remote origin refs/heads/main` iguais após `git fetch origin`; a `main` não avançou; `ls-remote` da branch da autoria = `e278296…`) |
| Branch documental | `docs/sm-ux-m-review`, worktree `C:/KIL-WT/sm-ux-m` (a worktree da autoria `C:/KIL-WT/sm-ux` não foi tocada) |
| Data | 2026-12-11 |
| Revisor | sessão independente `kil-independent-reviewer` (distinta da sessão autora) |
| Ambiente | Windows 11; Node.js `v24.22.3` (`.node-version`), pnpm 9.15.9; `pnpm.cmd install --frozen-lockfile` na worktree nova (saída 0, 21,7 s) antes do `check` |
| Artefacto | só este ficheiro; nenhum ficheiro versionado foi alterado de forma permanente (mutações repostas, SHA-256 confirmados); sem commit, *push* nem merge |

## 1. Veredicto geral

**GO condicionado** para a integração do PR #80 **como protótipo demonstrativo isolado** (nenhum achado Bloqueante ou Alto).

| Âmbito | Parecer | Condição |
| --- | --- | --- |
| Integrar o PR #80 (protótipo isolado, dados fictícios) | **GO condicionado** | Resolver (ou aceitar expressamente como pendência registada) os 5 achados Médios UXM-01 a UXM-05; decidir UX-P-04 (35 PNG, 3,4 MB); aprovação explícita do responsável |
| Usar o protótipo em demonstração a operadores ou clientes | **GO condicionado** | UXM-01, UXM-02 e UXM-03 corrigidos: afectam directamente a operação por teclado e a visibilidade do botão «Pagar» na via de entrada recomendada (cenários) |
| Homologação de equipamento, ergonomia táctil real ou acessibilidade assistiva | **NÃO verificado** | Ver «Ensaios não executados» (§4.3) |
| SM-1 e código comercial de produção | **NO-GO** (não autorizado por esta revisão) | Ver §10 |

**Razão principal.** A fronteira da §3.5 está cumprida e foi confirmada por execução: nos dois navegadores, a CSP bloqueia efectivamente rede, WebSocket, `eval`, scripts e estilos inline e imagens externas; o único pedido de rede da página são os 8 ficheiros locais; não há armazenamento, cookies, IndexedDB nem Cache API; o DOM é construído com `textContent` (injecção de HTML na razão social, no SKU da rota e no nome de ficheiro do logotipo não executou nada); `window.print()` nunca é chamado. Os defeitos encontrados são de **usabilidade e acessibilidade por teclado** e de **cobertura da validação**, não de isolamento.

## 2. Achados

**0 Bloqueantes, 0 Altos, 5 Médios, 3 Baixos, 5 Informativos** (13 no total).

| ID | Gravidade | Resumo | Ficheiro:linha |
| --- | --- | --- | --- |
| UXM-01 | Médio | `ArrowUp`/`ArrowDown` são sempre capturadas com `preventDefault()` em `#/pos*`, também com o foco num `<select>`: o operador do login e o supervisor/motivo dos diálogos não se alteram pelo teclado | `src/app.js:176-179` |
| UXM-02 | Médio | Os diálogos de desconto, desconto de documento e supervisor não recebem foco, não prendem o Tab e não tornam o fundo inerte; o campo de leitura do fundo continua activo e processa leituras com o diálogo aberto | `src/pos.js:569-575` (só a pesquisa tem `data-autofocus`, `:604`); `src/app.js:122-156` |
| UXM-03 | Médio | Nos cenários (via de entrada recomendada), o guia aberto por defeito empurra o botão «Pagar» para fora da janela (fundo a 848–872 px em 1366×768 e em 1280×720); só se alcança por rolagem interna ou por F10 | `src/scenarios.js:123`; `src/app.js:81-105`; `assets/styles.css:1285-1288, 1343-1348` |
| UXM-04 | Médio | Lacunas da validação: 3 de 16 mutações não detectadas (F-keys sem `preventDefault`; botão `.btn-xl` a 30 px; CSP `img-src https:`); alvo táctil verificado só pela variável CSS; CSP verificada por subcadeias; nada de foco, layout ou CSP real; fora do `pnpm check` | `scripts/validate.mjs:83-85, 126` |
| UXM-05 | Médio | Linhas da tabela de produtos são focáveis (`tabindex="0"`) mas **Enter/Espaço não fazem nada**; só o rato abre a ficha | `src/core.js:300` |
| UXM-06 | Baixo | Alvos abaixo de 44 px no POS: «Sair do POS» 109×36, «Ocultar passos»/«Terminar» 112×28 e 78×28, «Simular posto já com sessão aberta» 290×36, «Pedir supervisor» 36 px de altura; retaguarda a 36–42 px | `src/pos.js:282, 393-400, 1295`; `src/app.js:88-100`; `assets/styles.css:773-777` |
| UXM-07 | Baixo | `#/…?preset=__proto__` lança `TypeError` e `%` mal formado lança `URIError` sem captura; `?preset=constructor` navega para «Página não encontrada». Sem impacto de segurança (nada persiste); a aplicação recupera na navegação seguinte | `src/scenarios.js:202-205`; `src/core.js:132` |
| UXM-08 | Baixo | O ícone decorativo «∅» dos estados vazios tem contraste de 1,83:1 (única falha em 37 estados × texto renderizado) | `assets/styles.css:697-700`; `src/core.js:181` |
| UXM-09 | Informativo | Limitações declaradas mas relevantes para a expectativa de uma demonstração: o «cadastro» de produtos é só leitura (sem criação/edição); a venda só aceita as sequências pré-calculadas; o fecho usa o conjunto F-11 fixo, não as vendas feitas | `SM-UX.md` §4, §7.2 |
| UXM-10 | Informativo | As 35 capturas foram feitas com pré-definições `ev-*` (faixa do cenário fechada); não mostram a situação de UXM-03. As 9 capturas vistas coincidem com o comportamento observado | `evidence/` |
| UXM-11 | Informativo | Servido por `http://127.0.0.1` nesta máquina o antivírus (Kaspersky) injecta *scripts* e reescreve a CSP (acrescenta fontes a `connect-src 'none'`, que passa a ser ignorado). Não é defeito do protótipo, mas a página só é representativa por `file://`, como o README indica | — |
| UXM-12 | Informativo | O talão é uma pré-visualização: `@media print` só ajusta a faixa; Ctrl+P imprimiria a página inteira, não 80 mm. Sem impressora real, sem homologação | `assets/styles.css:1915-1919` |
| UXM-13 | Informativo | `validate.mjs` fica fora do `pnpm check` e da CI; o `pnpm check` #1 desta revisão falhou por *timeout* num teste que a branch não altera (PD-65, ver §4.1) | `package.json`, `vitest.config.ts:20` |

### Detalhe e evidência reproduzível

**UXM-01 (Médio).** `onKeyDown` faz `e.preventDefault()` para qualquer `ArrowUp/ArrowDown` quando `route.parts[0] === 'pos'` (`app.js:175-179`), **antes** de verificar o diálogo ou o elemento focado. Cenário: `#/pos` sem sessão → focar o `<select data-fkey="login-op">` → `ArrowDown`. Resultado: valor inalterado (`op-a` → `op-a`), evento com `defaultPrevented = true`. Igual no `<select data-fkey="sup-who">` do diálogo de supervisor (F-17, desconto de 10 %). Reproduzido em Edge e Chrome. Contorno: rato ou Espaço. Correcção: tratar as setas só quando o alvo não é `select`, `input` nem `textarea` e não há diálogo; mover o `preventDefault()` para depois dessas guardas. Acrescentar asserção `defaultPrevented` ao `validate.mjs`.

**UXM-02 (Médio).** `modalFrame` (`pos.js:569-575`) não define foco inicial nem armadilha; apenas `searchModal` tem `data-autofocus` (`:604`). Cenário: F-17 com 2 águas e banana → `F4`. O `document.activeElement` continua a ser `#scan` (fora do diálogo). Com o diálogo do supervisor, 14 `Tab` seguidos percorreram **só** elementos fora do diálogo (Sair do POS, Ver passos, Terminar, scan, Adicionar, mosaicos, F1…F10), sem nunca entrar nele. O fundo não é `inert`. Com o diálogo de desconto aberto, escrever um código no campo de leitura e Enter foi processado (mensagem «Leitura fora dos cenários ilustrativos» por trás do diálogo); noutra venda poderia alterar o carrinho enquanto se escolhe o desconto. Contraria SM-UX-design §2.5 («Diálogo: foco no primeiro campo»). Correcção: focar o primeiro controlo ao abrir, `Tab` circular, `inert` no fundo, ignorar leituras com diálogo aberto, devolver o foco ao invocador (hoje devolve-o ao campo de leitura, o que é bom).

**UXM-03 (Médio).** `startScenario` abre o guia por defeito (`scenarios.js:123`); a faixa fica entre o cabeçalho e o POS e o `.pos` é o contentor com `overflow:auto` dentro de `.shell-pos{height:100vh;overflow:hidden}`. Medido nos dois navegadores com os cenários F-06, F-07 e F-17 iniciados pela interface: fundo do botão «Pagar» a **848 px (F-07, F-17) e 872 px (F-06)** com janela de 768 e de 720 px (6/6 combinações). Também nas pré-definições `ev-desconto-final` (1366×768 e 1280×720), `ev-pos-f18` e `ev-supervisor` (1280×720). Sem faixa, o fluxo real cabe (fundo a 718 px em 1366×768). Não há perda de função (F10, ou rolagem do contentor), mas o total e o botão principal deixam de estar juntos no ecrã na via que o README recomenda («Comece por Cenários»). Correcção: guia recolhido por defeito no POS, ou botões de acção fixos na base da coluna, ou faixa fora do fluxo vertical.

**UXM-04 (Médio, validação).** Mutações aplicadas por esta revisão ao protótipo e à validação (§5). Detalhes: (a) `scripts/validate.mjs:126` só testa `--touch-h` (uma variável CSS), pelo que reduzir `.btn-xl` para 30 px passou com 337/337; (b) a CSP é conferida por subcadeias escolhidas (`:83-85`), logo `img-src 'self' data: https:` (permitiria *beacons* de imagem) passou com 337/337; (c) o jsdom não aplica CSP, foco real, layout nem `preventDefault` (a remoção do `preventDefault` das F-keys passou); (d) a falha de `window.print()` foi apanhada apenas por acaso (`Not implemented: window.print` do jsdom como erro de JavaScript), não por uma regra; (e) a validação não faz parte do `pnpm check`. Correcção: asserções explícitas (CSP completa por igualdade, tamanho real por `getBoundingClientRect` num navegador, `defaultPrevented`, proibir `window.print`), ou ensaio CDP como o desta revisão guardado em `scripts/`.

**UXM-05 (Médio).** `table()` atribui `onclick` e `tabindex="0"` às linhas com `_onClick` (`core.js:300`), sem tratar `keydown`. Cenário: `#/produtos` → `Tab` até uma linha → Enter ou Espaço → permanece em `#/produtos`; o clique do rato vai para `#/produtos/DEMO-AGUA-15`. Falha de operação por teclado (WCAG 2.1.1) na retaguarda. Correcção: tratar Enter/Espaço ou usar uma ligação `<a>` na primeira célula.

**UXM-06 a UXM-08 (Baixos).** Medidos por `getBoundingClientRect` (alvos) e por contraste calculado sobre os estilos renderizados (§4.2). Em UXM-07, `presets[id]` não valida a existência própria (`Object.hasOwn`) e `decodeURIComponent` não está protegido; reproduzido com `#/painel?preset=__proto__`, `#/painel?preset=%E0%A4%A` e `#/empresa?x=%`. Nos 3, a página seguinte (`#/produtos`) renderizou normalmente.

## 3. Isolamento técnico e matriz de conformidade (SM-0-dependencies §3.5)

### 3.1 Verificações de isolamento (todas executadas)

| Verificação | Método | Resultado |
| --- | --- | --- |
| Sem *imports* nem comunicação com `apps/`, `packages/`, `services/` | `Grep` de `import`, `require`, `@kil/`, caminhos de produção em `src/`, `index.html`, `scripts/`; execução no navegador | **Cumprido.** Scripts clássicos (`<script src>`), sem módulos; `validate.mjs` importa só `jsdom` e módulos `node:` |
| Sem API local, HTTP, `fetch`, XHR, WebSocket, EventSource, `sendBeacon`, *workers* | `Grep` + sondas executadas na página (Edge e Chrome, `file://`) + `Network.requestWillBeSent` | **Cumprido.** Pedidos listados: `index.html`, `assets/styles.css`, `src/{fixtures,core,screens,pos,scenarios,app}.js` e, após carregar um PNG, a `data:` URL do logotipo. Zero pedidos a outras origens. `fetch` (externo e ao próprio ficheiro), XHR, WebSocket, *worker* e `blob:` foram **bloqueados pela CSP** (mensagens `violates the following Content Security Policy directive` no `Log.entryAdded`) |
| Sem armazenamento (disco, cookies, `localStorage`, `sessionStorage`, IndexedDB, Cache API) | `Grep` + leitura na página, antes e depois de percorrer todos os fluxos | **Cumprido.** `localStorage.length = 0`, `sessionStorage.length = 0`, `document.cookie = ""`, `indexedDB.databases() = []`, `caches.keys() = []`. `FileReader` só lê o logotipo para `data:` em memória; sem `createObjectURL`, sem descargas |
| Estado exclusivamente em memória | `src/core.js:62-101` (`initialState`/`resetState`); recarregamento | **Cumprido** |
| Sem credenciais reais, RBAC, autoridade empresarial nem cripto | leitura de `pos.js:343-401` (palavra-passe `disabled`), `Grep` de `crypto`; `validate.mjs` | **Cumprido.** Operadores e supervisores são entradas das *fixtures* com `allowed`/`canAuthorize` **só dentro do protótipo**; nenhum ficheiro de produção |
| Montantes pré-calculados, sem aritmética monetária em *float* | `Grep` de `parseFloat|parseInt|Number(|toFixed|Math.|Intl`; leitura de `pos.js`, `core.js`; total 2 480,80 após 4 leituras = valor do estado `a2bb` | **Cumprido.** `Math.max/min` só para índices (`pos.js:57, 250`); `padStart` só para numeração e hora; `amt()` só troca espaços; os totais são texto das *fixtures* e cada total mostra a etiqueta «ilustrativo» |
| Sem documentos fiscais reais | leitura de `core.js:234-280`; talões renderizados | **Cumprido.** Série «DEMO (demonstração)», sem QR, *hash* nem ATCUD; resumo por taxa «reservado»; faixa no início e no fim |
| Eficácia da CSP | `index.html:11-14`; sondas no Edge e no Chrome por `file://` | **Eficaz.** Bloqueados: `fetch`, XHR, WebSocket, `eval`, `new Function`, *script* inline, atributo `style` inline, imagem `http:` externa, *worker* `blob:`/ficheiro. Permitida: imagem `data:` (logotipo). Limitações da meta CSP: sem `frame-ancestors`/`sandbox`; ver UXM-04 (`img-src` não é protegido pela validação) e UXM-11 |
| Construção do DOM | `Grep` de `innerHTML|outerHTML|insertAdjacent|document.write` = 0; `h()` usa `textContent`/`createTextNode`/`setAttribute` (`core.js:19-41`) | **Cumprido.** Ensaio no navegador: razão social `<img src=x onerror=…><script>…</script>`, SKU `#/produtos/<img src=x onerror=…>` e nome de ficheiro com marcas → 0 elementos injectados, `window.__x`/`__y` por definir |
| Logotipo | `screens.js:99-129`; ensaio com 7 ficheiros | **Cumprido.** SVG (`.svg`), SVG com `<script>` disfarçado de `.png`, GIF, PNG corrompido e PNG > 512 KB recusados, logotipo anterior mantido, nenhum *script* executado; PNG válido aceite como `data:image/png;base64` e propagado ao cabeçalho. Validação por `file.type`/nome **e** descodificação por `Image()`; imagem em `<img>` (não executa *scripts*). Não há URL externo |
| Fora de `prototypes/sm-ux/` | `git diff --stat f5204b1..e278296`: 50 ficheiros | 46 em `prototypes/sm-ux/` (incluindo 35 PNG) e 4 em `docs/` (`implementation-plan.md` 1 linha, `project-status.md` +16, `tasks/SM-UX.md`, `tasks/SM-UX-design.md`). **Nenhum** em `apps/`, `services/`, `packages/`, migrações, `package.json` ou `pnpm-lock.yaml` |
| Incluído em *workspace*/build/lint | `pnpm-workspace.yaml` (`apps/*`, `services/*`, `packages/*`), `tsconfig.json`, `package.json`, `vitest.config.ts` (`tests/**`), `eslint.config.mjs` | **Não incluído** em *workspace*, `tsconfig` nem *build* nem testes. **Incluído no ESLint** (`eslint .` cobre `prototypes/**/*.js|mjs` com as regras `recommended`); passou no `check` |

### 3.2 Matriz de conformidade SM-0-dependencies §3.5 (protótipo da SM-UX)

| Requisito da §3.5 | Estado | Evidência desta revisão |
| --- | --- | --- |
| Telas fora de `apps/desktop` | **Cumprido** | `git diff --stat` (§3.1) |
| Sem *imports* do serviço local nem de pacotes de persistência | **Cumprido** | `Grep`; 8 pedidos só a ficheiros locais |
| Dados fictícios de SM-0-flows §1 | **Cumprido** | NIF `DEMO-NIF-*`, telefones `+244 000 000 0xx`, correio `*.invalid`, moradas fictícias (`fixtures.js:372-421`) |
| Valores pré-calculados e marcados «ilustrativo», sem aritmética | **Cumprido** | §3.1; ver UXM-09 para a limitação resultante |
| Faixa «SEM VALOR FISCAL — DEMONSTRAÇÃO» | **Cumprido** | presente em todas as telas percorridas no navegador (retaguarda, POS, diálogos) e duas vezes em cada talão (`/pos/documento`: ≥ 2 ocorrências, verificado) |
| **Nunca:** gravação em disco de dados de empresas | **Cumprido** | armazenamento a zero; logotipo só em memória |
| **Nunca:** perfis ou permissões simulados em código de produção | **Cumprido** | nenhum ficheiro de produção alterado; simulados só nas *fixtures* |
| **Nunca:** ligação ao serviço | **Cumprido** | CSP efectiva; 0 pedidos externos |
| **Nunca:** identidade KIL no lugar do cliente | **Cumprido** | «KIL» ausente de todas as telas e talões percorridos, excepto `#/sobre` (verificado em `/empresa`, `/produtos`, F-16 e nos talões; a validação cobre 16 rotas × 2 estados e 37 pré-definições) |
| Mandato: sem biblioteca criptográfica | **Cumprido** | `Grep` |
| Mandato: sem documentos com valor fiscal, AGT, QR, *hash*, séries reais | **Cumprido** | talões inspeccionados |
| Mandato: sem contas, permissões ou autoridade empresarial reais | **Cumprido** | «Palavra-passe» e «Credencial» desactivadas («Não pedida: …simulada») |

**Nenhuma violação da fronteira §3.5 encontrada.**

## 4. Resultados

### 4.1 Validação automatizada (por esta ordem, nunca em paralelo)

| Verificação | Resultado |
| --- | --- |
| `node prototypes/sm-ux/scripts/validate.mjs` | **saída 0, 337/337** (fronteira 157, legibilidade 32, carga 2, fixtures 44, fluxos 102). Repetido no fim, após as mutações repostas: 337/337 |
| O que a validação realmente verifica | Cadeias e *regex* sobre as fontes; coerência aritmética das *fixtures* em inteiros de cêntimos (esta parte é sólida e independente do código do protótipo); fluxos em jsdom com eventos sintéticos e *traps* de rede/armazenamento. **Não verifica:** CSP real, foco real, layout, tamanhos reais, `preventDefault`, contraste dos elementos efectivamente renderizados (só pares de variáveis), compatibilidade de navegador. Ver UXM-04 |
| `git diff --check` | saída 0 |
| `git diff --check f5204b1 e278296` | saída 0 |
| `pnpm.cmd check` **#1** | **saída 1** (238 s). `lint` e `typecheck` passaram; nos testes: **38 ficheiros, 37 aprovados, 1 falhou**, 2.176 aprovados, 1 falhado, 2 falhas esperadas. Falhou `tests/local-sessions.test.ts > [S41] never yields a usable session when the service stops during creation` por *timeout* de 5 000 ms (5 490 ms), teste que esta branch não altera. O `build` não chegou a correr. Padrão PD-65 já conhecido |
| `pnpm.cmd check` **#2** | **saída 0** (257 s): 38/38 ficheiros, **2.177 aprovados, 2 falhas esperadas (2.179)**, *builds* concluídos |
| Registo | Ambas as execuções ficam registadas; a #2 não anula a #1. A falha da #1 é em `tests/local-sessions.test.ts`, sem relação com `prototypes/` (que o `vitest` nem inclui: só `tests/**`); **não foi isolada nem repetida sozinha** nesta revisão (não verificado se passa isolado) |

### 4.2 Ensaios no navegador (conduzidos via CDP; ver método no topo)

Todos por `file://` (modo recomendado). Edge 158.0.4370.61 e Chrome 158.0.8127.108, sem interface.

| Ensaio | Edge | Chrome |
| --- | --- | --- |
| Isolamento/CSP/armazenamento (13 verificações, §3.1) | 13/13 | 12/13 aprovadas; a 13.ª foi um falso negativo do meu *script* (codificação do texto procurado), o texto esperado estava presente (verificado) |
| Fluxos D1 pela interface com eventos reais (empresa e logotipo, produtos, balança, POS por teclado, venda por leitura, pesquisa F1, F3, F4, F6, F-17 com supervisor, F-07 misto e TPA incerto, documento, imprimir, F-08 A e B, divisão por valores inactiva, fecho F-11, F-16, F-18, XSS) | **79/81** (execução 2; a execução 1 teve 78 verificações e 4 falhas, 2 delas erros dos meus seletores, corrigidos, e as outras 2 as mesmas de baixo) | **79/81** |
| Falhas reais dos fluxos | UXM-01 (2 verificações) | UXM-01 (2 verificações) |
| Resoluções 1280×720, 1366×768, 1920×1080 × 37 pré-definições = 111 combinações: *scroll* horizontal e elementos cortados | **0** | **0** |
| «Pagar» e total visíveis sem rolar (111 combinações) | falha em 4 combinações (UXM-03) | idem |
| Cenários pela interface (F-06, F-07, F-17) × 2 resoluções: «Pagar» visível | **0/6** (UXM-03) | não repetido |
| Contraste renderizado ≥ 4,5:1 (3:1 texto grande) em 37 estados | falha só do «∅» (UXM-08) | idem |
| Estrutura de acessibilidade (rótulos, nomes de botões e ligações, `alt`, 1 `h1`, 1 `main`, ids únicos) em 37 estados | **0 problemas** | **0 problemas** |
| Indicador de foco visível nos 12 elementos tabuláveis do POS (venda) | todos visíveis (contorno laranja de 3 px) | idem |
| Diálogo: armadilha de foco | **falha** (UXM-02) | idem |
| Emulação táctil (`setTouchEmulationEnabled` + `setEmitTouchEventsForMouse`, toques `Input.dispatchTouchEvent`): produto rápido, «Pagar», plano, registar, confirmar até ao documento | **3/3** | **3/3** |
| Consola (`Runtime.consoleAPICalled`, `exceptionThrown`, `Log.entryAdded`) durante os fluxos | 0 excepções, 0 erros | idem |
| Rede (`Network.requestWillBeSent`) | só `file:` e `data:` | idem |
| `window.print`/`window.open` (substituídos por contadores antes dos fluxos) | 0 chamadas | 0 chamadas |
| Mutações | ver §5 | — |

**Medições (Edge, 1366×768):** alvos do POS (carrinho): «Pagar» 400×64, campo de leitura 791×64, «Adicionar» 103×64, produtos rápidos 196×64, botões de acção 196×48 (cumprem os 48/64 px declarados); «Sair do POS» 109×36 (UXM-06). Tabulações do campo de leitura até «Pagar»: 10 (ordem: Adicionar, mosaicos, F1, F3, F4, F6, F9, Anular, Pagar) (há F10 como atalho). Foco: volta ao campo de leitura após cada leitura, após erro, após fechar o diálogo por Esc, após escolher na pesquisa e após abrir o caixa (verificado).

**Teclado.** F1, F3, F4, F6, F9, F10, Esc, Enter, ↑/↓ funcionam na venda; F10 não emite com linha INCERTA nem com diálogo aberto; F10 no login e com carrinho vazio não navega. Só as setas tiveram o `defaultPrevented` registado explicitamente (`true`). Para as F-keys, o `preventDefault()` está no código (`app.js:178`) mas a mutação M2 mostra que não há cobertura, e a supressão do comportamento do navegador **não foi verificada** em navegador com interface (§4.3).

**Comparação com as 35 capturas (amostra de 9 vistas: 12, 16, 21, 25, 27, 34, 35 e as minhas equivalentes).** Coerentes com o comportamento observado (totais 1 590,40 e 2 480,80, plano misto, TPA INCERTA com «Confirmar e emitir» desactivado, talão com faixa e identidade do cliente, fecho com falta de 50,00, «Sobre» com «KIL SYSTEM» só em texto). Divergência de contexto: as capturas não incluem a faixa do cenário aberta (UXM-10).

### 4.3 Ensaios não executados

- Leitor de código de barras físico; teclado físico (os eventos CDP não substituem o comportamento de *buffering* de um leitor real nem de *key repeat*).
- Ecrã táctil físico (só emulação).
- Leitor de ecrã (NVDA, Narrador): a verificação de rótulos é estrutural (atributos), não de anúncio.
- Firefox (não instalado); Safari.
- Comportamento por defeito das F-keys (F1 ajuda, F3 pesquisa, F10 menu) em Edge/Chrome **com interface**: os aceleradores do navegador não passam pelo CDP.
- Impressora térmica real; homologação de equipamento; qualquer ensaio de 80 mm físico.
- *Zoom* de 200 %, modo de alto contraste do Windows, texto aumentado.
- Servir por `http://` (invalidado pelo antivírus, UXM-11; só `file://` é conclusivo).
- Repetição isolada do teste [S41] do `check` #1.
- `pnpm audit` (sem dependências novas nesta branch; não pedido).

## 5. Mutações

Aplicadas uma a uma (SHA-256 registado, mutação aplicada, `validate.mjs`, reposição, SHA-256 confirmado igual). 16 mutações; **todos os ficheiros repostos com SHA igual** e a árvore ficou limpa (`git diff HEAD` vazio).

| # | Mutação | Detectada | Por |
| --- | --- | --- | --- |
| M1 | `window.print()` no botão «Imprimir» (`pos.js`) | **Sim, por acaso** (336/337) | erro de JavaScript do jsdom «Not implemented: window.print»; não há regra explícita |
| M2 | Retirar `preventDefault()` das teclas do POS (`app.js`) | **Não** (337/337) | **lacuna (UXM-04)** |
| M3 | `.btn-xl` com `min-height: 30px` (`styles.css`) | **Não** (337/337) | **lacuna (UXM-04)**; só se verifica a variável |
| M4 | CSP `connect-src *` na meta (o 1.º ensaio atingiu o comentário do HTML e foi descartado) | Sim (336/337) | «CSP contém connect-src 'none'» |
| M5 | Remover `script-src 'self'` | Sim (336/337) | «CSP contém script-src 'self'» |
| M6 | CSP `img-src 'self' data: https:` | **Não** (337/337) | **lacuna (UXM-04)** |
| M7 | Aceitar SVG no logotipo | Sim (336/337) | F-01 «SVG recusado» |
| M8 | `cur()` sempre devolve a empresa A | Sim (336/337) | F-16 «cabeçalho da empresa B» |
| M9 | Autorizar a própria operação (supervisor) | Sim (336/337) | F-17 «auto-autorização não recusada» |
| M10 | Permitir emitir com TPA incerto | Sim (336/337) | F-07 «INCERTA não bloqueia (CA-07.4)» |
| M11 | Retirar o regresso do foco ao campo de leitura | Sim (334/337) | F-05 e F-07 «foco…» (3 falhas) |
| M12 | Retirar a faixa final do talão | Sim (336/337) | F-06 «marca de demonstração» |
| M13 | `localStorage.setItem` por nome dinâmico no arranque | Sim (336/337) | *trap* de armazenamento |
| M14 | `fetch` por nome dinâmico (`window['fe'+'tch']`) | Sim (335/337) | *regex* de URL externo e *trap* de `fetch` |
| M15 | Banana vendável sem saldo (F-18) | Sim (336/337) | F-18 «banana sem saldo aceite» |
| M16 | Telefone do talão ignora o da empresa | Sim (336/337) | F-01 CA-01.3 |

Resumo: 13 detectadas (1 por acaso), **3 não detectadas** (M2, M3, M6). As mutações de regras de negócio e de isolamento (M7 a M10, M15, M16) são todas apanhadas, e a coerência aritmética das *fixtures* é robusta.

## 6. Migração real

Não aplicável: sem persistência nem migrações; a branch não altera `packages/database` nem migrações.

## 7. Cumprimento da autorização (SM-UX, mandato e D-286 (5))

| Requisito / restrição | Estado |
| --- | --- |
| GO só para a SM-UX isolada, fora de `apps/desktop`, sem dependências novas | **Cumprido** (`package.json` e `pnpm-lock.yaml` inalterados) |
| Não iniciar a SM-1 nem código comercial de produção | **Cumprido** |
| Não declarar conformidade AGT | **Cumprido** («sem valor fiscal», «não validado pela AGT») |
| Fronteira §3.5 | **Cumprida** (§3.2) |
| Cenários D1: empresa, logotipo, contactos, estabelecimento | **Cumprido** (F-01 verificado, incl. CA-01.2 e CA-01.3) |
| Cadastro e pesquisa de produtos | **Parcial**: pesquisa e filtros interactivos; a ficha é só leitura (UXM-09) |
| Produtos por peso e leitura de etiquetas | **Cumprido** (CA-04.1, 04.2, 04.3, 04.4, 04.6) |
| Abertura de caixa, venda, descontos, supervisor simulado | **Cumprido** nas sequências pré-calculadas (CA-05.x, 06.7, 17.x) |
| Pagamento único e misto, vários pagadores, divisão por artigos | **Cumprido** (CA-06.x, 07.1 a 07.4, 08A.x, 08B.1, 08B.2) |
| Divisão por valores visível e inactiva | **Cumprido** (botão `disabled`, painel tracejado «Produto final — inactivo», sem activar) |
| Talão demonstrativo com «SEM VALOR FISCAL — DEMONSTRAÇÃO» | **Cumprido**; impressão só simulada (`window.print` nunca chamado) |
| Fecho de caixa | **Cumprido** com o conjunto F-11 de referência (CA-11.1 a 11.5) |
| Saldo inicial de stock e isolamento entre empresas | **Cumprido** (CA-18.1 a 18.3, F-16 CA-16.1 e CA-16.2 na forma visual); «não encontrado» do documento da outra empresa é indistinguível do inexistente |
| Montantes pré-calculados | **Cumprido** |
| Identidade comercial fictícia; KIL só em «Sobre» | **Cumprido** |
| Documentação coerente com o código | **Cumprido**, com a nota de UXM-10 (capturas) e a reserva de que a afirmação «Dialog: foco no primeiro campo» (SM-UX-design §2.5) só vale para a pesquisa (UXM-02) |
| Descrição do PR guardada no ficheiro da tarefa | **Cumprido** (`SM-UX.md` §10) |

## 8. Problemas de UX a corrigir

Por prioridade (ver §2): (1) setas bloqueadas nos `<select>` (UXM-01); (2) diálogos sem foco, sem armadilha e com leitura activa por trás (UXM-02); (3) «Pagar» fora da janela com o guia do cenário aberto (UXM-03); (4) linhas de produtos focáveis sem activação por teclado (UXM-05); (5) alvos < 44 px no cabeçalho do POS e na faixa de cenário (UXM-06); (6) contraste do ícone «∅» (UXM-08); (7) excepções de `preset` e de URI mal formado (UXM-07).

Pontos positivos verificados: leitura por Enter com regresso consistente do foco; total de 44 px e botão «Pagar» laranja dominantes; erro de leitura com `role="alert"` e texto claro («Código não encontrado… Nenhuma linha acrescentada»); resultado de TPA incerto claramente bloqueante (botão «Confirmar e emitir» desactivado e F10 sem efeito); pagamento misto, vários pagadores e divisão por artigos distinguidos como planos separados e sem duplicação visual; divisão por valores tracejada e identificada como produto final; nenhum *scroll* horizontal nas 111 combinações; contraste de todo o texto renderizado ≥ 4,5:1 excepto o ícone decorativo.

## 9. Recomendações de melhoria visual

- Recolher o guia do cenário por defeito dentro do POS, ou ancorar as acções («Pagar») na base da coluna direita (UXM-03).
- Dar ao «Sair do POS» e aos botões da faixa de cenário a altura de 48 px, ou escondê-los do modo operador.
- Substituir o «∅» por um ícone com contraste ≥ 3:1 (`--line-strong` não chega).
- Mostrar no mosaico/linhas a etiqueta «ilustrativo» junto dos montantes do carrinho, não só do total (coerência com a §3.5).
- Acrescentar uma folha de estilo de impressão de 80 mm para o talão, para que a «impressão» manual (Ctrl+P) corresponda ao que se anuncia, **sem** afirmar homologação (UXM-12).
- Reforçar a distinção visual do mecanismo 4 (já bom) com a mesma etiqueta nos separadores e nos cartões.
- Os valores de cor são provisórios (DEP-UX-01): ao receber o guia oficial, repetir a verificação de contraste renderizado desta revisão.

## 10. Dependências, decisões pendentes e marca

| ID | O que é (confirmado em `SM-UX.md` §6) | Estado | Nota desta revisão |
| --- | --- | --- | --- |
| DEP-UX-01 | Guia oficial da marca KIL (azul e laranja exactos, tipografia). Paleta provisória em *tokens* substituíveis | **Pendente** (recurso oficial; não existe no repositório) | Não bloqueia por si só a integração de um protótipo com identidade comercial fictícia. Nenhum dado da fabricante foi fixado |
| DEP-UX-02 | Logótipo oficial KIL SYSTEM | **Pendente**; «Sobre» mostra só o nome em texto | Não foi recriado nem redesenhado (verificado em `#/sobre`) |
| UX-P-01 | Mapa de atalhos do POS | Aberto; depende de ensaio com operadores e, agora, de UXM-01 | — |
| UX-P-03 | POS em ecrã inteiro/janela, resolução mínima, ecrã táctil | Aberto; ver UXM-03 e UXM-06 | Verificado a 1280×720: sem *scroll* horizontal; «Pagar» visível só sem guia aberto |
| UX-P-04 | Manter as 35 PNG (≈ 3,4 MB) no repositório | **Decisão do responsável** | Recomenda-se decidir antes do merge (ver §11) |
| DP-SM0-04, 12, 13, 14, 16, 19, 20, 26 | Variantes demonstradas (documento, etiqueta, equipamentos, limites, numeração, mecanismos de pagamento, stock negativo, segundo actor) | Por ratificar | Nenhuma foi decidida nem presumida por esta revisão |

**Entradas propostas** (não escritas nesta revisão, que não altera `project-status.md` nem `decisions.md`):
- `docs/project-status.md`: registar «SM-UX-M concluída — GO condicionado» e as correcções UXM-01 a UXM-05 como pendências **PD-UXM-01 a PD-UXM-05** (ou como tarefa de correcção SM-UX-R1).
- `docs/decisions.md`: eventual **D-287** (a numerar pelo responsável) a registar o resultado da SM-UX-M, a decisão sobre UX-P-04 e a aceitação (ou não) dos achados Médios para integração.
- Pendência de tooling: PD (a numerar) para guardar o ensaio CDP desta revisão em `prototypes/sm-ux/scripts/` ou para o acrescentar à CI, fechando UXM-04 e UXM-13.

## 11. Condições para a integração do PR #80

1. Corrigir UXM-01, UXM-02, UXM-03 e UXM-05 (todas pequenas e localizadas), **ou** o responsável aceitar expressamente cada uma como pendência registada.
2. Acrescentar à validação (ou a um ensaio CDP guardado) asserções que fechem as 3 mutações não detectadas (UXM-04): CSP completa por igualdade, tamanhos reais e `defaultPrevented`.
3. Decisão do responsável sobre UX-P-04 (manter os 35 PNG no repositório).
4. Repetir `node prototypes/sm-ux/scripts/validate.mjs` e `pnpm.cmd check` na cabeça corrigida (o `check` #1 desta revisão falhou por *timeout* PD-65 não relacionado; a repetição passou).
5. O PR #80 passa de Draft a pronto e o merge só é feito com aprovação explícita do responsável (AGENTS.md, «Revisão antes do merge»).
6. Manter o aviso de que o protótipo **não** foi ensaiado com leitor, teclado, ecrã táctil ou leitor de ecrã físicos, nem em Firefox, e que nenhum equipamento foi homologado.

## 12. Parecer sobre a preparação da futura SM-1 (sem a autorizar)

- O protótipo **não valida** aritmética, arredondamento, IVA, numeração nem regras fiscais: tudo é texto pré-calculado. Por isso, **não** retira nenhuma das decisões pendentes que condicionam a SM-1 (DP-SM0-02, 05, 06 e 08, [SM-0-dependencies §4](SM-0-dependencies.md#4-sequência-técnica-recomendada-proposta)). A coerência numérica verificada (inteiros de cêntimos, repartição do desconto de documento pelo maior resto 22,68 + 27,32) pode servir de vectores de teste, mas só depois de a regra ser ratificada.
- Como referência de UX, o protótipo é **suficiente** para orientar o domínio (conceitos de linha, desconto, pagamento, documento, fecho, autorização por segundo actor) e para a futura integração em `apps/desktop`, desde que UXM-01 a UXM-03 sejam corrigidos antes de o reutilizar como base visual.
- A fronteira §3.5 mantém-se: a SM-1 a SM-6 exigem testes de domínio separados e *fixtures* só em código de teste; nenhum código do protótipo deve ser importado. **A SM-1 continua sem autorização** e depende do GO expresso do responsável.

## 13. Estado final

- Árvore de trabalho da worktree de revisão: apenas `docs/tasks/SM-UX-M.md` novo e não rastreado; `node_modules/` e artefactos de *build* ignorados pelo `.gitignore`.
- Ficheiros versionados do protótipo: SHA-256 repostos e confirmados iguais após cada mutação; `git diff HEAD` vazio.
- Recursos temporários (D-128): pasta `%TEMP%\kil-sm-ux-m-20261211-225817` (scripts CDP, perfis dos navegadores, ficheiros de teste do logotipo, capturas locais não versionadas e cópias de segurança das mutações) e o ficheiro-ponteiro `%TEMP%\kil-sm-ux-m-current.txt`, criados por esta revisão, removidos no fim por `fs.rmSync` de caminho literal confirmado; remoção verificada (ver mensagem final).
- Nenhum processo `msedge.exe`/`chrome.exe` iniciado por esta revisão foi deixado em execução (terminados pelo PID de cada lançamento).

## Nota de encerramento (2026-12-12)

Acrescentada na [SM-UX-M-INT](SM-UX-M-INT.md). O texto acima é o registo histórico da revisão de `e278296` e não foi alterado. As afirmações sobre o estado reportam-se a essa data: «GO condicionado», PR #80 em rascunho, 35 capturas.

| Ponto | Estado em 2026-12-12 |
| --- | --- |
| UXM-01 a UXM-08 | **Fechados.** Corrigidos na [SM-UX-R1](SM-UX-R1.md) (commit `915138f1a634666be2384959d31e6a2fe90ecb0b`) e confirmados pela revisão incremental independente [SM-UX-R1-M](SM-UX-R1-M.md) (`45cb2adf4a8c72c3e1b8736dfed88a134411cf32`, veredicto GO). M2, M3 e M6 passaram a ser detectados |
| UXM-09, UXM-11, UXM-12 | Informativos, mantidos como registados (limitações da demonstração, CSP só representativa por `file://`, talão sem impressão de 80 mm) |
| UXM-10 | Informativo. A SM-UX-R1 acrescentou as capturas 36 a 39, com a faixa do cenário aberta e recolhida em três resoluções |
| UXM-13 | Informativo, retomado como RV-R1-UX-03. A [D-288](../decisions.md) autoriza uma futura tarefa isolada para um gate de qualidade próprio, sem alterar automaticamente o `pnpm check` |
| PR #80 | Integrado na `main` por merge (`2664fc6371056643bbf941c7d11468363694ac33`) |
| Evidência | 40 capturas PNG mantidas em `prototypes/sm-ux/evidence/` (D-287 (4), D-288) |
| DEP-UX-01 e DEP-UX-02 | Guia de marca e logotipo oficiais ainda pendentes; não bloqueantes |
| Decisões | [D-287](../decisions.md) (mandato da SM-UX-R1) e [D-288](../decisions.md) (aprovação da SM-UX-R1 e ratificação da integração). A SM-1 continua sem autorização |
