# SM-1-D-M — Revisão independente das decisões técnicas do Núcleo Comercial

- Estado: **revisão concluída — veredicto GO condicionado** (ver §1). Documento de revisão; **não altera** a proposta SM-1-D, não regista decisões em `docs/decisions.md` e não autoriza implementação, migração nem serviço operacional. As cinco DP revistas (DP-SM0-02, 05, 06 (parte demonstrativa), 08 (parte demonstrativa) e 09) **não ficam aprovadas por esta revisão**: a ratificação cabe ao responsável do projecto.
- Objecto revisto: [SM-1-D](SM-1-D.md), mais as alterações a `docs/tasks/SM-0.md` (uma frase) e `docs/project-status.md` do mesmo commit, lidas contra [SM-0](SM-0.md) §11, [SM-0-decisions](SM-0-decisions.md), [SM-0-flows](SM-0-flows.md) (F-17), [SM-0-dependencies](SM-0-dependencies.md) e as decisões D-010, D-018 e D-019.
- Escala de gravidade (a do repositório): **Bloqueante** (impede a ratificação ou o passo seguinte), **Alto**, **Médio**, **Baixo**, **Informativo**.
- Regra de leitura: **(verificado)** = lido no repositório ou executado nesta revisão; **(não verificado)** = não confirmado, com o motivo.

## Metadados

| Campo | Valor |
| --- | --- |
| Branch revista | `docs/sm-1-domain-decisions` (PR #82, Draft, sem merge); autor: Codex |
| Checkpoint revisto | `623c286cecb56f2080de1f071b3989dd637412e7`; igual ao remoto (confirmado pelo responsável antes da revisão; a worktree está nesse `HEAD`) |
| Base | `origin/main` = `b268b4de3e880cc1686e9c27d12852fff2ab229f`; o diff face à base tem 3 ficheiros (`SM-1-D.md` novo, `SM-0.md` 1 linha, `project-status.md` 6 linhas) |
| Worktree da revisão | `C:/KIL-WT/sm-1-d-m`, branch `docs/sm-1-d-review` |
| Data | 2026-12-12 |
| Revisor | sessão independente (Claude Code), distinta da sessão autora |
| Ambiente | Node.js `v24.22.3` (`.node-version`), pnpm 9.15.9, Windows |
| Artefactos | só este ficheiro; nenhum outro ficheiro versionado foi alterado; sem commit, *push* nem merge |

## 1. Veredicto geral

**GO condicionado** à ratificação das cinco DP, **desde que** as correcções obrigatórias da §5 (C-01 a C-05) sejam feitas no texto antes da ratificação. Não há achados Bloqueantes. **3 Altos, 4 Médios, 7 Baixos, 2 Informativos.** Nenhuma das cinco decisões, tal como recomendadas, está errada na direcção; os defeitos estão nos **contratos de §4** (que ainda são propostas de assinatura), não nas escolhas.

| Âmbito | Parecer | Condição |
| --- | --- | --- |
| Ratificar a DP-SM0-05 (representação monetária) | **GO** | C-04 (gramática e instâncias opacas), de redacção |
| Ratificar a DP-SM0-08 (preços e IVA, parte demonstrativa) | **GO** | Nenhuma obrigatória; ver SM1DM-11 |
| Ratificar a DP-SM0-02 (pacotes) | **GO com alteração** | C-03: relacionar com a D-019 e fixar onde vive a concretização de `ARIT-DEMO-1` |
| Ratificar a DP-SM0-09 (unidades) | **GO com alteração** | C-02: contrato de unidade/preço e conversão |
| Ratificar a DP-SM0-06 demonstrativa (`ARIT-DEMO-1`) | **GO condicionado** | C-01 (contrato de documento) e C-05 (devolução: base + imposto = total) |
| Implementar a SM-1 | **NO-GO** | Sem ratificação expressa e mandato próprio (§6) |
| Migração, persistência, serviço operacional | **NO-GO** | Fora do âmbito da SM-1-D e sem autorização |

**Razão principal.** A aritmética proposta é correcta e reproduzível: os 19 vectores V-01 a V-19, os vectores de limites N-01 a N-04 e o vector MR-01 foram **recalculados de raiz com `BigInt` e coincidem todos** com o documento (§4); as propriedades da repartição (200 000 casos aleatórios) não falharam. O que não está pronto são as assinaturas: (a) o contrato de linha/política não consegue exprimir as oito operações nem o documento (SM1DM-01); (b) a devolução por componente independente reproduz, nos componentes, a combinação «base + imposto ≠ total» que a SM-0 §11.2 proíbe (SM1DM-02); (c) os tipos admitem `G` como unidade comercial e preço sem unidade, o que dá um erro de 1 000× (SM1DM-03).

## 2. Achados

| ID | Gravidade | Resumo | Localização em `SM-1-D.md` |
| --- | --- | --- | --- |
| SM1DM-01 | **Alto** | O contrato de linha/política não exprime promoção, desconto de linha nem desconto de documento e não existe tipo nem operação de documento: as oito operações, V-16, P-02 e os resumos não têm sede | §4.2 (l. 177-196), §4.3 (l. 231-237), §9.2 P-02 (l. 414), §7.1 (l. 308-315) |
| SM1DM-02 | **Alto** | Devolução calculada por componente (final, base, imposto) dá `base + imposto ≠ total` na própria devolução (350,00 → 307,02 + 42,99 = 350,01) | §7.4 (l. 342-350), §9.1 V-12 (l. 390), §10 (l. 438), §4.3 (l. 223-237) |
| SM1DM-03 | **Alto** | Tipos permitem instâncias inválidas e confusão de unidades: `G` como unidade comercial com preço por `KG` factura 1 000× (981 492,45 em vez de 981,49); `UnitPrice` sem unidade; `Quantity.scale` redundante com `unit`; não há tipo de produto nem função de conversão para U-01 a U-03 | §4.1 (l. 99-125), §4.2 (l. 166-185), §3.5 (l. 77-88), §9.2 (l. 409-411) |
| SM1DM-04 | Médio | A D-019 («contratos de domínio … em `shared-types`») não é citada; a DP-SM0-02 põe contratos de domínio fora de `shared-types` sem dizer que delimita a D-019 | §3.1 (l. 28-43), §2 (l. 23) |
| SM1DM-05 | Médio | `ARIT-DEMO-1` (regras genéricas: *half-up*, maior resto, devolução) vai para `retail-supermarket`; o contrato `CommercialArithmeticPolicy` obriga as primitivas a passar pela política; `commerce` não é testável sozinho e Farmácia/Combustíveis/Restauração dependeriam de `retail-supermarket` ou duplicariam | §3.1 (l. 41), §4.3 (l. 231-240), §5 (l. 259-275) |
| SM1DM-06 | Médio | Sem razão `tenant-mismatch`: um documento ou rateio com linhas de tenants diferentes não tem erro definido (AGENTS.md, isolamento multiempresa) | §4.2 (l. 177-199), §4.4 (l. 244-251) |
| SM1DM-07 | Médio | `originalPosition` é `number` sem validação (duplicada, negativa, não inteira, `NaN`); o desempate fica indefinido; a ordem do resultado de `allocate` não está fixada | §4.3 (l. 214-217), §7.3 (l. 337) |
| SM1DM-08 | Baixo | Gramática do *parser* só descrita por exclusões: `0.0`, `5.`, `.5`, `-0` e o código de erro das cadeias longas ficam ambíguos | §4.1 (l. 141-147), §6.2 (l. 299), §9.2 N-03 (l. 407) |
| SM1DM-09 | Baixo | Persistência futura: `safeIntegers` ligado à ligação inteira (`defaultSafeIntegers`) muda todas as leituras do pacote `database`; `SUM` em SQLite falha por *overflow*; convém fixar já o modo por *statement* | §6.2 (l. 302), §9.2 N-04 (l. 408) |
| SM1DM-10 | Baixo | A correcção «maior parte truncada» ficou por fazer em `SM-0-flows.md:225` (F-17 passo 4); e a §2 exagera ao dizer que o texto antigo contradiz V-03 a V-07 e V-11 (só V-04 e F-17/V-16 discriminam) | §2 (l. 26), §7.3 (l. 340), §13.1 (l. 483) |
| SM1DM-11 | Baixo | Variante A produz base 0,00 e imposto 0,01 para um total de 0,01; nenhum vector nem regra declara se é aceitável | §8 (l. 354-361), §9.1 V-15 |
| SM1DM-12 | Baixo | A DP-SM0-09 original recomendava conversões de embalagem por factor inteiro; a SM-1-D exclui-as sem registar a divergência; «miligramas de kg» é erro de redacção (755 g = 0,755 kg) | §3.5 (l. 88), SM-0-decisions.md:109 |
| SM1DM-13 | Baixo | Casos limite: `allocate(0, [0, 0])` dá `zero-total-weight` (documento todo a zero e desconto 0); a referência da política de decomposição não fica fixada no resultado da linha, mas é exigida na chave do resumo; `DemonstrationTaxInput` literal impede reutilizar a mesma entrada com política fiscal | §4.2-4.4, §7.3, §8 (l. 363) |
| SM1DM-14 | Baixo | As restrições de dependências da §5 não têm verificação mecânica prevista; `packages/fiscal` não tem condição `source`; o critério 2 («fiscal só contém a fronteira») convida a tocar em `fiscal` sem necessidade | §5 (l. 268-275), §11 (l. 448) |
| SM1DM-15 | Informativo | P-01 («alterar preço ou política depois de criar a linha») é trivial em domínio puro, a menos que os valores sejam congelados em tempo de execução (`readonly` é só TypeScript) | §9.2 (l. 413) |
| SM1DM-16 | Informativo | `conversion-not-exact` nunca ocorre no recorte (`G → KG` é a identidade sobre o inteiro bruto); limites `INT64` aceitam quantidades absurdas por desenho (já assumido no texto) | §4.4 (l. 248), §6.1 (l. 281) |

### Detalhe dos achados Altos e Médios

**SM1DM-01 (Alto) — contrato sem documento.** `CommercialLineInput` (l. 177-185) não tem promoção (percentual ou preço), desconto de linha, nem desconto de documento; `CommercialLineResult` (l. 187-196) devolve `promotionDiscount`, `lineDiscount` e `documentDiscount`. O desconto de documento só se conhece depois do passo 3 de **todas** as linhas e do rateio do passo 4 (l. 311); mas `calculateLine(input)` calcula uma linha isolada. Resultado: com estas assinaturas, nem F-17/V-16 (ordem promoção → desconto de linha → desconto de documento → imposto) nem P-02 (`mixed-policy-version` «no mesmo documento») nem o «resumo por taxa» (l. 363-369) têm função, tipo ou sede definida; o critério de aceitação 6 (V-16) não é implementável sem inventar o contrato. **Correcção (C-01):** acrescentar à §4 um tipo de documento demonstrativo e uma operação de documento (por exemplo, `calculateDocument(lines, documentDiscount)`) que chame, por ordem, o cálculo por linha até ao passo 3, `allocate` e a extracção por linha; fixar onde se verificam `mixed-policy-version` e (SM1DM-06) o tenant; acrescentar ao `CommercialLineInput` os campos de promoção e desconto de linha, ou declarar que são argumentos da operação de documento.

**SM1DM-02 (Alto) — devolução.** A fórmula do acumulado (§7.4) conserva cada componente, mas os três componentes arredondam independentemente. Verificado com aritmética inteira (taxa 14 %, variante A):

| Caso | Final | Base | Imposto | Base + imposto |
| --- | --- | --- | --- | --- |
| 2 águas de 350,00 (linha 700,00; imposto 85,97; base 614,03); devolver 1 | 350,00 | 307,02 | 42,99 | **350,01** |
| Linha 100,00, devolver 1 de 2 | 50,00 | 43,86 | 6,15 | **50,01** |

Varrimento: com totais de linha 0,01 a 30,00 e quantidades originais 2 a 6, devolvidas unidade a unidade, **18 896 de 60 000** devoluções têm `base + imposto ≠ final`; com totais de 100,00 a 2 000,00, as divergências são 93 336 (n = 2), 126 669 (n = 3) e 260 006 (n = 4) devoluções. A SM-0 §11.2 declara «esta combinação fica **proibida** em qualquer variante». A §10 (l. 438) reconhece o risco e adia-o para a SM-3, mas o contrato da SM-1 (`calculateAccumulatedReturn` devolve **um** `Money` por componente) e a propriedade da §9.3 (só somas por componente) fixam já a forma que o produz, e o critério 6 manda aprovar V-12 «para total, base e imposto». Alternativas medidas: (i) derivar a base por subtracção (final e imposto pelo acumulado; base = final − imposto) fecha sempre, conserva o total da base (soma = base original) e dá base negativa em 8 de 540 000 casos (totais 0,01 a 200,00, n = 2 a 7; primeiro: total 0,02, n = 3, 2.ª devolução), todos em totais minúsculos, que exigem uma guarda explícita; (ii) aplicar a variante A a cada final devolvido deixa a soma dos impostos diferente do imposto original em 55 825 de 80 000 casos (n = 2 a 5), por isso **não** serve. **Correcção (C-05):** ou restringir a SM-1 à primitiva do montante final e remeter a devolução em triplo para a SM-3 com decisão do responsável, ou definir já a operação de devolução de linha em triplo com a regra (i), a guarda de base negativa e a propriedade `base + imposto = final` em cada devolução, além do fecho do acumulado.

**SM1DM-03 (Alto) — unidades e instâncias inválidas.** (a) `Quantity.unit` inclui `G` (l. 109, 111-115) e `CommercialLineInput.quantity` é `Quantity`: nada impede `755 G` numa linha. `UnitPrice` (l. 104-107, 166-170) não declara a unidade a que se refere. Com `UnitPrice` 1 299,9900 (por `KG`) e `Quantity{G, 755, escala 0}` o produto exacto é 9 814 924 500 e, arredondado ao cêntimo, **981 492,45** em vez de **981,49**: erro de 1 000×. O texto diz que `G` «não é unidade comercial» (l. 88), mas o tipo não o impõe. (b) `Quantity` carrega `unit` e `scale: 0 | 3` independentes: `{unit: 'UN', scale: 3}` e `{unit: 'KG', scale: 0}` (755 kg em vez de 0,755 kg) são representáveis. (c) Todas as estruturas são `interface` com campos públicos `readonly`: um objecto literal contorna `parseMoney`/`parseQuantity` (`minorUnits` negativo ou acima de `INT64_MAX`), contrariando «o limite `int64` é verificado ao criar cada `Money`…» (l. 300). (d) U-01 a U-03 exigem «produto declara `commercialUnit` e `inputUnit`», mas §4 não define o tipo de produto nem a função de conversão. **Correcção (C-02, C-04):** (1) separar `CommercialUnit = 'UN' | 'KG' | 'L'` de `InputUnit = CommercialUnit | 'G'`, e `CommercialLineInput.quantity` só com unidade comercial; (2) fazer a escala decorrer da unidade (campo `scale` derivado ou removido) e levar a unidade comercial ao `UnitPrice`/`PriceSnapshot`, com `unit-not-allowed` quando a linha e o preço divergem; (3) declarar os tipos como opacos (marca de tipo ou classe com construtor privado) com fábrica única que valida, e dizer que o resultado de `calculate*` só é construído por elas; (4) acrescentar `ProductUnitSpec { commercialUnit; inputUnit? }` e `toCommercialQuantity(input, spec)`.

**SM1DM-04 (Médio) — D-019.** A D-019 diz que «contratos de domínio e interfaces de repositório multiempresa» ficam em `packages/shared-types`. A SM-1-D (§3.1, §5) põe os tipos comerciais em `commerce` e diz que `shared-types` «não recebe tipos comerciais», sem citar a D-019. Leitura razoável: a D-019 delimita contratos de identidade/tenant/repositório e não os de aritmética comercial; mas isso é uma interpretação. **Correcção (C-03):** a entrada de ratificação da DP-SM0-02 deve dizer expressamente que não substitui a D-019 e que `commerce` só define contratos comerciais puros, ficando as interfaces de repositório comerciais (futuras, SM-4) por decidir em `shared-types` ou `commerce`. Sem reescrever a D-019.

**SM1DM-05 (Médio) — onde vive `ARIT-DEMO-1`.** A §3.1 (l. 41) e a §4.3 (l. 240) põem a concretização em `retail-supermarket`; mas *half-up*, maior resto, variante A e devolução pelo acumulado são genéricos, não de supermercado (só a fusão de linhas e o peso variável o são). O contrato obriga `allocate` e `calculateAccumulatedReturn` a passar pela política. Consequências concretas: (a) os testes de `commerce` (V-02 a V-12, N-*) precisam de uma política concreta e `commerce` não pode importar `retail-supermarket` (ciclo proibido pela §5); (b) um futuro pacote de Farmácia ou Combustíveis (D-018) teria de depender de `retail-supermarket` ou duplicar a política. **Correcção (C-03):** decidir uma de duas formas e escrevê-la — (i) `commerce` exporta as primitivas puras (`roundHalfUp`, `allocateLargestRemainder`, `accumulatedReturn`) e a concretização `ARIT-DEMO-1` compõe-nas, podendo viver em `commerce` (módulo `demo`, claramente marcado) com a fusão de linhas em `retail-supermarket`; ou (ii) manter em `retail-supermarket` e testar `commerce` só com dublês. A recomendação desta revisão é (i): evita acoplar sectores entre si e não aumenta o grafo.

**SM1DM-06 (Médio) — tenant.** `CommercialLineInput.tenantId` existe (l. 178) e o texto de l. 199 explica a origem do contexto, mas a lista de erros (l. 244-251) não tem `tenant-mismatch`. Uma operação de documento ou de rateio com linhas de tenants diferentes não tem comportamento definido. **Correcção (C-01):** acrescentar `tenant-mismatch` e o teste negativo (duas linhas com `tenantId` diferentes recusadas); as primitivas puras sem tenant (`allocate`, devolução) ficam sem dados empresariais, o que deve ser dito.

**SM1DM-07 (Médio) — `originalPosition`.** O desempate depende de `originalPosition: number` (l. 215), mas não se exige unicidade, inteiro não negativo nem ordem do resultado. Duas partes com a mesma posição e restos iguais ficam desempatadas pela ordem de entrada, o que contradiz «ordenar uma lista para apresentação não muda o resultado» (l. 61). **Correcção (C-01):** exigir inteiros seguros distintos, acrescentar as razões `invalid-position` e `duplicate-position`, e fixar que o resultado de `allocate` segue a ordem de entrada.

## 3. Parecer individual por decisão

| DP | Parecer | Fundamentação | Alterações pedidas |
| --- | --- | --- | --- |
| **DP-SM0-02** Pacotes | **Ratificar com alteração** | O grafo (§5) é acíclico e coincide com o estado real: `shared-types` sem dependências; `database` → `shared-types`; `fiscal`, `accounting`, `licensing` são marcadores sem dependências; só `database` e `services/local-api` usam `workspace:*` (verificado). `commerce → shared-types`, `retail-supermarket → commerce`, `fiscal → commerce` não criam ciclo; nenhum pacote depende de aplicações. Compatível com D-018 (sectores `PHARMACY`, `SUPERMARKET`, `FUEL_STATION`, `RESTAURANT`): um futuro pacote sectorial depende só de `commerce`. Defeitos: D-019 não citada (SM1DM-04); localização de `ARIT-DEMO-1` (SM1DM-05); sem verificação mecânica das restrições (SM1DM-14) | C-03; acrescentar teste arquitectural de manifestos, segundo o precedente `tests/crypto-primitives-architecture.test.ts` |
| **DP-SM0-05** Monetário | **Ratificar** (com clarificações de redacção) | `bigint`, `Money` em cêntimos, `UnitPrice` escala 4, quantidades escala 0/3, `Percentage` escala 4: coerentes com as escalas da SM-0 e com `INTEGER` de 64 bits. Limites textuais verificados: `92233720368547758.07`, `922337203685477.5807`, `9223372036854775.807`, `9223372036854775807` (§4). Produto preço × quantidade máximos = 126 bits, exacto em `bigint`, recusado ao materializar (N-02). Não há `number` monetário nas assinaturas; `originalPosition` e `version` são `number` não monetários. Falta tornar os tipos opacos (SM1DM-03 (c)), fixar a gramática (SM1DM-08) e o modo de inteiros seguros por *statement* (SM1DM-09) | C-04 |
| **DP-SM0-06** `ARIT-DEMO-1` (demonstrativa) | **Ratificar com condições** | Ordem das oito operações coerente com SM-0 §11.1 e F-17; *half-up* correcto e distinto de *half-even* (V-19); maior resto pela fracção, com desempate pela posição, verificado em 200 000 casos (soma exacta, parcelas ≥ 0, ≤ peso quando `M ≤ Σ pesos`, peso zero → zero, invariante a permutações com posições fixas); devolução pelo acumulado fecha cada componente. Defeitos: contrato sem documento (SM1DM-01), devolução com `base + imposto ≠ total` (SM1DM-02), posição (SM1DM-07), casos limite (SM1DM-13). Compatibilidade entre políticas e versões: `PolicyReference` fixada na linha é adequada; o controlo `mixed-policy-version` não tem sede enquanto não houver tipo de documento | C-01, C-05 |
| **DP-SM0-08** Preços e IVA (demonstrativa) | **Ratificar** | Preço com IVA incluído, `PriceSnapshot` e `PolicyReference` fixados na linha, variante A e resumo por soma estão coerentes; `base + imposto = total` verificado por construção e em V-08 a V-10, V-15, V-16, V-18 (imposto `ceil(L × r / (1 000 000 + r))`, base por subtracção). A alteração de preço ou política não recalcula uma linha porque o resultado guarda a entrada (P-01; SM1DM-15 pede congelar em tempo de execução). A PI-07 fica preservada: a variante A é só da política demonstrativa, o tipo da taxa chama-se `DEMONSTRATION` e o texto repete que não é regra fiscal. Pontos de atenção: total de 0,01 dá base 0,00 (SM1DM-11) e o literal `'DEMONSTRATION'` obrigará a alterar o contrato quando houver política fiscal (SM1DM-13) | Nenhuma obrigatória |
| **DP-SM0-09** Unidades | **Ratificar com alteração** | Catálogo `UN`/`KG`/`G`/`L` e escalas 0/3 adequados; `G → KG` é exacto e é a identidade sobre o inteiro bruto (755 g = 0,755 kg); rejeição de `3.001 UN`, `755.1 G` e mais de 3 casas em `KG`/`L` coerente. Defeitos: nada no tipo impede `G` comercial nem preço sem unidade (SM1DM-03); divergência com a DP-SM0-09 original sobre embalagens, não registada (SM1DM-12) | C-02; registar a exclusão das conversões de embalagem e corrigir «miligramas de kg» |

## 4. Resultados aritméticos verificados

Oráculo próprio, escrito de raiz, `BigInt`, executado com Node `v24.22.3`: `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-m-oracles\oracle.mjs` (e `oracle2.mjs`). «SM-1» / «SM-3» é a cobertura indicada na SM-1-D §9.1. Valores em Kz com ponto decimal.

| ID | Esperado no documento | Oráculo | Coincide | Cobertura |
| --- | --- | --- | --- | --- |
| V-01 | fundida 1,00; três linhas 0,99 | 1.00 / 0.99 | sim | SM-1 (fusão sectorial) |
| V-02 | exacto 981,4924500; *half-up* 981,49 | exacto 9 814 924 500 (escala 7); 981.49; por excesso 981.50 | sim | SM-1; balança SM-2 |
| V-03 | 3,34 + 3,33 + 3,33 | 3.34 + 3.33 + 3.33 | sim | SM-1; fluxo SM-3 |
| V-04 | 1,67 + 3,34 + 5,00 | 1.67 + 3.34 + 5.00 (controlo com «maior parte truncada»: 1.66 + 3.34 + 5.01, **diverge**, como esperado) | sim | SM-1; fluxo SM-3 |
| V-05 | 0,01 + 0,00 + 0,00 | 0.01 + 0.00 + 0.00 | sim | SM-1 |
| V-06 | 33,34 + 33,33 + 33,33 | idem | sim | SM-1 primitivo; pagadores SM-3 |
| V-07 | 4 × 14,29 + 3 × 14,28 | idem | sim | SM-1 primitivo; pagadores SM-3 |
| V-08 | 128,97 / 128,95 | 128.97 / 128.95 | sim | SM-1 |
| V-09 | base 307,01 + imposto 42,99; sem fecho 350,01 | A: 307.01 + 42.99; sem fecho 307.02 + 42.99 = 350.01; B: 307.02 + 42.98 | sim | SM-1 |
| V-10 | 0,39 / 0,37 | 0.39 / 0.37 | sim | SM-1 |
| V-11 | 530,14 + 530,13 + 530,13 | idem | sim | SM-1 primitivo; pagadores SM-3 |
| V-12 | 0,33 + 0,34 + 0,33; 0,67 + 0,33; 0,01 + 0,00 + 0,01 + 0,00 + 0,01 | idem | sim (só o montante final; **ver SM1DM-02** para base e imposto) | SM-1 fórmula; estado SM-3 |
| V-13 | troco 109,60 | 109.60 | sim | **SM-3** |
| V-14 | cartão 1 000,00 recusado, em falta 990,40 | em falta 990.40; 100 000 > 99 040 | sim | **SM-3** |
| V-15 | 49 124 e 12 281 | 49 124 e 12 281 (L de 0,01 a 1 000,00, taxa 14 %) | sim | SM-1 |
| V-16 | linhas 665,00 / 801,36; desconto 22,68 + 27,32; finais 642,32 / 774,04, total 1 416,36; imposto 78,89 / 95,06 = 173,95; base 1 242,41 | idem | sim | SM-1 núcleo; autorização SM-3/6/7 |
| V-17 | 1 000 × 0,10 = 100,00; `binary64` 99,9999999999986 | 100.00; `binary64` 99.9999999999986 | sim | SM-1 |
| V-18 | 2,50 / 2,45 | 2.50 / 2.45 | sim | SM-1 |
| V-19 | *half-up* 0,13; metade para par 0,12 | HU 0.13; HE 0.12 (bruto 1 250 000, escala 7) | sim | SM-1 |
| MR-01 | 0,01 + 0,01 + 0,00 | idem | sim | SM-1 |
| N-01 | `INT64_MAX` → `92233720368547758.07`; +1 recusado | idem; `92233720368547758.08` → fora de intervalo; máximos de preço, quantidade `KG` e `UN` conferem | sim | SM-1 |
| N-02 | produto acima de `int64`, sem *wrap* | `INT64_MAX × INT64_MAX` = 85 070 591 730 234 615 847 396 907 784 232 501 249 (126 bits) > `INT64_MAX` | sim | SM-1 |
| N-03 | recusa de >19 algarismos, expoente, vírgula, `+`, zeros à esquerda, 3 casas | recusados `1e3`, `1,5`, `+1`, `-0`, `-1`, `00.5`, `01`, `1.005`, 20 algarismos, espaços, `0x10`, vazio, algarismo não ASCII; **ver SM1DM-08** para `0.0`, `5.`, `.5` | sim (com a gramática do oráculo) | SM-1 |
| N-04 | ida e volta de máximos sem `number` | DTO texto: igual; `Number(INT64_MAX)` ≠ `INT64_MAX`; `JSON.stringify` de `bigint` falha (confirma a necessidade do DTO em texto) | sim | SM-1 (DTO); SQLite futuro |

Verificação adicional de N-04 com a biblioteca real (`better-sqlite3`, base em memória, fora do repositório, `sqlite.cjs` na pasta de oráculos): escrita de `INT64_MAX` por `bigint` funciona; leitura **por omissão** devolve `number` e perde precisão (9223372036854776000); leitura com `safeIntegers(true)` por *statement* devolve `bigint` exacto; `INT64_MAX + 1n` é recusado pela biblioteca (`RangeError`); `defaultSafeIntegers(true)` passa também `COUNT(*)` a `bigint` (afecta todas as leituras da ligação, SM1DM-09); `SUM` com `INT64_MAX + 1` falha com «integer overflow».

Propriedades verificadas (200 000 ensaios aleatórios de `allocate`, 0 falhas): soma exacta; parcelas ≥ 0; peso zero recebe zero; parcela ≤ peso quando `M ≤ Σ pesos`; resultado invariante à permutação de apresentação com posições originais fixas. Nota: `allocate(500, [100, 100])` devolve 250 + 250 (a assinatura aceita `M > Σ pesos`; o erro `discount-exceeds-total` cobre-o no contexto de desconto).

## 5. Correcções necessárias

Todas são documentais, a fazer na SM-1-D (e, quando indicado, em ficheiros SM-0 já existentes) antes da ratificação.

| ID | Correcção | Achados |
| --- | --- | --- |
| C-01 | Acrescentar ao §4 o tipo e a operação de documento demonstrativo; incluir promoção e desconto de linha nas entradas; fixar onde se verificam `mixed-policy-version` e `tenant-mismatch`; acrescentar `invalid-position`, `duplicate-position`, `tenant-mismatch`; exigir posições inteiras seguras e distintas e fixar a ordem do resultado de `allocate` | SM1DM-01, 06, 07, 13 |
| C-02 | Separar unidade comercial de unidade de entrada nos tipos; levar a unidade ao preço; derivar a escala da unidade; acrescentar `ProductUnitSpec` e a função de conversão; registar a exclusão das conversões de embalagem (divergência face à DP-SM0-09 original) e corrigir «miligramas de kg» | SM1DM-03, 12 |
| C-03 | Na DP-SM0-02: declarar a relação com a D-019 (não a substitui) e decidir onde vive `ARIT-DEMO-1` (recomendado: primitivas e política demonstrativa em `commerce`; fusão e peso variável em `retail-supermarket`); retirar a alteração a `fiscal` dos critérios de aceitação 2 (a fronteira é a porta em `commerce`) e prever o teste arquitectural de manifestos | SM1DM-04, 05, 14 |
| C-04 | Tornar os tipos exactos opacos (fábrica única); fixar a gramática dos *parsers* como expressão regular explícita (`^(0\|[1-9][0-9]*)(\.[0-9]{1,escala})?$`, ASCII) e o código de erro dos casos de comprimento; fixar `safeIntegers` por *statement* para a persistência futura | SM1DM-03, 08, 09 |
| C-05 | Devolução: ou limitar a SM-1 ao montante final e remeter o triplo para a SM-3 com decisão, ou definir já a devolução de linha em triplo (final e imposto pelo acumulado; base por subtracção; guarda de base negativa) com a propriedade `base + imposto = final` por devolução; acrescentar essa propriedade à §9.3 e V-12 ao critério 6 só para o âmbito escolhido | SM1DM-02 |
| C-06 (editorial) | Corrigir «maior parte truncada» em `SM-0-flows.md:225` (F-17 passo 4) e a frase da §2 (l. 26) para «V-04 e F-17/V-16 discriminam; V-03, V-05 a V-07 e V-11 não» | SM1DM-10 |

## 6. Condições mínimas para a ratificação

1. C-01 a C-05 incorporadas no texto da SM-1-D (C-06 é editorial e pode acompanhar a ratificação).
2. A entrada de `docs/decisions.md` regista, por DP, só o que o responsável aprovar, cita a D-019 e a D-010 e repete que não ratifica PI-07, DP-SM0-07 nem a política fiscal (variantes B e C mantêm-se).
3. A entrada diz expressamente que a ratificação **não autoriza a SM-1**: a implementação exige mandato próprio, branch própria e revisão independente.
4. Decisão do responsável sobre SM1DM-02 (devolução em triplo na SM-1 ou na SM-3) e sobre SM1DM-05 (localização de `ARIT-DEMO-1`).
5. Os vectores V-13 e V-14 permanecem pendentes da SM-3; V-01 a V-12 e V-15 a V-19 só se declaram aprovados no âmbito puro da §9.1.

## 7. Recomendação de recorte da primeira implementação SM-1

Sem alterar a decisão de que a SM-1 só começa com mandato próprio, recomenda-se partir a primeira implementação em dois incrementos, cada um com a sua revisão:

- **SM-1a — `packages/commerce`, aritmética exacta:** tipos opacos e fábricas; *parsers* e serializadores; erros; `roundHalfUp` e maior resto; catálogo de unidades e conversão `G → KG`; DTO em texto. Vectores V-02 a V-07, V-11, V-17, V-19, MR-01, N-01 a N-04, U-01 a U-03; propriedades de repartição e de ida e volta; teste de compilação que recusa `number`; teste arquitectural de manifestos. Sem `fiscal`, sem `retail-supermarket`, sem dependências novas.
- **SM-1b — linha, documento e `ARIT-DEMO-1`:** `PriceSnapshot`, linha, operação de documento, variante A, resumos por soma, devolução (no âmbito decidido em C-05), P-01 e P-02, `tenant-mismatch`. Vectores V-01, V-08 a V-10, V-12, V-15, V-16, V-18; fusão de linhas em `retail-supermarket` só se a SM-1b a incluir.

Fora da SM-1: V-13 e V-14 (SM-3), persistência e adaptador SQLite (SM-4), qualquer alteração a `apps/desktop`, a `fiscal` ou a `docs/decisions.md` sem decisão.

## 8. Validação desta revisão

| Verificação | Resultado |
| --- | --- |
| Runtime | `node --version` = `v24.22.3` (igual a `.node-version`), nas execuções do oráculo, do SQLite e do `pnpm.cmd`; pnpm 9.15.9 |
| `git diff --check` (worktree) | saída 0, sem avisos |
| `pnpm.cmd install --frozen-lockfile` (worktree) | saída 0, 39 s (a worktree não tinha `node_modules`) |
| `pnpm.cmd check` (worktree) | **saída 0**: 38 ficheiros de teste aprovados; 2 177 testes aprovados e 2 *expected fail* (2 179); 13 `Done` de *build*; duração dos testes 84,36 s; execução única, sem repetição |
| Eventos PD-65 (`[kil-test-cleanup]`) | **39** eventos, contados depois de juntar as linhas partidas do registo; 6 com resultado `gave-up` em 5 caminhos lógicos; 0 *timeouts*. Os 9 caminhos `kil-business-infra-*` citados no registo foram verificados ausentes de `%TEMP%` depois da execução. Coincide com o perfil registado pela SM-1-D (39 eventos, 6 desistências) |
| Oráculos aritméticos (`oracle.mjs`, `oracle2.mjs`) | Saídas reais resumidas na §4: V-01 a V-19, MR-01, N-01 a N-04 coincidem; varrimento V-15 = 49 124 e 12 281 |
| `better-sqlite3` real (`sqlite.cjs`) | Resultados na §4 |
| Árvore de trabalho antes de escrever este ficheiro | Limpa (`git status -sb`: sem alterações) |

**Não executado / não verificado:** testes de implementação (não existe código SM-1; nada foi declarado executado); mutações (não aplicáveis a uma revisão documental); migração real (a SM-1-D não cria migração); `pnpm.cmd audit` (sem alteração a dependências); as fontes fiscais (AGT, DE 683/25), por fora do âmbito destas cinco DP; o PR #82 no GitHub (não consultado); o comportamento de aprovação de F-17 depois de C-06.

**Recursos temporários criados por esta revisão:** pasta `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-m-oracles` (`oracle.mjs`, `oracle2.mjs`, `sqlite.cjs`, `patch.py`, `check.log`); `node_modules` na worktree `C:/KIL-WT/sm-1-d-m` (ignorado pelo Git). A worktree e a branch `docs/sm-1-d-review` ficam para o responsável.

## 9. Conclusão

As cinco decisões são tecnicamente defensáveis e a aritmética proposta é exacta e reproduzível. Não se recomenda ratificar o texto actual sem as correcções C-01 a C-05, porque a lacuna do contrato de documento, a devolução em triplo e a confusão de unidades produziriam, na primeira implementação, erros que os testes propostos não detectariam. **Esta revisão não aprova nenhuma DP.** A ratificação, o mandato de implementação e qualquer migração ou serviço operacional dependem exclusivamente do responsável do projecto.
