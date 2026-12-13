# SM-1a-F1-M — Revisão independente da correcção RV-SM1AM-01

- **Data:** 2026-12-13.
- **Revisor:** Claude Code (sessão de revisão independente), distinto da sessão de autoria da correcção.
- **PR revisto:** #86, Draft.
- **Branch de autoria:** `feat/sm-1a-commerce-core`.
- **Commit revisto:** `bd10e8ecec5adc7820f9f449da458a505931d298` (`fix(commerce): fachada própria da porta de decomposição (SM-1a-F1)`).
- **Base do intervalo:** `e5e5b55c6dd3734d0c02b8090b73d72478340f4c`.
- **Branch da revisão:** `review/sm-1a-f1-independent`; **worktree:** `C:/KIL-WT/sm-1a-f1-independent`.
- **Origem:** revisão SM-1a-M (Codex), `docs/tasks/SM-1a-M.md` em `review/sm-1a-independent` `08f503b16120f3110254b845b8c9e35df9c2288b`, achado único **RV-SM1AM-01 (Baixo)**.
- **Âmbito:** RV-SM1AM-01 e regressões relacionadas, contra [SM-1a §7](SM-1a.md) (tratado como alegação do autor).

## 1. Veredicto

**GO** para o fecho de RV-SM1AM-01. **GO** (sem condições de código) para o GO final de integração do PR #86 do ponto de vista desta revisão incremental.

A fachada devolvida em `policy.taxBreakdown` é um objecto próprio, congelado, com referência copiada e congelada e com a função capturada na criação. O cálculo usa a mesma referência e a mesma função. A porta é lida uma única vez. A função é chamada com a porta injectada como `this`. O cenário da SM-1a-M §3.1 passa sobre o JavaScript compilado, e o regresso à retenção da porta original é detectado pelo PO-02 e pela prova independente. Não foram encontrados defeitos Altos ou Médios, regressões ou alterações fora do âmbito. Existem um achado Baixo (lacuna de cobertura, anterior à correcção) e uma observação Informativa.

O veredicto não autoriza merge, SM-1b, persistência, fiscalidade, serviços, migrações ou desktop. O merge continua dependente do GO expresso do responsável.

## 2. Identidade, base e âmbito verificados

- `origin` = `https://github.com/SilveiraGomes/kilsystem-business.git`. Depois de `git fetch origin`, `origin/feat/sm-1a-commerce-core` = `git ls-remote origin refs/heads/feat/sm-1a-commerce-core` = `bd10e8ecec5adc7820f9f449da458a505931d298`.
- O intervalo `e5e5b55..bd10e8e` tem um único commit, `bd10e8e`. `origin/main` = `5f9b391b2b4fac65b1bf6a4f23592429530777f3` = `merge-base` com `bd10e8e`; a `main` não avançou.
- Branch de revisão criada directamente em `bd10e8e`; worktree de autoria `C:/KIL-WT/sm-1a` não usada nem alterada.
- O diff altera exactamente 4 ficheiros: `docs/project-status.md`, `docs/tasks/SM-1a.md`, `packages/commerce/src/demonstration.ts`, `tests/commerce-document-validation.test.ts` (228 inserções, 11 remoções). `packages/commerce/src/index.ts`, `database`, `fiscal`, migrações, serviços, APIs, desktop, lockfile e `package.json`: sem alterações. Os 4 ficheiros têm finais de linha LF (0 bytes CR).
- Node `v24.22.3`; `pnpm.cmd install --frozen-lockfile --offline` concluído (sem alterações ao lockfile; árvore limpa depois).

## 3. Achados

| ID | Gravidade | Estado | Achado |
| --- | --- | --- | --- |
| RV-F1M-01 | **Baixo** | Aberto, não bloqueante | Coerência fachada ↔ contexto interno só é exercitada com a referência `TAX-DEMO-A` v1. Nenhum teste calcula um documento com uma porta de referência não-padrão; a mutação M7 (contexto com `taxBreakdownPolicy: TAX_DEMO_A` fixo em vez de `facade.reference`) sobrevive aos 96 testes. A lacuna é anterior à correcção (a linha equivalente era `port.reference`). |
| RV-F1M-02 | Informativo | — | A fachada contém só `reference` e `splitIncludedTax`. Perde a propriedade `classification` que a porta por omissão (`DemonstrationTaxBreakdownPolicy`) expunha em `policy.taxBreakdown.classification` (verificado em `dist`: `undefined`; chaves `[reference, splitIncludedTax]`). O tipo declarado, `TaxBreakdownPolicy`, não a promete, nenhum consumidor nem teste a lê através de `policy.taxBreakdown`, e `policy.classification` mantém `DEMONSTRATION`. O texto de SM-1a §7.1 («a classificação continua na própria porta e na política aritmética») é exacto, mas pode induzir a ideia de que a fachada a preserva. Sem acção de código; sugere-se apenas que a SM-1b não dependa de `policy.taxBreakdown.classification`. |

Não há achados Bloqueantes, Altos ou Médios.

### 3.1 Proposta para RV-F1M-01 (não bloqueante)

Acrescentar, em PO-02 ou teste próprio, uma porta com identificador e versão diferentes de `TAX-DEMO-A` v1 (por exemplo `TAX-DEMO-X` v3), com documento que declare essa referência em todas as linhas: o cálculo deve aceitá-lo e `result.taxBreakdownPolicy` deve ser igual a `policy.taxBreakdown.reference`. Mata M7 e fixa a coerência para além da referência por omissão. Pode ser feito na SM-1b ou numa correcção trivial; não condiciona o merge.

## 4. Parecer item a item

| # | Ponto | Parecer | Evidência |
| --- | --- | --- | --- |
| 1 | Fachada própria, congelada, referência copiada e congelada | **Conforme** | `demonstration.ts` 83–86: `Object.freeze({ reference: Object.freeze({ id, version }), splitIncludedTax })`, com `id` e `version` já lidos por `copyFields`. `dist`: `!==` porta, `!==` referência original, ambas congeladas; escritas em `reference`, `reference.version` e `splitIncludedTax` lançam `TypeError`. M3, M4 e M6 detectadas. |
| 2 | Coerência fachada ↔ contexto | **Conforme** (cobertura limitada, RV-F1M-01) | Contexto: `taxBreakdownPolicy: facade.reference` e `splitIncludedTax` delega em `facade.splitIncludedTax` (a própria fachada congelada). Sem cópia independente que possa divergir. |
| 3 | Leitura única da porta | **Conforme** | `copyFields` lê `reference` e `splitIncludedTax` uma vez; fachada e contexto não voltam a ler a porta. Prova em `dist`: `reads = {1, 1}` depois da criação, depois de cálculos, de chamadas à fachada e de um documento recusado. M8 (segunda leitura) detectada. |
| 4 | `this` | **Conforme** | `split.call(port, …)` é o único ponto de chamada, usado pela fachada e, por delegação, por `calculateDocument`. PO-03 e prova em `dist` com receptor registado: todos `this === porta`. M5 e M9 detectadas. |
| 5 | PO-02 e PO-03 | **Conforme** | PO-02 cobre os 8 passos: porta mutável v1 com leituras contadas → criação → referência original para v2 e função substituída → `!Object.is(fachada, porta)` e `!Object.is(fachada.reference, original)` → referência pública em v1 → V-16 com 173,95 / base 1 242,41 / total 1 416,36, política v1 no resultado e resumo, `calls = {original: 2, replacement: 0}` → documento v2 recusado com `policy-mismatch` → leitura única mantida → imutabilidade (3 `TypeError`). PO-03 cobre `this` pela fachada e pelo cálculo. |
| 5b | `Object.is` em vez de `not.toBe` | **Justificação correcta** | Reproduzido: substituir `Object.is(facade, injected)` por `expect(facade).not.toBe(injected)` faz o PO-02 falhar com `reads = {reference: 2, splitIncludedTax: 5}` em vez de `{1, 1}`, porque o formatador/comparador do Vitest lê os *getters* da porta. A asserção `Object.is` verifica exactamente a identidade pretendida e não enfraquece o teste; o artefacto é do runner, não do código. Ficheiro reposto (SHA-256 `f60dacd6…20fb` antes e depois). |
| 6 | Regressões | **Sem regressões** | Suite `commerce` 96/96 (94 anteriores + 2). Os 94 testes anteriores não foram alterados (o diff do teste só acrescenta o import `PolicyReference`, o import `f17Document` e os 2 testes). Aritmética, política demonstrativa, `allocate`, `calculateAccumulatedFinalReturn`, 27 razões, `index.ts`, porta por omissão `TAX-DEMO-A` v1 (DM-01), T-04, D-03 e PO-01 intactos (testes verdes; `dist`: excepção da porta propaga-se com a mesma instância; porta nula → `invalid-instance`; id inválido → `invalid-reference`). Sem `.only`/`.skip`/`.todo` em `tests/commerce-*`. `git diff --check e5e5b55..bd10e8e` saída 0. |
| 7 | Prova independente no `dist` | **Conforme** | §5.1. 19/19. |
| 8 | Mutações independentes | **Conforme** | §5.2. 13 mutações executadas (9 em `src` com Vitest + 4 em `dist` com *smoke*); 12 detectadas; 1 sobrevivente (M7, RV-F1M-01). V-16 recalculado: 173,95 Kz. |

Outras verificações do código novo:

- Não há `any` nem coerção insegura nova: o cast `splitIncludedTax as (this: unknown, …) => TaxBreakdown` substitui o anterior `=> unknown`; o resultado continua a ser validado pela etapa 3 do documento (D-289).
- Sem segredos, dados pessoais ou dependências novas; sem segunda leitura das propriedades da porta; sem efeitos laterais. A função capturada é guardada por referência, pelo que uma porta cuja `splitIncludedTax` seja método com estado interno continua a funcionar (mesmo `this` original).
- Limitação conhecida e aceite (não é achado): se o chamador mutar *internamente* o estado de uma função/porta com estado, o resultado da porta muda; a fachada protege a referência e a identidade da função, não o comportamento interno da função injectada.
- Documentação: `SM-1a.md` §7 e `project-status.md` coerentes com o código. Não foram acrescentadas decisões nem pendências novas, sem necessidade (a correcção não é arquitectural). As alegações numéricas de §7 foram reproduzidas (96/96; 2 273 + 2 esperadas; 39 eventos PD-65, 33 `retry` e 6 `gave-up`; 9 caminhos ausentes), excepto o *smoke* de 14 verificações, que é script do autor e foi substituído por um *smoke* próprio de 19.

## 5. Provas independentes

### 5.1 *Smoke* sobre o `dist` (fora do Vitest)

Script próprio (`smoke.mjs`, na pasta temporária) importa `packages/commerce/dist/index.js` e reproduz o cenário da SM-1a-M §3.1: porta com *getters* contadores, referência mutável v1 → v2 e função substituída depois da criação.

Resultado: `TOTAL 19 FALHAS 0`. Verificações: leitura única na criação; fachada `!==` porta; `fachada.reference` `!==` referência original e igual a `TAX-DEMO-A` v1; fachada e referência congeladas; imposto **173,95** com a porta mutada; política do resultado em v1; fachada devolve 42,99 para 350,00 a 14 %; `this` = porta (fachada e cálculo); apenas a função capturada é chamada (`replacement = 0`); documento declarando v2 → `policy-mismatch`; leitura continua única; 3 escritas recusadas com `TypeError` (módulo ESM, modo estrito); porta por omissão `TAX-DEMO-A` v1 com 173,95; excepção da porta propaga-se (mesma mensagem, `RangeError`); `null` → `invalid-instance`, id inválido → `invalid-reference`.

### 5.2 Mutações

Cada mutação aplicada isolada, com cópia prévia, reposição por cópia e confirmação SHA-256.

**Sobre `packages/commerce/src/demonstration.ts`** (SHA-256 original `63e1b6c8e43ad43a80c5f20d9c0c298340321ac5159b6330e20a495aa8e223c4`; suite `commerce` 96 testes):

| ID | Mutação | Resultado | Detectada por |
| --- | --- | --- | --- |
| M1 | `taxBreakdown: facade` → `taxBreakdown` (regresso a RV-SM1AM-01) | detectada (1 falha, 95 passam) | PO-02 |
| M2 | fachada/contexto relêem `port.splitIncludedTax` em vez da função capturada | detectada | PO-02 |
| M3 | referência da fachada sem `Object.freeze` | detectada | PO-02 |
| M4 | fachada sem `Object.freeze` (só a de `readTaxBreakdownPort`; a primeira tentativa atingiu por engano a ocorrência em `createTaxDemoAPolicy`, e foi repetida com a ocorrência correcta, ver nota) | detectada | PO-02 |
| M5 | `split.call(port, …)` → `split(…)` (perda do `this`) | detectada | PO-03 |
| M6 | `reference` da fachada é o objecto original (não a cópia) | detectada | PO-02 |
| M7 | `taxBreakdownPolicy` do contexto fixo em `TAX_DEMO_A` em vez de `facade.reference` | **não detectada** (96/96) | RV-F1M-01 |
| M8 | segunda leitura `void taxBreakdown.reference` depois de criar a fachada | detectada | PO-02 (leituras) |
| M9 | `split.call(undefined, …)` | detectada | PO-03 |

Nota sobre M4: a primeira corrida automática substituiu a primeira ocorrência de `return Object.freeze({\n    reference:`, em `createTaxDemoAPolicy`, e por isso passou 96/96, erro do meu padrão e não lacuna de cobertura. Repetida a mutação na ocorrência única de `readTaxBreakdownPort` (confirmada por contagem = 1), o PO-02 falha. A mutação intermédia que removia os dois `freeze` também foi detectada.

**Sobre o `dist` compilado** (SHA-256 original `04ac0e4bfd7156bc69d4c51a5748e389d14f9c16e7a200186a6bac4e9020420d`; *smoke* próprio):

| ID | Mutação | *Smoke* |
| --- | --- | --- |
| D1 | `taxBreakdown` devolve a porta (regresso ao defeito) | 7 falhas: identidade, referência, v1, congelada, função capturada, leitura única, `TypeError` da referência |
| D2 | fachada relê a função actual | 3 falhas (`this`, função capturada, leitura única) |
| D3 | referência não congelada | 2 falhas (congelada, `TypeError`) |
| D4 | perda do `this` | 1 falha (`this`) |

Reposição: todos os SHA-256 repostos iguais (`demonstration.ts` `63e1b6c8…a8e223c4`; `demonstration.js` `04ac0e4b…9020420d`; teste `commerce-document-validation.test.ts` `f60dacd68ee321b4304ad484c461d142d6d40b405781bf6e944413fdac3a20fb`). Árvore de trabalho limpa no fim.

**V-16:** imposto demonstrativo **173,95 Kz**, base 1 242,41, total 1 416,36, recalculado com a porta por omissão e com a porta mutada depois da criação (PO-02 e *smoke*).

## 6. Validação e PD-65

Node `v24.22.3` em todos os comandos.

| Verificação | Resultado |
| --- | --- |
| `pnpm.cmd exec vitest run tests/commerce-` | 5 ficheiros, **96/96** |
| Build `commerce` (`pnpm.cmd --filter @kil-business/commerce build`) | saída 0; `dist` gerado |
| *Smoke* do `dist` (próprio) | 19/19 |
| `git diff --check e5e5b55..bd10e8e` | saída 0 |
| `pnpm.cmd check` completo na worktree | **saída 0** em 157 s: *lint* e *typecheck* sem erros; 43 ficheiros de teste, **2 273 aprovados + 2 *expected fail*** (2 275); 14 `Done` de *build* (incluindo `commerce`) |
| `.only`/`.skip`/`.todo` em `tests/commerce-*` | 0 |

Não executados nesta revisão (fora de âmbito, sem alteração do código respectivo): `desktop` `test`/`smoke` isolados, `pnpm audit`, teste sem `dist/` movidos. O `pnpm check` correu sobre a árvore com `dist/` presentes.

**PD-65:** nenhum *timeout*. 39 eventos `[kil-test-cleanup]` (**33 `retry`, 6 `gave-up`**; contagem feita depois de juntar as linhas quebradas pelo `*>` e distinguindo o resultado em cada evento), em **9 caminhos** `kil-business-infra-*` (`1KlgP6`, `4qsL4r`, `a7QIyX`, `FQLHXu`, `HQFlnz`, `NIgm4M`, `NSqZgw`, `tGXUCj`, `UV9NgM`). Verificado por nome literal que os 9 estão ausentes de `%TEMP%` no fim (e 0 pastas `kil-business-infra-*` em `%TEMP%`). Nada foi apagado por mim. Os valores coincidem com os do autor (§7.4).

**Falhas e repetições desta revisão:** (i) *smoke* próprio com 3 falhas na primeira execução e 1 na segunda, por erros do meu script (taxa de IVA confundida com percentagem de desconto; função substituída chamada através de um invólucro que relia a variável); corrigidos no script e repetidos até 19/19 sem tocar no código revisto; (ii) o M4 descrito acima. Nenhuma falha do código revisto.

## 7. Recursos temporários

- **Pasta:** `C:\Users\silve\AppData\Local\Temp\kil-review-sm-1a-f1-m-20261213`, criada por esta revisão, com `smoke.mjs`, `mutate.cjs`, `distmut.cjs`, `patch.cjs`, `check.log` e cópias de reposição (`demonstration.ts.orig`, `demonstration.js.orig`, `m4.orig`, `test.orig`, `SM-1a-M.ref.md`).
- **Worktree:** `C:/KIL-WT/sm-1a-f1-independent` (branch `review/sm-1a-f1-independent`). Os `dist/` e `node_modules/` são ignorados pelo Git.
- Nada foi eliminado; a pasta e a worktree ficam para o responsável decidir.

## 8. Condições remanescentes

1. Nenhuma condição bloqueante para fechar RV-SM1AM-01.
2. Recomendação não bloqueante: cobrir a coerência fachada ↔ contexto com referência não-padrão (RV-F1M-01), na SM-1b ou em correcção trivial.
3. O merge do PR #86 continua dependente do GO expresso do responsável; PR em Draft. SM-1b, persistência, migrações, serviços, desktop, `fiscal` e regras fiscais reais continuam NO-GO.
4. O pedido de revisão incremental não foi publicado como comentário no PR #86 (sem `gh` nesta máquina); fica registado em SM-1a §7.6.
5. A publicação desta revisão (commit e push de `review/sm-1a-f1-independent`) é feita pelo responsável a partir deste ficheiro.

## 9. Descrição preparada para o commit do relatório

```text
docs(sm-1a): revisão independente SM-1a-F1-M da correcção RV-SM1AM-01

Revisão incremental de bd10e8e (intervalo e5e5b55..bd10e8e, PR #86 Draft).
- Veredicto GO: RV-SM1AM-01 fechado; fachada própria, congelada, coerente
  com o contexto interno, porta lida uma vez, this preservado.
- Achados: RV-F1M-01 (Baixo, lacuna de cobertura com referência não-padrão,
  anterior à correcção) e RV-F1M-02 (Informativo, a fachada não expõe
  classification).
- Provas independentes: smoke do dist 19/19; 13 mutações, 12 detectadas
  (M7 sobrevive, RV-F1M-01); commerce 96/96; pnpm check saída 0
  (2 273 aprovados + 2 esperadas, 14 builds); PD-65 39 eventos (33 retry,
  6 gave-up), 9 caminhos ausentes.
- Sem alteração de código ou de testes. Sem merge e sem SM-1b.
```
