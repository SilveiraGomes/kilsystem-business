# SM-1b-D-M — Conferência documental dirigida da proposta SM-1b-D

- **Data:** 2026-12-13.
- **Revisor:** Claude Code, por mandato do responsável publicado no PR #88 (comentário de 2026-12-13). O revisor foi autor da SM-1a (`commerce`) e das correcções F1/F2, mas **não** da proposta SM-1b-D.
- **Objecto:** `docs/tasks/SM-1b-D.md` no commit `d8f3bfdf84f39f7bbab977f6bdf58870a5132d8e` (PR #88, Draft), sobre a `main` `1526acbb5c2704c61e6bfba5b9e92d7fa3452830` (SM-1a integrada pelo PR #86 e arquivo de pareceres pelo PR #87).
- **Referências conferidas:**
  - [SM-0 §11.1 e §11.3](SM-0.md#111-política-aritmética-provisória-de-demonstração-proposta-arit-demo-1-c-04);
  - [SM-0-flows F-06/CA-06.7](SM-0-flows.md#f-06--venda-com-pagamento-único);
  - [SM-1-D](SM-1-D.md) §3.1, §4.3, §4.6, §5 e §9.1 (V-01/V-08);
  - [D-289 e D-290](../decisions.md);
  - a API real de `@kil-business/commerce` (`packages/commerce/src/index.ts`, `document-types.ts`, `quantity.ts`, `errors.ts`) e `tests/commerce-architecture.test.ts`.
- **Branch da conferência:** `docs/sm-1b-d-review`, criada em `d8f3bfd`; worktree `C:/KIL-WT/sm-1b-d-review`. Só este ficheiro é acrescentado. A proposta não é alterada.
- **Natureza:** parecer documental. Não contém código de produção, não faz merge e não ratifica nada. As recomendações não têm efeito normativo enquanto o responsável não decidir.

## 1. Veredicto

**Conforme na direcção, com sete lacunas a fechar antes de um mandato de implementação.**

A proposta respeita a fronteira aprovada:
- a fusão é sectorial, em `retail-supermarket`, e acontece antes de `commerce.calculateDocument`;
- `retail-supermarket` não calcula dinheiro;
- peso variável nunca é fundido;
- a única dependência é `retail-supermarket -> commerce`;
- pagamentos, stock e impressão da F-06 ficam fora.

V-01, V-08 e CA-06.7 foram recalculados sobre o `commerce` integrado e coincidem.

Faltam escolhas concretas onde a proposta deixa alternativas abertas. Uma delas é de segurança: com a API pública actual, uma soma ingénua das quantidades fora de `commerce` aceita quantidades forjadas que o núcleo recusaria (L-01, demonstrado). As resoluções propostas abaixo não exigem alterar `commerce`.

| Decisão do mandato | Recomendação |
| --- | --- |
| 1. `LineDiscount.AMOUNT` | **Opção A: não fundir**. B e C rejeitadas com contra-exemplos numéricos (§4) |
| 2. Posição duplicada, leituras agregadas, overflow | Posição original como identidade da leitura; duplicada → `duplicate-position`, nunca normalizada. Linha fundida com a **menor** posição. Recalcular sempre a partir de todas as leituras. Soma acima de `INT64_MAX` → `arithmetic-overflow` (§5) |
| 3. API mínima e CM-A05 | Uma função pura `mergeUnitReadings`, com validação prévia delegada a `commerce`; CM-A05 substituído por uma lista explícita de consumidores autorizados e por um teste arquitectural próprio de `retail-supermarket` (§6, §7) |
| 4. Vectores SM1B-01..13 | Confirmados, com correcções em SM1B-03 e SM1B-07 e nove vectores novos (§8) |

## 2. Recálculo independente

Executado com Node `v24.22.3` sobre o `dist` de `@kil-business/commerce` cujas fontes são idênticas às da `main` `1526acb`. O `git diff` entre `62235e9` e `origin/main` em `packages/commerce` e `tests/commerce-architecture.test.ts` é vazio. O script fica fora do repositório. A fusão foi simulada construindo à mão a linha fundida; não existe código SM-1b. Resultado: 12/12 verificações sem falha.

| Caso | Fundida | Separadas | Leitura |
| --- | --- | --- | --- |
| V-01 / SM1B-01: 3 × 0,3333 | total **1,00** | total **0,99** | Confirmado |
| V-08 / SM1B-02: 3 × 350,00 | imposto **128,95** | imposto **128,97** | Confirmado; total 1 050,00 nos dois casos |
| CA-06.7 / SM1B-03: 2 × 350,00 | total 700,00, imposto **85,97**, base 614,03 | total 700,00, imposto **85,98** | O total não distingue a fusão; o imposto distingue (L-07) |
| Desconto percentual de 5 % sobre 3 × 0,3333 | total 0,95 | total 0,93 | Efeito de arredondamento da fusão, a declarar |
| `fromScaled(INT64_MAX + 1, 'UN')` | `out-of-range` | — | Razão do factory, não da soma (L-04) |
| Quantidade forjada `{ scaledAmount: -1n }` | soma ingénua 3 + (−1) = 2, **aceite** | `invalid-instance` | Lavagem de instância (L-01) |
| Duas leituras na mesma posição | — | `duplicate-position` | Base da regra de posições (§5) |
| Linha de outro tenant | — | `tenant-mismatch` | SM1B-09 garantida pela validação de `commerce` |
| `productId` `'  DEMO-AGUA-15 '` | — | cópia validada `'DEMO-AGUA-15'` | Comparar valores normalizados (L-05) |
| Desconto de documento de 0,01 entre duas linhas de 2,00 | linha fundida na posição 0 recebe 0,01; na posição 2 recebe 0,00 | — | A posição escolhida altera o desempate do maior resto (L-02) |

## 3. Lacunas e resolução proposta

| ID | Gravidade | Lacuna | Resolução proposta |
| --- | --- | --- | --- |
| L-01 | **Médio** | A §3.1 manda validar antes de fundir, mas `retail-supermarket` não consegue validar instâncias. As verificações de marca são privadas por desenho (SM-1-D §4.1; CM-A06 proíbe exportá-las). Somar `quantity.scaledAmount` e criar uma `CommercialQuantity` nova **substitui** o objecto do chamador por uma instância genuína: uma quantidade forjada, ou negativa, numa leitura absorvida deixa de chegar a `commerce` e não é recusada (demonstrado na §2). Também aceitaria preços forjados de igual valor e leria *getters* do chamador mais de uma vez. | Delegar a validação ao núcleo. `retail-supermarket` chama `policy.calculateDocument` sobre as leituras **não fundidas** (com `documentDiscount: NONE`) e trabalha só sobre `result.lines[i].input`. Essa é a cópia própria de `commerce`: lida uma vez, validada, normalizada, congelada em profundidade e com instâncias genuínas. O resultado monetário dessa chamada é descartado; `retail-supermarket` não calcula dinheiro. Alternativas na §6.2. |
| L-02 | **Médio** | «Primeira linha equivalente» é ambíguo quando a ordem de entrada não segue a posição (SM1B-11). A posição escolhida muda o desempate do maior resto (demonstrado). | A linha fundida recebe a **menor `originalPosition` do grupo**. Esta coincide com a primeira leitura quando as posições seguem a ordem de leitura e torna os valores invariantes à permutação. A ordem da saída é a da primeira ocorrência de cada grupo na entrada. |
| L-03 | **Médio** | A proposta deixa em aberto a política para posição duplicada e para entradas já agregadas. | §5: a posição é a identidade da leitura; duplicada → recusa; quantidade maior do que 1 é uma leitura normal; a função recalcula sempre a partir da lista completa de leituras e não aceita a sua própria saída como entrada; `sourcePositions` na saída. |
| L-04 | Baixo | A soma pode exceder `INT64_MAX`. Com `CommercialQuantity.fromScaled`, a razão seria `out-of-range`, que é a razão de valores fornecidos e não de resultados calculados (SM-1-D §4.6). `INT64_MAX` não é exportado por `commerce`. | Acumular em `bigint` e, antes de criar a quantidade, recusar uma soma acima de 2⁶³ − 1 com `CommerceDomainError('arithmetic-overflow', 'lines[k].quantity')`. `k` é o índice da leitura cuja adição excede, na mesma notação dos campos que `commerce` devolve na validação das leituras. O construtor de `CommerceDomainError` é público e as 27 razões fechadas chegam: **nenhuma razão nova**. A constante é declarada em `retail-supermarket` com referência à D-289 (2). |
| L-05 | Baixo | A lista de igualdade da §3.2 está quase completa. Faltam três precisões: o `tenantId` do instantâneo de preço; a comparação sobre valores **normalizados** (`parseRequiredText` remove espaços, `parseTenantId` passa a minúsculas); e o critério concreto para `ProductUnitSpec`. | Tabela campo a campo na §5.1. Comparar valores exactos (`scaledAmount`, `scaledPercent`, `currency`, `perUnit`), nunca a identidade dos objectos nem o texto livre do chamador. |
| L-06 | Baixo | SM1B-07 admite «linhas separadas **ou** entrada recusada» para taxa ou política diferentes. O resultado tem de ser único. | Taxa diferente → linhas separadas, porque `commerce` aceita várias taxas num documento. Referência de política diferente → recusa por `commerce` (`mixed-policy-version` ou `policy-mismatch`), nunca linhas separadas. |
| L-07 | Baixo | SM1B-03 só exige 700,00 Kz, que também resulta de duas linhas separadas. Não demonstra a segunda frase de CA-06.7 («o imposto calcula-se sobre a linha fundida»). | Exigir também uma linha com quantidade 2 e imposto **85,97** (separadas: 85,98). |

**Informativo:**
- A §3.2 trata `L` sem fusão no primeiro recorte. A decisão é coerente com CA-06.7, que só fala de `UN`, e com a DP-SM0-09; a SM-0 §11.1 não exige fundir `L`.
- `G` nunca chega à fusão, porque é convertida para `KG` antes da linha.

## 4. Decisão 1 — `LineDiscount.AMOUNT` em leituras fundíveis

| Opção | Efeito verificado | Parecer |
| --- | --- | --- |
| **A — não fundir leituras com `AMOUNT`** | Cada leitura mantém o seu desconto; o desconto total concedido mantém-se; a validação `discount-exceeds-total` continua por leitura, como sem fusão. Três leituras de 350,00 com 50,00 cada dão total 900,00 | **Recomendada.** Não cria regra nova. A fusão só ocorre com `lineDiscount.kind` igual a `NONE`, ou `PERCENT` com a mesma percentagem |
| B — somar os descontos ao fundir | Exige somar `Money` fora de `commerce`, o que contraria «não calcula dinheiro de forma independente». Pode também **recusar uma venda válida**: três leituras de 0,3350 com 0,34 de desconto cada são válidas separadas (total 0,00), mas o bruto fundido é 1,01 e o desconto somado de 1,02 dá `discount-exceeds-total` | Rejeitar, salvo regra nova aprovada com tratamento deste caso |
| C — aplicar o desconto uma vez | Reduz o desconto concedido sem aviso: as mesmas três leituras de 350,00 com 50,00 cada passam de 900,00 para 1 000,00 (desconto de 150,00 para 50,00) | Rejeitar |

**Consequência a aceitar expressamente com a opção A:** depois de uma linha ter recebido um desconto em valor, uma nova leitura do mesmo artigo cria outra linha e não é absorvida. CA-06.7 continua cumprido, porque descreve leituras sem desconto.

`DocumentDiscount.AMOUNT` continua a ser aplicado por `commerce` depois da fusão, e o rateio pelo maior resto passa a usar as linhas fundidas (efeito declarado). SM1-PEND-01 (desconto documental percentual) continua fora do recorte.

## 5. Decisão 2 — Posições, leituras já agregadas e limites

1. **Identidade da leitura.** `originalPosition` é a única identidade de leitura no documento; não se inventa nenhuma outra.
   - Duas leituras com a mesma posição são recusadas com `duplicate-position`, pela validação de `commerce` (L-01). Nunca são normalizadas nem renumeradas.
   - Uma leitura reenviada com a sua posição colide e é recusada.
2. **Leituras com quantidade maior do que 1** (multiplicador do operador ou entrada já agrupada) são leituras normais e somam-se. Não há agregação dupla porque a soma é feita uma vez sobre leituras distintas.
3. **Recálculo a partir da origem.** A entrada é sempre a **lista completa das leituras** do documento, e a função é pura. A composição (SM-3/SM-6) guarda as leituras e não as linhas fundidas, e volta a fundir de cada vez.
   - Misturar a saída com leituras originais é erro do chamador e **não é suportado**. Esse erro só é detectável quando as posições colidem: depois de fundir A@0 e A@1 em A(2)@0, reenviar A@1 não colide.
   - Por isso a saída inclui `sourcePositions`: a lista ordenada das posições absorvidas, para auditoria e para a composição verificar que não reintroduz uma posição consumida.
4. **Propriedades exigidas:**
   - idempotência `merge(linhas(merge(R))) = merge(R)`;
   - a fusão de R seguida de S tem o mesmo resultado que a fusão de R e S juntas, desde que as posições sejam únicas;
   - conservação, por grupo, de Σ quantidades;
   - fusão de leituras não adjacentes (A, B, A → A(2), B).
5. **Overflow.** A soma das quantidades é acumulada em `bigint`. Acima de `INT64_MAX` a função recusa com `arithmetic-overflow` (L-04), sem resultado parcial, sem *wrap* e sem `number`. Um bruto fundido que exceda o limite é recusado depois por `commerce` com a mesma razão.

### 5.1 Chave de fusão: todos os campos de `CommercialLineInput`

A comparação é feita sobre a cópia validada de `commerce`.

| Campo | Regra |
| --- | --- |
| `tenantId`, `price.tenantId` | iguais (já garantidos por `tenant-mismatch`; mantidos na chave por defesa) |
| `productId` | igual depois da normalização de `parseRequiredText` |
| `quantity` | **somada**; só elegível com `unit === 'UN'` |
| `unitSpec` | `commercialUnit === 'UN'` e o mesmo conjunto de `inputUnits` |
| `price.priceListId`, `price.priceVersion` | iguais |
| `price.unitPrice` | `scaledAmount`, `currency` e `perUnit` iguais |
| `promotion` | mesmo `kind`; em `PERCENT`, `promotionId` e `scaledPercent` iguais; em `PROMOTIONAL_PRICE`, `promotionId` e preço iguais |
| `lineDiscount` | `NONE`, ou `PERCENT` com o mesmo `scaledPercent`; **`AMOUNT` nunca é fundido** (opção A) |
| `tax` | `classification` e `rate.scaledPercent` iguais |
| `arithmeticPolicy`, `taxBreakdownPolicy` | `id` e `version` iguais (já impostos por `mixed-policy-version`) |
| `originalPosition` | fora da chave; a linha fundida recebe a **menor** posição do grupo (L-02) |

Com igualdade campo a campo sobre valores exactos, a relação é transitiva, e o agrupamento não depende da ordem.

## 6. Decisão 3 — API mínima e precedência

### 6.1 Contrato recomendado (sem I/O, sem relógio, sem aleatoriedade)

```ts
// @kil-business/retail-supermarket
export interface UnitReadingMergeContext {
  readonly tenantId: TenantId;                  // da composição, a partir do TenantContext autenticado
  readonly currency: CurrencyCode;
  readonly policy: CommercialArithmeticPolicy;  // a mesma que calculará o documento
}

export interface MergedSupermarketLine {
  readonly line: CommercialLineInput;           // nova, congelada em profundidade
  readonly sourcePositions: readonly number[];  // posições absorvidas, por ordem crescente
}

export function mergeUnitReadings(
  readings: readonly CommercialLineInput[],
  context: UnitReadingMergeContext,
): readonly MergedSupermarketLine[];
```

**Algoritmo:**
1. Validar as leituras com `context.policy.calculateDocument({ tenantId, currency, lines: readings, documentDiscount: { kind: 'NONE' } })` e usar `result.lines[i].input`.
2. Agrupar pela chave da §5.1, em ordem de primeira ocorrência; `KG`, `L`, `AMOUNT` e linhas sem equivalente ficam como linhas próprias.
3. Somar as quantidades com controlo de `INT64_MAX`.
4. Construir cada linha nova com `CommercialQuantity.fromScaled(soma, 'UN')` e a menor posição.
5. Congelar o resultado.

A composição calcula depois o documento fundido com o desconto documental real. A função não recebe `documentDiscount`, nem chama portas próprias, nem converte percentagens globais.

**Precedência dos erros:**
1. Todos os erros da etapa 0 de `commerce` sobre as leituras, pela ordem e com as razões do núcleo. O `field` usa o índice da leitura.
2. `arithmetic-overflow` da soma, na primeira leitura, pela ordem de entrada, cuja adição excede o limite.
3. Erros do cálculo do documento fundido, devolvidos depois pela composição. O `field` usa o índice da linha fundida.

Lista vazia → `empty-document`, como em `commerce`. Sem razões novas.

**Propriedade de equivalência:** `mergeUnitReadings` recusa exactamente as leituras que `calculateDocument` recusaria na etapa 0 sem fusão, com a mesma razão. A fusão nunca torna aceitável uma entrada inválida (L-01) nem recusa uma entrada válida, excepto pelo `arithmetic-overflow` da soma.

### 6.2 Alternativas consideradas

| Alternativa | Avaliação |
| --- | --- |
| **R-A: validação por `calculateDocument` sobre as leituras** (recomendada) | Sem alteração de `commerce`; validação, normalização, cópia única e marca de instância exactamente iguais às do núcleo. Custo: um cálculo descartado por fusão, desprezável para documentos de caixa |
| R-B: acrescentar a `commerce` uma operação pura de validação ou de soma de quantidades (por exemplo `CommercialQuantity.add`) | Mais directa, mas altera a API integrada da SM-1a (CM-A06) e exige autorização própria. Pode ser preferida numa fase em que o custo de R-A importe |
| R-C: reconstruir cada quantidade com `fromScaled(q.scaledAmount, q.unit)` | Rejeitada: valida o valor, mas aceita objectos não genuínos que `commerce` recusaria e lê *getters* do chamador. Mantém a divergência de L-01 nos restantes campos |

## 7. Revisão de CM-A05 e teste arquitectural de `retail-supermarket`

Hoje, `[CM-A05]` exige que **nenhum** manifesto do workspace declare `@kil-business/commerce` («in this increment»). Na SM-1b, essa asserção deve ser **substituída** deliberadamente, e não apagada:

- **CM-A05 (SM-1b):** o conjunto de manifestos que declaram `@kil-business/commerce` é **exactamente** `{ packages/retail-supermarket }` (lista explícita), em `dependencies` com `workspace:*`. Qualquer outro consumidor falha até haver nova decisão.
- **CM-A02 e CM-A03, sem alteração:** `commerce` continua a depender só de `shared-types` e não importa `retail-supermarket`.
- **Novo RS-A, sobre `retail-supermarket`:**
  - dependências limitadas a `{ commerce, shared-types }`, sem dependências externas;
  - *imports* relativos ou destes dois pacotes;
  - nenhum *import* de `apps/`, `services/`, `database`, `fiscal`, `ui`, `node:` ou `electron`;
  - nenhum `number` para valores comerciais, relógio, aleatoriedade, I/O ou `Symbol.for`;
  - só a exportação raiz com a condição `source`; `sideEffects: false`;
  - API pública exacta.
- **Grafo:** nenhum ciclo entre manifestos do workspace; nenhum pacote depende de `retail-supermarket` neste incremento; nenhum pacote sectorial depende de outro (SM-1-D §5).

## 8. Decisão 4 — Vectores

| Vector | Parecer |
| --- | --- |
| SM1B-01 / V-01 | Confirmado: 1,00 contra 0,99. Exigir que a fusão seja **feita por `mergeUnitReadings`** a partir de três leituras, e não construída à mão |
| SM1B-02 / V-08 | Confirmado: 128,95 contra 128,97 (total 1 050,00 nos dois casos) |
| SM1B-03 / CA-06.7 | **Corrigir (L-07):** uma linha, quantidade 2, total 700,00 **e imposto 85,97** (separadas: 85,98). Sem pagamento, troco, gaveta, impressão, stock ou idempotência |
| SM1B-04 | Confirmado (`KG` nunca é fundido); acrescentar uma leitura `G` convertida para `KG` |
| SM1B-05, SM1B-06 | Confirmados; acrescentar uma promoção com o mesmo `promotionId` mas percentagem diferente |
| SM1B-07 | **Corrigir (L-06):** taxa diferente → linhas separadas; política diferente → recusa de `commerce` |
| SM1B-08 | Confirmado com a opção A |
| SM1B-09 | Confirmado: `tenant-mismatch`, sem fusão entre tenants |
| SM1B-10 | Confirmado com a razão `arithmetic-overflow` (L-04) e o `field` da leitura |
| SM1B-11 | Confirmado com a regra da menor posição (L-02); valores por posição iguais em qualquer permutação |
| SM1B-12 | Confirmado; acrescentar um *getter* lido uma única vez (precedente P-01) |
| SM1B-13 / CM-A05 | Confirmado com a redacção da §7 |

**Vectores novos propostos:**

| ID | Caso | Resultado |
| --- | --- | --- |
| SM1B-14 | A, B, A (não adjacentes) | A(2) na posição de A, depois B; `sourcePositions` correctas |
| SM1B-15 | Leitura absorvível com quantidade forjada ou negativa (objecto que não é `CommercialQuantity`) | `invalid-instance`; nunca aceite por soma (L-01) |
| SM1B-16 | Posição duplicada; leitura reenviada com a mesma posição | `duplicate-position` |
| SM1B-17 | Idempotência e fusão incremental (§5, ponto 4) | Resultados iguais |
| SM1B-18 | `productId` com espaços e `tenantId` em maiúsculas, equivalentes depois da normalização | Fundidos |
| SM1B-19 | Desconto ou promoção percentual iguais em 3 × 0,3333 com 5 % | Fundidos; total 0,95 (separadas: 0,93), efeito declarado |
| SM1B-20 | Lista vazia | `empty-document` |
| SM1B-21 | Duas leituras `L` iguais | Duas linhas |
| SM1B-22 | Propriedade de equivalência (§6.1) em leituras geradas com semente fixa | Mesma razão com e sem fusão na etapa 0 |

As mutações dirigidas da futura implementação devem incluir pelo menos:
- fundir `AMOUNT`;
- fundir `KG` ou `L`;
- posição da primeira ocorrência em vez da menor;
- comparação por identidade de objecto;
- soma fora de `bigint`;
- omissão da validação prévia (soma ingénua);
- `out-of-range` em vez de `arithmetic-overflow`;
- normalização de posições duplicadas.

## 9. Critérios de aceitação para um futuro mandato SM-1b

1. Pacote `@kil-business/retail-supermarket` puro, com a API da §6.1 ou uma variante aprovada, sem dependências externas e sem alteração de `commerce` (salvo autorização expressa da alternativa R-B).
2. Fusão só de leituras `UN` com a chave da §5.1; `KG`, `L` e `LineDiscount.AMOUNT` nunca são fundidos; posição mínima; ordem de primeira ocorrência; `sourcePositions`.
3. Validação delegada a `commerce` antes da fusão; propriedade de equivalência; nenhuma razão de erro nova; precedência da §6.1.
4. V-01, V-08 e CA-06.7 validados **com fusão efectiva** (SM-1-D §9.1); SM1B-01 a SM1B-22 e as mutações da §8 detectadas.
5. CM-A05 substituído e RS-A acrescentado, conforme a §7.
6. Nenhuma alteração a `fiscal`, `database`, migrações, serviços, APIs, desktop ou dispositivos; nenhuma regra fiscal real; nada de pagamentos, stock ou impressão da F-06.
7. `pnpm.cmd check` com Node `v24.22.3`, registo PD-65, revisão independente e merge só com GO expresso.

## 10. Decisões que ficam com o responsável

- Aprovar a opção A para `LineDiscount.AMOUNT`, com a consequência da §4.
- Aprovar a menor posição como posição da linha fundida e a recusa de posições duplicadas.
- Escolher entre R-A (recomendada) e R-B para a validação prévia.
- Aprovar `arithmetic-overflow` para a soma das quantidades.
- Confirmar `L` sem fusão no primeiro recorte.
- Emitir, se concordar, o mandato específico de implementação da SM-1b, distinto da D-290.

## 11. Validação e recursos desta conferência

- `git fetch origin`: `origin/docs/sm-1b-scope` = `d8f3bfd`; `origin/main` = `1526acb`. O intervalo `main..d8f3bfd` contém só `docs/project-status.md` e `docs/tasks/SM-1b-D.md`.
- Recálculo: Node `v24.22.3`, 12/12 verificações (§2). O script `verify-sm1b.mjs` fica fora do repositório, em `C:\Users\silve\AppData\Local\Temp\claude\s\644061302770\scratchpad\pr88`, com as cópias da PR e do comentário obtidas pela API pública do GitHub.
- Não executado: `pnpm.cmd check`, porque esta entrega só acrescenta um ficheiro Markdown e não altera código, testes nem configuração. O comentário no PR #88 também não foi publicado, porque não há `gh` nem autenticação nesta máquina; o parecer fica nesta branch.
- Worktree `C:/KIL-WT/sm-1b-d-review` criada para esta conferência. Nada foi eliminado.

## 12. Descrição preparada para o commit

```text
docs: conferência documental dirigida da proposta SM-1b-D (SM-1b-D-M)

Parecer sobre docs/tasks/SM-1b-D.md (d8f3bfd, PR #88 Draft), sem código,
merge nem ratificação:
- direcção conforme (fusão sectorial UN antes de commerce, peso variável
  nunca, retail-supermarket -> commerce); V-01 1,00/0,99, V-08
  128,95/128,97 e CA-06.7 recalculados sobre o commerce integrado;
- sete lacunas: validação prévia delegada a commerce para evitar lavagem
  de instâncias (demonstrada), menor posição, posições duplicadas e
  recálculo a partir das leituras, arithmetic-overflow na soma, chave de
  fusão normalizada, SM1B-07 e SM1B-03 (imposto 85,97);
- recomenda a opção A para LineDiscount.AMOUNT (B e C rejeitadas com
  contra-exemplos), API pura mergeUnitReadings, substituição de CM-A05
  por lista explícita e teste RS-A, e vectores SM1B-14..22.
```
