# SM-1b — Mandato de implementação do núcleo sectorial Supermercado

- **Estado:** **GO RESTRITO de implementação concedido pela D-291**, em 2026-12-13. **Código não implementado e merge não autorizado por este documento.**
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
