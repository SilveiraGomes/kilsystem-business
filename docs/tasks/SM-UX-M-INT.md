# SM-UX-M-INT — Fecho documental das revisões SM-UX-M e SM-UX-R1-M

- Estado: **branch das revisões reconciliada com a `main`, notas de encerramento e D-288 registadas (só documentação).** [PR documental #81](https://github.com/SilveiraGomes/kilsystem-business/pull/81) aberto, **sem merge**.
- Mandato: «KIL BUSINESS — SM-UX-M-INT — Fecho documental das revisões SM-UX-M e SM-UX-R1-M», decisão do responsável de 2026-12-12. Executor: Codex, através do VS Code.
- Decisão registada: **[D-288](../decisions.md)**:
  - aprova a revisão incremental SM-UX-R1-M e reconhece o encerramento de UXM-01 a UXM-08;
  - ratifica a integração do PR #80;
  - confirma o guia de cenários recolhido por omissão no POS;
  - aceita RV-R1-UX-01 (Baixo) como pendência não bloqueante;
  - mantém as 40 capturas;
  - autoriza uma futura tarefa isolada para um gate de qualidade próprio dos testes do protótipo, sem alterar automaticamente o `pnpm check`;
  - não autoriza SM-1, persistência comercial, operações reais, emissão fiscal, D3-A, D4 nem E1.08.
- Proibições respeitadas: nenhuma alteração ao protótipo, à base de dados, aos serviços nem a contratos operacionais; sem *rebase*, *force push* nem merge automático.
- Regra de leitura: **(verificado)** = executado ou lido nesta sessão; **(não verificado)** = não confirmado, com o motivo.

## 1. Preparação (verificado)

| Verificação | Resultado |
| --- | --- |
| `origin` | `https://github.com/SilveiraGomes/kilsystem-business.git` |
| `git fetch origin` | executado em 2026-12-12; `main` avançou de `f5204b1` para `2664fc6` |
| `origin/main` | `2664fc6371056643bbf941c7d11468363694ac33`, igual ao do mandato. É o merge do PR #80 e contém `e278296` (SM-UX) e `915138f` (SM-UX-R1) |
| `origin/docs/sm-ux-r1-review` | `45cb2adf4a8c72c3e1b8736dfed88a134411cf32`, igual ao do mandato. Contém `0262cb4` (SM-UX-M) |
| `origin/docs/sm-ux-m-review` | `0262cb4515ffac63d69ffdf55fea14f99936aad8`, não alterada por esta tarefa |
| Diferença entre a branch e a `main` antes da reconciliação | só `docs/tasks/SM-UX-M.md` e `docs/tasks/SM-UX-R1-M.md`, ficheiros novos |
| Worktree | `C:/KIL-WT/sm-ux-r1-review`, branch `docs/sm-ux-r1-review`, limpa e igual ao remoto antes do merge. Foi criada para o relatório da SM-UX-R1-M e está isolada da árvore principal |
| D-288 | livre: a tabela da `main` e a da branch terminam em D-287 e não há nenhuma referência a D-288 no repositório |

## 2. Reconciliação (verificado)

- `git merge --no-ff origin/main`, sem conflitos: commit `8aa1866`, «Merge origin/main into docs/sm-ux-r1-review (PR #80 integrated)». Sem *rebase* nem *force push*. Depois do merge, a branch difere da `main` só pelos dois relatórios.
- Relatórios preservados: os dois ficheiros começam exactamente pelos bytes das versões de `45cb2ad`. Só se acrescentou a secção final «Nota de encerramento (2026-12-12)». SHA-256 das versões originais:
  - `SM-UX-M.md`: `012cbb69…eb037a` (37 365 bytes);
  - `SM-UX-R1-M.md`: `4f25f709…557868` (19 927 bytes).

## 3. Alterações

| Ficheiro | Alteração |
| --- | --- |
| `docs/tasks/SM-UX-M.md` | Novo face à `main`, com o texto da revisão sem alteração e a nota de encerramento: UXM-01 a UXM-08 fechados, estado de UXM-09 a UXM-13, PR #80 integrado, 40 capturas, DEP-UX-01/02 pendentes |
| `docs/tasks/SM-UX-R1-M.md` | Novo face à `main`, com o texto da revisão sem alteração e a nota de encerramento: aprovação, RV-R1-UX-01 a 04, guia recolhido confirmado, PR #80 integrado |
| `docs/decisions.md` | Linha D-288 |
| `docs/project-status.md` | Parágrafo SM-UX-M-INT no topo. O parágrafo da SM-UX-R1 recebe uma marca de registo histórico, sem mais alterações |
| `docs/implementation-plan.md` | Linha «Vendas, POS, facturação»: dizia que o protótipo estava «sem merge, para revisão independente SM-UX-M». Passa a registar as revisões, a integração pelo PR #80 ratificada pela D-288 e a futura tarefa do gate de qualidade, e mantém «nenhum outro incremento SM está autorizado» |
| `docs/tasks/SM-UX.md` e `docs/tasks/SM-UX-R1.md` | Só a linha «Estado», que dizia «aguarda revisão incremental» e «sem merge». O resto dos registos fica como estava |
| `docs/tasks/SM-UX-M-INT.md` | Este registo |

**Não alterado:**
- o protótipo `prototypes/sm-ux/`, incluindo as 40 capturas;
- `SM-UX-design.md`;
- a D-287, cuja referência à SM-UX-M pela branch `docs/sm-ux-m-review` fica como registo histórico. A D-288 liga para o ficheiro relativo.

## 4. Validação

Executada em 2026-12-12 na worktree `C:/KIL-WT/sm-ux-r1-review`, com Node.js `v24.22.3`. `pnpm.cmd install --frozen-lockfile` com saída 0 em 43 s: a worktree ainda não tinha dependências.

| Verificação | Resultado |
| --- | --- |
| Âmbito do diff face a `origin/main` | só `docs/`. Alterados: `decisions.md`, `implementation-plan.md`, `project-status.md`, `tasks/SM-UX.md` e `tasks/SM-UX-R1.md`. Novos: `tasks/SM-UX-M.md`, `tasks/SM-UX-R1-M.md` e `tasks/SM-UX-M-INT.md`. Nenhum ficheiro do protótipo, código, dependência, migração, serviço ou `apps/desktop` |
| `git diff --check` | saída 0, sem avisos (ficheiro novo incluído por `git add -N`) |
| Ligações relativas e âncoras | 648 verificadas nos 8 ficheiros alterados e no `SM-UX-design.md`; 0 em falta |
| Fins de linha | 0 CR, sem BOM, 0 espaços finais e 0 caracteres de controlo nos 8 ficheiros |
| `pnpm.cmd check` #1 | **Saída 1** em 297 s. `lint` e `typecheck` passaram. Nos testes houve 4 *timeouts* de 5 000 ms, em 4 ficheiros que esta tarefa não altera: `database-exclusivity` `[X03]`, `identity-persistence-gate` `[G08b]`, `identity-persistence` (migração 2) e `local-sessions` `[S35]`. Resultado: 2 173 aprovados, 4 falhados e 2 *expected fail*. O `build` não correu |
| Os 4 ficheiros, em conjunto | **saída 1** em 75 s: 5 *timeouts*, noutros testes desses ficheiros, com 186 aprovados |
| `pnpm.cmd check` #2 | **Saída 1** em 230 s. `lint` e `typecheck` passaram. Houve 1 *timeout*, `local-sessions` `[S02]` (5 680 ms), com 2 176 aprovados e 2 *expected fail*. O `build` não correu |
| `local-sessions` isolado | **saída 0** em 40 s: 81/81 |
| `pnpm.cmd check` #3 | **Saída 0** em 262 s: 38/38 ficheiros, 2 177 aprovados e 2 *expected fail* (2 179), 13 *builds*, 0 *timeouts* |
| `pnpm.cmd check` #4 (Codex, após abertura do PR #81) | **Saída 0**: `lint`, `typecheck`, 38/38 ficheiros, 2 177 aprovados e 2 *expected fail* (2 179), 13 *builds*, 0 *timeouts* |
| **PD-65**, nas quatro execuções do `check` | 39 eventos `[kil-test-cleanup]` em cada uma (33 `retry`, 6 `gave-up`) e 9 pastas `kil-business-infra-*` distintas, todas ausentes no fim, como no perfil de referência |

As falhas das execuções #1 e #2 e do grupo dos 4 ficheiros são *timeouts* de 5 s em testes de persistência, num diff só de documentação. Variam de execução para execução, o que corresponde à PD-65 (aberta); a causa não foi verificada. Uma causa possível é a primeira utilização de um `node_modules` acabado de instalar com o antivírus activo (não verificado). **Essas execuções não são declaradas aprovadas.** As execuções #3 e #4 passaram.

**Não executado:**
- revisão independente desta integração;
- ensaios do protótipo (`validate.mjs`, `browser-check.mjs`): o protótipo não mudou nesta tarefa e já estava validado na SM-UX-R1 e na SM-UX-R1-M.

## 5. Pendências que permanecem

| ID | Gravidade | Estado |
| --- | --- | --- |
| RV-R1-UX-01 | Baixo | Pendência não bloqueante (D-288 (4)). Na lista de passos do guia com *overflow*, as setas movem a selecção do carrinho em vez de rolar a lista. Polimento posterior, com autorização própria |
| RV-R1-UX-02 | Informativo | Limitação de rolagem conhecida a 1280 × 720 com o guia aberto |
| RV-R1-UX-03 | Informativo | `validate.mjs` e `browser-check.mjs` fora do `pnpm check`. Gate de qualidade próprio autorizado como futura tarefa isolada (D-288 (6)) |
| RV-R1-UX-04 | Informativo | Perfil temporário deixado em `TEMP` se o ensaio for interrompido por fora |
| UXM-09 a UXM-13 | Informativo | Como registado na SM-UX-M e na sua nota de encerramento |
| DEP-UX-01, DEP-UX-02 | — | Guia de marca e logotipo oficiais KIL ainda pendentes; paleta provisória |

## 6. Descrição do PR

[PR #81](https://github.com/SilveiraGomes/kilsystem-business/pull/81), base `main`, cabeça `docs/sm-ux-r1-review`, aberto pelo Codex através da integração GitHub, sem *auto-merge*. Descrição publicada:

```markdown
## SM-UX-M-INT — fecho documental das revisões SM-UX-M e SM-UX-R1-M (D-288)

Integra na `main` as revisões independentes do protótipo Supermercado/POS,
preservadas sem alteração do texto, e regista a conclusão da SM-UX-R1
(PR #80, `2664fc6`).

- `docs/tasks/SM-UX-M.md` (revisão `0262cb4`) e
  `docs/tasks/SM-UX-R1-M.md` (revisão incremental `45cb2ad`), com notas de
  encerramento datadas: UXM-01 a UXM-08 fechados; RV-R1-UX-01 (Baixo)
  pendente não bloqueante; RV-R1-UX-02 a 04 informativos.
- `docs/decisions.md`: D-288 — SM-UX-R1-M aprovada; integração do PR #80
  ratificada; guia de cenários recolhido por omissão no POS; 40 capturas
  mantidas; futura tarefa isolada para um gate de qualidade dos testes do
  protótipo, sem alterar automaticamente o `pnpm check`; SM-1,
  persistência comercial, operações reais, emissão fiscal, D3-A, D4 e
  E1.08 continuam sem autorização.
- `docs/project-status.md`, `docs/implementation-plan.md`, linhas de
  estado de `SM-UX.md` e `SM-UX-R1.md`, e `docs/tasks/SM-UX-M-INT.md`.

Reconciliado com a `main` por merge (`8aa1866`), sem rebase nem force push.
Só documentação: sem alterações ao protótipo, código, dependências,
migrações nem `apps/desktop`. Validação em `docs/tasks/SM-UX-M-INT.md` §4.

**Não fazer merge sem o GO expresso do responsável.**

```
