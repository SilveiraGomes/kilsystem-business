# SM-1b — Mandato de implementação do núcleo sectorial Supermercado

- **Estado:** **integrada na `main` pelo PR #89**, merge `f960859db7b5a3befdbf08cfdb2cd39af192d80c`, depois do GO técnico independente [SM-1b-M](SM-1b-M.md) sobre o HEAD auditado `21397216f1b9a6b8dc3e02fa2314b1cb9fa8b736` e do GO expresso do responsável. Arquivo e validação pós-merge em [SM-1b-INT](SM-1b-INT.md). O âmbito continua demonstrativo e não operacional.
- **Base:** `main` após integração do PR documental #88 contendo D-291, [SM-1b-D](SM-1b-D.md) e [SM-1b-D-M](SM-1b-D-M.md). Confirmar SHA remoto antes de criar a branch.
- **Execução:** Claude Code, com agente de revisão independente após publicação; não desenvolver directamente na `main`.
- **Branch sugerida:** `feat/sm-1b-retail-line-merge` em worktree isolada.
- **Fontes:** [D-289/D-290/D-291](../decisions.md), [SM-1-D](SM-1-D.md), [SM-0 §11.1](SM-0.md), [F-06/CA-06.7](SM-0-flows.md), [SM-1b-D-M](SM-1b-D-M.md), API real `packages/commerce/src/document-types.ts` e seus testes. Onde diferirem, **D-291 e este mandato prevalecem sobre recomendações não ratificadas do relatório**.

## 1. M1 — Extensão mínima de segurança em `commerce`

**Objectivo:** evitar a lavagem de quantidades/preços/instâncias forjadas quando o sector fundir leituras.

- Reutilizar a implementação **existente** da etapa 0 em `packages/commerce/src/document.ts`, que valida marcas opacas, tenant, referências de política, moeda, unidades, posições e versões, lê os campos uma vez, normaliza e congela as cópias.
- Expor **uma operação de validação das leituras**, preferivelmente método da política `CommercialArithmeticPolicy` chamado `validateReadings` ou nome equivalente. Entrada mínima: tenant, moeda e leituras; saída: `readonly CommercialLineInput[]` normalizada e congelada. Internamente usar a etapa 0 com `DocumentDiscount.NONE` e o contexto fechado da política. Se for inevitável outra assinatura, fundamentar antes de codificar.
- **Proibido** executar `lineAmounts`, desconto monetário, rateio, imposto, totais, `splitIncludedTax` ou qualquer porta injectada neste método. A operação só valida e devolve snapshot, sem efeitos colaterais, I/O ou novas razões de erro.
- `validateReadings` exige contexto de tenant da composição confiável, nunca tenant inferido a partir de objectos de outro cliente. As marcas privadas ficam internas: **não exportar** `isCommercialQuantity`, `isMoney`, `isProductUnitSpec` ou outras verificações de marca.
- Actualizar **apenas** os tipos/exports e o teste arquitectural CM-A06 necessários para este contrato aditivo. Não alterar os cálculos de M1/M2 já integrados na SM-1a nem enfraquecer as 27 razões de erro.
- Testes dirigidos: objectos forjados, quantidades negativas adulteradas, getters instáveis, duplicação de posições, tenant errado, moeda/política inválidas e referências normalizadas. Provar que o método não chama a porta de imposto, não calcula dinheiro e não produz excepções aritméticas que só ocorreriam depois da fusão; manter `calculateDocument` sem regressões.

**Checkpoint M1:** commit isolado, testes novos e `pnpm.cmd check` com Node da `.node-version`; ainda não começar dependências sectoriais antes deste checkpoint ficar verde.

## 2. M2 — Pacote puro `@kil-business/retail-supermarket`

Implementar `packages/retail-supermarket` com manifesto/exports e a API pura:

```ts
export interface UnitReadingMergeContext {
  readonly tenantId: TenantId;
  readonly currency: CurrencyCode;
  readonly policy: CommercialArithmeticPolicy;
}
export interface MergedSupermarketLine {
  readonly line: CommercialLineInput;
  readonly sourcePositions: readonly number[];
}
export function mergeUnitReadings(
  readings: readonly CommercialLineInput[],
  context: UnitReadingMergeContext,
): readonly MergedSupermarketLine[];
```

### 2.1 Procedimento

1. O sector chama **somente `context.policy.validateReadings`**, recebendo leituras já normalizadas, genuínas e congeladas. Não acede a marcas privadas e nunca reconstrói tipos exactos a partir de propriedades não validadas.
2. Entrada vazia, posições duplicadas, tenant/referências/unidades inválidos recebem **exactamente os erros da etapa 0 de `commerce`**. A validação termina antes de agregar; não há aceitação parcial.
3. Só fundir `UN` com `LineDiscount.NONE` ou `PERCENT` idêntico, comparando semântica completa: `tenantId`, `price.tenantId`, `productId` normalizado, `unitSpec` (unidade e conjunto de `inputUnits`), lista/versão de preço, `UnitPrice.scaledAmount/currency/perUnit`, promoção e percentagem, desconto percentual, classificação/taxa e referência de políticas (`id/version`). Usar igualdade por valores escalados `bigint`, não identidade dos objectos.
4. `LineDiscount.AMOUNT`, `KG` e `L` nunca fundem, mesmo se o produto for igual. Entradas `G` são convertidas para `KG` antes de chegar à linha comercial. Taxas distintas permanecem separadas; política divergente é recusada pela validação do núcleo.
5. Por grupo, manter `originalPosition` **mínima**, `sourcePositions` de todas as leituras do grupo **ordenadas crescentemente**, ordem de saída segundo a primeira ocorrência na lista de entrada. Preservar preço/promoção/desconto/taxa/referências do snapshot validado.
6. Somar quantidade apenas em `bigint`, até `INT64_MAX = 2n ** 63n - 1n`. A leitura que primeiro exceder o limite na ordem de entrada provoca `CommerceDomainError('arithmetic-overflow', 'lines[k].quantity')` e não gera resultado parcial; nunca `out-of-range` para o overflow calculado.
7. Gerar novas linhas próprias, congeladas em profundidade e quantidades genuínas construídas por fábrica. Não executar cálculos de descontos/imposto no sector. O documento final, incluindo `DocumentDiscount.AMOUNT`, só é calculado **depois** da fusão por `context.policy.calculateDocument` no compositor futuro.
8. O contrato de entrada é a **lista completa de leituras originais** (quantidade maior que 1 é permitida). Uma leitura reenviada com a mesma `originalPosition` é recusada; não é admissível reutilizar linhas fundidas como se fossem leituras originais. `sourcePositions` servem de proveniência, mas não criam um protocolo de deduplicação externo.

### 2.2 Testes e arquitectura

- Implementar **SM1B-01..22** do [SM-1b-D-M §8](SM-1b-D-M.md), com as correcções normativas D-291; sobretudo **V-01** (uma linha 3 UN = 1,00 vs 0,99), **V-08** (imposto demonstrativo 128,95 vs 128,97), **CA-06.7** (2 × 350,00 = 700,00, imposto demonstrativo **85,97** vs 85,98), posição mínima, não-adjacência, `AMOUNT` sem fusão, KG/L separados e quantidades forjadas recusadas.
- **SM1B-17 ajustado:** exige `merge(R)` determinístico sobre a mesma lista de leituras, conservação por grupo, posições de origem completas e invariância de montantes por grupo a permutações com posições fixas; **não** exige `merge(merge(R))` como identidade de proveniência, já que o tipo de saída difere do de entrada.
- Validar propriedades: conservação da soma por grupo, imutabilidade da entrada, `getters` lidos uma vez, overflow sem `number`, igualdade transitiva, chave normalizada e isolamentos de tenants.
- Mutações dirigidas: omitir validação prévia, fundir `AMOUNT`, fundir KG/L, usar primeira posição em vez de mínima, igualdade por identidade, converter `bigint` para `number`, aceitar posições duplicadas, `out-of-range` no lugar de `arithmetic-overflow`.
- **CM-A05:** substituir a proibição global de dependências de `commerce` por **exactamente o consumidor `packages/retail-supermarket`**, em dependência de workspace `workspace:*`. Manter `commerce -> retail-supermarket` proibido e nenhum ciclo. **RS-A:** novo teste arquitectural do pacote sectorial; imports apenas relativos, de `commerce` e de `shared-types`, sem `database`, `fiscal`, `apps`, `services`, relógio, I/O, ou bibliotecas externas.
- Node **24.22.3**, pnpm 9.15.9; `git diff --check`, `pnpm.cmd check` por checkpoint. Registar timeouts e repetições PD-65 sem alterar limites para esconder problemas.

## 3. Fronteira de autorização

**Permitido:** mudança mínima `commerce` para validação sem cálculos; novo `retail-supermarket`; testes CM-A05/CM-A06/RS-A e demais testes de fusão; manifestos, lockfile apenas se necessário; documentação do avanço.

**Proibido:** `database`, SQLite/migrações, autenticação real, serviços, APIs, `apps/desktop`, stock, pagamentos, troco, impressão, POS operacional, integração scanner/balança, etiquetas, `packages/fiscal`, normas fiscais reais, AGT, SM-2/3/4/F e SM1-PEND-01. Nenhum resultado demonstrativo tem validade fiscal.

## 4. Entrega e revisão

- M1 e M2 na mesma branch `feat/sm-1b-retail-line-merge`, em **commits separados** e checkpoint testado, sem fazer merge parcial. O executor pode terminar uma sessão após M1 e continuar depois; não prometer execução assíncrona.
- Publicar no remoto, manter árvore limpa, abrir PR Draft (ou fornecer URL de comparação caso não exista `gh`), actualizar [project-status](../project-status.md) e este mandato com testes e pendências.
- Solicitar **revisão independente** sobre todo o incremento, incluindo a extensão a `commerce`. Não limitar a revisão à fusão: a segurança L-01 é uma condição nuclear.
- O PR de implementação só integra na `main` com **GO expresso e posterior** do responsável. A D-291 autoriza **implementar**, não integrar, operar ou emitir fiscalmente.

## 5. Execução M1 (Claude Code, 2026-12-13)

- **Base:** `origin/main` `a12756965056fea614251094585ac0f492d18cbc` (PR #88), confirmada por `git fetch origin`. Worktree `C:/KIL-WT/sm-1b`, branch `feat/sm-1b-retail-line-merge`. Só M1; M2 (`retail-supermarket`, CM-A05, RS-A, SM1B-01..22) **não iniciado**.

### 5.1 Contrato implementado

```ts
export interface CommercialReadingsInput {
  readonly tenantId: TenantId;            // do TenantContext autenticado da composição
  readonly currency: CurrencyCode;
  readonly lines: readonly CommercialLineInput[];
}
// CommercialArithmeticPolicy
validateReadings(input: CommercialReadingsInput): readonly CommercialLineInput[];
```

- **Entrada mínima** do §1 (tenant, moeda, leituras), num objecto. O campo chama-se `lines`, e não `readings`, para que razões **e campos** de erro sejam os da etapa 0 de `calculateDocument` (`lines[k].quantity`, `lines[k].originalPosition`…), como exigem o §2.1, pontos 2 e 6. Não há outra divergência da assinatura preferida.
- **Implementação** (`document.ts`): `validateDemonstrationReadings` lê `tenantId`, `currency` e `lines` uma vez e chama a **mesma** `validateDocument` (etapa 0) com `DocumentDiscount.NONE` congelado. Devolve a lista congelada de cópias próprias normalizadas. Entrada que não seja objecto → `invalid-instance` em `document`, como em `calculateDocument`.
- **Sem porta nem aritmética por construção:** `validateDocument` e `checkReferences` passam a receber `ReadingPolicyContext = Pick<DocumentPolicyContext, 'arithmeticPolicy' | 'taxBreakdownPolicy'>`. A política demonstrativa passa a `validateReadings` um contexto congelado só com as referências, sem `splitIncludedTax`. As etapas 1 a 4 (`lineAmounts`, rateio, `splitLine`, totais) **não foram alteradas**: o diff de `document.ts` muda só o tipo do parâmetro dessas duas funções internas e acrescenta a função nova.
- **Marcas privadas:** nenhuma exportação de execução nova; `isCommercialQuantity`, `isMoney`, `isProductUnitSpec` e afins continuam internos. Exporta-se só o tipo `CommercialReadingsInput`. Nenhuma razão de erro nova (27).
- **Ficheiros:** `packages/commerce/src/{document,document-types,demonstration,index}.ts`, `tests/commerce-architecture.test.ts` (CM-A06) e o novo `tests/commerce-readings-validation.test.ts`.

### 5.2 Testes

| ID | Cobertura (mandato §1) |
| --- | --- |
| VR-01 | Snapshot igual ao `input` validado por `calculateDocument`, comparado por `toDto`, porque os tipos opacos só têm campos privados; normalização de `tenantId` (maiúsculas), `productId`, `priceListId` e `promotionId` com espaços; ordem e posições sem renumeração; congelação em profundidade; cópias próprias e instâncias genuínas mantidas |
| VR-02 | Entrada do chamador não congelada nem alterada; alterações posteriores não chegam ao snapshot |
| VR-03 | *Getters* instáveis lidos uma vez (`tenantId`, `currency`, `lines`, `quantity`, `priceVersion`); `documentDiscount` do chamador nunca lido |
| VR-04 | Quantidades forjadas (inclusive `scaledAmount: -1n`), `structuredClone`, `Object.create(prototype)`, `Proxy` sobre instância genuína, primitivos; `unitSpec`, preço, preço promocional, percentagens, montante e taxa forjados → `invalid-instance` com o campo exacto, igual a `calculateDocument` |
| VR-05 | Quantidade genuína congelada (não adulterável); objecto derivado de instância genuína recusado |
| VR-06 | Posições duplicadas e leitura reenviada → `duplicate-position`; posições inválidas → `invalid-position`; ausente → `invalid-instance` |
| VR-07 | Tenant do pedido, nunca inferido das leituras: leituras de B num pedido de A recusadas (`tenant-mismatch`, linha e preço); isolamento positivo para B; tenant malformado → `invalid-reference`, ausente → `invalid-instance` |
| VR-08 | Moeda inválida, referências de política inválidas, versões misturadas, política diferente, classificação não demonstrativa, unidade e versão de preço |
| VR-09 | Lista vazia → `empty-document`; não-lista e pedido não-objecto → `invalid-instance` |
| VR-10 | A porta injectada nunca é chamada (contador; porta que lança; porta que não fecha); referência de porta diferente continua recusada (`policy-mismatch`) |
| VR-11 | Sem erros monetários: produto não representável, soma acima de `Money` e desconto de linha superior ao bruto são aceites pela validação e só recusados por `calculateDocument` |
| VR-12 | `calculateDocument` sobre o snapshot dá o mesmo resultado que sobre as leituras originais (F-17 com desconto documental); revalidar o snapshot devolve-o igual |
| VR-13 | Equivalência em 400 amostras geradas com semente fixa: cada recusa tem a mesma razão e o mesmo campo que `calculateDocument`; cada aceitação termina em `ok` ou num erro das etapas 1 a 4; ambos os ramos exercitados (>100 recusas, >20 aceitações) |
| VR-14 | 27 razões; a mensagem não ecoa valores recebidos |

**CM-A06** (mínimo necessário): a lista das 18 exportações de execução **não muda**. Acrescenta-se a asserção exacta dos sete membros da política (`allocate`, `calculateAccumulatedFinalReturn`, `calculateDocument`, `classification`, `reference`, `taxBreakdown`, `validateReadings`), também sem `is*`/`has*`. CM-A01 a CM-A05 inalterados.

**Mutações dirigidas** (`mutate.mjs` fora do repositório; cada ficheiro reposto e confirmado por SHA-256; árvore de fontes idêntica no fim):

| Mutação | Detectada por |
| --- | --- |
| MU-1: R-A, `calculateDocument` completo e devolução dos `input` | VR-01, VR-03, VR-09, VR-10, VR-11 |
| MU-2: sem validação, devolve as leituras do chamador | 12 testes, entre eles VR-04 a VR-08 e VR-13 |
| MU-3: ler `documentDiscount` do chamador | VR-03 |
| MU-4: exportar `isCommercialQuantity` | CM-A06 |
| MU-5: lista devolvida sem congelar | VR-01 |

### 5.3 Validação

| Verificação | Resultado |
| --- | --- |
| Node / pnpm | `v24.22.3` (`.node-version`) / 9.15.9; `install --frozen-lockfile --offline`, sem alteração de manifesto nem de lockfile |
| Testes `commerce` dirigidos (6 ficheiros) | 111/111 |
| `pnpm.cmd check` #1 | **saída 1 no *lint***: 13 erros `no-unsafe-*` em linhas **não alteradas** de `document.ts` (`tenantIdAt`, `textIdAt`, `checkReferences`…). Causa: worktree nova sem `dist`; o *lint* tipado resolve `@kil-business/shared-types` por `types: ./dist/index.d.ts`. Não é falha de código nem PD-65 |
| `pnpm.cmd build` | saída 0 (cria `dist`, ignorado pelo Git) |
| `pnpm.cmd check` #2 | **saída 0** em 122 s: *lint* e *typecheck* aprovados; 44 ficheiros, 2 288 aprovados + 2 *expected fail* (2 290); 14 `build: Done` |
| `git diff --check` | limpo |

**PD-65 (check #2):** 0 *timeouts*. Houve 39 linhas `[kil-test-cleanup]`: 21 `EPERM`, 11 `ENOTEMPTY` e 7 `EBUSY`; 33 repetições e 6 desistências. Os 9 caminhos `kil-business-infra-*` estavam ausentes no fim, verificados por caminho literal. É o mesmo padrão dos registos anteriores, sem falha de teste. Limites, *workers* e *heap* inalterados.

### 5.4 Pendências e observações

- **M2 não iniciado** (pedido expresso desta sessão). Sem PR: não há `gh` nesta máquina. URL de comparação: `https://github.com/SilveiraGomes/kilsystem-business/compare/main...feat/sm-1b-retail-line-merge`.
- **Revisão independente** do incremento completo (M1 + M2) por fazer, conforme o §4. A segurança L-01 é condição nuclear.
- **O-M1-01 (informativa):** numa worktree nova, o *lint* falha antes de existir `dist` de `shared-types`. Isto é preexistente, porque o `tsconfig` do pacote não usa a condição `source` da raiz. Contornado com `pnpm.cmd build` antes do `check`; a configuração não foi alterada.
- **Recursos:** a worktree `C:/KIL-WT/sm-1b` fica para o M2. Os registos (`sm1b-m1-check1.log`, `sm1b-m1-check2.log`, `sm1b-m1-build0.log`) e `sm1b-m1-mutations/` (script e cópias `.orig`) ficam na pasta temporária da sessão. Nada foi eliminado.

## 6. Execução M2 (Claude Code, 2026-12-13)

- **Base:** `d08d93b4886c79917889273ffab1012152fd0db4` (M1), igual ao remoto; `origin/main` continua em `a127569`. O PR #89 está em Draft. Mesma worktree e branch. Só M2.

### 6.1 Implementação

- **Pacote `@kil-business/retail-supermarket`:**
  - manifesto e `tsconfig` com a mesma forma dos de `commerce`;
  - `exports` só na raiz, com a condição `source`, e `sideEffects: false`;
  - dependências `@kil-business/commerce` e `@kil-business/shared-types`, ambas em `workspace:*`. A segunda é necessária porque o contrato usa `TenantId`, conforme a D-291 (6);
  - sem dependências externas. O lockfile ganha só a entrada do importador, com 13 linhas e ligações `link:`.
- **API:** `mergeUnitReadings`, `UnitReadingMergeContext` e `MergedSupermarketLine`, exactamente como no §2.
- **Procedimento** (`src/merge.ts`):
  1. Lê o contexto uma vez e chama **só** `context.policy.validateReadings({ tenantId, currency, lines: readings })`. Qualquer recusa sai com a razão e o campo de `commerce`, antes de agregar.
  2. Agrupa por ordem da primeira ocorrência.
     - Elegíveis: `quantity.unit === 'UN'`, `unitSpec.commercialUnit === 'UN'` e desconto de linha diferente de `AMOUNT`.
     - A chave da SM-1b-D-M §5.1 compara valores exactos campo a campo sobre as cópias validadas: igualdade de `bigint`, texto e referência, nunca identidade de objecto. Por isso a relação é transitiva.
     - `unitSpec` é comparado como unidade mais conjunto de `inputUnits`. Para `UN`, a fábrica só admite `['UN']`, logo este campo fica como defesa da chave.
  3. Soma as quantidades em `bigint`. A primeira leitura, pela ordem de entrada, cuja adição exceda `INT64_MAX = 2n ** 63n - 1n` dá `CommerceDomainError('arithmetic-overflow', 'lines[k].quantity')`, sem resultado parcial. A constante é declarada no pacote com referência à D-289 (2).
  4. Cada grupo dá uma linha nova congelada.
     - A posição é a **menor** do grupo e `sourcePositions` vem ordenado e congelado.
     - A quantidade de um grupo fundido é criada por `CommercialQuantity.fromScaled(soma, 'UN')`. Uma leitura isolada conserva a sua quantidade genuína validada.
     - Os restantes campos vêm do instantâneo validado da primeira ocorrência, iguais em todo o grupo por construção da chave.
     - A lista de saída é congelada.
- **Não faz:** dinheiro, descontos, imposto, rateio ou `calculateDocument`; também não tem relógio, aleatoriedade nem I/O. O documento fundido é calculado depois pela composição.

### 6.2 Testes de aceitação (`tests/retail-supermarket-merge.test.ts`, 22 testes)

| ID | Resultado verificado |
| --- | --- |
| SM1B-01 / V-01 | 3 × 0,3333 fundidas por `mergeUnitReadings`: uma linha 3 UN = **1,00**; separadas **0,99** |
| SM1B-02 / V-08 | 3 × 350,00: imposto **128,95** (separadas **128,97**); total 1 050,00 nos dois |
| SM1B-03 / CA-06.7 | 2 × 350,00: uma linha de 2, total **700,00**, imposto **85,97**, base 614,03; separadas **85,98** |
| SM1B-04 | `KG` nunca fundido, incluindo uma entrada `G` convertida por `toCommercialQuantity` |
| SM1B-05 | Preço, lista, versão, preço promocional e produto diferentes → linhas separadas; instantâneo preservado |
| SM1B-06 | Promoção e desconto percentuais idênticos fundem (`5` = `5.0000`); percentagem, `promotionId` ou tipo diferentes → separadas |
| SM1B-07 | Taxa diferente → linhas separadas (dois grupos no resumo); política diferente → `mixed-policy-version` ou `policy-mismatch` |
| SM1B-08 | `AMOUNT` nunca funde: 3 × (350,00 − 50,00) = **900,00**, descontos 150,00; não absorve nem é absorvida |
| SM1B-09 | `tenant-mismatch` (linha e preço) e leituras de B num pedido de A recusadas; isolamento positivo para B |
| SM1B-10 | `arithmetic-overflow` em `lines[k].quantity` na primeira leitura que excede, mesmo com grupos intercalados; `INT64_MAX − 1 + 1` aceite exacto; `2^53 + 1 + 2` exacto; `KG` máximo não somado |
| SM1B-11 | A@2, B@1, A@0 → A(2)@0 [0,2], depois B@1; ordem pela primeira ocorrência; valores por posição iguais nas 6 permutações com desconto documental de 0,01 (L-02) |
| SM1B-12 | Alterações posteriores do chamador sem efeito; *getter* da quantidade e do contexto lidos uma vez; saída congelada em profundidade; entrada não congelada |
| SM1B-13 | Em `tests/commerce-architecture.test.ts` (CM-A05), ver §6.3 |
| SM1B-14 | A, B, A não adjacentes → A(2) na posição de A, depois B |
| SM1B-15 | Quantidade forjada, negativa, clonada, derivada ou `Proxy` numa leitura absorvível → `invalid-instance` em `lines[2].quantity`; preço forjado de igual valor recusado |
| SM1B-16 | Posição duplicada, leitura reenviada e saída fundida misturada com leituras → `duplicate-position` |
| SM1B-17 (D-291) | 60 amostras com semente fixa: `merge(R)` determinístico; conservação de Σ quantidades por grupo; cada posição uma vez nas `sourcePositions`; posição da linha = menor; ordem de primeira ocorrência; linhas e montantes por posição invariantes à permutação. Não exige `merge(merge(R))` |
| SM1B-18 | `productId` com espaços, `tenantId` em maiúsculas e `priceListId` com espaços fundem transitivamente; saída normalizada |
| SM1B-19 | 3 × 0,3333 com desconto ou promoção de 5 %: fundidas **0,95**, separadas **0,93** (efeito declarado) |
| SM1B-20 | Lista vazia → `empty-document` |
| SM1B-21 | Duas leituras `L` iguais → duas linhas |
| SM1B-22 | 400 amostras com semente fixa: `mergeUnitReadings` tem **o mesmo resultado** que `validateReadings` (razão e campo); quando aceite, a saída fundida passa a etapa 0 do cálculo |
| SM1B-P1 | A política só recebe `validateReadings` (registo de chamadas); a porta nunca é chamada; um bruto não representável só é recusado pelo cálculo posterior |

### 6.3 Arquitectura

- **CM-A05 (SM1B-13), substituído e não apagado:** o conjunto de manifestos que declaram `@kil-business/commerce` é **exactamente** `['packages/retail-supermarket']`, em `dependencies` com `workspace:*`. É proibido declará-lo em `dev`, `peer` ou `optional`. `commerce` não declara `retail-supermarket`. CM-A02 e CM-A03 ficam inalterados; CM-A06 fica como no M1.
- **RS-A** (`tests/retail-supermarket-architecture.test.ts`, 6 testes):
  - **A01:** raiz única, condição `source`, `sideEffects: false`;
  - **A02:** dependências exactas e nenhuma externa;
  - **A03:** *imports* só relativos ou de `commerce` e `shared-types`; sem `node:`, `electron`, `fiscal`, `database`, `ui`, `apps/` nem `services/`;
  - **A04:** sem vírgula flutuante, `Number(`, relógio, aleatoriedade, I/O, `Symbol.for` nem verificações de marca;
  - **A05:** API pública exacta, só `mergeUnitReadings`;
  - **A06:** nenhum pacote depende de `retail-supermarket`, nenhum sector depende de outro e não há ciclos no grafo do workspace.

### 6.4 Mutações dirigidas (17/17 detectadas)

As mutações foram aplicadas por `mutate.mjs`, fora do repositório. Cada ficheiro foi reposto e confirmado por SHA-256, e as fontes ficaram idênticas no fim. As oito do mandato §2.2 são MM-01 a MM-08.

| Mutação | Detectada por |
| --- | --- |
| MM-01 omitir `validateReadings` | SM1B-07, 09, 12, 15, 16, 18, 20, 22, P1 |
| MM-02 fundir `AMOUNT` | SM1B-08 |
| MM-03 fundir `KG`/`L` | SM1B-04, 10, 21 |
| MM-04 primeira posição em vez da menor | SM1B-11, 17 |
| MM-05 igualdade por identidade do preço | 15 testes (SM1B-01, 02, 03, 05…) |
| MM-06 soma em `number` | SM1B-10, P1, RS-A04 |
| MM-07 aceitar posições duplicadas | SM1B-16, 22 |
| MM-08 `out-of-range` da fábrica em vez de `arithmetic-overflow` | SM1B-10 |
| MM-09 saída não congelada | SM1B-12 |
| MM-10 `sourcePositions` não ordenadas | SM1B-11, 17 |
| MM-11 chave sem versão de preço | SM1B-05 |
| MM-12 chave sem taxa | SM1B-07 |
| MM-13 promoção sem percentagem | SM1B-06 |
| MM-14 ordem por posição em vez de primeira ocorrência | SM1B-11 |
| MM-15 dependência inversa `commerce -> retail-supermarket` | CM-A02, CM-A05, RS-A06 |
| MM-16 *import* `node:fs` | RS-A03 |
| MM-17 exportação pública adicional | RS-A05 |

### 6.5 Validação

| Verificação | Resultado |
| --- | --- |
| Node / pnpm | `v24.22.3` / 9.15.9 |
| `pnpm.cmd install --offline` | saída 0; lockfile só com o importador novo |
| Testes dirigidos (8 ficheiros `commerce` e `retail-supermarket`) | 139/139; `tsc --noEmit` e `eslint` dos ficheiros novos com saída 0 |
| `pnpm.cmd build` + *smoke* do `dist` (Node, fora do Vitest) | **14/14**: V-01 1,00; CA-06.7 700,00 e imposto 85,97; V-08 128,95; quantidade forjada, `KG`, *overflow* e posição duplicada; saída congelada; `sourcePositions`; porta não chamada; API pública; nenhuma marca pública. O erro lançado pelo `dist` sectorial é instância da classe do `dist` de `commerce` |
| `pnpm.cmd check` na worktree da tarefa | **saída 0** em 145 s: 46 ficheiros, 2 316 aprovados + 2 *expected fail* (2 318), 15 `build: Done` |
| Worktree limpa `C:/KIL-WT/sm-1b-m2-clean` (O-M1-01) | Em `d08d93b`, com os ficheiros de código, teste e lockfile do M2 copiados e confirmados por SHA-256. `install --frozen-lockfile --offline` com saída 0 e lockfile inalterado; `pnpm.cmd build` **antes** do `check` (O-M1-01); `check` com **saída 0** em 162 s e os mesmos 2 316 + 2, 15 builds |
| `git diff --check` | limpo |

O código, os testes e o lockfile validados são os do commit. Este registo e `project-status.md` foram escritos depois dessas execuções e não são cobertos por *lint* nem testes.

**PD-65:** 0 *timeouts* nas duas execuções do `check`. Cada uma teve 39 linhas `[kil-test-cleanup]`: 21 `EPERM`, 11 `ENOTEMPTY` e 7 `EBUSY`; 33 repetições e 6 desistências. Em ambas, os 9 caminhos `kil-business-infra-*` estavam ausentes no fim. É o padrão do M1, sem falha de teste. Limites, *workers* e *heap* inalterados.

**Falhas durante o desenvolvimento** (antes das execuções registadas):
- Um vector de SM1B-05 previa um `ProductUnitSpec` `UN` com `inputUnits` `['UN', 'G']`, que a fábrica recusa por desenho. O vector foi retirado.
- O primeiro SM1B-P1 somava 2 × 2⁶², que excede o limite. Passou a usar 2⁶² − 1.
- Nenhum teste existente foi alterado, excepto CM-A05, que foi substituído por mandato.

### 6.6 Pendências e recomendação

- **Revisão independente de M1+M2** sobre todo o incremento (`a127569..` cabeça da branch), por agente diferente do executor, conforme o §4. Pontos a examinar:
  - L-01: só `validateReadings` antes de fundir, sem lavagem de instâncias;
  - a chave §5.1 e a transitividade;
  - menor posição e ordem de primeira ocorrência;
  - `arithmetic-overflow` contra `out-of-range`;
  - a equivalência SM1B-22;
  - CM-A05 e RS-A;
  - o contexto só com referências do M1 (porta inalcançável por tipo);
  - O-M1-01.
- **Merge do PR #89:** só com GO expresso posterior do responsável. A D-291 não autoriza operar nem emitir.
- **O-M1-01** continua informativa: numa worktree nova, `build` antes do `check`. A configuração não foi alterada.
- **O-M2-01 (informativa):** `sameUnitSpec` não é exercitável com instâncias genuínas `UN`, porque a fábrica só admite `['UN']`. Fica como defesa da chave, sem teste negativo possível sem forjar instâncias, que `commerce` recusa.
- **Recursos:**
  - a worktree `C:/KIL-WT/sm-1b` é mantida;
  - a worktree temporária `C:/KIL-WT/sm-1b-m2-clean` foi criada por este ensaio, removida com `fs.rmSync` pelo caminho literal e confirmada ausente; seguiu-se `git worktree prune`;
  - os registos `sm1b-m2-*.log` e as pastas `sm1b-m2-mutations/` (com as cópias `.orig`) e `sm1b-m2-smoke/` ficam na pasta temporária da sessão.

### 6.7 Descrição preparada para o PR #89

```text
SM-1b — fusão sectorial de leituras UN (D-291), M1 + M2

M1 (d08d93b) — commerce: CommercialArithmeticPolicy.validateReadings executa
só a etapa 0 existente (DocumentDiscount.NONE) e devolve cópias normalizadas
e congeladas; contexto só com referências (porta inalcançável); sem
exportação de marcas nem razão nova; VR-01..14; CM-A06 fixa os membros da
política.

M2 — @kil-business/retail-supermarket: mergeUnitReadings valida tudo com
validateReadings, funde só UN equivalentes (chave §5.1 por valores
exactos), nunca KG/L/AMOUNT, menor posição, ordem de primeira ocorrência,
sourcePositions, soma bigint com arithmetic-overflow; SM1B-01..22 (V-01
1,00/0,99; V-08 128,95/128,97; CA-06.7 700,00 e 85,97/85,98); CM-A05 com
um único consumidor e RS-A; 17/17 mutações; smoke do dist 14/14;
pnpm check verde (2 316 + 2) também em worktree limpa.

Sem fiscal, database, serviços, APIs, desktop, equipamentos ou POS.
Resultados demonstrativos, sem validade fiscal. Merge só com GO expresso.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

## 7. Encerramento e integração (2026-12-14)

O PR #89 foi actualizado com o resultado da revisão independente, retirado de Draft e integrado por commit de merge `f960859db7b5a3befdbf08cfdb2cd39af192d80c`, protegido pelo HEAD esperado `21397216f1b9a6b8dc3e02fa2314b1cb9fa8b736`. A `main` integrada foi sincronizada e validada com Node `v24.22.3`; depois da preparação local documentada em O-M1-01, o `pnpm.cmd check` final aprovou 2.316 testes + 2 expected fail e 15 builds.

O parecer [SM-1b-M](SM-1b-M.md) fica arquivado sem alteração de conteúdo. A observação SM1BM-I01 é condição obrigatória para a futura composição: tenant proveniente de contexto autenticado e política `CommercialArithmeticPolicy` criada/configurada pelo sistema, nunca escolhida por dados ou código não confiável. Ver [SM-1b-INT](SM-1b-INT.md) e D-292.

SM-2 é a próxima etapa prevista no roteiro, mas permanece não autorizada; este encerramento não inicia nova implementação sectorial.
