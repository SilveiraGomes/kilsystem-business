# SM-1-D-R1-M — Revisão incremental independente da correcção SM-1-D-R1

- **Estado:** revisão documental concluída. **Veredicto: GO condicionado** (ver §1). Não regista decisões como ratificadas, não autoriza implementação e **a SM-1 permanece NO-GO** até decisão expressa do responsável.
- **Revisor:** `kil-independent-reviewer` (sessão independente do autor da SM-1-D-R1).
- **Objecto:** `docs/sm-1-domain-decisions` em `3ae8b70c2f88fe46b4198265f64f347add5a60ae` (PR #82, Draft), comparado com `623c286cecb56f2080de1f071b3989dd637412e7`. Ficheiros no diff: `docs/tasks/SM-1-D.md`, `docs/tasks/SM-1-D-R1.md` (novo), `docs/tasks/SM-0.md`, `docs/tasks/SM-0-flows.md`, `docs/tasks/SM-0-decisions.md`, `docs/project-status.md`. `docs/decisions.md` não foi alterado.
- **Revisão de origem:** SM-1-D-M, branch `docs/sm-1-d-review`, commit `56655ada1c76069d40344b031d2b7eb15eab82cf` (C-01 a C-06).
- **Branch e worktree da revisão:** `docs/sm-1-d-r1-review`, worktree `C:/KIL-WT/sm-1-d-r1-m`, partida em `3ae8b70`.
- **Data:** 2026-12-12.
- **Âmbito:** limitado a C-01 a C-06 e aos riscos que as correcções introduziram. Não repete a SM-1-D-M.

## 1. Veredicto

**GO condicionado.** As seis correcções fecham, no essencial, os achados bloqueantes e altos da SM-1-D-M, e todos os resultados numéricos confirmados mantêm-se (reproduzidos pelo revisor, §4). Não há defeito bloqueante nem alto. Há um defeito médio (SM1DR1M-01) e um baixo com efeito contratual (SM1DR1M-02) que devem ser corrigidos na documentação antes da integração do PR #82, porque a SM-1 teria de os decidir sozinha, ou mal, na implementação. Os restantes achados são baixos ou informativos e podem ser registados como pendências.

Isto não é aprovação da SM-1: as cinco DP continuam propostas e não ratificadas.

## 2. Matriz C-01 a C-06

| ID | Estado | Evidência do revisor |
| --- | --- | --- |
| C-01 Documento e descontos | **Encerrada** | `calculateDocument` (SM-1-D §4.4, §4.5) cobre os passos 1 a 6 em etapas, com validação ordenada e integral antes do cálculo (etapa 0: instâncias, referências, tenant, moeda, posições, unidades, preço), rateio na etapa 2 antes do imposto da etapa 3, resumos por soma. Reproduzido: V-16 = linhas 665,00 / 801,36; desconto de documento 22,68 + 27,32; finais 642,32 / 774,04; imposto 78,89 + 95,06 = **173,95 Kz**; base 1 242,41; com a ordem proibida o imposto seria 180,09. Ressalvas menores: SM1DR1M-03 e SM1DR1M-04 |
| C-02 Unidades | **Encerrada** | `CommercialUnit` (`UN`, `KG`, `L`) separado de `InputUnit` (com `G`); `UnitPrice.perUnit`; `UNIT_SCALE` derivado da unidade; `ProductUnitSpec`/`toCommercialQuantity` (`G → KG` mantém o inteiro bruto); `unit-mismatch` na etapa 0.6 entre quantidade, especificação, preço e preço promocional. Não encontrei caminho que multiplique `G` ou `InputQuantity` por um preço. Reproduzido: 755 G → 0,755 KG (mesmo bruto) × 1 299,9900/KG = 981,49; o erro 755 como `UN` daria 981 492,45. U-01 a U-05 implementáveis (lacunas de códigos em SM1DR1M-03) |
| C-03 Arquitectura | **Encerrada** (com ressalva SM1DR1M-05) | Os manifestos reais confirmam o ponto de partida: só existem `accounting`, `crypto-primitives`, `database`, `fiscal`, `licensing`, `shared-types` e `ui` em `packages/`; `fiscal` não tem condição `source` (`exports: { ".": "./dist/index.js" }`), tal como o texto afirma. O grafo da §5 é acíclico; `commerce` só depende de `shared-types` e funciona sem `retail-supermarket`; a política demonstrativa está em `commerce`; `fiscal` não é tocado. O precedente `tests/crypto-primitives-architecture.test.ts` usa a árvore sintáctica do TypeScript (`ts.createSourceFile`, importações estáticas, dinâmicas e `require`), logo o teste proposto é exequível |
| C-04 Tipos seguros | **Parcialmente encerrada** | Gramática, escalas e limites reproduzidos (§4.3). Opacidade em TypeScript e verificação de marca confirmadas por protótipo (§4.4), **mas a marca não impede a construção directa em JavaScript** (SM1DR1M-01) e a ordem de validação tem uma contradição para percentagens (SM1DR1M-02). Nota `safeIntegers` por *statement* coerente com `better-sqlite3` (§4.5) |
| C-05 Devolução | **Encerrada** | `calculateAccumulatedFinalReturn` devolve só um `Money`; nenhum contrato da SM-1 produz base ou imposto de devolução. Contraexemplo reproduzido (linha 700,00, 14 %, variante A: base 614,03, imposto 85,97; devolver 1 de 2 por componente = 307,02 + 42,99 = 350,01 ≠ 350,00; 18 896 de 60 000 devoluções unitárias divergem). SM-0 §11.1 (linha 334), SM-RQ-DEV-03 (linha 720), SM-0-flows CA-10.7 e SM-0-decisions DP-SM0-06/DP-SM0-18 estão coerentes entre si e com a SM-1-D §7.4; já não resta promessa de aplicar a fórmula a base e imposto. Ver SM1DR1M-09 (informativo para a SM-3) |
| C-06 Maior resto | **Encerrada** | F-17 (SM-0-flows linha 225) usa a maior parte fraccionária (0,51… contra 0,48…). V-04 e F-17/V-16 são os únicos vectores em que a leitura truncada difere: reproduzido (V-04: 1,67 + 3,34 + 5,00 contra 1,66 + 3,34 + 5,01; F-17: 22,68 + 27,32 contra 22,67 + 27,33); V-03, V-05, V-06, V-07, V-11 e MR-01 coincidem. As linhas de V-01 a V-19, MR-01, N-01 e N-02 foram comparadas uma a uma entre `623c286` e `3ae8b70`: nenhum valor esperado mudou (V-04, V-12 e V-16 receberam texto adicional; ver SM1DR1M-11) |

## 3. Achados

| ID | Gravidade | Resumo | Localização |
| --- | --- | --- | --- |
| SM1DR1M-01 | **Médio** | A verificação de marca `#campo in valor` não impede a construção directa fora das fábricas | SM-1-D §4.1, linhas 103 a 109 |
| SM1DR1M-02 | Baixo | Passos 4 e 5 da validação decimal contradizem-se para `DiscountPercentage` | SM-1-D §4.2, linhas 210 e 211; §6.1, linha 482 |
| SM1DR1M-03 | Baixo | Condições previstas sem razão de erro e razões de erro sem vector de aceitação | SM-1-D §4.1 linha 191, §4.4 linha 389, §4.6, §9.2, §11 critério 7 |
| SM1DR1M-04 | Baixo | O resultado guarda `input` por referência: P-01 não está garantido | SM-1-D §4.3 linha 287, §4.1 linha 111, §9.2 P-01 |
| SM1DR1M-05 | Baixo | A delimitação da D-019 é uma leitura, não uma decisão que a limite | SM-1-D §3.1, linha 46 |
| SM1DR1M-06 | Baixo | Desconto de documento só por valor face a SM-RQ-PRD-11 (Aprovado) sem pendência registada | SM-1-D §4.3 linha 301, §12; SM-0 linha 663 |
| SM1DR1M-07 | Baixo | DTO declarados sem `fromDto`/`toDto` correspondentes | SM-1-D §4.1 e §4.2, linhas 156 a 177 e 228 a 234 |
| SM1DR1M-08 | Baixo | V-01 e V-08 dependem da regra de fusão de `retail-supermarket`, que o critério 2 admite excluir | SM-1-D §9.1 linhas 589 e 596; §11 critérios 2 e 6 |
| SM1DR1M-09 | Informativo | A regra de reconciliação da SM-3 não é trivial: a via «acumulado por componente» dá incrementos negativos | SM-1-D §7.4, linhas 546 a 552 |
| SM1DR1M-10 | Informativo | `commerce` não valida em execução o formato do `TenantId` (tipo com marca) | SM-1-D §4.3 linha 305, §4.5 etapa 0 |
| SM1DR1M-11 | Informativo | Texto adicional em V-04, V-12 e V-16 face ao checkpoint anterior; porta de decomposição com verificação redundante | SM-1-D §9.1; §4.5 etapa 3 |

### SM1DR1M-01 — Construtor privado não protege em execução (Médio)

- **Texto:** §4.1 afirma que as classes têm «construtor privado» e que a verificação `#campo in valor` «cobre chamadas a partir de JavaScript e coerções»; I-01 promete `invalid-instance` para um literal forjado.
- **Defeito:** `private constructor` é uma restrição só do compilador. Em JavaScript, `new Money(-1n)` ou uma subclasse (`class Evil extends Money { constructor() { super(-5n) } }`) cria uma instância que **tem** o campo `#minor`, pelo que `#minor in valor` é verdadeiro e o valor inválido passa todas as operações. A marca prova a classe, não que a fábrica validou.
- **Evidência (executada, fora do repositório, TypeScript 5.9.3 da worktree, alvo ES2022):** literal forjado, `Object.create(Money.prototype)`, `structuredClone(Money)` e `InputQuantity` no lugar de `CommercialQuantity` são todos rejeitados (`invalid-instance`); os três usos erróneos em TypeScript (literal, `InputQuantity`, `new Money(-1n)`) dão erro de compilação (`@ts-expect-error` consumidos); mas `new Money(-1n)` directo devolveu `-1n` e a subclasse devolveu `-5n`, sem erro.
- **Correcção proposta (sem nova complexidade):** a classe aceita instâncias apenas se o construtor receber um símbolo de criação não exportado pelo módulo (ou verificar `new.target === Money` e um sinalizador de módulo), e o teste I-01 inclui construção directa e subclasse. Acrescentar este caso a I-01 e ao critério 3 da §11. Ou então reduzir a afirmação da §4.1 ao que a marca realmente garante.

### SM1DR1M-02 — Percentagem: `out-of-range` ou `invalid-percentage` (Baixo)

- **Texto:** o passo 4 da §4.2 manda recusar com `out-of-range` o valor bruto «acima do limite do tipo»; a §6.1 dá a `DiscountPercentage` o intervalo `0..1000000`; o passo 5 manda recusar com `invalid-percentage` a percentagem acima de `100.0000`.
- **Cenário:** `DiscountPercentage.parse('100.0001')`. Pelo passo 4 (limite do tipo 1 000 000) é `out-of-range`; pelo passo 5 é `invalid-percentage`. Uma das razões é inalcançável e dois implementadores correctos divergem. O caso não consta da tabela da §4.2 nem de §9.2.
- **Correcção proposta:** declarar que para `DiscountPercentage` o limite do passo 4 é `INT64_MAX` e o do passo 5 é 1 000 000 (ou o contrário), e acrescentar `100.0001` à tabela. Mesmo critério para `TaxRate`, cujo limite estrutural já é `INT64_MAX`.

### SM1DR1M-03 — Razões de erro e vectores desencontrados (Baixo)

Condições previstas no texto sem razão em §4.6:

- `ProductUnitSpec.create` com lista de unidades de entrada vazia ou repetida (§4.1, linha 191);
- código de unidade ou `kind` desconhecido em execução (por exemplo `'KGS'`, `{ kind: 'FOO' }`), chamadas a partir de JavaScript;
- `K < 0` classificado como `return-quantity-exceeded` (§4.4, linha 389), quando é entrada inválida e não excesso.

Razões de §4.6 sem nenhum vector em §9.2 (e portanto sem critério de aceitação, apesar do critério 7 da §11): `invalid-reference`, `empty-document`, `currency-mismatch`, `price-version-missing`, `negative-weight`, `negative-amount`, `zero-quantity`, `invalid-percentage`, `invalid-instance` ao nível do documento.

Todas as razões novas correspondem a condições concretas e testáveis (§6), excepto estas lacunas. **Correcção proposta:** atribuir razões às três condições acima (a reutilização de `invalid-instance` e `unit-not-allowed` basta) e acrescentar ao critério 7 «cada razão de §4.6 tem pelo menos um teste negativo».

### SM1DR1M-04 — `CommercialLineResult.input` e P-01 (Baixo)

`CommercialLineResult.input` guarda o `CommercialLineInput` recebido. Só os tipos exactos são opacos e congelados; `PriceSnapshot`, `Promotion`, `LineDiscount` e `DemonstrationTax` são interfaces de objectos literais, propriedade do chamador. Se o resultado guardar a referência, `resultado.input.price.priceVersion = 'x'` altera o instantâneo supostamente fixado e P-01 («impossível alterar... depois de calcular») falha; se o resultado congelar o objecto do chamador, há um efeito lateral sobre os dados dele. **Correcção proposta:** dizer que o resultado guarda cópias congeladas em profundidade (campo a campo), e fazer de P-01 um teste que tenta escrever no resultado e no original.

### SM1DR1M-05 — Delimitação da D-019 (Baixo)

A D-019 diz que «contratos de domínio e interfaces de repositório multiempresa ficam em `packages/shared-types`». Dinheiro, linha e documento comerciais são contratos de domínio; ler a D-019 como aplicável só a «contratos transversais» é uma interpretação que limita o texto. A SM-1-D não a reescreve e remete a localização dos repositórios para a SM-4, o que respeita o AGENTS.md; mas, se a DP-SM0-02 for ratificada, passa a existir de facto uma decisão que restringe a D-019. **Condição:** a entrada de ratificação deve dizer expressamente que **restringe o âmbito da D-019** para a identidade, o tenant, a autorização e as interfaces de repositório, citando-a, em vez de a «ler» (o AGENTS.md exige entrada nova que referencie a decisão afectada). A D-010 e a D-018 são respeitadas.

### SM1DR1M-06 — Desconto de documento só por valor (Baixo)

A restrição é razoável (a SM-0 não define o arredondamento do valor), não elimina funcionalidade futura (é uma extensão aditiva do tipo `DocumentDiscount`) e F-17 usa valor. Mas SM-RQ-PRD-11 (SM-0, linha 663, **Aprovado**, D1) exige descontos «de linha e globais entre 0 % e 100 %». A exclusão consta da §12, sem pendência própria nem ligação a PRD-11. **Correcção proposta:** registar uma pendência (ou DP) «desconto de documento percentual: regra de arredondamento do valor, ligada a SM-RQ-PRD-11»; a interface pode converter percentagem em valor entretanto, fora do núcleo, só depois da regra aprovada.

### SM1DR1M-07 — DTO sem correspondência (Baixo, editorial)

`InputQuantityDto` e `PercentageDto` são declarados (§4.2), mas `InputQuantity`, `DiscountPercentage` e `TaxRate` não têm `fromDto`/`toDto` na §4.1, ao contrário de `Money`, `UnitPrice` e `CommercialQuantity`. O critério «fromDto passa pela mesma gramática» não se aplica a quem não o tem. **Correcção proposta:** acrescentar as assinaturas ou retirar os DTO sem uso.

### SM1DR1M-08 — V-01 e V-08 e o recorte da SM-1 (Baixo)

A §9.1 atribui V-01 e V-08 também à «regra de fusão (`retail-supermarket`)», e o critério 6 exige V-01 a V-12 aprovados; o critério 2 admite que o mandato não inclua `retail-supermarket`. Uma SM-1a só com `commerce` não pode cumprir a parte de fusão. Os números de V-01 e V-08 (linha fundida contra três linhas) são testáveis em `commerce` com duas entradas distintas. **Recomendação:** o mandato deve separar «cálculo» (`commerce`, SM-1a) e «regra de fusão» (`retail-supermarket`, SM-1b) nos critérios 2 e 6.

### SM1DR1M-09 — Informativo para a SM-3

A SM-1-D §7.4 deixa a regra de reconciliação para a SM-3 e exige nenhum componente negativo. Uma via plausível, o acumulado do montante final e da base pela fórmula, com `imposto = incremento do final − incremento da base`, dá **incremento de imposto negativo** em 21 de 15 000 pares (L de 0,01 a 30,00; n de 2 a 6; variante A, 14 %); o incremento da base excede o do montante final nesses casos. Não afecta a SM-1; confirma que a regra da SM-3 precisa de decisão própria e vectores. Não propor solução agora.

### SM1DR1M-10 — `TenantId` em execução (Informativo)

`TenantId` é `Brand<string, 'TenantId'>` (`packages/shared-types/src/identifiers.ts`). `calculateDocument` compara strings entre linha, preço e documento; um tenant forjado e igual em todos os pontos passa. O contexto deve chegar já validado (parte do desenho); a SM-1 poderia ainda chamar `parseTenantId` (dependência já autorizada) na etapa 0.3. Opcional.

### SM1DR1M-11 — Texto adicional e redundâncias (Informativo)

- V-12 ganhou «2 + 1: 0,67 + 0,33» (correcto: halfUp(200/3) = 67); V-04 e V-16 passaram a descrever a leitura truncada e os valores de F-17. Nenhum valor esperado mudou.
- Etapa 3 exige «ambos não negativos» da porta de decomposição, o que `Money` já garante; o que a verificação acrescenta é `base + imposto = finalAmount` (D-03).

## 4. Resultados e verificações

### 4.1 Reproduzido pelo revisor (BigInt, oráculos de raiz, Node `v24.22.3`)

Oráculos fora do repositório (§7): `oracle-m.mjs`, `oracle-sweep.mjs`, `trunc.mjs`.

| Caso | Resultado reproduzido |
| --- | --- |
| V-01 | fundida 1,00; três linhas 0,99 |
| V-02 | exacto 9 814 924 500 (escala 7); 981,49 |
| V-03, V-05, V-06, V-07, V-11, MR-01 | 3,34 + 3,33 + 3,33; 0,01 + 0,00 + 0,00; 33,34 + 33,33 + 33,33; 4 × 14,29 + 3 × 14,28; 530,14 + 530,13 + 530,13; 0,01 + 0,01 + 0,00; a leitura truncada dá o mesmo |
| V-04 | 1,67 + 3,34 + 5,00; leitura truncada 1,66 + 3,34 + 5,01 |
| V-08, V-09, V-10, V-18, V-19, V-17 | 128,97 / 128,95; 307,01 + 42,99; 0,39 / 0,37; 2,50 / 2,45; 0,13; 100,00 |
| Variante A, 0,01 | base 0,00, imposto 0,01 |
| V-12 | 0,33 + 0,34 + 0,33; 0,67 + 0,33; 0,01 + 0,00 + 0,01 + 0,00 + 0,01 |
| V-15 | 49 124 e 12 281 em 100 000 preços |
| F-17 passo 4 | 22,68 + 27,32; leitura truncada 22,67 + 27,33 |
| V-16 | 665,00 / 801,36; 22,68 + 27,32; 642,32 / 774,04 (1 416,36); imposto 78,89 + 95,06 = **173,95**; base 563,43 + 678,98 = 1 242,41; imposto antes do passo 4: 180,09 |
| C-05 | linha 700,00: base 614,03 + imposto 85,97; devolver 1 de 2 por componente: 307,02 + 42,99 = 350,01 contra 350,00; **18 896 de 60 000** devoluções unitárias divergem (L 0,01 a 30,00, n 2 a 6) |
| Gramática (§4.2) | todas as linhas da tabela confirmadas com expressão regular `^(0\|[1-9][0-9]*)(\.[0-9]+)?$` e limites; `1\n` e dígito não ASCII rejeitados; 65 caracteres recusados antes de `BigInt` |

### 4.2 Apenas reportado pelo autor (não reproduzido por mim)

- A descrição do autor da validação (38 ficheiros, 2 177 testes, 39 eventos PD-65) coincide com a minha execução independente (§5), mas só esta conta como evidência do revisor.
- A inalteração de `docs/decisions.md` foi confirmada pela lista de ficheiros do diff; o estado dos PR no GitHub não foi consultado.
- A pasta de oráculos do autor (`oracle-r1.mjs`) não foi usada: escrevi os meus.

### 4.3 Protótipo de tipos (C-04), fora do repositório

`tsc` 5.9.3 da worktree, `--strict --target ES2022`. Classe com `readonly #campo` e `Object.freeze(this)`:

- literal `{ currency: 'AOA', minorUnits: -1n }` **não** atribuível a `Money` (erro TS2345, confirmado por `@ts-expect-error`); `InputQuantity` **não** atribuível a `CommercialQuantity`; `new Money(-1n)` recusado pelo compilador;
- em execução, `#campo in valor` rejeita literais, `Object.create(Money.prototype)`, clones estruturados e `InputQuantity` forjada como `CommercialQuantity`; um acessor chamado com `this` forjado lança `TypeError`;
- **não rejeita** `new Money(-1n)` nem subclasse directos em JavaScript (SM1DR1M-01).

### 4.4 `better-sqlite3` e `safeIntegers` (C-04), base em memória fora do repositório

Com a biblioteca instalada na worktree:

- sem `safeIntegers`, `9223372036854775807` lê-se como `9223372036854776000` (perda silenciosa);
- `statement.safeIntegers(true)` devolve `bigint` exacto (`9223372036854775807n`, `755n`) só nesse *statement*; outro *statement* da mesma ligação continua a devolver `number` (confirma a escolha de não usar `defaultSafeIntegers`);
- ligar `bigint` acima de `INT64_MAX` lança `RangeError`; ligar o `number` `2 ** 60` é aceite sem erro, logo a proibição de `number` acima de `MAX_SAFE_INTEGER` tem de ser feita pelo adaptador (já prevista);
- `SELECT SUM(...)` perto de `INT64_MAX` lança `SQLITE_ERROR integer overflow`, o que justifica calcular os totais no domínio.

A nota da §6.2 é coerente. Nada foi alterado em `packages/database`.

## 5. Validação executada

Todos os comandos na worktree `C:/KIL-WT/sm-1-d-r1-m`, com Node `v24.22.3` (`node --version` confirmado, igual a `.node-version`; pnpm `9.15.9`), activado só no processo.

| Verificação | Resultado |
| --- | --- |
| `git diff --check 623c286 3ae8b70` | saída 0 |
| `git diff --check` (árvore, antes de criar este relatório) | saída 0 |
| Fins de linha | `SM-1-D.md` e `SM-1-D-R1.md` sem CR |
| `pnpm.cmd install --frozen-lockfile` | saída 0 (23,6 s) |
| `pnpm.cmd check` | saída 0: 38 ficheiros de teste aprovados; **2 177 aprovados e 2 *expected fail*** (2 179); 13 linhas `Done` de *build*; 96,52 s de testes. Execução única, sem repetição |
| Eventos PD-65 (`[kil-test-cleanup]`) | **39** eventos: **33 `retry`** e **6 `gave-up`** em **5 caminhos lógicos** (`kil-business-infra-*`, códigos `EBUSY` e `ENOTEMPTY`); 9 directórios distintos citados, **todos verificados ausentes** em `%TEMP%` depois da execução. 0 *timeouts*. Registo gravado por `cmd` sem linhas partidas |
| Mutações, testes de implementação, migrações | **Não aplicáveis**: não existe código SM-1. Nada foi declarado executado nesta matéria |

O `pnpm.cmd check` não processa Markdown (o ESLint só cobre `*.mjs`, `*.ts`, `*.tsx`, `*.cts`); a sua aprovação prova a não regressão do código existente, não a correcção da proposta.

**Não verificado:** estado dos PR #82 e #83 no GitHub; qualquer comportamento de código SM-1 (não existe); regras fiscais reais (PI-07 aberta).

## 6. Pareceres e condições

### 6.1 Escolhas adicionais

- **Novos erros:** `empty-document`, `invalid-reference`, `invalid-instance`, `unit-mismatch`, `tax-breakdown-inconsistent`, `return-amount-inconsistent`, `tenant-mismatch`, `invalid-position`, `duplicate-position` correspondem a condições concretas e testáveis (etapa 0 e §4.4). A remoção de `precision-not-allowed` (igual a `scale-exceeded`) e de `conversion-not-exact` (não ocorre: `G → KG` é exacta) é correcta. Falta vector para várias razões (SM1DR1M-03).
- **`R` em `calculateAccumulatedFinalReturn`:** `R` é determinado por `K` (`R = halfUp(L × K / n)`); o parâmetro é redundante, mas a verificação `return-amount-inconsistent` apanha estado persistido corrompido. Razoável; sem complexidade desnecessária.
- **`TAX-DEMO-A`:** é só regra demonstrativa, injectada (`TaxBreakdownPolicy`), versionada (`{ id, version: 1 }`), com classificação `'DEMONSTRATION'` única; a SM-1 não cria taxas nem códigos fiscais; `fiscal` não é tocado. Confirmado.
- **Desconto de documento só por valor:** não elimina funcionalidades futuras; ver SM1DR1M-06 sobre PRD-11.
- **Contradições entre §4, §9 e §11 que impeçam implementação segura:** nenhuma bloqueante; as ambiguidades reais são SM1DR1M-01 a 04.

### 6.2 Parecer sobre as cinco DP (não regista ratificações)

| DP | Parecer |
| --- | --- |
| DP-SM0-02 (pacotes) | Ratificável com a condição de SM1DR1M-05 (entrada que cite e restrinja o âmbito da D-019) |
| DP-SM0-05 (representação monetária) | Ratificável depois de corrigidos SM1DR1M-01 e SM1DR1M-02, que afectam os contratos desta DP |
| DP-SM0-06 (demonstrativa) | Ratificável: ordem de seis passos exacta, maior fracção, desempate por posição, devolução só do montante final; SM1DR1M-04 a corrigir no texto |
| DP-SM0-08 (demonstrativa) | Ratificável: preço com IVA incluído ilustrativo, variante A só como `TAX-DEMO-A`, PI-07 aberta |
| DP-SM0-09 (unidades) | Ratificável; a divergência deliberada face ao texto original (embalagens fora da primeira implementação) está registada |

### 6.3 Condições para integrar o PR #82

1. Corrigir na SM-1-D, num commit documental, SM1DR1M-01 (texto da §4.1, I-01 e critério 3) e SM1DR1M-02 (passos 4 e 5 da §4.2 e tabela).
2. Corrigir ou registar como pendência SM1DR1M-03, 04, 06 e 08 (podem ser pendências em `docs/project-status.md`).
3. Manter a SM-1-D e o relatório SM-1-D-R1 como «propostas não ratificadas»; nenhuma entrada em `docs/decisions.md` sem decisão expressa do responsável.
4. Integrar o relatório SM-1-D-M (branch `docs/sm-1-d-review`, PR #83) e este relatório com a decisão do responsável sobre a ordem dos PR.

### 6.4 Recomendações para SM-1a e SM-1b

- **SM-1a (`commerce`):** tipos exactos opacos com criação protegida por símbolo, gramática e DTO; unidades e conversão; `halfUp`, `allocateLargestRemainder`, `accumulatedFinalReturn`; `calculateDocument` com `ARIT-DEMO-1`/`TAX-DEMO-A`; V-01 a V-12 (V-12 só montante final), V-15 a V-19 em termos numéricos; teste arquitectural; I-01 com construção directa e subclasse.
- **SM-1b (`retail-supermarket`):** regra de fusão de linhas `UN`, proibição de fundir peso variável e unidades de entrada aceites; parte «fusão» de V-01 e V-08.
- Cada razão de §4.6 com um teste negativo; mutações dirigidas conforme o critério 8 (*half-up* contra *half-even*, fracção contra quota truncada, imposto por linha contra total, rateio antes e depois do imposto, `bigint` contra `number`) e uma mutação extra: remover a verificação de marca.

## 7. Recursos temporários criados

- **Pasta de oráculos e registos (fora do repositório):** `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-r1-m-oracles`, com `oracle-m.mjs`, `oracle-sweep.mjs`, `trunc.mjs`, `old.md` (cópia de `623c286:docs/tasks/SM-1-D.md`), `dirs.txt`, `install.log`, `check.log` e a pasta `proto` (`proto.ts`, `run.mjs`, `sqlite.mjs`, `dist/`).
- **`node_modules` da worktree** `C:/KIL-WT/sm-1-d-r1-m` (ignorado pelo Git), criado por `pnpm.cmd install --frozen-lockfile`.
- Nada foi eliminado. Nenhum ficheiro do repositório foi alterado, excepto a criação deste relatório.

## 8. Declarações

Este relatório não regista nenhuma decisão como ratificada, não autoriza a implementação da SM-1 e não altera `docs/decisions.md`. A SM-1 permanece **NO-GO** até decisão expressa do responsável.
