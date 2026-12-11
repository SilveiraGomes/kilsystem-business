# SM-0-M-INT — Fecho e integração documental da revisão independente SM-0-M

- Estado: **branch da revisão reconciliada com a `main`, nota de encerramento e D-286 registadas (só documentação).** PR próprio por abrir, **sem merge**.
- Mandato: «KIL BUSINESS — SM-0-M-INT — Fecho e integração documental da revisão independente», decisão do responsável de 2026-12-11. Executor: Claude Code.
- Decisão registada: **[D-286](../decisions.md)**:
  - aprova a integração documental da SM-0 e da SM-0-R1;
  - põe a CX-03 na D1, exclusivamente com supervisor simulado;
  - aceita a distribuição D1/D2/PF como referência de planeamento revisível;
  - mantém PI-01 a PI-12 como pendências de investigação;
  - dá GO à SM-UX isolada;
  - autoriza o estudo fiscal/AGT, sem submissão de certificação;
  - mantém o NO-GO para operações reais, migrações, E1.08, D3-A, D4 e documentos fiscais.
- Proibições respeitadas: nenhuma alteração de código, dependências, migrações ou `apps/desktop`; sem *rebase*, *force push* nem merge automático.
- Regra de leitura: **(verificado)** = executado ou lido nesta sessão; **(não verificado)** = não confirmado, com o motivo.

## 1. Preparação (verificado)

| Verificação | Resultado |
| --- | --- |
| `origin` | `https://github.com/SilveiraGomes/kilsystem-business.git` |
| `git fetch origin` | executado em 2026-12-11; `main` avançou de `9030e6e` para `c4b89f4` |
| `origin/main` | `c4b89f4a9eb7a30fa8c7e7dc5f69b6599ed87668`, igual ao do mandato. É o merge do PR #78 e contém `7e3d227` e `0aecca9` (SM-0-R1) |
| `origin/docs/sm-0-m-review` | `f12a3b776c8b1ff8588931384079f74b4a2bd1ca`, igual ao do mandato |
| Diferença entre a revisão e a `main` antes da reconciliação | só `docs/tasks/SM-0-M.md`, ficheiro novo |
| Worktree | `C:/KIL-WT/sm-0-m`, branch `docs/sm-0-m-review`, limpa e igual ao remoto antes do merge. É a worktree criada na própria revisão SM-0-M |
| D-286 | livre: a tabela da `main` termina em D-285 e não há nenhuma referência a D-286 no repositório |

## 2. Reconciliação (verificado)

- `git merge --no-ff origin/main`, sem conflitos: commit `200ff9f`, «Merge origin/main into docs/sm-0-m-review (PR #78 integrated)». Sem *rebase* nem *force push*.
- `docs/tasks/SM-0-M.md` depois do merge: SHA-256 `19dbabcb…aedb73`, igual ao de `f12a3b7`.
- Depois da nota de encerramento, o ficheiro começa exactamente pelos bytes da versão de `f12a3b7`: só se acrescentou texto no fim.

## 3. Alterações

| Ficheiro | Alteração |
| --- | --- |
| `docs/tasks/SM-0-M.md` | Ficheiro novo face à `main`, com o texto da revisão sem alteração e a secção final «Nota de encerramento (2026-12-11)»: C-01 a C-10 corrigidas, RV-R1-01 a 09 fechados, PR #78 integrado, estado final dos achados, decisões e gate da SM-UX |
| `docs/decisions.md` | Linha D-286 |
| `docs/project-status.md` | Parágrafo SM-0-M-INT no topo. O parágrafo da SM-0-R1 recebe uma marca de registo histórico, sem mais alterações |
| `docs/implementation-plan.md` | Linha «Vendas, POS, facturação»: a frase «Nenhum incremento SM está autorizado» contradizia a D-286 (5). Passa a dizer que a integração foi feita pelo PR #78, que a SM-UX isolada tem GO e que nenhum outro incremento SM está autorizado |
| `docs/tasks/SM-0-M-INT.md` | Este registo |

**Não alterado:**
- os documentos SM-0, SM-0-decisions, SM-0-flows, SM-0-ui-map, SM-0-dependencies e SM-0-R1;
- a linha da SM-RQ-CX-03 na SM-0 §17. A D-286 (2) prevalece e precisa-a com o supervisor simulado.

**Ligações absolutas:** as ligações da SM-0-R1 para a SM-0-M são absolutas, para a branch `docs/sm-0-m-review`. Continuam válidas enquanto a branch existir. Passá-las a relativas fica para depois do merge deste PR, se o responsável quiser.

## 4. Validação

Executada em 2026-12-11 na worktree `C:/KIL-WT/sm-0-m`, com Node.js `v24.22.3`.

| Verificação | Resultado |
| --- | --- |
| Âmbito do diff face a `origin/main` | só `docs/`: `decisions.md`, `implementation-plan.md` e `project-status.md` alterados; `tasks/SM-0-M.md` e `tasks/SM-0-M-INT.md` novos. Nenhum ficheiro de código, dependência, migração ou `apps/desktop` |
| `git diff --check` | saída 0, sem avisos (ficheiro novo incluído por `git add -N`) |
| Ligações relativas e âncoras | 642 verificadas nos seis documentos SM-0, na SM-0-M, neste registo, no `project-status.md`, no `implementation-plan.md` e no `decisions.md`; 0 em falta. Identificadores SM-0 sem alteração: 102 requisitos, 30 DP-SM0, 18 fluxos, 36 telas, 12 PI e 19 vectores; nenhuma referência sem definição |
| Fins de linha | 0 CR, sem BOM, 0 espaços finais, 0 caracteres de controlo |
| `pnpm.cmd check` | **#1: saída 1** em 163 s. Houve 4 *timeouts* de 5 000 ms em 2 ficheiros: `local-sessions` `[S41]` `[S42]` `[S43]` e `rbac-sqlite-integrity` `[RM02]`. Resultado: 2 173 aprovados, 4 falhados e 2 *expected fail*. Os dois ficheiros passam isolados (81/81 e 68/68). **#2: saída 0** em 174 s: 38/38 ficheiros, 2 177 aprovados e 2 *expected fail* (2 179), 0 *timeouts*. **PD-65**, nas duas execuções: 39 avisos `[kil-test-cleanup]` (6 `gave-up`) e 9 pastas distintas, todas ausentes no fim, como no perfil de referência. A falha #1 é uma ocorrência da PD-65 (aberta), com causa não verificada; **não é declarada aprovada** |

**Não executado:**
- abertura do PR no GitHub: não há `gh` instalado; a descrição está em §5;
- revisão independente desta integração;
- qualquer leitura nova de fontes fiscais.

## 5. Descrição do PR

Base `main`, cabeça `docs/sm-0-m-review`: <https://github.com/SilveiraGomes/kilsystem-business/compare/main...docs/sm-0-m-review>.

```markdown
## SM-0-M-INT — fecho e integração documental da revisão SM-0-M (D-286)

Integra na `main` a revisão independente SM-0-M (`f12a3b7`), preservada sem
alteração do texto, e regista a conclusão da SM-0-R1 (PR #78, `c4b89f4`).

- `docs/tasks/SM-0-M.md`: revisão original e nota de encerramento datada
  (C-01 a C-10 corrigidas, RV-R1-01 a 09 fechados, PR #78 integrado).
- `docs/decisions.md`: D-286 — integração documental aprovada; CX-03 na D1
  só com supervisor simulado; distribuição D1/D2/PF como referência
  revisível; PI-01 a PI-12 mantidas; GO para a SM-UX isolada; estudo
  fiscal/AGT sem submissão de certificação; NO-GO mantido para operações
  reais, migrações, E1.08, D3-A, D4 e documentos fiscais.
- `docs/project-status.md`, `docs/implementation-plan.md` e
  `docs/tasks/SM-0-M-INT.md`: estado e registo.

Reconciliado com a `main` por merge (`200ff9f`), sem rebase nem force push.
Só documentação: sem código, dependências, migrações nem `apps/desktop`.
Validação em `docs/tasks/SM-0-M-INT.md` §4.

**Não fazer merge sem o GO expresso do responsável.**

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
