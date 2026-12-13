# SM-1a — Implementação restrita do núcleo comercial puro (`commerce`)

- **Estado:** **GO de implementação pela [D-290](../decisions.md)**; **SM-1a-M1 e SM-1a-M2 implementados e publicados** na branch `feat/sm-1a-commerce-core` (§6); aguarda revisão independente. O merge e o avanço para SM-1b continuam a exigir decisões separadas.
- **Data do mandato:** 2026-12-12.
- **Executor previsto:** Claude Code, com revisão posterior por agente independente `kil-independent-reviewer`.
- **Repositório:** https://github.com/SilveiraGomes/kilsystem-business.
- **Base obrigatória de início:** `main`, incluindo [D-289](../decisions.md), [SM-1-D-INT](SM-1-D-INT.md), o presente mandato D-290 e o documento [SM-1-D](SM-1-D.md).
- **Branch sugerida:** `feat/sm-1a-commerce-core`, em worktree isolada. Não desenvolver directamente na `main`.

## 1. Objectivo de negócio e arquitectura

Implementar exclusivamente `packages/commerce` como domínio partilhado e puro, reutilizável em Supermercado, Farmácia, Restaurante e Combustíveis; dados empresariais não são persistidos nem transmitidos. Não acrescentar dependências de `apps`, `services`, `database`, `fiscal` ou `retail-supermarket`.

Respeitar a D-010 (dinheiro exacto), a delimitação da D-019 aprovada pela D-289, a D-018 e as fronteiras da [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional). O pacote pode depender de `@kil-business/shared-types` para contratos de identidade e validação já existentes.

## 2. Entregas e limites

**2.1 Tipos exactos e fronteiras**

- Implementar `Money` (cêntimos), `UnitPrice` (escala 4, com `perUnit`), `CommercialQuantity`, `InputQuantity`, `DiscountPercentage`, `TaxRate`, `ProductUnitSpec`, `CommercialUnit = UN/KG/L` e `InputUnit = UN/KG/L/G` conforme SM-1-D §4, com unidade/escala fixadas pelo contrato.
- Fábricas e parsers `bigint` com `INT64_MAX`, gramática ASCII e limites estruturais/funcionais, DTO de valores textuais, sem coerção implícita, sem `number` em API monetária, tipos opacos com símbolo de criação não exportado, validação `new.target`, campos `#`, marca privada do módulo e `Object.freeze` de instâncias, classes e protótipos.
- Converter `755 G → 0,755 KG` exactamente antes de multiplicar pelo preço por KG. Rejeitar entradas com unidade incompatível.
- Consumir `parseTenantId`, `parseRequiredText` e `TenantContextError` do domínio transversal nos pontos previstos, sem alterar contratos de identidade.

**2.2 Aritmética e política exclusivamente demonstrativa**

- Implementar `roundHalfUp`, `allocateLargestRemainder` por maiores partes fraccionárias com desempate determinístico, e `accumulatedFinalReturn` (somente montante final).
- Implementar `ARIT-DEMO-1` e `TAX-DEMO-A` em `commerce`, **injectáveis, versionadas, com rótulo DEMONSTRATION**. Não expor as regras como fiscais válidas nem declarar conformidade com AGT.
- Implementar `calculateDocument`: cópia das entradas uma única vez, validação completa antes de calcular, promoção, desconto de linha, rateio de desconto documental **por valor**, decomposição demonstrativa por linha, totais e resumos por soma; capturar preço e políticas e devolver objectos congelados próprios sem reter referências mutáveis do chamador.
- Não incluir fusão efectiva de linhas `UN` nem regras de balança específicas: pertencem à SM-1b em `retail-supermarket`.

**2.3 Erros e lacunas transferidas**

- Verificar as **27 razões de erro** da SM-1-D §4.6; uma prova negativa por razão, com ordem de precedência definida, e resultados sem dados parciais.
- **SM1DR2EM-01:** campo identificador ausente/undefined → `invalid-instance`; campo presente com `null` → `invalid-reference`; acrescentar vector e preservar a semântica de `TenantContextError` nos limites de composição.
- **SM1DR2EM-02:** em `allocate`, validar por **regra sobre todas as partes** antes de avançar à seguinte; dentro de cada regra, percorrer a ordem de entrada e devolver a primeira falha determinística; criar vector com duas falhas de tipos diferentes em partes distintas.
- **SM1-PEND-01:** o requisito aprovado de desconto documental percentual continua pendente, sem implementação ou conversão por regra inventada neste incremento.

## 3. Testes de aceitação obrigatórios

- Executar os vectores V-01 a V-12 e V-15 a V-19 apenas no âmbito aritmético da SM-1a, com a ressalva de que V-01 e V-08 não provam fusão; V-12 é apenas do montante final. **V-13 e V-14 são da SM-3**.
- Executar N-01 a N-04, U-01 a U-05, MR-01, PCT-01 a PCT-05, I-01 a I-09, DTO, A, POS, E, R e P da SM-1-D §9.2, respeitando a matriz negativa §9.4.
- Provas de propriedades: conservação de rateios, base + imposto = total na demonstração, ida e volta DTO sem perda, rejeição de `number`, overflow, mutabilidade do chamador, isolamento entre tenants e versões, comparação entre imposto por linha e por documento.
- Mutações que detectam `half-up` vs `half-even`, maior resto por fracção vs quota truncada, rateio antes vs depois do imposto, `bigint` vs `number`, e remoção da verificação do símbolo. Não exigir detectar mutação equivalente de `new.target` quando o símbolo permanece protegido.
- Teste arquitectural de importações/manifestos para impedir dependências de `commerce` em `retail-supermarket`, `fiscal`, `database`, `apps` e `services`.
- Ambiente Node `v24.22.3` (`.node-version`), pnpm 9.15.9. Executar `git diff --check`, `pnpm.cmd check`, lint, typecheck, testes e builds. Registar qualquer falha e os eventos PD-65, sem aumentar timeouts para maquilhar intermitências.

## 4. Execução em dois marcos dentro da mesma SM-1a

**SM-1a-M1 — Base exacta:** manifesto/exports compatíveis com o monorepo, classes opacas, gramática e DTO, unidades e conversões, aritmética pura, erros, testes negativos e arquitectura. Commit próprio com testes.

**SM-1a-M2 — Documento demonstrativo:** políticas `ARIT-DEMO-1`/`TAX-DEMO-A`, `calculateDocument` por etapas, preço e políticas fixados, vectores restantes, propriedades, mutações dirigidas. Commit próprio com testes e documentação.

Os marcos são partes do mesmo incremento e da mesma branch; **não publicar parcialmente na `main`**. Se a complexidade exceder uma sessão, terminar num checkpoint limpo e publicado, com testes e pendências explicitados, e retomar na mesma branch.

## 5. Entrega e governação

- Ler `AGENTS.md`, `docs/project-status.md`, `docs/architecture.md`, `docs/decisions.md`, SM-1-D, SM-1-D-INT e este mandato; conferir `origin/main` e a árvore antes de escrever.
- Alterar somente `packages/commerce/`, testes relacionados, `pnpm-lock.yaml` se o workspace o exigir, e documentação estritamente necessária. Não criar dependências externas sem novo GO fundamentado.
- Proibido: `packages/retail-supermarket/`, `packages/fiscal/`, `packages/database/`, migrações, serviços, APIs, POS operacional, mudanças em `apps/desktop`, regras reais AGT ou qualquer base real.
- Documentar evidência e pendências neste ficheiro e em `docs/project-status.md`; usar Conventional Commits; confirmar HEAD local = remoto e worktree limpa; abrir PR **sem merge**.
- Exigir revisão independente de todo o incremento, incluindo testes reais e mutações relevantes, e GO expresso do responsável antes de merge.

**Critério de saída da SM-1a:** domínio comercial puro implementado e verificado em isolamento, sem entrada em operação, dados reais nem autorização da SM-1b. A execução deste mandato não substitui o parecer independente nem a decisão de merge.

## 6. Execução e evidência (Claude Code, 2026-12-12)

- **Base:** `main` `5f9b391b2b4fac65b1bf6a4f23592429530777f3`, confirmada com `git fetch origin`. Worktree isolada `C:/KIL-WT/sm-1a`, branch `feat/sm-1a-commerce-core`.
- **Commits:** SM-1a-M1 `a9c77c0` (publicado como checkpoint) e SM-1a-M2 (commit desta entrega; SHA em `docs/project-status.md` e na descrição do PR).
- **Âmbito alterado:** `packages/commerce/` (novo), `tests/commerce-*.test.ts`, `tests/support/commerce-*.ts`, `pnpm-lock.yaml` (só o registo do pacote do workspace e a sua dependência `workspace:*`), este ficheiro, `docs/project-status.md` e uma linha em `docs/architecture.md`. Nenhuma alteração a `retail-supermarket`, `fiscal`, `database`, `apps`, `services`, migrações ou `docs/decisions.md`. Nenhuma dependência externa nova.

### 6.1 SM-1a-M1 — Base exacta

- **Pacote** `@kil-business/commerce`: ESM, `sideEffects: false`, só a exportação `.` (com a condição `source`), `devDependencies` só `typescript`.
- **Tipos opacos** `Money`, `UnitPrice`, `CommercialQuantity`, `InputQuantity`, `DiscountPercentage`, `TaxRate` e `ProductUnitSpec`. Cada um aplica as oito regras da SM-1-D §4.1 e a protecção da classe:
  - símbolo de criação `Symbol()` por módulo, não exportado;
  - `new.target`;
  - fábricas que constroem a classe original;
  - campos `#`;
  - verificação de marca atribuída num bloco `static` a uma variável do módulo;
  - `Object.freeze` da instância, da classe e do protótipo.
- **Marca não pública:** as funções `isMoney`, `isUnitPrice` e as restantes verificações de marca são internas e não constam de `index.ts`.
- **Gramática** (`internal/decimal.ts`), pela ordem da §4.2: passo 0 por `typeof`, comprimento ≤ 64, forma ASCII, escala, limite estrutural de 19 algarismos e `INT64_MAX`, limite funcional (`zero-quantity`, `invalid-percentage`). Texto canónico com a escala completa.
- **DTO:** `fromDto` lê cada campo previsto uma vez e não lê campos adicionais. Recusa DTO nulo, não objecto, incompleto ou com campos que não sejam `string`, sem conversão implícita.
- **Unidades:** `UNIT_SCALE`; `ProductUnitSpec.create` valida por regra sobre toda a lista; `toCommercialQuantity` mantém o inteiro bruto em `G → KG`.
- **Primitivas:**
  - `roundHalfUp`;
  - `allocateLargestRemainder`, por partes fraccionárias com desempate pela menor `originalPosition`; valida por regra sobre todas as partes, e dentro da regra pela ordem de entrada (SM1DR2EM-02);
  - `accumulatedFinalReturn`, só para o montante final.
- **Erros:** `CommerceDomainError` com as 27 razões fechadas (`COMMERCE_ERROR_REASONS`) e `field` definido pelo núcleo; a mensagem nunca contém o valor recebido.

### 6.2 SM-1a-M2 — Documento demonstrativo

- **Políticas:**
  - `createTaxDemoAPolicy()` (`TAX-DEMO-A` v1, variante A: imposto por excesso, base por subtracção);
  - `createAritDemo1Policy(taxBreakdown?)` (`ARIT-DEMO-1` v1, porta injectável, por omissão `TAX-DEMO-A`).
  - Ambas são objectos congelados com `classification: 'DEMONSTRATION'` e referências `ARIT_DEMO_1`/`TAX_DEMO_A` congeladas.
- **`calculateDocument`:**
  - **etapa 0:** cópia de cada campo previsto uma única vez; validação ordenada pelos passos 1 a 7 da §4.5 sobre a cópia; cópias tipadas congeladas;
  - **etapa 1:** passos 1 a 3 com intermédios `bigint` exactos;
  - **etapa 2:** rateio do desconto de documento por valor, antes de qualquer imposto;
  - **etapa 3:** decomposição pela porta, confirmando dois `Money` com soma igual ao final;
  - **etapa 4:** totais e resumo por taxa como somas das linhas, com `arithmetic-overflow` acima de `INT64_MAX`.
  - O resultado é congelado em profundidade e não retém objectos do chamador.
- **Identificadores** pelos contratos existentes de `shared-types`, sem os alterar:
  - `parseTenantId` para o documento, as linhas e os preços, com normalização em minúsculas antes de `tenant-mismatch`;
  - `parseRequiredText` para `productId`, `priceListId` e `promotionId`.
  - A sua `DomainValidationError` é traduzida em `invalid-reference`.
  - **SM1DR2EM-01:** propriedade ausente (ou `undefined`) → `invalid-instance`; `null` presente → `invalid-reference`.
  - `TenantContextError` não é usado nem traduzido pelo núcleo: fica na fronteira de composição, e um erro lançado pela porta injectada propaga-se sem alteração (T-04).
- **SM1-PEND-01:** `DocumentDiscount` continua só `NONE`/`AMOUNT`; nenhuma conversão de percentagem global.

### 6.3 Decisões de implementação dentro do contrato (para a revisão)

A SM-1-D deixa estes pontos em aberto ou dá-os em lista sem ordem explícita. As escolhas seguintes não criam razões novas:

1. **Fábricas a partir de `bigint` e `parse`:** a ordem é tipo do valor (`invalid-instance`), moeda e unidade (`currency-mismatch`, `unit-not-allowed`, por `===`), e só depois o valor (sinal, `INT64_MAX`, zero). Em `fromDto` segue-se a ordem explícita da §4.2.
2. **`accumulatedFinalReturn`:** primeiro instâncias e tipo de `K` (`invalid-instance`); depois `unit-mismatch`, `K` fora de `0..INT64_MAX`, `return-quantity-exceeded` e `return-amount-inconsistent`.
3. **Etapa 0, passo 1:** primeiro o nível do documento, incluindo `documentDiscount`, e depois as linhas pela ordem de entrada. `invalid-instance` vem antes de `empty-document`. No passo 2, os identificadores vêm antes das referências de política, de `mixed-policy-version` e de `policy-mismatch`. No passo 5, todas as posições inválidas vêm antes das repetidas.
4. **`PolicyReference` presente mas inválida** (incluindo `null` ou um valor que não seja objecto) → `invalid-reference`. `priceVersion` que não seja `string` → `price-version-missing`. A classificação de taxa diferente de `'DEMONSTRATION'` → `policy-mismatch`.
5. **`roundHalfUp` público:** operandos que não sejam `bigint` → `invalid-instance`; numerador negativo ou denominador não positivo → `out-of-range`.
6. **Preço unitário e taxa zero** são aceites, como `Money` zero. A SM-1-D só proíbe zero nas quantidades.
7. **Porta injectada:** é lida uma vez na criação da política, com referência validada (`invalid-reference`) e função obrigatória (`invalid-instance`). Uma excepção da porta não é traduzida.

### 6.4 Testes

| Ficheiro | Testes | Cobertura |
| --- | --- | --- |
| `tests/commerce-architecture.test.ts` | 6 | Manifesto, dependência única de `shared-types`, importações relativas ou aprovadas, nenhum `number` binário/relógio/aleatório/I/O/`Symbol.for` no código, nenhum pacote dependente de `commerce`, API pública exacta sem verificação de marca |
| `tests/commerce-exact-types.test.ts` | 27 | N-01, N-03, N-04 (DTO), U-01 a U-04, U-06, E-05 a E-07, PCT-01 a PCT-06, I-01 a I-09 (com `@ts-expect-error` para os casos de compilação), DTO-01 a DTO-03 |
| `tests/commerce-arithmetic.test.ts` | 21 | V-03 a V-07, V-11, V-12, V-19, MR-01, A-01 a A-05, POS-01 a POS-03, R-01 a R-05, SM1DR2EM-02 e propriedades (PROP-A, PROP-R) |
| `tests/commerce-document-vectors.test.ts` | 16 | V-01 e V-08 (só a aritmética), V-02, V-09, V-10, V-15 (varrimento de 100 000 preços: 12 281 e 49 124), V-16, V-17, V-18, V-19, U-04, N-02, promoções, resumo por taxa, rótulo e injecção das políticas, propriedade PROP-D |
| `tests/commerce-document-validation.test.ts` | 24 | E-01 a E-04, E-08, SM1DR2EM-01, T-01 a T-04, ordem da etapa 0, POS, U-05, D-01 a D-05, P-01 a P-03, moeda, porta inválida, matriz das 27 razões (MX-01) e mensagens sem valores |

V-13 e V-14 não são testados, porque pertencem à SM-3. V-01 e V-08 provam só a aritmética, e a fusão efectiva é da SM-1b. V-12 cobre só o montante final. A parte SQLite de N-04 é da SM-4. A verificação de moeda dos valores na etapa 0 não é alcançável enquanto `AOA` for a única moeda (exclusão justificada da §9.4); `currency-mismatch` é testada nas fábricas, nos DTO e na moeda do documento.

### 6.5 Mutações dirigidas

Executadas fora do repositório com `mutate.mjs`, sobre os 94 testes `commerce`. Cada mutação substitui uma única ocorrência e repõe o ficheiro a partir de uma cópia; o SHA-256 foi confirmado igual ao original em todas.

| ID | Mutação | Resultado | Detectada por |
| --- | --- | --- | --- |
| M01 | *half-up* → *half-even* | detectada | V-19 (primitiva e documento) |
| M02 | maior parte fraccionária → maior quota truncada | detectada | V-04, V-16, A-03 |
| M03 | imposto antes do rateio do desconto de documento | detectada | V-16, D-01/D-04, PROP-D |
| M04 | `bigint` → `number` binário no passo 1 | detectada | N-02, CM-A04 |
| M05 | remoção da verificação do símbolo de criação | detectada | I-02, I-03 |
| M06 | remoção isolada de `new.target` | **sobrevive (equivalente, esperado)** | — (critério 8 da SM-1-D) |
| M07 | imposto do documento recalculado no total | detectada | V-08, V-10, V-16, V-18, DM-01, PROP-D |
| M08 | remoção do `typeof` antes da gramática | detectada | I-08, MX-01 |
| M09 | classe `Money` não congelada | detectada | I-09 |
| M10 | rateio validado parte a parte | detectada | SM1DR2EM-02 |
| M11 | `null` tratado como ausente | detectada | SM1DR2EM-01 |
| M12 | sem `tenant-mismatch` nas linhas | detectada | T-01, ORD-01, MX-01 |
| M13 | sem verificação da versão do preço | detectada | E-03, D-05, MX-01 |
| M14 | segunda leitura do input do chamador | detectada | P-01 |
| M15 | variante A com imposto por defeito | detectada | V-08 a V-10, V-15, V-16, V-18 |
| M16 | desempate pela maior posição | detectada | V-03 a V-07/V-11/MR-01, POS-03, A-05 |

Resultado: 15 de 15 mutações não equivalentes detectadas; a equivalente sobreviveu, como previsto.

### 6.6 Validação

| Verificação | Resultado |
| --- | --- |
| Runtime | Node `v24.22.3` (`.node-version`), activado só no processo; pnpm `9.15.9`; TypeScript `5.9.3` |
| `pnpm.cmd install --frozen-lockfile` (base) | saída 0 |
| `pnpm.cmd install --offline` (registo do pacote) | saída 0; `pnpm-lock.yaml` +6 linhas no M1 e +4 no M2, só o importador `packages/commerce` |
| `pnpm.cmd check` no M1 | **saída 0 na primeira execução**: 41 ficheiros de teste, 2 231 aprovados + 2 *expected fail*, 14 `Done` de *build* |
| `pnpm.cmd check` no M2 | **saída 0 na primeira execução**: 43 ficheiros de teste, 2 271 aprovados + 2 *expected fail* (2 273), 14 `Done` de *build*, 224 s |
| PD-65 | nenhum *timeout* nas duas execuções; 39 eventos `[kil-test-cleanup]` em cada uma (33 `retry`, 6 `gave-up`); os 9 directórios `kil-business-infra-*` citados em cada execução foram verificados ausentes |
| Mutações | 16 executadas: 15 detectadas e 1 equivalente sobrevivente (§6.5) |
| *Smoke* do JavaScript compilado (`dist`, fora do Vitest) | 5/5: `new Money(-1n)` e uma subclasse são recusados; a reatribuição da fábrica lança `TypeError`; `parse(5)` é recusado; F-17 dá imposto 173,95 e total 1 416,36 |
| `git diff --check` | saída 0 em cada commit |

**Falhas e repetições:** nenhum `pnpm.cmd check` falhou. Durante o desenvolvimento, o *lint* recusou duas construções nos testes (`no-unsafe-return` e `no-unnecessary-type-assertion`) e o typecheck recusou uma atribuição genérica; foram corrigidas antes das execuções registadas. A primeira execução do *smoke* do `dist` comparou a mensagem completa do `TypeError` e marcou falha num resultado correcto; a comparação passou a usar o prefixo e a repetição deu 5/5. Limites, *timeouts* e configurações de teste não foram alterados.

**Não executado:** revisão independente, merge, persistência SQLite (N-04 da SM-4), fusão de linhas (SM-1b), V-13/V-14 (SM-3).

### 6.7 Pendências

- **SM1-PEND-01:** desconto de documento percentual (SM-RQ-PRD-11, Aprovado) sem regra decidida; fora do recorte.
- Ordem interna das validações descrita na §6.3, a confirmar pela revisão independente; não altera nenhuma razão da SM-1-D.
- PI-07, DP-SM0-07 e política fiscal real; SM-1b; SM-3; SM-4; SM-F.

### 6.8 Recursos temporários

- **Pasta:** `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1a`, com:
  - registos `install-base.log`, `install-m1.log`, `install-m2.log`, `check-m1.log`, `check-m2.log`, `mutations.log` e `dist-smoke.log`;
  - *scripts* `mutate.mjs` e `dist-smoke.mjs`;
  - cópias de reposição em `mutation-backups/`.
- **Worktree:** `C:/KIL-WT/sm-1a`, com `node_modules` e `dist`, que o Git ignora.

Nada foi eliminado.

### 6.9 Descrição preparada para o pedido de integração

```text
feat(commerce): núcleo comercial puro SM-1a (M1 + M2)

Implementa @kil-business/commerce (D-290; contratos ratificados pela D-289):
- tipos exactos opacos em bigint (Money, UnitPrice, CommercialQuantity,
  InputQuantity, DiscountPercentage, TaxRate, ProductUnitSpec) com símbolo
  de criação não exportado, new.target, marca privada do módulo e
  congelamento de instâncias, classes e protótipos;
- gramática decimal ASCII com verificação de tipo prévia, INT64_MAX, texto
  canónico e DTO textuais; unidades UN/KG/L e entrada G -> KG exacta;
- roundHalfUp, maior resto por parte fraccionária (validação por regra) e
  devolução acumulada só do montante final;
- ARIT-DEMO-1 e TAX-DEMO-A versionadas, injectáveis e DEMONSTRATION;
- calculateDocument por etapas sobre cópia validada: promoção, desconto de
  linha, desconto de documento por valor rateado antes do imposto, variante
  A por linha, totais e resumo por soma, resultado congelado;
- tenantId e identificadores pelos contratos existentes de shared-types.

Testes: 94 testes novos (arquitectura, tipos exactos, aritmética, vectores
V-01..V-12 e V-15..V-19 no âmbito da SM-1a, negativos das 27 razões,
SM1DR2EM-01/02, propriedades); 16 mutações dirigidas (15 detectadas, 1
equivalente). pnpm check aprovado com Node 24.22.3.

Fora do âmbito: SM-1b (fusão de linhas), SM-3 (V-13/V-14, devoluções
fiscais), SM-4 (persistência), SM-F, fiscal, database, apps, services.
Não ratifica regras fiscais. Sem merge sem GO expresso do responsável.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

## 7. SM-1a-F1 — Correcção dirigida de RV-SM1AM-01 (Claude Code, 2026-12-13)

- **Origem:** revisão independente SM-1a-M (Codex), relatório `docs/tasks/SM-1a-M.md` na branch `review/sm-1a-independent`, commit `08f503b16120f3110254b845b8c9e35df9c2288b`. Veredicto: GO condicionado, com um único achado, **RV-SM1AM-01 (Baixo)**.
- **Base:** `feat/sm-1a-commerce-core` em `e5e5b55c6dd3734d0c02b8090b73d72478340f4c`, confirmada igual a `origin` depois de `git fetch origin`. Worktree `C:/KIL-WT/sm-1a`.
- **Âmbito:** só `packages/commerce/src/demonstration.ts`, `tests/commerce-document-validation.test.ts`, este ficheiro e `docs/project-status.md`. Sem alteração a M1, ao comportamento aritmético, à política demonstrativa, às 27 razões, à API exportada, a SM-1b, `database`, `fiscal`, migrações, serviços, APIs ou desktop.

### 7.1 Achado e correcção

**Achado:** `createAritDemo1Policy` fixava para o cálculo uma cópia congelada da referência e a função da porta, mas expunha em `policy.taxBreakdown` o objecto injectado, que é mutável. Uma alteração posterior da versão desse objecto fazia a propriedade pública divergir da versão efectivamente usada nos resultados.

**Correcção:** `readTaxBreakdownPort` passa a devolver uma fachada própria (`TaxBreakdownPolicy`). A porta continua a ser lida uma única vez, como antes. A fachada:

- contém a referência validada, copiada e congelada (`{ id, version }`);
- tem como `splitIncludedTax` a função capturada na criação. A semântica de chamada mantém-se: a função original é chamada com a porta injectada como `this`, e o resultado continua a ser verificado pela etapa 3 do documento;
- é congelada (`Object.freeze`), tal como a sua referência.

`createAritDemo1Policy` expõe essa fachada em `taxBreakdown`, e o contexto interno de `calculateDocument` usa a mesma referência e a mesma função. Assim, a propriedade pública e o cálculo não podem divergir. Por omissão, a fachada envolve `TAX-DEMO-A` v1; a classificação `DEMONSTRATION` continua na própria porta e na política aritmética.

### 7.2 Testes de regressão

Dois testes novos em `tests/commerce-document-validation.test.ts`:

| ID | Cobertura |
| --- | --- |
| PO-02 | Porta mutável `TAX-DEMO-A` v1 com leituras contadas; criação de `ARIT-DEMO-1`; referência original alterada para v2 e função substituída. Verifica: `policy.taxBreakdown` não é o objecto original nem a sua referência; a referência pública continua em v1; F-17/V-16 mantém imposto demonstrativo **173,95 Kz**, base 1 242,41 e total 1 416,36, com `TAX-DEMO-A` v1 no resultado e no resumo; só a função capturada é chamada, inclusive pela fachada (350,00 → imposto 42,99); um documento com a referência v2 é recusado com `policy-mismatch`; a porta é lida uma única vez (`reference` 1, `splitIncludedTax` 1) mesmo depois dos cálculos; a fachada e a referência estão congeladas e recusam com `TypeError` a atribuição de `reference`, a alteração de `version` e a substituição de `splitIncludedTax`. |
| PO-03 | A função capturada recebe a porta injectada como `this`, tanto quando é chamada através da fachada como a partir de `calculateDocument`. |

A identidade é comparada com `Object.is`: o `not.toBe` do Vitest faz uma comparação em profundidade quando os objectos diferem, e essa comparação leria os *getters* contadores da porta (ver §7.4).

**Suite `commerce`:** 5 ficheiros, **96/96** (94 anteriores e 2 novos).

### 7.3 Mutações dirigidas

Corridas com `mutate-f1.mjs` fora do repositório sobre os 96 testes `commerce`. Cada mutação altera uma única ocorrência e repõe depois o ficheiro a partir de uma cópia em bytes. Nas 7 mutações, o SHA-256 final é igual ao original (`63e1b6c8…a8e223c4`).

| ID | Mutação | Resultado | Detectada por |
| --- | --- | --- | --- |
| MF1 | a política volta a reter a porta original em `taxBreakdown` (regressão de RV-SM1AM-01) | detectada | PO-02 (identidade) |
| MF2 | a fachada chama a função actual da porta em vez da capturada | detectada | PO-02 (leituras, função substituta) |
| MF3 | a fachada expõe a referência original mutável | detectada | PO-02 |
| MF4 | a fachada não é congelada | detectada | PO-02 |
| MF5 | a referência da fachada não é congelada | detectada | PO-02 |
| MF6 | a função capturada é chamada sem a porta como `this` | detectada | PO-03 |
| M15 | variante A com imposto por defeito, repetida por estar no mesmo ficheiro | detectada | V-08 a V-10, V-15, V-16, V-18, PO-02 |

Resultado: 7 de 7 mutações detectadas.

### 7.4 Validação

| Verificação | Resultado |
| --- | --- |
| Runtime | Node `v24.22.3`, activado só no processo; não houve instalação nova |
| Testes `commerce` | 96/96 |
| V-16 | imposto demonstrativo **173,95 Kz**, recalculado com a porta por omissão (V-16) e com a porta injectada e mutada depois da criação (PO-02 e *smoke*) |
| *Smoke* do JavaScript compilado (`dist`, fora do Vitest) | **14/14**: leitura única; `policy.taxBreakdown !== porta`; referência v1; fachada congelada; V-16 com 173,95 e total 1 416,36; resultado em v1; só a função capturada chamada; v2 recusada com `policy-mismatch`; nenhuma releitura; três tentativas de alteração recusadas com `TypeError` |
| `git diff --check` | saída 0 |
| `pnpm.cmd check` | **saída 0** em 168 s: *lint* e *typecheck* aprovados; 43 ficheiros de teste com 2 273 aprovados + 2 *expected fail* (2 275); 14 `Done` de *build*, incluindo `commerce` |
| PD-65 | nenhum *timeout*; 39 eventos `[kil-test-cleanup]` (33 `retry` e 6 `gave-up`) em 9 caminhos `kil-business-infra-*`, todos verificados ausentes depois do processo terminar |

**Falhas e repetições, por ordem:**

1. A primeira execução da suite `commerce` deu 95/96. O PO-02 contou 2 leituras de `reference` e 5 de `splitIncludedTax`, porque o `expect(...).not.toBe(...)` do Vitest compara em profundidade quando os objectos diferem e leu os *getters* da porta. Era um artefacto do teste, não do código: a asserção passou a usar `Object.is` e a repetição deu 96/96.
2. A primeira compilação do `commerce` falhou com TS7006: os parâmetros da função anónima dentro de `Object.freeze` ficavam sem tipo contextual. O `tsc` emitiu o `dist` mesmo assim, e o primeiro *smoke* (14/14) correu sobre esse `dist`. Os parâmetros passaram a ter tipo explícito, a compilação deu saída 0 e o *smoke*, os testes e as mutações foram repetidos sobre o código final.
3. O primeiro `pnpm.cmd check` falhou no *lint* (saída 1, 57 s) com `@typescript-eslint/no-this-alias` no PO-03. O teste passou a registar `this === port` em vez de guardar `this`; o *lint* dos ficheiros, os 96 testes e as 7 mutações foram repetidos, e o segundo `pnpm.cmd check` deu saída 0.

Nenhum limite, *timeout* ou configuração de teste foi alterado.

**Não executado:** a revisão incremental independente desta correcção e o merge.

### 7.5 Recursos temporários

- **Pasta:** `C:\Users\silve\AppData\Local\Temp\claude\s\644061302770\scratchpad\sm-1a-f1`, com:
  - registos `commerce-tests-1..4.log`, `build-commerce*.log`, `dist-smoke*.log`, `mutations*.log`, `mutation-*.log`, `check.log` e `check-2.log`;
  - *scripts* `mutate-f1.mjs` e `dist-smoke-f1.mjs`;
  - cópia de reposição em `mutation-backups/`;
  - `dirs.txt`, com a lista dos caminhos PD-65 verificados.
- **Worktree:** `C:/KIL-WT/sm-1a`; o `dist` do `commerce` foi recompilado e é ignorado pelo Git.

Nada foi eliminado.

### 7.6 Pedido de revisão incremental

Revisão independente limitada a RV-SM1AM-01, sobre o commit desta correcção:

```text
fix(commerce): fachada própria da porta de decomposição (SM-1a-F1)

Fecha RV-SM1AM-01 (Baixo) da revisão SM-1a-M (08f503b):
- createAritDemo1Policy expõe em taxBreakdown uma fachada congelada com a
  referência copiada e a função capturadas na criação, as mesmas usadas por
  calculateDocument; a porta injectada continua a ser lida uma única vez e
  a função original continua a ser chamada com a porta como this;
- PO-02: porta mutável v1 alterada para v2 e função substituída depois da
  criação; a fachada continua em v1, V-16 mantém 173,95 Kz, v2 é recusada
  com policy-mismatch, a fachada recusa alterações;
- PO-03: this da função capturada preservado.

Testes commerce 96/96; mutações 7/7 detectadas (incluindo o regresso à
retenção da porta original); smoke do dist 14/14; pnpm check aprovado com
Node 24.22.3. Sem alteração aritmética, fiscal, de razões de erro ou de API.
Sem merge e sem SM-1b.
```

## 8. SM-1a-F2 — Fecho da cobertura RV-F1M-01 (Claude Code, 2026-12-13)

- **Origem:** revisão incremental SM-1a-F1-M, relatório `docs/tasks/SM-1a-F1-M.md` na branch `review/sm-1a-f1-independent`, commit `857a1754765193b4f260186cbffea7c90992ae7f`. Veredicto: GO, com **RV-F1M-01 (Baixo, não bloqueante)**. Nenhum teste calculava um documento com uma porta de referência diferente de `TAX-DEMO-A` v1, e a mutação M7 (contexto interno com `TAX_DEMO_A` fixo em vez de `facade.reference`) sobrevivia aos 96 testes. RV-F1M-02 (Informativo: a fachada não expõe `classification`) não exige acção.
- **Base:** `feat/sm-1a-commerce-core` em `bd10e8ecec5adc7820f9f449da458a505931d298`, confirmada igual a `origin` depois de `git fetch origin`; `origin/main` continua em `5f9b391`.
- **Âmbito:** só `tests/commerce-document-validation.test.ts`, este ficheiro e `docs/project-status.md`. **Código de produção inalterado**, porque o teste novo passou com a implementação actual. Não há defeito real a corrigir.

### 8.1 Teste PO-04

Teste novo `[PO-04]` em `tests/commerce-document-validation.test.ts`, com uma porta injectada válida de referência **`TAX-DEMO-X` v3**, que delega na variante A demonstrativa:

1. o documento F-17 declara `TAX-DEMO-X` v3 em todas as linhas (verificado sobre o próprio documento);
2. `createAritDemo1Policy` aceita a porta personalizada;
3. `policy.taxBreakdown.reference`, `result.taxBreakdownPolicy`, a referência de cada linha do resultado e a do resumo por taxa são iguais a `TAX-DEMO-X` v3;
4. os valores de F-17/V-16 mantêm-se: finais 642,32 e 774,04; imposto por linha 78,89 e 95,06; imposto **173,95**; base 1 242,41; total 1 416,36. Os invariantes também se mantêm: base + imposto = final em cada linha; total, base e imposto do documento iguais às somas das linhas; base + imposto = total; resumo igual às somas;
5. `TAX-DEMO-A` v1 (a predefinida), `TAX-DEMO-X` v2, `TAX-DEMO-X` v4 e `TAX-DEMO-Y` v3 são recusadas com `policy-mismatch`.

**Suite `commerce`:** 5 ficheiros, **97/97** (96 anteriores e o PO-04).

### 8.2 Mutação M7

Executada com `mutate-m7.mjs`, fora do repositório: `taxBreakdownPolicy: facade.reference` passa a `taxBreakdownPolicy: TAX_DEMO_A` no contexto de `createAritDemo1Policy` (uma única ocorrência).

| ID | Mutação | Resultado | Detectada por |
| --- | --- | --- | --- |
| M7 | contexto interno com `TAX_DEMO_A` fixo em vez da referência injectada | **detectada** (1 falha, 96 aprovados) | só o PO-04: o documento `TAX-DEMO-X` v3 é recusado com `policy-mismatch (taxBreakdownPolicy)` |

O ficheiro foi reposto a partir de uma cópia em bytes; o SHA-256 é igual ao original (`63e1b6c8…a8e223c4`).

### 8.3 Validação

| Verificação | Resultado |
| --- | --- |
| Runtime | Node `v24.22.3`, activado só no processo; não houve instalação nova |
| *Lint* do ficheiro de teste | saída 0 |
| Testes `commerce` | 97/97 |
| M7 | detectada pelo PO-04 |
| `git diff --check` | saída 0 |
| `pnpm.cmd check` #1 | **saída 1** (174 s) por 4 *timeouts* da classe PD-65, sem falhas de asserção, em testes SQLite que esta tarefa não altera: `[R-S05b]` (`installation-recovery`) e `[S23]` (`local-sessions`), por *timeout* de teste de 5 s; `[RI03]` (`rbac-sqlite-integrity`) e «stores and isolates branches of every sector» (`tenant-isolation`), por *timeout* de *hook* de 10 s. Resultado: 2 270 aprovados, 4 falhados e 2 *expected fail*; o *build* não correu |
| Ficheiros dos 4 *timeouts*, isolados | saída 0: 4 ficheiros, 430/430 |
| `pnpm.cmd check` #2 | **saída 0** (180 s): *lint* e *typecheck* aprovados; 43 ficheiros de teste com 2 274 aprovados + 2 *expected fail* (2 276); 14 `Done` de *build*; zero *timeouts* |
| PD-65 | em cada execução, 39 eventos `[kil-test-cleanup]` (33 `retry` e 6 `gave-up`) em 9 caminhos `kil-business-infra-*`, todos verificados ausentes por nome literal depois do processo terminar |

**Falhas e repetições:** só o `pnpm.cmd check` #1, descrito acima. Foi repetido uma vez sem qualquer alteração. Nenhum limite, *timeout* ou configuração de teste foi alterado. O padrão coincide com ocorrências anteriores da PD-65 (por exemplo, SM-1-D-R2 e D-174).

**Não executado:** revisão independente desta cobertura e merge.

### 8.4 Recursos temporários

- **Pasta:** `C:\Users\silve\AppData\Local\Temp\claude\s\644061302770\scratchpad\sm-1a-f2`, com:
  - registos `commerce-tests-1.log`, `mutation-M7.log`, `isolated-4.log`, `check.log` e `check-2.log`;
  - listas de caminhos PD-65 `dirs-check.log.txt` e `dirs-check-2.log.txt`;
  - *script* `mutate-m7.mjs`;
  - cópia de reposição em `mutation-backups/`.

Nada foi eliminado.

### 8.5 Estado

RV-SM1AM-01 foi fechado pela SM-1a-F1 e confirmado pela SM-1a-F1-M; RV-F1M-01 fica fechado por este teste, e RV-F1M-02 é informativo, sem acção. Não há achados abertos nas revisões da SM-1a. **O PR #86 (Draft) fica pronto para a decisão final de integração pelo responsável.** O merge exige GO expresso. SM-1b, persistência, migrações, serviços, desktop, `fiscal` e regras fiscais reais continuam NO-GO.
