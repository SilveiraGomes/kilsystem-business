# SM-1-D-R2-M — Revisão incremental independente da SM-1-D-R2

- **Natureza:** revisão documental independente. Não existe código SM-1. Não regista decisões como ratificadas, não autoriza implementação e **a SM-1 permanece NO-GO até decisão do responsável**.
- **Objecto:** commit `a7de4cbbd6c5d22f88803d1492eda528d873bef9` (branch `docs/sm-1-domain-decisions`, PR #82 Draft), comparado com `3ae8b70c2f88fe46b4198265f64f347add5a60ae`. Ficheiros alterados: `docs/tasks/SM-1-D.md`, `docs/tasks/SM-1-D-R2.md` (novo), `docs/tasks/SM-0.md` (linha SM-RQ-PRD-11) e `docs/project-status.md`.
- **Referência:** SM-1-D-R1-M, branch `docs/sm-1-d-r1-review`, commit `c18f9e8b9f38029ef2a5a5214eb336c043b3bb74`, achados SM1DR1M-01 a 08.
- **Revisor:** agente independente, em worktree própria (`C:/KIL-WT/sm-1-d-r2-m`, branch `docs/sm-1-d-r2-review`, HEAD `a7de4cb`). O autor da SM-1-D-R2 foi outra sessão; os oráculos e o protótipo do autor não foram reutilizados.
- **Data:** 2026-12-12.
- **Âmbito:** exclusivamente SM1DR1M-01 a 08 e regressões que as correcções possam introduzir.

## 1. Veredicto

**GO condicionado.** Os oito achados estão encerrados, o que foi reproduzido confirma as correcções, nenhum valor numérico esperado mudou e nenhum texto sugere ratificação ou autorização. Não há defeito bloqueante, alto ou médio. Há dois defeitos baixos de redacção (SM1DR2M-01 e SM1DR2M-02), que a SM-1 teria de decidir sozinha, e duas observações informativas. A condição é editorial: corrigir ou registar os dois baixos antes da integração do PR #82 (§7).

## 2. Matriz dos oito achados

| Achado | Estado | Evidência (reproduzida pelo revisor, salvo indicação) |
| --- | --- | --- |
| SM1DR1M-01 Construção directa | **Encerrado** | Protótipo próprio compilado com TypeScript 5.9.3 e executado em JavaScript: 81 verificações, 0 falhas (§3.1). `new Money(-1n)`, símbolos falsificados (`Symbol()` e `Symbol.for()`), subclasses, `Reflect.construct`, `Object.create`, `structuredClone`, `Proxy`, valores negativos, acima de `INT64_MAX` e `number` são recusados. Mutação sem a verificação do símbolo detectada (§3.2). Ressalva: SM1DR2M-01 (a mutação de `new.target` não é detectável) |
| SM1DR1M-02 Percentagens | **Encerrado** | Ordem comprimento, forma, escala, estrutural, funcional (§4.2, passos 1 a 5) coerente com §6.1 e `TaxRate`. PCT-01 a PCT-05 reproduzidos (§3.3). Sem contradição entre `out-of-range` e `invalid-percentage` |
| SM1DR1M-03 Razões e vectores | **Encerrado** (ressalva SM1DR2M-02) | A matriz §9.4 tem 27 linhas, igual às 27 razões da §4.6 (9 + 4 + 6 + 6 + 2). Cada razão tem vector negativo coerente em §9.2. A inalcançável `currency-mismatch` na etapa 0.4 está justificada e coberta por I-07 e E-07. Restam condições sem razão definida (SM1DR2M-02) |
| SM1DR1M-04 Instantâneos e P-01 | **Encerrado** | Oráculo próprio: cópia prévia, leitura única, cálculo sobre a cópia, resultado congelado, objectos do chamador não congelados (§3.4) |
| SM1DR1M-05 D-019 | **Encerrado** | §3.1 passa a «restrição proposta», «sem efeito normativo» até ratificação por nova entrada que cite a D-019 e não reescreva a histórica. `git diff 3ae8b70 a7de4cb -- docs/decisions.md` é vazio |
| SM1DR1M-06 Desconto percentual | **Encerrado** | SM1-PEND-01 registada (§4.3, §12; SM-0 §17.3). SM-RQ-PRD-11 continua «Aprovado» (diferença da linha limitada à coluna de dependências). Por valor no primeiro incremento; a funcionalidade não é eliminada («extensão aditiva») e nenhuma camada converte percentagem em valor |
| SM1DR1M-07 DTO | **Encerrado** | `toDto`/`fromDto` declarados para `Money`, `UnitPrice`, `CommercialQuantity`, `InputQuantity`, `DiscountPercentage` e `TaxRate` (`PercentageDto`). Ida e volta nos máximos e nos zeros preservam o inteiro bruto e a classe, e `fromDto` repassa as razões de `parse` (§3.5) |
| SM1DR1M-08 V-01 e V-08 | **Encerrado** | Aritmética na SM-1a, fusão efectiva na SM-1b (§9.1 e critérios 2 e 6). Aritmética reproduzida (§3.6) |

## 3. Provas reproduzidas independentemente

Tudo fora do repositório, em `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-r2-m-oracles`, com Node `v24.22.3` e `tsc` 5.9.3 da worktree.

### 3.1 Protótipo próprio de instâncias opacas (01)

Ficheiros: `proto/src/commerce.mts` (forma da §4.1: oito regras; `Money`, `DiscountPercentage`, `TaxRate`, `InputQuantity`), `proto/run.mjs`, `proto/src/misuse.mts`, `proto/extra.mjs`.

- `node tsc --strict --target ES2022 --module nodenext --moduleResolution nodenext --outDir dist src/commerce.mts` → saída 0.
- `misuse.mts`, com `@ts-expect-error` (literal, `new` directo, `extends Money`, `InputQuantity` no lugar de `Money`, `number` no lugar de `bigint`) → saída 0 (as cinco directivas foram consumidas).
- `node run.mjs` → `TOTAL=81 FALHAS=0`. Casos relevantes, todos como esperado:
  - `new Money(-1n)`, `new Money()`, `Symbol('commerce.money.create')`, `Symbol.for(...)`, símbolo `undefined` → `invalid-instance`;
  - subclasse com e sem construtor, `Reflect.construct(Money, args, Sub)` e com `newTarget = Object` → `invalid-instance`;
  - `Object.setPrototypeOf(Fake, Money)` com `new Fake()`, `Object.create(Money.prototype)` (também com `defineProperty` de `minorUnits`), literal, `structuredClone`, `Proxy` sobre instância legítima, resultado de `JSON.parse`, `null` → `invalid-instance` numa operação com verificação de marca;
  - `Money()` sem `new`, `Money.call`, `Function.prototype.apply.call(Money, …)`, `Reflect.apply` → `TypeError`;
  - fábrica herdada por subclasse e fábrica com `this` forjado devolvem `Money` do protótipo original;
  - injecção de campo alheio por *return override* (`class Stamp extends Base`) não engana a marca de `Money`;
  - nenhum símbolo nas chaves da classe nem do protótipo; `Object.getOwnPropertyNames(legit)` vazio;
  - instância legítima: `setPrototypeOf`, escrita no acessor e `defineProperty` lançam `TypeError`; `Object.isFrozen` é verdadeiro;
  - fábrica: `-1n` → `negative-amount`; `INT64_MAX + 1n` → `out-of-range`; `INT64_MAX` aceite (`92233720368547758.07`); `number` e `Object(5n)` → `invalid-instance`; `USD` → `currency-mismatch`.

### 3.2 Mutações do protótipo (`proto/mutate.mjs`)

Cada mutação aplicada sozinha, compilada, executada e reposta; SHA-256 de `commerce.mts` antes e depois: `40db7129ca68fdadcf8702b13f351a197ef657895d2246a1979e78d6a3b5e209`, **igual**.

| Mutação | Detectada | Por |
| --- | --- | --- |
| M1 sem verificação do símbolo (fica `new.target`) | sim | I-02, I-02b, I-03 |
| M2 sem `new.target` (fica o símbolo) | **não** | nenhum (SM1DR2M-01) |
| M3 sem nenhuma verificação no construtor | sim | I-02, I-03, I-04 |
| M4 sem `Object.freeze` | sim | I-06 (4 casos) |
| M5 marca privada removida da operação | sim | I-05 (cinco casos) e `Fake` |
| M6 fábrica com `new this` | sim | «fábrica herdada» (I-04), `this` forjado |
| M7 limite funcional de 100 % omitido | sim | PCT-03 e DTO |
| M8 passo de escala omitido | sim | PCT-05, U-02, DTO |

### 3.3 Percentagens (02), no mesmo protótipo

`0` → `0.0000`; `100` e `100.0000` → `100.0000` (bruto 1 000 000); `100.0001` e `922337203685477.5807` → `invalid-percentage`; `922337203685477.5808` e 30 algarismos → `out-of-range`; `-5`, `-0.0001`, `5,0`, `abc`, vazio, 65 caracteres, `5\n` e algarismo árabe-índico → `invalid-decimal`; `100.00001` → `scale-exceeded`. `TaxRate`: `922337203685477.5807` aceite, `...5808` → `out-of-range`, `-1` → `invalid-decimal`, `150` aceite (sem limite funcional).

### 3.4 Instantâneos (04), `oracle-r2m.mjs`

Operação de documento do revisor (cópia → validação → cálculo → congelamento em profundidade): 40 verificações, 0 falhas. Com as alterações pós-cálculo `price.priceVersion = 'v2'`, `lineDiscount.kind = 'AMOUNT'` e substituição de `price`, o resultado mantém `v1` e `PERCENT`; escrever em `result.lines[0].input.price.priceVersion` lança `TypeError`; os objectos do chamador não ficam congelados (`false/false/false`); um *getter* de `priceVersion` e outro de `kind`, instáveis, são lidos exactamente uma vez (`reads = 1`) e o cálculo é coerente (665,00).

### 3.5 DTO (07)

`DTO ida e volta` para `Money` (máximo e zero), `DiscountPercentage` (100 e zero), `TaxRate` (máximo), `InputQuantity` (`G` e `KG` no máximo): texto canónico igual e mesma classe, depois de `JSON.parse(JSON.stringify(dto))`. `fromDto` inválido: `100.0001` → `invalid-percentage`; `-1` → `invalid-decimal`; `1.005` → `scale-exceeded`; moeda `USD` → `currency-mismatch`; quantidade 0 → `zero-quantity`. As razões coincidem com `parse`.

### 3.6 Aritmética e regressões transversais (08)

`oracle-r2m.mjs` (aritmética `bigint`, independente do oráculo da SM-1-D-R1):

- V-16: linhas 665,00 / 801,36; desconto de documento 22,68 + 27,32; finais 642,32 / 774,04; imposto 78,89 / 95,06 = **173,95**; base 1 242,41; total 1 416,36. Com o imposto antes do rateio daria 180,09.
- V-02 = 981,49; o erro (755 como `UN`) daria 981 492,45; 755 G → 755n com escala 3 = 0,755 KG.
- V-03, V-04 (1,67 + 3,34 + 5,00; maior resto pelas fracções), V-05, V-06, V-07, V-11, MR-01 e POS-03 (permutação) como esperado.
- V-01 = 1,00 contra 0,99; V-08 = 128,97 contra 128,95 (duas entradas distintas, só `commerce`).
- V-09 = 307,01 + 42,99; V-10 = 0,39 / 0,37; V-18 = 2,50 / 2,45; V-19 = 0,13.
- V-12 = 0,33 + 0,34 + 0,33; 0,67 + 0,33; 0,01 + 0,00 + 0,01 + 0,00 + 0,01; R-02 (esperado 0,33 depois de 1 de 3 em 1,00).
- Contraexemplo de devolução por componente: 307,02 + 42,99 = 350,01. A SM-1 só define a primitiva do montante final.

## 4. Novos defeitos

| ID | Gravidade | Descrição | Localização | Evidência |
| --- | --- | --- | --- | --- |
| SM1DR2M-01 | Baixo | O critério 8 exige que a remoção do símbolo **ou de `new.target`** seja detectada por I-02 ou I-04. Para `new.target` isso é impossível por teste externo: o símbolo é não exportado e inalcançável, por isso o token já recusa tudo o que `new.target` recusaria. É um mutante equivalente. A regra 5 é defesa em profundidade contra código do próprio módulo, não contra o exterior | SM-1-D §4.1 regra 5; §11 critério 8 (linha 840) | M2 sobrevive com 81 verificações; `Reflect.construct(Money, [...], Sub)` já falha por token. Correcção: reescrever o critério (só a mutação do símbolo é obrigatória; a de `new.target` fica opcional ou exige teste interno ao módulo) |
| SM1DR2M-02 | Baixo | Condições de recusa sem razão ou sem vector: (a) `parse`/`fromDto` com argumento que não é `string` (por exemplo `number` ou objecto com `toString`), e DTO nulo ou sem campo; (b) `allocate` com peso que não é `bigint` ou acima de `INT64_MAX`; (c) identificadores vazios (`productId`, `priceListId`, `promotionId`) e `tenantId` inválido; (d) `K` que não é `bigint` na devolução tem razão (`invalid-instance`) mas não tem vector | SM-1-D §4.2 (passos), §4.4 `allocate` e `AllocationPart`, §4.5 etapa 0, §9.2, §9.4 | `extra.mjs`: com a forma literal do passo 2 (expressão regular seguida de `BigInt`), um objecto com `toString` instável passa o teste da gramática com `5` e a conversão seguinte lê um valor com 21 algarismos. Correcção: acrescentar «argumento que não é `string` → `invalid-instance`» (como para `bigint`), a razão do peso e dos identificadores, e vectores para (a), (b) e (d) |
| SM1DR2M-03 | Informativo | A classe e o protótipo não são congelados (só as instâncias). A verificação de marca de uma função externa exige um acesso público (no protótipo, `Money.isGenuine`, substituível). Um código no mesmo reino pode reatribuir `Money.fromMinorUnits` ou o acessor do protótipo; é fora do modelo de ameaça, mas barato de fechar na implementação | SM-1-D §4.1 regra 8 | `extra.mjs`: `Money.fromMinorUnits = () => 'FORJADO'` é aceite; `isGenuine` e acessor adulterados fazem a operação aceitar um objecto sem marca até ao limite da fábrica. Proposta: `Object.freeze(Money)` e `Object.freeze(Money.prototype)` e a verificação de marca numa função privada do módulo |
| SM1DR2M-04 | Informativo | A SM-1-D-R2 §7 diz que a ratificação cita a D-010 **e** a D-019; a SM-1-D §3.1 e §12 só exigem citar a D-019. A D-010 (representação decimal segura) é relevante para a DP-SM0-05 | SM-1-D-R2 §7; SM-1-D §3.1, §12 | Leitura dos dois textos. Alinhar na entrada de decisões |

Nenhum defeito Bloqueante, Alto ou Médio.

## 5. Estado dos vectores

Comparação linha a linha (`git show 3ae8b70:…` contra a árvore revista) de V-01 a V-19, MR-01, N-01 a N-04 e U-01 a U-05: **todas as linhas são idênticas, excepto V-01 e V-08**, em que o valor esperado é idêntico e só mudam as colunas de cobertura (SM-1a aritmética; SM-1b fusão). Todos os resultados numéricos foram recalculados (§3.6) e coincidem. V-13 e V-14 continuam pendentes da SM-3; V-12 só cobre o montante final.

## 6. Aptidão das cinco DP para ratificação

**Resposta directa: sim, os contratos estão suficientemente fechados para ratificação sem outra ronda de correcções de fundo.** Nenhum achado afecta a escolha técnica de qualquer das cinco DP. O que resta (SM1DR2M-01 e 02) são acertos de redacção que podem ser feitos num único *commit* editorial antes da ratificação ou ficar como pendência do mandato da SM-1; recomenda-se fazê-los antes, porque a DP-SM0-05 inclui «erros» e o critério 8.

| DP | Parecer |
| --- | --- |
| DP-SM0-02 (pacotes) | Ratificável. A restrição da D-019 está apresentada como proposta, sem efeito normativo, a ratificar por nova entrada que cite a D-019 (ver SM1DR2M-04) |
| DP-SM0-05 (representação monetária) | Ratificável com a condição editorial de SM1DR2M-01 e 02 |
| DP-SM0-06 (demonstrativa) | Ratificável. `ARIT-DEMO-1` só demonstrativa; ordem V-16 e devolução do montante final confirmadas |
| DP-SM0-08 (demonstrativa) | Ratificável. `TAX-DEMO-A` só demonstrativa; variante A e resumo por soma confirmados |
| DP-SM0-09 (unidades) | Ratificável. `G` só de entrada; 755 G → 0,755 KG exacto; embalagens fora, sem saírem do produto planeado |

Verificações transversais: a árvore de dependências da §5 é acíclica e nenhum pacote sectorial depende de outro; nenhuma das cinco DP aparece como ratificada nem a SM-1 como autorizada (pesquisa de «ratificad», «autoriz», «aprovad» na SM-1-D: só ocorrências condicionais ou de requisitos já aprovados da SM-0); `docs/decisions.md` inalterado.

## 7. Condições para integração do PR #82

1. Corrigir SM1DR2M-01 e SM1DR2M-02 (ou registá-los como pendências com dono, a decidir pelo responsável).
2. Opcional: SM1DR2M-04 (alinhar D-010/D-019) e SM1DR2M-03 (congelar classe e protótipo no mandato).
3. Responsável: decisão expressa sobre a ratificação das cinco DP numa entrada nova de `docs/decisions.md`, e sobre a autorização da SM-1a/SM-1b. Esta revisão não faz nenhuma das duas.
4. Este relatório é publicado (por quem publica) na branch de revisão, sem alterar a branch da autoria.

## 8. Validação

| Verificação | Resultado |
| --- | --- |
| Runtime | `node --version` = `v24.22.3` em todos os comandos; pnpm `9.15.9`; TypeScript `5.9.3` |
| Git | `origin/docs/sm-1-domain-decisions` = `a7de4cb`; HEAD da worktree = `a7de4cb`; árvore limpa antes de começar |
| `pnpm.cmd install --frozen-lockfile` | saída 0 |
| `pnpm.cmd check` | **1 execução, saída 0**, 141 s: 38 ficheiros de teste aprovados; **2 177 aprovados + 2 *expected fail* (2 179)**; 13 `Done` de *build*; lint e typecheck aprovados. Sem *timeouts*; não foi preciso repetir (a regra PD-65 permitia até 3 execuções). Não se alterou nenhum limite, *worker* ou *heap* |
| Eventos `[kil-test-cleanup]` | 39 no total: 33 `retry`, 6 `gave-up`; 9 caminhos `kil-business-infra-*` distintos citados, **todos ausentes** (`Test-Path` falso); 0 directórios `kil-business-infra-*` em `%TEMP%` no fim |
| `git diff --check` | saída 0 na árvore e em `3ae8b70 a7de4cb` |
| `docs/decisions.md` | sem alterações entre `3ae8b70` e `a7de4cb` |
| Protótipo, mutações e oráculo | 81 verificações, 0 falhas; oito mutações (§3.2), uma não detectada; oráculo de documento 40 verificações, 0 falhas |

**Não executado:** nenhum teste de implementação da SM-1 (não existe código); PR #82 no GitHub não consultado; fontes normativas externas não aplicáveis (sem regra fiscal). Os resultados do autor (3 execuções do `check`, 2 falhadas por PD-65) foram apenas lidos, não reproduzidos; a minha execução única passou.

## 9. Recursos temporários

- **Pasta de provas e registos (fora do repositório):** `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-r2-m-oracles` (`install.log`, `check1.log`, `old.md`, `new.md`, `oracle-r2m.mjs`, `proto/` com `src/`, `dist/`, `dist-mut/`, `run.mjs`, `run-mut.mjs`, `mutate.mjs`, `extra.mjs`).
- **Worktree:** `C:/KIL-WT/sm-1-d-r2-m`, com `node_modules` e `dist/` de *build*, ignorados pelo Git. Nada foi eliminado. As mutações só tocaram em `proto/src/commerce.mts`, reposto e confirmado por SHA-256.
- Nenhum ficheiro versionado foi alterado, excepto este relatório (novo).
