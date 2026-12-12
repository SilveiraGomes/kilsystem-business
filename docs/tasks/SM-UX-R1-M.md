# SM-UX-R1-M — Revisão incremental independente da correcção SM-UX-R1 do protótipo Supermercado/POS (D1)

- Estado: **revisão concluída — veredicto GO** (ver §1). Documento de revisão; **não altera** o protótipo, não regista decisões e **não autoriza merge**: o merge do PR #80 continua a ser decisão exclusiva do responsável.
- Âmbito estrito: confirmar a correcção de UXM-01 a UXM-08 da revisão [SM-UX-M](SM-UX-M.md). UXM-09 a UXM-13 estão fora de âmbito. Não repete a SM-UX-M completa.
- Objecto: [SM-UX-R1](SM-UX-R1.md) (na cabeça corrigida), D-287 e [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional).
- Escala de gravidade (a do repositório): **Bloqueante**, **Alto**, **Médio**, **Baixo**, **Informativo**.
- Regra de leitura: **(verificado)** = executado ou lido nesta revisão; **(não verificado)** = não confirmado, com o motivo. Nada do registo da autoria foi aceite sem repetição.

## Metadados

| Campo | Valor |
| --- | --- |
| Branch revista | `feat/sm-ux-supermarket-demo` (PR #80, rascunho, sem merge) |
| Cabeça corrigida revista | `915138f1a634666be2384959d31e6a2fe90ecb0b` (`HEAD` da worktree `C:/KIL-WT/sm-ux-r1`, branch local `fix/sm-ux-r1-local`, igual a `git ls-remote origin refs/heads/feat/sm-ux-supermarket-demo`; árvore limpa no início e no fim) |
| Cabeça original | `e27829613741821578e41f90d9a2f44c780f4f33` |
| Base | `f5204b1bf0de8a8d20b5916f58b64f2e36f8a7b3` = `origin/main` = `git merge-base origin/main 915138f` (após `git fetch origin`; a `main` não avançou) |
| Branch documental | `docs/sm-ux-r1-review`, worktree `C:/KIL-WT/sm-ux-r1-review` (a partir de `docs/sm-ux-m-review`, `0262cb4`) |
| Data | 2026-12-12 |
| Ferramentas | Node.js `v24.22.3`; Microsoft Edge `Edg/159.0.4402.55` e Google Chrome `Chrome/158.0.8127.108`, sem interface (`--headless=new`), por `file://` e Chrome DevTools Protocol (WebSocket nativo do Node 24) |
| Artefacto | só este ficheiro. Nenhum ficheiro versionado alterado de forma permanente (mutações repostas, SHA-256 confirmados); sem commit, *push* nem merge |

## 1. Veredicto

**GO** para submeter o PR #80 (protótipo demonstrativo isolado) à decisão do responsável. **Sem achados Bloqueantes, Altos nem Médios.** UXM-01 a UXM-08 estão todos **Fechados**. Dois achados **Baixos** novos e dois **Informativos**, nenhum condiciona a integração.

Razão principal: todos os defeitos originais se reproduziram no código original (23/50 no navegador) e desapareceram na cabeça corrigida (372/372 em jsdom; 50/50 em Edge e em Chrome), e os três mutantes antes não detectados (M2, M3, M6) passaram a ser detectados, mais seis mutantes próprios. Confirmei ainda por scripts próprios, independentes do `browser-check.mjs`, o comportamento de teclado, foco, visibilidade de «Pagar», alvos e rotas hostis. A fronteira §3.5 não foi violada e o diff só toca em `prototypes/sm-ux/` e `docs/`.

## 2. Método

1. Ambiente: `node -v` = `v24.22.3`; `git fetch origin`; cabeça local = remota; base e `main` conferidas.
2. **Reprodução no original:** `git archive e278296 prototypes/sm-ux` extraído para pasta temporária própria, com o `browser-check.mjs` da cabeça corrigida copiado para lá; execução no Edge.
3. **Cabeça corrigida:** `validate.mjs`; `browser-check.mjs` (Edge e Chrome, um de cada vez, PD-65); leitura integral do diff de `src/`, `assets/` e `scripts/browser-check.mjs`.
4. **Ensaios próprios dirigidos** (script próprio, eventos `Input.dispatchKeyEvent` e `Input.dispatchMouseEvent`, sem usar o código do `browser-check.mjs`): 38 verificações no Edge e no Chrome (37/38 em ambos; a falha é um erro do meu próprio critério, ver nota abaixo), mais 2 ensaios dirigidos adicionais (lista de passos do guia).
5. **Mutantes:** executor próprio, com cópia de segurança em pasta própria, SHA-256 antes e depois, `validate.mjs` e `browser-check.mjs --browser=edge`, reposição sempre num `finally`.
6. **Fronteira §3.5:** `git diff --name-only`, `git grep` na cabeça e inspecção do diff acrescentado.

Nota sobre a falha dos meus ensaios (1 em 38): o critério «ArrowDown e ArrowDown mudam sempre o valor» está errado, porque o `<select>` do operador só tem 2 opções (`op-a`, `op-d`; `fixtures.js:384-385`). A sequência observada foi `op-a → op-d → op-d → op-a` (↓, ↓ no fim, ↑), ou seja, o select responde ao teclado nos dois sentidos, em Edge e em Chrome. Erro do critério, não defeito do protótipo (verificado).

## 3. UXM-01 a UXM-08

| ID | Gravidade original | Reprodução no original (`e278296`, Edge 159) | Verificação na correcção (`915138f`) | Estado |
| --- | --- | --- | --- | --- |
| **UXM-01** setas bloqueiam `<select>` | Médio | `browser-check`: «↓/↑ mudam o operador no `<select>` do login» falha: valor inalterado `op-a`, `preventDefault = true`; supervisor e motivo não mudam | `app.js` `onKeyDown`/`isEditable`: com diálogo aberto só as teclas F levam `preventDefault`; as setas só actuam na venda, com sessão aberta e fora de campos editáveis (excepto `#scan`). Ensaio próprio: login `op-a→op-d→op-d→op-a`; no diálogo do supervisor, ↓/↑ mudam «Quem autoriza» e o motivo. Edge e Chrome | **Fechado** |
| **UXM-02** diálogos sem foco, Tab livre, fundo activo | Médio | Falham 8 verificações: F4/F6 deixam o foco em `#scan`; supervisor com foco em `body`; Tab sai para «Sair do POS» e `#scan`; campo de leitura recebe foco; Esc não recusa nem devolve o foco; sem `aria-labelledby`; fecho sem foco em «Confirmar fecho» | `layout()` põe `inert` no fundo; `focusTarget`, `trapTab`, `cancelModal`, `invokerSelector`; `role="dialog"`, `aria-modal`, `aria-labelledby`. Ensaio próprio: foco inicial em «Quem autoriza»; 15 Tab e 15 Shift+Tab nunca saem do diálogo (≥ 3 controlos percorridos); **leitura por teclado `DEMO-EAN-0001`+Enter e `SMUX.pos.processScan` com o diálogo aberto não alteram o total nem o carrinho nem autorizam, e `#scan.focus()` não toma o foco (inert)**; Esc recusa («Operação não autorizada»), fecha e devolve o foco a `#scan`; F4 por rato → Esc devolve o foco ao botão `line-discount`. Edge e Chrome | **Fechado** |
| **UXM-03** «Pagar» fora do ecrã com o guia aberto | Médio | F-06, F-07, F-17 a 1280×720 e 1366×768: «Pagar» com fundo a 848–872 px (6/6); também `ev-pos-f18` e `ev-desconto-final` | Guia recolhido por omissão no POS; barra fixa `pay-bar`; regra até 820 px de altura. Ensaio próprio: F-06, F-07, F-17 pela interface a 1280×720, 1366×768 e 1920×1080 (9/9), com o guia por omissão e depois aberto: «Pagar» e total inteiros na janela, não tapados, sem rolagem horizontal; 5 pré-definições × 3 resoluções (15/15). Capturas 36–39 vistas (35 e 38 lidas por mim) | **Fechado** (limitação residual declarada: RV-R1-UX-02) |
| **UXM-04** validação não detectava M2, M3, M6 | Médio | Reproduzido pela revisão anterior (337/337 com M2, M3, M6) | `validate.mjs` 372/372 (CSP por igualdade, `preventDefault`, foco, `inert`, linhas, rotas hostis, contraste) e novo `browser-check.mjs` 50/50. **M2, M3 e M6 detectados** (§4) | **Fechado** (a validação continua fora do `pnpm check`: ver UXM-13, fora de âmbito, e RV-R1-UX-03) |
| **UXM-05** Enter/Espaço em linhas | Médio | Enter e Espaço numa linha focada: a rota fica `#/produtos` (2 falhas) | `core.js` `rowAttrs`: só na própria linha, sem modificadores, sem repetição, com `preventDefault`. Ensaio próprio: Enter e Espaço abrem `#/produtos/DEMO-…`; Edge e Chrome | **Fechado** |
| **UXM-06** alvos < 44 px | Baixo | POS a 1280×720 e 1366×768: «Sair do POS» 109×36, «Simular posto…» 290×36, «Voltar» 77×36, «Fechar» 112×36 (+38 outros); faixa da retaguarda com botões de 28 px | `--touch-min: 44px`; `.shell-pos{--control-h}`; `.scenario-strip .btn`. Ensaio próprio: todos os botões, campos, ligações, separadores e `tabindex=0` visíveis (≥ 43,5 px) em 15 estados do POS, incluindo os diálogos de pesquisa e de supervisor (local e remoto), pagamento, divisão, documento e fecho, a 1280×720, 1366×768 e 1920×1080: **0 violações** | **Fechado** |
| **UXM-07** rotas hostis lançam excepções | Baixo | `?preset=__proto__` e `/__proto__` → `TypeError`; `%E0%A4%A`, `?x=%` → `URIError`; `/constructor`, `/toString`, `/%` sem faixa nem título | `safeDecode`, query `Object.create(null)`, `ownFunction`; `notFound` com `<h1>`. Ensaio próprio com 12 rotas (as três da SM-UX-M mais `/constructor`, `/hasOwnProperty`, `/pos/__proto__`, `/%`, `?__proto__=x&a=%zz`, `/produtos/__proto__`, `/produtos/%E0%A4%A`): 0 excepções, título presente e faixa «SEM VALOR FISCAL» presente em todas. Edge e Chrome | **Fechado** |
| **UXM-08** contraste do «∅» | Baixo | 1,83:1 (POS e retaguarda) | Cor `--muted`: calculado sobre o estilo renderizado, `rgb(74,90,112)` sobre `rgb(255,255,255)` = **7,03:1** (≥ 3:1) em `ev-produtos-vazio` e `ev-pos-vazio` | **Fechado** |

Linha de base: `browser-check.mjs` aplicado ao original, no Edge 159, deu **23/50** (a autoria declara o mesmo valor no Edge 158). As falhas coincidem com UXM-01, 02, 03, 05, 06, 07 e 08 e com a verificação de excepções de consola. A reprodução independente dos mesmos defeitos no original, com scripts próprios, já constava da SM-UX-M.

## 4. Mutantes

Para cada um: SHA-256 do ficheiro antes, aplicação isolada, `validate.mjs`, `browser-check.mjs --browser=edge`, reposição a partir da cópia e SHA-256 igual ao original (**todas as 10 execuções com reposição confirmada IGUAL, incluindo uma repetição do MF**; `git status` limpo no fim).

| Mutante | Alteração | `validate.mjs` | Edge (50) | Resultado |
| --- | --- | --- | --- | --- |
| **M2** (SM-UX-M) | `app.js`: retirar o `preventDefault` das teclas F (ramo geral) | 365/372 | 43/50 (F1, F3, F4, F6, … com `defaultPrevented = false`) | **detectado** |
| **M3** (SM-UX-M) | `styles.css`: `.btn-xl` com `min-height: 30px` | **372/372** | 48/50 (alturas renderizadas; «Pagar» 400×34) | **detectado só pelo navegador** |
| **M6** (SM-UX-M) | `index.html`: `img-src 'self' data: https:` | 371/372 | 47/50 (CSP por igualdade, CSP com efeito e pedidos de rede) | **detectado** |
| M2b (próprio) | `app.js`: sem `preventDefault` das teclas F com diálogo aberto | 371/372 | 50/50 | detectado só pelo jsdom |
| MA (próprio) | `app.js`: sem `inert` no fundo do diálogo | 371/372 | 49/50 | detectado |
| MC (próprio) | `styles.css`: `.pay-bar` empurrada para fora (400 px) | **372/372** | 38/50 | **detectado só pelo navegador** |
| MF (próprio) | `scenarios.js`: guia aberto por omissão no POS | 371/372 | 50/50 | detectado só pelo jsdom (esperado: a barra fixa mantém «Pagar» visível) |
| MG (próprio) | `core.js`: `safeDecode` volta a lançar | 371/372 | 48/50 | detectado |
| MH (próprio) | `app.js`: Esc fecha sem acção de cancelar (sem «Recusar») | 371/372 | 49/50 | detectado |

Resumo: **9/9 detectados** (M2, M3, M6 incluídos). M3 e MC só são apanhados pelo `browser-check.mjs`, o que confirma que o jsdom não chega para layout e que o `browser-check.mjs` é indispensável. Tempos observados: M2 com o `browser-check.mjs` demora vários minutos (as etapas esperam o limite de 20 s do protocolo), mas **termina** (saída 1, processo e perfil removidos, sem ficar pendurado).

## 5. Fronteira SM-0-dependencies §3.5 (verificado)

- `git diff --name-only e278296 915138f`: 43 ficheiros em `prototypes/sm-ux/` e 5 em `docs/` (`decisions.md`, `project-status.md`, `tasks/SM-UX-R1.md`, `tasks/SM-UX-design.md`, `tasks/SM-UX.md`). **Nada** em `apps/`, `packages/`, `services/`, migrações, `package.json` nem `pnpm-lock.yaml`; sem dependências novas.
- `git grep` na cabeça (`src/`, `index.html`): 0 ocorrências de `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `innerHTML`/`outerHTML`/`insertAdjacent`/`document.write`, `window.print(`, `createObjectURL`, `crypto`, `Worker`; nenhum `import` em `src/`; as linhas acrescentadas em `src/`, `assets/` e `index.html` não têm `parseFloat`/`toFixed`/`Number(`/`Math.`/`eval`/URLs. `index.html` não mudou (CSP igual).
- «KIL» em `src/`: só em `screens.js` (página «Sobre», inalterada); nenhuma identidade KIL no lugar do cliente. Faixa «SEM VALOR FISCAL» presente em todas as rotas hostis e em todos os ensaios. Valores continuam pré-calculados e ilustrativos.
- CSP: `browser-check.mjs` verifica por igualdade; M6 provou que uma origem a mais é detectada. Rede: pedidos só `file:`/`data:` (verificação do `browser-check.mjs`, 50/50).
- **Nenhuma violação nova da fronteira.**

## 6. Navegação e estados D1 afectados (verificado)

Fluxos pelo `browser-check.mjs` (grupo «fluxos», 5/5 em Edge e Chrome) e pelos meus ensaios: F-06 por teclado (leitura, F10, numerário, troco 300,00, documento, impressão simulada sem `window.print`); F-07 (misto, TPA incerto bloqueia, confirmação, referência no documento); F-17 pela interface (desconto de 5 %, 10 % com supervisor, auto-autorização recusada CA-17.4, autorização por Supervisor B, foco devolvido a `#scan`, desconto de documento, total 1 416,36); F-08 B (divisão por artigos, dois documentos 700,00 e 890,40; divisão por valores inactiva); F-11 (fecho com supervisor, relatório 12 850,00, foco em «Confirmar fecho»); F-16 (outra empresa não vê o documento); lista de produtos (Enter/Espaço); diálogos de desconto, de documento e de supervisor (local e remoto). Sem excepções JavaScript nem erros de consola (verificação do `browser-check.mjs` e do meu script).

## 7. Limitação residual e `browser-check.mjs`

- **Limitação residual** (1280×720 com guia aberto, acções secundárias a rolar; guia recolhido por omissão no POS): **aceitável**. «Pagar» e o total ficam sempre inteiros e não tapados; as acções têm atalho de teclado. Ver, porém, RV-R1-UX-01 e RV-R1-UX-02. A escolha do guia recolhido é de desenho, como a autoria reconhece (§6), e cabe ao responsável.
- **`browser-check.mjs` (segurança, verificado por leitura e execução):** (a) as sondas de rede visam só `127.0.0.1:9`; (b) perfil criado com `mkdtempSync` no prefixo `kil-smux-browser-` em `os.tmpdir()` e removido só depois de confirmar o prefixo; (c) execução um navegador de cada vez; (d) `taskkill` só ao PID do filho lançado, com `/T /F`, se não sair em 10 s; (e) temporizador `unref` de 2 s que força a saída (o mutante M2 terminou); (f) sem dependências novas; (g) o navegador é lançado só com `127.0.0.1`/porta de depuração aleatória (`--remote-debugging-port=0`), sem `--no-sandbox`. Observação: se o processo for morto por fora (SIGKILL ou limite de tempo do executor), o perfil não é removido (ver RV-R1-UX-04).

## 8. Achados novos

| ID | Gravidade | Resumo | Ficheiro:linha |
| --- | --- | --- | --- |
| RV-R1-UX-01 | Baixo | Com o guia aberto no POS (venda) e a lista de passos com `overflow`, as setas focadas na própria lista são capturadas (`preventDefault`) e movem a selecção do carrinho em vez de rolar a lista | `src/app.js` (`onKeyDown`, ramo `isArrow`) e `src/app.js` (`scenarioStrip`, `tabindex: '0'` na lista) |
| RV-R1-UX-02 | Informativo | A 1280×720 com o guia aberto, os botões da coluna (por exemplo «Desconto de linha» F4 e «Desconto de documento» F6, as acções centrais do cenário F-17) ficam parcialmente cortados na área com rolagem; sem indicador de rolagem | `assets/styles.css` (`.pos-right-scroll`), captura `38-cenario-f17-guia-aberto-1280x720.png` |
| RV-R1-UX-03 | Informativo | `validate.mjs` e `browser-check.mjs` continuam fora do `pnpm check` e da CI; M3 e MC só são apanhados pelo navegador. Já registado pela autoria e como UXM-13 (fora de âmbito) | `package.json`, `README.md` do protótipo |
| RV-R1-UX-04 | Informativo | Se o `browser-check.mjs` for morto por fora, o perfil `kil-smux-browser-*` fica em `TEMP` (aconteceu uma vez nesta revisão, num lote movido para segundo plano pelo meu executor; removido por mim). Sem impacto nos dados; é limpeza que o ensaio normal já faz | `scripts/browser-check.mjs:114-166` |

### Detalhe e evidência

**RV-R1-UX-01 (Baixo).** Cenário: `#/cenarios` → iniciar F-06 → «Ver passos» (1280×720) → focar `#scenario-steps` → ArrowDown. Medido no Edge: `scrollHeight = 93`, `clientHeight = 88` (o texto do último passo fica cortado por 5 px); depois de ArrowDown, `scrollTop = 0` e o evento tem `defaultPrevented = true`; PageDown no mesmo elemento rola (`scrollTop = 1`). Nos cenários F-07, F-08 e F-17 a lista cabe em 88 px (sem overflow); não medi F-01 a F-05, F-09 a F-16 nem F-18 no POS, que não começam na venda ou não abrem o guia nesse contexto. Consequência: a lista foi tornada focável por teclado para poder ser lida, mas as setas, a forma natural de a rolar, são tomadas pelo atalho do carrinho; resta PageDown. Correcção sugerida: não tratar as setas quando `e.target.closest('.scenario-steps')`, ou aumentar `max-height` para ~100 px. Impacto: só texto de ajuda do guia; sem perda de função (reproduzido no Edge; não repetido no Chrome).

**RV-R1-UX-02 (Informativo).** Visível na captura 38 (lida): o último botão visível da coluna aparece cortado ao meio. É a limitação declarada (§6 do registo da autoria), por isso é só informativo. O corte de botões sem pista de rolagem pode parecer um defeito de renderização numa demonstração.

## 9. Não verificado

- Leitor de códigos de barras físico, teclado físico, ecrã táctil físico, leitor de ecrã (NVDA, Narrador), Firefox e Safari, impressora térmica.
- Aceleradores do navegador com interface (por exemplo a ajuda do F1 numa janela normal): só o `defaultPrevented` foi verificado, em navegador sem interface.
- `pnpm.cmd check`: **não executado** nesta revisão (não pedido; a autoria declara saída 0 com 2.177 aprovados e 2 falhas esperadas; não confirmado por mim). Sem eventos PD-65 a registar por mim.
- Ensaios de scripts próprios em Chrome só para o grupo principal (37/38, ver método); os ensaios da lista de passos (RV-R1-UX-01) só em Edge.
- A afirmação da autoria «19/19 mutantes detectados» não foi repetida na íntegra: repeti M2, M3, M6 e criei 6 mutantes próprios (9/9 detectados).
- A cobertura dos PNG de `evidence/` foi apenas vista por amostra (35 e 38).

## 10. Recursos temporários

- `%TEMP%\kil-smux-r1rev-work` (pasta própria da revisão): scripts, extracção do original (`base`), cópias de segurança dos mutantes, registos e perfis dos navegadores dos ensaios próprios.
- `%TEMP%\kil-smux-browser-*`: perfis criados pelo `browser-check.mjs` nas minhas execuções (cabeça: Edge `BuYfOD`, Chrome `0wy5qj`, ambos removidos pelo próprio script; original: removido pelo script; mutantes: removidos pelo script, excepto `kil-smux-browser-HDuYXd`, ver RV-R1-UX-04, removido por mim com `fs.rmSync` depois de confirmar o caminho literal).
- Remoção final da pasta de trabalho e verificação: ver a mensagem final da revisão.

## 11. Pendências e decisões

- Nenhuma pendência nova bloqueante. Sugestões (não vinculativas): RV-R1-UX-01 corrigível numa linha; RV-R1-UX-03 mantém a decisão pendente sobre incluir os ensaios de navegador num gate próprio (exigiria autorização própria).
- Decisão do responsável: integração do PR #80; escolha entre guia recolhido por omissão no POS e guia aberto; merge e SM-1 continuam fora do âmbito desta revisão (SM-1 e código operacional: NO-GO).

## 12. Estado final

`C:/KIL-WT/sm-ux-r1`: `HEAD = 915138f1a634666be2384959d31e6a2fe90ecb0b`, árvore limpa, nenhum hash de ficheiro versionado alterado (cada reposição por SHA-256 igual ao original). `C:/KIL-WT/sm-ux-r1-review`: só este ficheiro novo, sem commit.

## Nota de encerramento (2026-12-12)

Acrescentada na [SM-UX-M-INT](SM-UX-M-INT.md). O texto acima é o registo histórico da revisão de `915138f` e não foi alterado.

| Ponto | Estado em 2026-12-12 |
| --- | --- |
| Revisão | Aprovada pelo responsável na [D-288](../decisions.md). Publicada no commit `45cb2adf4a8c72c3e1b8736dfed88a134411cf32` (branch `docs/sm-ux-r1-review`) |
| UXM-01 a UXM-08 | Fechados e confirmados de forma independente |
| PR #80 | Integrado na `main` por merge (`2664fc6371056643bbf941c7d11468363694ac33`); integração ratificada pela D-288 |
| RV-R1-UX-01 (Baixo) | Aceite como **pendência não bloqueante** para polimento posterior (setas na lista de passos do guia) |
| RV-R1-UX-02 (Informativo) | Limitação de rolagem conhecida a 1280 × 720 com o guia aberto; o total e «Pagar» ficam sempre visíveis |
| RV-R1-UX-03 (Informativo) | `validate.mjs` e `browser-check.mjs` continuam fora do `pnpm check`. A D-288 autoriza uma futura tarefa isolada para um gate de qualidade próprio, sem alterar automaticamente o `pnpm check` |
| RV-R1-UX-04 (Informativo) | Perfil temporário deixado em `TEMP` se o ensaio for interrompido por fora; mantido como registado |
| Guia de cenários no POS | Recolhido por omissão, confirmado pela D-288 (§11, segunda decisão) |
| Evidência | 40 capturas PNG mantidas |
| Recursos temporários (§10) | Depois da entrega, o executor verificou que não restava nenhuma pasta `kil-smux*` em `TEMP` nem processos de navegador destes ensaios |
| Fora do âmbito | SM-1, persistência comercial, operações reais, emissão fiscal, D3-A, D4 e E1.08 continuam sem autorização |
