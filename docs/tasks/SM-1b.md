# SM-1b — Mandato de implementação do núcleo sectorial Supermercado

- **Estado:** **GO RESTRITO de implementação concedido pela D-291**, em 2026-12-13. **M1 implementado** na branch `feat/sm-1b-retail-line-merge` (§5); **M2 não iniciado**; sem revisão independente e **merge não autorizado**.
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
