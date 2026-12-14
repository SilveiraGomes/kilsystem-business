# SM-1b-INT — Integração do núcleo sectorial e arquivo da revisão

- **Data:** 2026-12-14.
- **Estado:** SM-1b M1 + M2 integradas na `main`; PR [#89](https://github.com/SilveiraGomes/kilsystem-business/pull/89), merge `f960859db7b5a3befdbf08cfdb2cd39af192d80c`.
- **Base:** `a12756965056fea614251094585ac0f492d18cbc` (D-291 / PR #88).
- **HEAD auditado e integrado:** `21397216f1b9a6b8dc3e02fa2314b1cb9fa8b736`.
- **Revisão independente:** [SM-1b-M](SM-1b-M.md), branch `review/sm-1b-independent`, commit `3b0821c36b1f3286f4a9085b5f060f3f5f2156d`, GO técnico sem achados bloqueantes.

## 1. Integração controlada

Antes do merge, o remoto oficial, a base, o `merge-base` e o HEAD do PR foram confirmados. O PR estava dois commits à frente e zero atrás da base auditada, sem conflitos; não existiam commits posteriores, reviews pendentes, threads ou estados CI registados no GitHub. O título e a descrição foram actualizados com o parecer, o PR deixou de ser Draft e o merge foi executado por commit de merge com `expected_head_sha` igual ao SHA auditado.

O incremento integrado mantém o âmbito da D-291: validação estrutural `validateReadings` em `commerce` e fusão pura de leituras `UN` equivalentes em `retail-supermarket`. Não introduz persistência, serviços, interface, equipamentos, stock, pagamentos, emissão fiscal nem regras AGT.

## 2. Parecer arquivado

O relatório [SM-1b-M](SM-1b-M.md) foi preservado literalmente a partir do commit de revisão. O parecer confirmou M1 + M2 e registou apenas três observações informativas: SM1BM-I01 (fronteira de confiança), O-M1-01 (artefactos `dist` antes do lint tipado numa árvore nova) e O-M2-01 (`ProductUnitSpec` `UN` alternativo não construível pela fábrica).

## 3. Composição confiável e tenant autenticado

`CommercialArithmeticPolicy` é uma porta estrutural injectável. `mergeUnitReadings` pode confiar no resultado de `validateReadings` apenas quando a composição fornece uma instância criada e configurada pelo sistema. A implementação da política nunca pode vir do pedido, de dados do cliente, de um plugin não confiável ou de outra entrada controlada externamente.

O `tenantId` deve ser derivado de contexto autenticado e validado e fornecido pela mesma composição confiável; não pode ser inferido das linhas nem aceite apenas porque foi enviado pelo cliente. Se uma futura composição tornar a política seleccionável por dados externos, SM1BM-I01 passa a defeito de segurança bloqueante antes de qualquer operação.

## 4. Validação da `main`

Executado no directório canónico, com Node `v24.22.3` e pnpm `9.15.9`, sobre `f960859db7b5a3befdbf08cfdb2cd39af192d80c`:

| Verificação | Resultado |
| --- | --- |
| Sincronização | `main` avançada apenas por fast-forward; HEAD local = `origin/main` = `f960859…` |
| `pnpm.cmd check` #1 | saída 1 no lint, 132 erros de resolução de tipos por ausência de `dist`; O-M1-01 reproduzida, sem regressão funcional |
| `pnpm.cmd build` #1 | saída 2 ao chegar a `commerce`: ligações de workspace ainda ausentes em `node_modules` |
| `pnpm.cmd install --frozen-lockfile --offline` | saída 0; 16 workspaces; zero downloads; lockfile inalterado |
| `pnpm.cmd build` preparatório | saída 0; 15 projectos |
| `pnpm.cmd check` final | **saída 0**; lint e typecheck aprovados; 46 ficheiros, **2.316 testes aprovados + 2 expected fail**; 15 builds |
| `git diff --check` | saída 0 |

**PD-65:** zero timeouts. O check final emitiu 39 eventos de limpeza: 21 `EPERM`, 11 `ENOTEMPTY`, 7 `EBUSY`; 33 `retry` e 6 `gave-up`. Os nove caminhos literais citados foram confirmados ausentes no fim. Nenhum limite de timeout, workers ou heap foi alterado.

### 4.1 Validação da branch documental

Depois de acrescentar este arquivo e os registos de governação, o gate obrigatório foi executado três vezes, sempre com Node `v24.22.3`, sem alterar timeouts, workers ou heap:

| Execução | Resultado |
| --- | --- |
| `pnpm.cmd check` #1 | saída 1: lint e typecheck aprovados; 3 timeouts PD-65 sem falha de asserção (`local-authentication`, `S65`, `S67`); 2.313 aprovados + 2 expected fail |
| Casos do #1 isolados | 3/3 aprovados, em 1,70–2,26 s |
| `pnpm.cmd check` #2 | saída 1: lint e typecheck aprovados; 3 timeouts PD-65 sem falha de asserção (`G12`, `S65`, `RM01`); 2.313 aprovados + 2 expected fail |
| Casos do #2 isolados | 3/3 aprovados, em 2,58–2,90 s |
| `pnpm.cmd check` #3 | **saída 0**: lint e typecheck aprovados; 46 ficheiros, **2.316 aprovados + 2 expected fail**; 15 builds |

Cada execução completa emitiu o padrão conhecido de 39 eventos de limpeza (21 `EPERM`, 11 `ENOTEMPTY`, 7 `EBUSY`; 33 `retry`, 6 `gave-up`). Os 27 caminhos literais citados nas três execuções foram confirmados ausentes no fim. As duas falhas do gate são registadas como PD-65 e não como aprovação; só a terceira execução conta como `pnpm check` aprovado. Este parágrafo foi escrito depois do gate e, como os restantes ficheiros Markdown, não é abrangido pelo lint, typecheck, testes ou build.

## 5. Pendências e próxima etapa

- SM1BM-I01 permanece como pré-condição arquitectural de composição, não como vulnerabilidade explorável neste incremento puro.
- O-M1-01 e O-M2-01 permanecem informativas.
- SM1-PEND-01, SM-3/4/F, fiscalidade real, operação POS, persistência, serviços, desktop e equipamentos continuam fora e sem autorização.
- Pelo roteiro oficial em [SM-0-dependencies §4](SM-0-dependencies.md#4-sequência-técnica-recomendada-proposta), a próxima etapa prevista é **SM-2**, limitada a portas de equipamentos, simuladores e descodificador de etiquetas. **SM-2 não é iniciada nem autorizada por este arquivo** e depende de decisão própria sobre DP-SM0-12 e DP-SM0-13 na parte demonstrativa.

Este arquivo é documental e não altera código funcional, contratos ou dependências.
