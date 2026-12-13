# SM-1a-M — Revisão independente do núcleo comercial puro

- **Data:** 2026-12-13.
- **Revisor:** Codex, independente do executor Claude Code.
- **PR revisto:** #86, Draft.
- **Branch de autoria:** `feat/sm-1a-commerce-core`.
- **Commit obrigatório revisto:** `e5e5b55c6dd3734d0c02b8090b73d72478340f4c`.
- **Base confirmada:** `main` `5f9b391b2b4fac65b1bf6a4f23592429530777f3`.
- **Commits do incremento:** M1 `a9c77c0`; M2 `e5e5b55`.
- **Branch da revisão:** `review/sm-1a-independent`.
- **Worktree independente:** `C:/KIL-WT/sm-1a-independent`.
- **Âmbito:** M1 e M2 de `packages/commerce`, contratos D-289/D-290, [SM-1-D](SM-1-D.md) e [SM-1a](SM-1a.md).

## 1. Veredicto

**GO condicionado.** Não foi encontrado defeito alto ou médio, divergência monetária, violação de tenant, dependência proibida ou regra fiscal real. M1 e M2 satisfazem os contratos ratificados, os 94 testes passam e as provas independentes confirmam os vectores essenciais, incluindo V-16 com imposto demonstrativo de **173,95 Kz**.

Existe um achado **baixo**, RV-SM1AM-01: a política aritmética devolve em `taxBreakdown` a porta injectada original e mutável, embora use internamente uma cópia congelada da sua referência. Uma alteração posterior da versão não muda o cálculo, mas pode fazer a propriedade pública da política divergir da versão efectivamente fixada nos resultados. A correcção dirigida — ou a aceitação expressa do comportamento pelo responsável, acompanhada de contrato e teste — é condição para integrar o PR #86.

O veredicto não autoriza merge, SM-1b, persistência, fiscalidade, serviços, migrações ou desktop. O merge continua dependente do GO expresso do responsável.

## 2. Identidade, base e âmbito verificados

- `origin` aponta para `https://github.com/SilveiraGomes/kilsystem-business.git`.
- Após `git fetch origin`, `origin/feat/sm-1a-commerce-core` e a branch local de autoria apontavam exactamente para `e5e5b55c6dd3734d0c02b8090b73d72478340f4c`.
- `origin/main` apontava exactamente para `5f9b391b2b4fac65b1bf6a4f23592429530777f3`; este é também o `merge-base` do commit revisto com a base indicada.
- O intervalo contém apenas `a9c77c0` (M1) e `e5e5b55` (M2).
- A branch da revisão foi criada directamente em `e5e5b55`, sem checkout, commit ou alteração na branch de autoria.
- O diff altera `packages/commerce/`, cinco ficheiros de teste e dois suportes `commerce`, o importador do pacote no lockfile e documentação. Não altera `retail-supermarket`, `fiscal`, `database`, migrações, serviços, APIs ou desktop.
- O lockfile acrescenta apenas o importador `packages/commerce`, `@kil-business/shared-types: workspace:*` e o TypeScript já catalogado; nenhuma dependência externa nova.

## 3. Achados

| ID | Gravidade | Estado | Achado |
| --- | --- | --- | --- |
| RV-SM1AM-01 | **Baixo** | Aberto | `createAritDemo1Policy` fixa correctamente a referência e a função da porta para o cálculo, mas expõe em `policy.taxBreakdown` o objecto mutável fornecido pelo chamador. A propriedade pública pode divergir da versão usada pelo cálculo. |

Não há achados altos ou médios.

### 3.1 RV-SM1AM-01 — porta injectada retida na propriedade pública

Em `packages/commerce/src/demonstration.ts`, `readTaxBreakdownPort` lê uma vez a referência e a função, copia e congela a referência usada em `DocumentPolicyContext`, mas `createAritDemo1Policy` atribui `taxBreakdown` — a propriedade pública de `CommercialArithmeticPolicy` — à porta original.

Prova independente sobre o JavaScript compilado:

1. foi injectada uma porta mutável com referência `TAX-DEMO-A` v1;
2. a criação leu `reference` e `splitIncludedTax` exactamente uma vez;
3. a referência original foi alterada para v2 e a função pública foi substituída;
4. o cálculo continuou a usar a função capturada e produziu resultados com v1, como deve;
5. `policy.taxBreakdown.reference.version` passou, porém, a mostrar v2 e `policy.taxBreakdown === portaDoChamador` foi verdadeiro;
6. uma linha fixada em v2 foi correctamente recusada com `policy-mismatch`.

Impacto: não foi demonstrada alteração monetária silenciosa, perda de conservação ou violação de tenant. O risco é de incoerência da API e de uma futura composição fixar uma linha a partir da propriedade pública mutada, recebendo depois `policy-mismatch`. O teste DM-01 cobre a porta por omissão, congelada, mas não esta alteração posterior numa porta injectada.

Condição: devolver na política uma fachada própria coerente com a referência/função capturadas, ou obter decisão expressa que torne a retenção da porta parte do contrato e acrescentar um teste que fixe o comportamento. A correcção pertence ao autor, não a esta revisão.

### 3.2 Observações informativas

- A mutação isolada que remove `new.target` sobreviveu, como equivalência esperada enquanto o símbolo de criação permanecer secreto. Não é falha.
- O teste arquitectural CM-A05 proíbe consumidores de `commerce` **neste incremento**. A futura SM-1b terá de substituir deliberadamente essa asserção, porque a direcção aprovada é `retail-supermarket -> commerce`; isto não é defeito da SM-1a.
- A suite versionada não combina explicitamente «identificador inválido numa linha posterior» com «referência de política inválida numa linha anterior», nem altera a versão de uma porta depois da criação. A prova independente confirmou a primeira precedência e revelou RV-SM1AM-01 na segunda situação.

## 4. Parecer sobre M1 — tipos exactos e aritmética

**M1: conforme, sem condição adicional.**

### 4.1 Precisão, escalas, limites e overflow

- `Money` usa cêntimos; `UnitPrice`, `DiscountPercentage` e `TaxRate` usam escala 4; quantidades derivam a escala da unidade.
- Todo valor monetário, de quantidade, percentagem e taxa usa `bigint`; `number` fica limitado a `originalPosition` e `PolicyReference.version`.
- `INT64_MAX` é aplicado antes da materialização pública. Intermédios permanecem `bigint`; resultados e somas fora do limite dão `arithmetic-overflow`, sem *wrap*, saturação ou binary64.
- A gramática aceita só `string` primitiva ASCII, limita 64 caracteres, valida forma, escala, 19 algarismos/`INT64_MAX` e só depois o limite funcional.
- DTO usam texto canónico e lêem cada campo previsto uma vez; não convertem implicitamente nem lêem campos extra.
- Zero é recusado apenas nas quantidades. Preço, dinheiro e taxa zero são aceites, conforme a escolha 6.

### 4.2 Tipos opacos e JavaScript compilado

As sete classes exactas (`Money`, `UnitPrice`, `CommercialQuantity`, `InputQuantity`, `DiscountPercentage`, `TaxRate`, `ProductUnitSpec`) usam:

- construtor privado no TypeScript;
- símbolo `Symbol()` privado do módulo;
- validação do símbolo e `new.target`;
- fábrica que constrói a classe original;
- campos privados e marca privada do módulo;
- instância, classe e protótipo congelados.

Prova independente no `dist`: **45 verificações, zero falhas**, cobrindo construção directa com símbolo forjado, subclasses, `Reflect.construct`, fábrica herdada, classe/protótipo congelados, reatribuição de fábrica, adulteração de protótipo, `Object.create` e `structuredClone` recusados pelas operações.

### 4.3 Unidades e `755 G`

`G` não pertence a `CommercialUnit`; `toCommercialQuantity` exige um `ProductUnitSpec` que declare a entrada e preserva `755n` ao produzir `CommercialQuantity('KG')`, cujo texto é `0.755`. Não existe operação pública que multiplique `UnitPrice` por `InputQuantity`.

O vector independente e a suite confirmam:

```text
755 G -> 0,755 KG
0,755 KG × 1 299,9900 Kz/KG = 981,4924500 Kz -> 981,49 Kz
```

A tentativa de colocar `InputQuantity('G')` directamente na linha dá `invalid-instance`; não produz 981 492,45 Kz.

### 4.4 Aritmética pura

- `roundHalfUp` implementa quociente/resto em inteiros e distingue empate de *half-even*.
- `allocateLargestRemainder` ordena restos inteiros, não quotas truncadas; desempata pela menor `originalPosition`, preserva ordem de entrada e conserva exactamente o montante.
- SM1DR2EM-02 está implementado: a validação percorre todas as partes por regra e, dentro da regra, respeita a ordem de entrada.
- `accumulatedFinalReturn` devolve apenas o montante final, valida o acumulado anterior e conserva o total ao esgotar a quantidade. Não expõe base ou imposto.

## 5. Parecer sobre M2 — documento demonstrativo

**M2: conforme, condicionado apenas por RV-SM1AM-01.**

### 5.1 Ordem e V-16

O código executa, pela ordem ratificada:

1. preço efectivo e bruto;
2. promoção;
3. desconto da linha;
4. desconto documental por maior resto;
5. decomposição demonstrativa de cada valor final;
6. totais e resumo pela soma das linhas.

O rateio documental precede sempre a decomposição. Um oráculo independente, escrito apenas com `BigInt`, reproduziu F-17/V-16:

| Campo | Linha 1 | Linha 2 | Total |
| --- | ---: | ---: | ---: |
| Antes do desconto documental | 665,00 | 801,36 | 1 466,36 |
| Desconto documental | 22,68 | 27,32 | 50,00 |
| Final | 642,32 | 774,04 | **1 416,36** |
| Imposto demonstrativo | 78,89 | 95,06 | **173,95** |
| Base demonstrativa | 563,43 | 678,98 | **1 242,41** |

A ordem proibida, decompondo antes do desconto, dá 180,09 Kz de imposto e é distinguida por V-16.

### 5.2 Conservação, instantâneos e tenant

- Cada linha fecha `baseAmount + taxAmount = finalAmount`; documento e resumo são somas, sem novo arredondamento.
- A entrada é copiada campo a campo, uma vez, antes de validar; o cálculo usa só a cópia. O resultado e as cópias são congelados em profundidade; valores opacos imutáveis podem ser partilhados.
- Alterações posteriores aos objectos do chamador não mudam o resultado e o chamador não é congelado.
- `tenantId` do documento, linha e preço é revalidado por `parseTenantId`, normalizado e comparado. Casos positivos e negativos passam; identificadores não aparecem nas mensagens.
- SM1DR2EM-01 passa: ausente/`undefined` dá `invalid-instance`; `null` presente segue a validação e dá `invalid-reference`.

### 5.3 Políticas demonstrativas e portas

- `ARIT-DEMO-1` v1 e `TAX-DEMO-A` v1 têm `classification: 'DEMONSTRATION'` e as constantes por omissão são congeladas.
- O tipo de taxa do recorte só aceita a classificação demonstrativa. Não há taxa legal, código fiscal, vigência, isenção, AGT ou alteração a `packages/fiscal`.
- A porta é injectável; referência e função são lidas uma vez; saídas sem dois `Money`, moeda divergente ou sem fecho dão `tax-breakdown-inconsistent`.
- Excepções lançadas pela porta, incluindo `TenantContextError`, propagam-se sem tradução.
- A referência usada pelo cálculo fica imutável perante alteração posterior da versão. A propriedade pública retida é a ressalva RV-SM1AM-01.

## 6. Sete escolhas de implementação da SM-1a §6.3

| # | Escolha | Parecer | Evidência |
| --- | --- | --- | --- |
| 1 | Fábricas `bigint`/`parse` | **Conforme** | Tipo do valor antes de moeda/unidade; moeda antes de unidade; só depois sinal, limite e zero. `fromDto` preserva a ordem própria da SM-1-D §4.2. Prova combinada independente confirmou `invalid-instance`, depois `currency-mismatch`/`unit-not-allowed`. |
| 2 | `accumulatedFinalReturn` | **Conforme** | Instâncias e tipo de `K`; unidade; intervalo de `K`; excesso de quantidade; coerência de `R`. Provas com falhas simultâneas confirmaram a precedência. |
| 3 | Etapa 0 | **Conforme** | Documento antes das linhas; passo 1 antes de `empty-document`; todos os identificadores antes das políticas; `mixed-policy-version` antes de `policy-mismatch`; todas as posições inválidas antes de duplicadas. Prova independente obteve os campos exactos esperados. |
| 4 | Referência, `priceVersion`, classificação | **Conforme** | Referência presente mas inválida dá `invalid-reference`; `priceVersion` não textual/vazia dá `price-version-missing`; classificação diferente dá `policy-mismatch`. Nenhuma razão nova. |
| 5 | `roundHalfUp` público | **Conforme** | Operando não `bigint` dá `invalid-instance`; numerador negativo e denominador não positivo dão `out-of-range`, com numerador verificado primeiro. |
| 6 | Preço e taxa zero | **Conforme** | Tipos e documento aceitam zero; prova independente produziu total, base e imposto zero sem erro. Quantidade zero continua proibida. |
| 7 | Porta injectada | **Conforme no cálculo, com RV-SM1AM-01 na exposição pública** | Referência/função lidas uma vez; função substituída depois não é chamada; excepção propaga-se; mudança de versão não altera o contexto. A propriedade `policy.taxBreakdown` retém a porta original. |

Não foi encontrada contradição entre estas escolhas e as 27 razões fechadas. As condições inalcançáveis continuam limitadas à moeda de valores exactos noutra divisa, enquanto `AOA` for a única `CurrencyCode`, exclusão já justificada na SM-1-D. Não se propõe razão de erro nova.

## 7. Testes, propriedades e mutações independentes

### 7.1 Execuções dirigidas

| Prova | Resultado |
| --- | --- |
| Instalação | `pnpm.cmd install --frozen-lockfile --offline`: saída 0; 398 pacotes reutilizados, zero downloads |
| Suite `commerce` | **5 ficheiros, 94/94 testes aprovados** |
| Matriz de erros | 27 razões presentes e alcançadas por vector negativo; sem razão extra |
| Oráculo `BigInt` independente | 12 verificações; V-02, V-04, V-12, V-15, V-16 e empate *half-up* sem divergência |
| V-15 | 12 281 divergências do imposto recalculado; 49 124 combinações proibidas, iguais ao contrato |
| JavaScript compilado | 45 verificações sobre sete classes; zero falhas |
| Precedências/porta | 13 verificações iniciais e 3 combinações dirigidas; cálculos e ordem conformes; RV-SM1AM-01 reproduzido |

As propriedades versionadas exercitam conservação de rateios, invariância a permutação mantendo posições, devolução acumulada, fecho base/imposto/final, somas do documento e do resumo, DTO exacto e mutabilidade do chamador. As sementes são determinísticas. Não foi observado uso monetário de binary64.

### 7.2 Mutações

Um *runner* independente temporário aplicou 16 mutações análogas às declaradas, uma ocorrência por vez, sobre os mesmos cinco ficheiros de teste. Depois de cada execução, repôs os bytes originais em `finally` e confirmou SHA-256.

| Grupo | Resultado |
| --- | --- |
| M01–M05 | 5/5 detectadas |
| M06 — remoção isolada de `new.target` | sobreviveu; **equivalente esperado**, não é falha |
| M07–M16 | 10/10 detectadas |
| Total não equivalente | **15/15 detectadas** |
| Reposição | 16/16 SHA-256 iguais aos originais; `git diff -- packages/commerce` vazio |

As mutações cobriram *half-up*/*half-even*, fracção/quota truncada, ordem desconto/imposto, `bigint`/`number`, símbolo de criação, total por soma/recalculo, tipo antes da gramática, congelamento, SM1DR2EM-02, SM1DR2EM-01, tenant, versão de preço, segunda leitura do chamador, variante A e desempate.

## 8. Conformidade com D-289 e D-290

| Decisão | Resultado |
| --- | --- |
| D-289 (1), organização/D-019 | Conforme: `commerce` depende só de `shared-types`; nenhum módulo sectorial, fiscal, persistente ou de aplicação foi acoplado. |
| D-289 (2), exactidão/D-010 | Conforme: `bigint`, escalas fixas, `INT64_MAX`, gramática e DTO textual, tipos opacos e overflow explícito. |
| D-289 (3), parte demonstrativa | Conforme: ordem, *half-up*, maior resto e devolução só do montante final. |
| D-289 (4), preço e decomposição | Conforme: instantâneo, variante A demonstrativa, fecho exacto e resumo por soma. |
| D-289 (5), unidades | Conforme: `UN/KG/L`, `G` só na entrada, `G -> KG` exacto e preço ligado à unidade. |
| D-289 (6), pendências | Conforme: SM1DR2EM-01/02 cobertos; SM1-PEND-01 preservada sem regra inventada. |
| D-290 (1)–(3) | Conforme, com a ressalva baixa RV-SM1AM-01 sobre a fachada pública da porta injectada. |
| D-290 (4), fronteira rígida | Conforme: nenhuma implementação proibida no diff. |
| D-290 (5)–(6), qualidade/governação | Testes, propriedades, mutações, arquitectura e runtime verificados; publicação desta revisão sem merge. SM-1b continua sem autorização. |

## 9. Validação obrigatória e PD-65

Runtime válido em todas as execuções Node/pnpm desta revisão: Node `v24.22.3`, activado apenas no processo a partir de `%LOCALAPPDATA%/KIL-Tools/node/node-v24.22.3-win-x64`; pnpm `9.15.9`; TypeScript `5.9.3`. Uma consulta inicial confirmou que o `node` global era v20.16.0; não foi usado em nenhuma validação e não foi alterado.

`pnpm.cmd check` foi executado uma vez na árvore documental final e teve **saída 0**:

- lint e typecheck aprovados;
- 43 ficheiros de teste aprovados;
- 2 271 testes aprovados + 2 falhas esperadas = 2 273;
- 14 projectos com build concluído (`Done`), incluindo `commerce`;
- zero timeout ou falha de asserção.

PD-65: 39 eventos `[kil-test-cleanup]`, dos quais 33 `retry` e 6 `gave-up`, em nove caminhos lógicos. Depois do processo terminar, os nove caminhos foram consultados por nome literal e estavam ausentes. Não foi repetido o gate, aumentado timeout ou apagado qualquer caminho.

`git diff --check 5f9b391..e5e5b55` teve saída 0 antes da redacção. Depois de incluir estes dois ficheiros documentais, `git diff --check` e `git diff --cached --check` tiveram também saída 0.

Recursos temporários próprios:

- `C:/Users/silve/AppData/Local/Temp/codex-sm-1a-m-20261213`: registos de instalação, testes, build, mutações, oráculo e provas dirigidas;
- `C:/KIL-WT/sm-1a-independent/node_modules` e `dist` ignorados pelo Git, criados pela instalação/build desta worktree;
- `review-mutate.mjs`: criado apenas na worktree de revisão e removido depois de confirmar reposição dos ficheiros; ausência confirmada.

Nada de outra sessão foi eliminado.

## 10. Condições para integrar o PR #86

1. Tratar RV-SM1AM-01 numa correcção dirigida da branch de autoria, ou obter aceitação expressa do responsável com contrato e teste que fixem a retenção mutável.
2. Se houver alteração de código, repetir pelo menos a prova de mudança de versão da porta, os 94 testes `commerce`, as mutações afectadas, `git diff --check` e `pnpm.cmd check`, seguida de revisão incremental independente.
3. Manter o PR em Draft e não fazer merge até ao GO expresso do responsável sobre esta revisão e sobre o tratamento do achado.
4. Preservar fora do PR a SM-1b, persistência, SQLite, migrações, serviços, APIs, dispositivos, desktop, `packages/fiscal`, regras AGT, SM-3, SM-4 e SM-F.
5. Confirmar no checkpoint final da implementação que a branch publicada corresponde ao SHA aprovado e que a árvore está limpa.

Cumpridas estas condições, não foi identificado outro impedimento técnico à integração da SM-1a.

## 11. Descrição preparada para o pedido de revisão

```text
docs: registar revisão independente da SM-1a (M1 + M2)

Audita o PR #86 no commit e5e5b55, base main 5f9b391:
- confirma tipos exactos bigint, unidades, aritmética e documento por etapas;
- reproduz V-16 com imposto demonstrativo 173,95 Kz;
- aprova 94/94 testes e 15/15 mutações não equivalentes;
- confirma a equivalência esperada da remoção isolada de new.target;
- verifica D-289/D-290, SM1DR2EM-01/02 e a fronteira arquitectural;
- regista RV-SM1AM-01 (Baixo): porta injectada original exposta em
  policy.taxBreakdown pode divergir da referência congelada do cálculo.

Veredicto: GO condicionado. Sem merge automático e sem SM-1b.
```
