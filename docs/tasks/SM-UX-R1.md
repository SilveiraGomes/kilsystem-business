# SM-UX-R1 — Correcção dirigida do protótipo Supermercado/POS

- Estado: **concluída. UXM-01 a UXM-08 fechados e confirmados pela revisão incremental [SM-UX-R1-M](SM-UX-R1-M.md) (GO). PR #80 integrado na `main` (merge `2664fc6`) e ratificado pela [D-288](../decisions.md).** RV-R1-UX-01 (Baixo) fica como pendência não bloqueante. O guia recolhido por omissão no POS (§6) foi confirmado. O texto abaixo é o registo da entrega de `915138f`; o fecho está na [SM-UX-M-INT](SM-UX-M-INT.md).
- Mandato: «KIL BUSINESS — SM-UX-R1 — Correcção dirigida do protótipo Supermercado/POS», decisão do responsável de 2026-12-12, registada na [D-287](../decisions.md). Executor: Claude Code. Revisor: `kil-independent-reviewer`.
- Origem: revisão independente SM-UX-M (branch `docs/sm-ux-m-review`, `0262cb4515ffac63d69ffdf55fea14f99936aad8`) da cabeça `e27829613741821578e41f90d9a2f44c780f4f33`, com veredicto GO condicionado e os achados UXM-01 a UXM-13.
- Âmbito autorizado:
  - UXM-01 a UXM-05 obrigatórios;
  - UXM-06 a UXM-08 em tratamento dirigido, sem alargar o âmbito nem a arquitectura;
  - nenhum código comercial de produção;
  - UXM-09 a UXM-13 (informativos) ficam fora desta correcção.
- Regra de leitura: **(verificado)** = executado ou lido nesta sessão; **(não verificado)** = não confirmado, com o motivo.
- Registo base do protótipo: [SM-UX](SM-UX.md). Guia visual: [SM-UX-design](SM-UX-design.md). Este registo não repete o relatório SM-UX-M.

## 1. Preparação (verificado)

| Verificação | Resultado |
| --- | --- |
| `origin` | `https://github.com/SilveiraGomes/kilsystem-business.git` |
| `git fetch origin` | executado em 2026-12-12. `origin/feat/sm-ux-supermarket-demo` = `e27829613741821578e41f90d9a2f44c780f4f33`, igual à cabeça revista; `origin/main` = `f5204b1` (sem avanço); `origin/docs/sm-ux-m-review` = `0262cb4` |
| Worktree | isolada, `C:/KIL-WT/sm-ux-r1`, branch local `fix/sm-ux-r1-local` criada a partir de `e278296`, para publicar por *fast-forward* na branch técnica. A branch documental do revisor e a árvore principal não foram alteradas |
| Node.js | `v24.22.3` isolado, igual a `.node-version`; `pnpm.cmd install --frozen-lockfile` com saída 0 (18 s) na worktree |
| Leitura | `AGENTS.md`; o relatório SM-UX-M; [SM-UX](SM-UX.md); [SM-UX-design](SM-UX-design.md); [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional); D-284 a D-286; o início de `project-status.md` |
| D-287 | livre nesta branch, em `origin/main` e na branch do revisor; usada para registar o mandato (§8) |

## 2. Reprodução dos defeitos na cabeça original (verificado)

O ensaio em navegador real criado nesta tarefa (`scripts/browser-check.mjs`, §4.2) foi executado primeiro sobre o código de `e278296`, sem as correcções. Resultado no Microsoft Edge 158: **23/50 aprovadas**. Falhas observadas, por achado:

| Achado | Observação na linha de base |
| --- | --- |
| UXM-01 | ↓ no `<select>` do operador deixa o valor em `op-a`, com `defaultPrevented = true`. No diálogo do supervisor, ↓ não muda o supervisor nem o motivo |
| UXM-02 | F4 e F6 deixam o foco em `#scan`, fora do diálogo. O diálogo do supervisor não recebe o foco (`body`). Tab sai para «Sair do POS» e para `#scan`. O fundo não está inerte: o campo de leitura recebe o foco. Esc não equivale a «Recusar» e não devolve o foco ao invocador. Falta `aria-labelledby`. No fecho, o foco não vai para «Confirmar fecho» |
| UXM-03 | com o guia de cenário aberto, «Pagar» fica entre 784–872 px (topo 784–808) numa janela de 720 ou 768 px, nos cenários F-06, F-07 e F-17 pela entrada «Cenários». Fora dos cenários: `ev-pos-f18` e `ev-desconto-final` a 1280 × 720 e `ev-desconto-final` a 1366 × 768 |
| UXM-04 | os três mutantes não detectados pela validação original (M2, M3 e M6) estão em §4.3 |
| UXM-05 | Enter e Espaço numa linha focada da lista de produtos não abrem a ficha (a rota fica `#/produtos`) |
| UXM-06 | no POS, 48 alvos com 36 px de altura (por exemplo «Sair do POS» 109 × 36, «Voltar» 77 × 36, «Fechar» 112 × 36); na faixa de cenário da retaguarda, botões de 28 px |
| UXM-07 | `?preset=__proto__` e `/__proto__` lançam `TypeError: fn is not a function`; `/hasOwnProperty` lança `TypeError`; `%E0%A4%A` e `?x=%` lançam `URIError: URI malformed`; `constructor`, `toString` e `/%` mostram uma tela sem faixa nem título |
| UXM-08 | símbolo do estado vazio com contraste de 1,83:1, no POS e na retaguarda |

Houve ainda uma falha no percurso F-17 pela interface (`[data-option="desconto:banana:10"]` em falta), cujo selector já existe no original. Não foi atribuída a nenhum achado. A causa provável é o diálogo deixado aberto pelas falhas anteriores do mesmo percurso (não verificado).

## 3. Matriz de correcção

| Achado | Correcção | Ficheiros | Verificação |
| --- | --- | --- | --- |
| **UXM-01** Médio — setas bloqueiam campos nativos | O tratamento global de teclas passa a ter uma ordem explícita. Com um diálogo aberto, só as teclas F recebem `preventDefault`; as setas e o resto ficam para os controlos do diálogo. As setas só mudam a linha do carrinho na tela de venda, com sessão aberta, e quando o foco está no campo de leitura ou fora de um campo editável. Em `select`, `input`, `textarea` e `contenteditable` (excepto o campo de leitura) as setas e os atalhos não actuam. As teclas F continuam com `preventDefault`, para o navegador não executar a acção própria | `src/app.js` (`onKeyDown`, `isEditable`) | navegador: operador ↓/↑ no login, supervisor e motivo no diálogo, ↓/↑ no campo de leitura mudam a linha; jsdom: setas e `defaultPrevented` |
| **UXM-02** Médio — diálogos sem foco, sem confinamento nem fundo inerte | O fundo do diálogo (barra, faixa e conteúdo) recebe `inert`. O foco inicial vai para o controlo marcado `data-autofocus` (pesquisa, «Quem autoriza», motivo na variante remota), senão para o primeiro controlo. Tab e Shift+Tab ficam confinados ao diálogo. Esc aciona o botão de cancelar do diálogo («Fechar», «Cancelar» ou «Recusar»). Ao fechar, o foco volta ao invocador (por `data-fkey`/`data-action`) ou ao campo de leitura. No fecho, depois de autorizar, vai para «Confirmar fecho». `role="dialog"`, `aria-modal="true"` e `aria-labelledby` para o título. Com um diálogo aberto, uma leitura de código é ignorada com uma mensagem e os atalhos comerciais não actuam | `src/app.js` (`layout`, `focusTarget`, `trapTab`), `src/pos.js` (`openModal`, `dismissModal`, `finishModal`, `cancelModal`, `modalFrame`, `processScan`), `src/core.js` (`button` com `fkey`, `cancel`, `autofocus`) | navegador: 13 verificações do grupo «diálogos», incluindo a leitura durante a autorização do supervisor sem alterar o carrinho; jsdom: foco, `inert`, Tab, Esc, invocador, fecho |
| **UXM-03** Médio — «Pagar» fora do ecrã com o guia aberto | Três medidas, sem mudar a navegação. (1) Ao iniciar um cenário que abre no POS, o guia de passos fica **recolhido** por omissão, com «Mostrar passos» (`aria-expanded`). (2) A coluna direita da venda tem o total no topo, uma área com rolagem interna (teclas rápidas e acções F1–F9) e uma **barra fixa com «Pagar»** no fundo, que nunca sai da janela. (3) Uma regra compacta para janelas até 820 px de altura reduz espaçamentos. Com o guia aberto no POS, a lista de passos tem altura máxima de 88 px e rola, com nome acessível e foco por teclado | `src/scenarios.js`, `src/app.js` (`scenarioStrip`), `src/pos.js` (tela de venda, `posActions`), `assets/styles.css` | navegador: F-06, F-07 e F-17 pela entrada «Cenários» a 1280 × 720, 1366 × 768 e 1920 × 1080, com o guia por omissão, o guia aberto e o carrinho cheio; mais de 37 pré-definições × 3 resoluções; capturas 36 a 39 |
| **UXM-04** Médio — validação que não detecta pelo resultado | `validate.mjs` (jsdom) passa a verificar a CSP por igualdade e o `preventDefault` das teclas F, as setas, o foco e o `inert` dos diálogos, as linhas por teclado, as rotas hostis, o contraste do símbolo e um só «Pagar» na barra. O novo `browser-check.mjs` executa 50 verificações no Edge e no Chrome reais, sem interface, pelo protocolo DevTools e sem dependências: teclado real, foco, CSP com efeito, dimensões renderizadas, visibilidade de «Pagar» por resolução, contraste e fluxos. M2, M3 e M6 passam a ser detectados (§4.3) | `scripts/validate.mjs`, `scripts/browser-check.mjs` (novo), `README.md` do protótipo | §4 |
| **UXM-05** Médio — linhas da tabela sem activação por teclado | As linhas com acção (`tabindex="0"`) respondem a Enter e Espaço, só quando o foco está na própria linha, sem modificadores e sem repetição automática, com `preventDefault` (o Espaço não rola a página) | `src/core.js` (`table`, `rowAttrs`) | navegador: Enter e Espaço abrem a ficha certa uma só vez; jsdom: Enter, Espaço, repetição ignorada, tecla num descendente ignorada |
| **UXM-06** Baixo — alvos abaixo de 44 px | *Token* `--touch-min: 44px`. No POS (`.shell-pos`), a altura de controlo e os botões pequenos passam a 44 px. Na faixa de cenário, todos os botões têm 44 px, também na retaguarda. «Pagar» e «Confirmar» mantêm 64 px | `assets/styles.css` | navegador: todos os botões, campos e separadores visíveis do POS medem ≥ 44 × 44 px em 1280 × 720 e 1366 × 768; faixa da retaguarda ≥ 44 px; jsdom: *token* ≥ 44 |
| **UXM-07** Baixo — excepções com rotas malformadas | `decodeURIComponent` protegido (`safeDecode`); a *query* é um objecto sem protótipo; as tabelas de telas e de pré-definições só aceitam propriedades próprias que sejam funções (`ownFunction`). A página «não encontrada» tem título e estado vazio | `src/core.js`, `src/app.js`, `src/scenarios.js` | navegador (14 rotas e parâmetros hostis, mais 3 em carga directa) e jsdom (12): sem excepções, com faixa e título |
| **UXM-08** Baixo — contraste do símbolo de estado vazio | O símbolo passa da cor de borda para `--muted`, com contraste ≥ 3:1 (elemento gráfico) | `assets/styles.css` | navegador: contraste calculado no POS e na retaguarda; jsdom: contraste dos *tokens* |

Os cenários, as pré-definições e as funcionalidades demonstrativas aprovadas foram preservados. As pré-definições novas (`ev-cenario-f06`, `ev-cenario-f07-guia`, `ev-cenario-f17-guia`) só servem as capturas.

## 4. Validação

Executada em 2026-12-12 na worktree `C:/KIL-WT/sm-ux-r1`, com Node.js `v24.22.3`. As execuções foram feitas uma de cada vez (PD-65).

### 4.1 Validação dedicada (jsdom)

`node prototypes/sm-ux/scripts/validate.mjs`: **saída 0, 372/372** (antes 337/337). Por grupo:

- fronteira: 159 (antes 157);
- legibilidade: 34 (antes 32);
- fixtures: 44;
- fluxos: 133 (antes 102);
- carga: 2.

Acréscimos:
- CSP por igualdade com a política exigida, igual à do ensaio em navegador;
- *token* `--touch-min` ≥ 44;
- contraste do símbolo vazio ≥ 3:1;
- armadilhas para `window.print` e `window.open`;
- `defaultPrevented` das teclas F e setas por contexto (UXM-01);
- foco inicial, `inert`, confinamento de Tab, leitura ignorada, Esc, invocador e foco no fecho (UXM-02);
- guia recolhido no POS e um só «Pagar» na barra fixa (UXM-03);
- Enter, Espaço, repetição e descendente (UXM-05);
- 12 rotas hostis (UXM-07).

Zero chamadas de rede, armazenamento, impressão ou janela, e zero erros de JavaScript.

### 4.2 Ensaio em navegador real

`node prototypes/sm-ux/scripts/browser-check.mjs [--browser=edge|chrome|all]`. Lança o navegador instalado sem interface com um perfil temporário próprio (`%TEMP%\kil-smux-browser-*`), que é removido no fim depois de confirmar o caminho literal (D-128). Comunica pelo protocolo DevTools com o `WebSocket` nativo do Node 24, sem dependências novas. As sondas de rede visam só `127.0.0.1:9` e são bloqueadas pela CSP.

| Grupo | Verificações |
| --- | --- |
| fronteira | CSP por igualdade; CSP com efeito (fetch, XHR, WebSocket, imagem https, script inline bloqueados); sem excepções nem erros de consola; pedidos só `file:`/`data:`; armazenamento vazio no fim |
| teclado | UXM-01 no login; `preventDefault` de F1, F3, F4, F6, F7, F9 e F10 na venda; setas no campo de leitura; leitura simulada; UXM-05 com Enter e Espaço |
| diálogos | 13 verificações de UXM-02 (§3) |
| layout | F-06, F-07 e F-17 pela entrada «Cenários» × 3 resoluções; mais de 37 pré-definições × 3 resoluções sem rolagem horizontal e com «Pagar» visível |
| dimensões | alvos do POS ≥ 44 px a 1280 × 720 e 1366 × 768; faixa da retaguarda |
| rotas | UXM-07 |
| contraste | UXM-08 |
| fluxos | F-06 por teclado; F-07; F-17 com supervisor; F-08 B; F-11 e F-16 |

| Execução | Resultado |
| --- | --- |
| Linha de base em `e278296` (Edge) | 23/50 (§2) |
| Após as correcções, desenvolvimento (Edge e Chrome) | Edge `Edg/158.0.4370.61` 50/50; Chrome `Chrome/158.0.8127.108` 50/50; perfis removidos |
| Final, depois da última alteração ao script (Edge e Chrome) | **saída 0 em 92 s.** Edge `Edg/159.0.4402.55` 50/50; Chrome `Chrome/158.0.8127.108` 50/50; perfis removidos e ausência confirmada. O Edge actualizou-se automaticamente durante a sessão (de 158.0.4370.61 para 159.0.4402.55): a linha de base, o desenvolvimento e parte das mutações correram no 158 |

O `pnpm check` **não inclui** `validate.mjs` nem `browser-check.mjs`: o protótipo está fora do workspace e o `check` só abrange o lint de `prototypes/`. A inclusão no `check` exige autorização própria (tornaria o `check` dependente de um navegador instalado).

### 4.3 Mutações dirigidas

Executor temporário fora do repositório. Para cada mutante: cópia de segurança numa pasta própria (`%TEMP%\kil-smux-r1-mut-*`), alteração de uma linha, `validate.mjs` e `browser-check.mjs --browser=edge`, reposição a partir da cópia com SHA-256 confirmado. Um mutante é «detectado» se pelo menos uma das duas validações falhar.

| Mutante | Alteração | `validate.mjs` | Edge | Resultado |
| --- | --- | --- | --- | --- |
| **M2** (SM-UX-M) | `src/app.js`: retira o `preventDefault` das teclas F | 365/372 | 43/50 ¹ | detectado |
| **M3** (SM-UX-M) | `assets/styles.css`: `.btn-xl` com 30 px | 372/372 | 48/50 | detectado (só no navegador: dimensões renderizadas) |
| **M6** (SM-UX-M) | `index.html`: `img-src` acrescenta `https:` | 371/372 | 47/50 | detectado |
| R1-01 | `preventDefault` em todas as setas (UXM-01) | 370/372 | 46/50 | detectado |
| R1-02a | sem `inert` no fundo | 371/372 | 49/50 | detectado |
| R1-02b | sem confinamento de Tab | 371/372 | 47/50 | detectado |
| R1-02c | leitura aceite com diálogo aberto | 371/372 | 50/50 ² | detectado (jsdom) |
| R1-02d | sem foco inicial no diálogo | 366/372 | 45/50 | detectado |
| R1-02e | Esc fecha sem «Recusar» | 371/372 | 49/50 | detectado |
| R1-02f | sem devolução do foco | 370/372 | 48/50 | detectado |
| R1-03a | coluna de acções sem encolher | 372/372 | 43/50 | detectado (só no navegador) |
| R1-03b | guia aberto por omissão no POS | 371/372 | 50/50 ³ | detectado (jsdom) |
| R1-05a | linha sem activação por teclado | 370/372 | 48/50 | detectado |
| R1-05b | activação repetida com a tecla premida | 370/372 | 50/50 | detectado (jsdom) |
| R1-06 | controlos do POS a 36 px | 372/372 | 48/50 | detectado (só no navegador) |
| R1-07a | `decodeURIComponent` sem protecção | 371/372 | 48/50 | detectado |
| R1-07b | pré-definição herdada aceite | 371/372 | 48/50 | detectado |
| R1-08 | símbolo vazio com a cor anterior (1,83:1) | 371/372 | 49/50 | detectado |
| R1-P | `window.print()` real no botão de impressão | 369/372 | 49/50 | detectado |

**19/19 mutantes detectados.** Em cada um, a reposição foi confirmada por SHA-256. No fim, os 11 ficheiros do protótipo estavam iguais ao estado anterior às mutações. As pastas de cópia (`kil-smux-r1-mut-*`) foram removidas pelo executor, com remoção confirmada, e não ficaram processos do navegador. Execução em quatro lotes (999 s, 431 s, 309 s e a repetição do M2, §4.3.1). Uma primeira tentativa, com limite de 600 s numa execução em primeiro plano, foi interrompida: o ficheiro mutado foi reposto a partir da cópia, os 11 ficheiros foram conferidos por SHA-256 (0 diferenças) e as duas pastas temporárias foram removidas com `fs.rmSync`, com remoção confirmada.

¹ O ensaio imprimiu o total, mas o processo não terminou e foi interrompido pelo limite de 600 s do executor; o perfil foi removido. Ver §4.3.1.
² No navegador o fundo `inert` já impede o foco no campo de leitura; a guarda em `processScan` é defesa em profundidade.
³ Com o guia aberto, a barra fixa mantém «Pagar» visível; o guia recolhido é uma medida complementar.

#### 4.3.1 Terminação do ensaio no M2

No primeiro lote, com o M2, o `browser-check.mjs` imprimiu o total e removeu o perfil, mas o processo Node não terminou: algum recurso deixado pela tecla F sem `preventDefault` manteve-o vivo, e o executor interrompeu-o aos 600 s. Um revisor que repetisse o M2 sem limite de tempo ficaria com o processo pendurado. Correcção no próprio ensaio: depois do encerramento dos navegadores e da remoção síncrona dos perfis, um temporizador `unref` de 2 s força a saída com o código já calculado. Na repetição do M2 com o ensaio corrigido, a saída foi **1 (43/50)**, a reposição foi confirmada por SHA-256 e não ficaram pastas nem processos. Com o M2, o ensaio demora quase 10 minutos (603 s com a validação jsdom), porque várias etapas esperam pelo limite de 20 s do protocolo DevTools.

### 4.4 Regressão D1, diff e `pnpm check`

| Verificação | Resultado |
| --- | --- |
| Regressão D1 | No `validate.mjs`: as 16 rotas em dois estados de sessão, os 12 cenários, as mais de 37 pré-definições e os fluxos F-01 a F-18 (372/372). No navegador: F-06 por teclado, F-07, F-17 com supervisor, F-08 B, F-11 e F-16 (grupo «fluxos», 5/5 em Edge e Chrome). Os cenários e as funcionalidades demonstrativas aprovadas mantêm-se |
| `pnpm.cmd exec eslint prototypes` | primeira execução: **saída 1** (`viewport` atribuída e não usada em `browser-check.mjs`), corrigida; segunda: **saída 0** |
| `git diff --check` | **saída 0**, com os ficheiros novos incluídos por `git add -N` |
| `pnpm.cmd check` #1 | **saída 0 em 226 s.** `lint` e `typecheck` passaram; 38/38 ficheiros de teste, 2.177 aprovados e 2 falhas esperadas; 13 *builds*; zero *timeouts*. 39 eventos de limpeza PD-65 (33 repetições e 6 desistências) em 9 caminhos `kil-business-infra-*`, que já não existiam no fim |

O `check` correu depois da última alteração de código (`browser-check.mjs`). As edições posteriores só tocaram em documentação (`docs/` e este registo).

## 5. Evidência visual

`node prototypes/sm-ux/scripts/capture-evidence.mjs` (Microsoft Edge sem interface): saída 0 em 86 s; 40 PNG em [`prototypes/sm-ux/evidence/`](../../prototypes/sm-ux/evidence/); perfil temporário `kil-smux-evidence-*` removido pelo script.

- **As 35 capturas originais ficam no repositório** (D-287 (4)), regeneradas sobre o código corrigido. Destas, 29 mudaram (alvos de 44 px, coluna de pagamento, faixa de cenário) e 6 ficaram iguais byte a byte. As versões anteriores continuam no commit `e278296`.
- **Capturas novas:**

| Captura | Conteúdo | Achado |
| --- | --- | --- |
| 36-cenario-f06-guia-recolhido-1366x768 | F-06 pela entrada «Cenários», guia recolhido por omissão: todas as acções, o total e «Pagar» visíveis sem rolar | UXM-03 |
| 37-cenario-f07-guia-aberto-1366x768 | F-07 com o guia aberto: total e «Pagar» visíveis | UXM-03 |
| 38-cenario-f17-guia-aberto-1280x720 | F-17 com o guia aberto na menor resolução: total e «Pagar» visíveis; as acções secundárias rolam na coluna (§6) | UXM-03 |
| 39-cenario-f07-guia-aberto-1920x1080 | F-07 com o guia aberto em 1920 × 1080 | UXM-03 |
| 40-supervisor-dialogo-1280x720 | diálogo do supervisor: foco inicial em «Quem autoriza», fundo inactivo, controlos de 44 px; o rodapé («Recusar», «Autorizar») fica visível e o corpo rola até ao «Motivo» | UXM-02, UXM-06 |

Revisão visual feita pela autoria nesta sessão (capturas 35, 36, 38, 39 e 40). A identidade comercial fictícia do cliente («Mercado Exemplo») mantém-se; o logotipo KIL não foi recriado (DEP-UX-02).

## 6. Limitações residuais e não executado

- **1280 × 720 com o guia aberto:** o total e «Pagar» ficam visíveis, mas as acções secundárias (F1–F9, «Anular venda») rolam dentro da coluna. Todas têm atalho de teclado. Com o guia recolhido (omissão) a 1366 × 768 e acima, tudo fica visível sem rolar.
- **Guia recolhido por omissão no POS:** os passos ficam a um clique («Mostrar passos»). É uma escolha de desenho desta correcção; o responsável pode preferir o guia aberto, com as acções a rolar a 1280 × 720.
- **Ensaio em navegador sem interface:** as teclas são eventos do protocolo DevTools. Confirma o `preventDefault` pela página, mas não os aceleradores do navegador com interface (por exemplo, a ajuda do F1 numa janela normal) (não verificado).
- **Não verificado:** leitor de códigos físico, ecrã táctil, leitores de ecrã, Firefox e impressora térmica.
- **UXM-09 a UXM-13:** informativos, fora do âmbito desta correcção; mantêm-se como registados na SM-UX-M.

## 7. Impacto

`git diff --name-only` em relação a `e278296` só lista ficheiros em `prototypes/sm-ux/` e `docs/` (verificado):

- `prototypes/sm-ux/`:
  - `src/app.js`, `src/core.js`, `src/pos.js` e `src/scenarios.js`;
  - `assets/styles.css`;
  - `scripts/validate.mjs`, `scripts/capture-evidence.mjs` e `scripts/browser-check.mjs` (novo);
  - `README.md`;
  - 34 PNG em `evidence/`: 29 alterados e 5 novos.
- `docs/`: `decisions.md`, `project-status.md`, `tasks/SM-UX.md`, `tasks/SM-UX-design.md` e `tasks/SM-UX-R1.md` (novo).

**Sem alterações** a:
- `apps/desktop` e outras aplicações;
- `services/` e `packages/`;
- bases de dados e migrações;
- autoridade empresarial, criptografia e código fiscal;
- `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig.json` e `eslint.config`.

Nenhuma dependência nova: o ensaio em navegador usa o `WebSocket` nativo do Node 24 e os navegadores já instalados. `src/fixtures.js`, `src/screens.js` e `index.html` não mudaram. Os ficheiros de texto alterados têm zero bytes CR, zero BOM e zero caracteres de controlo.

## 8. Decisão registada

[D-287](../decisions.md): GO para a SM-UX-R1; UXM-01 a UXM-05 obrigatórios antes do PR #80; UXM-06 a UXM-08 autorizados para tratamento dirigido; as 35 capturas ficam no repositório; DEP-UX-01 e DEP-UX-02 não bloqueiam; PR #80 sem autorização de merge; SM-1 e código operacional continuam em NO-GO.

## 9. Publicação e descrição do PR

Commit na branch local `fix/sm-ux-r1-local`, publicado por *fast-forward* em `origin/feat/sm-ux-supermarket-demo` (PR #80), **sem merge**. A confirmação do *push* (`git rev-parse HEAD` igual a `git ls-remote origin refs/heads/feat/sm-ux-supermarket-demo`) fica no relatório de entrega, porque não pode constar do próprio commit. O `gh` não está instalado nesta máquina, por isso o responsável actualiza a descrição do PR #80 com o texto seguinte, acrescentado à descrição original (SM-UX §10):

```markdown
## SM-UX-R1 — correcção dirigida após a revisão SM-UX-M (D-287)

Corrige UXM-01 a UXM-08 da revisão independente SM-UX-M, só em
`prototypes/sm-ux/` e `docs/`:

- UXM-01: as setas já não bloqueiam `select`/`input`/`textarea`; os atalhos
  globais não actuam em campos editáveis nem em diálogos.
- UXM-02: diálogos modais com foco inicial, Tab confinado, fundo `inert`,
  Esc = cancelar, foco devolvido ao invocador e `aria-labelledby`; leituras
  e atalhos comerciais ignorados com um diálogo aberto.
- UXM-03: total e «Pagar» sempre visíveis (guia de cenário recolhido no
  POS, barra fixa de pagamento, regra compacta até 820 px de altura),
  verificados a 1280 × 720, 1366 × 768 e 1920 × 1080.
- UXM-04: `validate.mjs` reforçado (372 verificações) e novo
  `browser-check.mjs` (50 verificações em Edge e Chrome reais, sem
  dependências). M2, M3 e M6 detectados; 19/19 mutantes detectados.
- UXM-05: linhas de tabela activáveis por Enter e Espaço.
- UXM-06 a UXM-08: alvos ≥ 44 px, rotas hostis sem excepções, contraste
  do símbolo de estado vazio.
- 35 capturas regeneradas e 5 novas (`evidence/`, 40 no total).

O `pnpm check` não executa `validate.mjs` nem `browser-check.mjs`.
Sem alterações a `apps/`, `services/`, `packages/`, migrações ou
dependências. SM-1 e código operacional continuam em NO-GO.

Gate: revisão incremental independente de UXM-01 a UXM-08.
**Não fazer merge sem o GO expresso do responsável.**

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

## 10. Revisão incremental independente

Pedida ao `kil-independent-reviewer`, limitada a UXM-01 a UXM-08 (não repete a SM-UX-M completa):

1. Reproduzir os defeitos originais em `e278296`, por exemplo com `browser-check.mjs` aplicado ao código original (linha de base 23/50, §2).
2. Confirmar as correcções na cabeça publicada, com `validate.mjs` e `browser-check.mjs` e uma inspecção do código alterado.
3. Executar os três mutantes antes não detectados (M2, M3 e M6), repondo os ficheiros com SHA-256.
4. Confirmar que não há violações novas da fronteira de SM-0-dependencies §3.5: rede, armazenamento, identidade do cliente, faixa e valores ilustrativos.
5. Validar a navegação e os estados D1 afectados: venda, diálogos de desconto e supervisor, pagamento, fecho, cenários F-06, F-07 e F-17 e lista de produtos.

O relatório do revisor fica numa branch documental própria e o resultado é apresentado ao responsável. Esta tarefa não altera esse relatório.
