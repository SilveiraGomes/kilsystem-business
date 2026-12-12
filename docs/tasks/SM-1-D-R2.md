# SM-1-D-R2 — Fecho das pendências contratuais da SM-1-D

- **Estado:** correcção documental concluída e publicada na branch da proposta; **aguarda revisão incremental independente** limitada a SM1DR1M-01 a 08. As cinco DP (DP-SM0-02, 05, 06 parte demonstrativa, 08 parte demonstrativa e 09) continuam **propostas e não ratificadas**. Sem autorização de implementação. A revisão SM-1-D-R2-M concluiu com GO condicionado; o fecho editorial dos seus achados está na §11.
- **Executor:** Claude Code. **Revisor posterior:** `kil-independent-reviewer`.
- **Branch corrigida:** `docs/sm-1-domain-decisions` (PR #82, Draft), a partir de `3ae8b70c2f88fe46b4198265f64f347add5a60ae`; publicação por *fast-forward*, sem merge.
- **Revisão que origina a correcção:** SM-1-D-R1-M, branch `docs/sm-1-d-r1-review`, commit `c18f9e8b9f38029ef2a5a5214eb336c043b3bb74`, ficheiro `docs/tasks/SM-1-D-R1-M.md` nessa branch. Branch e relatório preservados sem alteração.
- **Data:** 2026-12-12.

## 1. Objectivo e limites

Corrigir o achado Médio SM1DR1M-01 e o Baixo SM1DR1M-02, e fechar documentalmente SM1DR1M-03 a 08. Preservam-se as cinco escolhas técnicas, os vectores aprovados e as decisões históricas.

**NO-GO mantido:** SM-1a, SM-1b, pacotes, código de produção, persistência, migrações, serviços, desktop e regras fiscais reais. `docs/decisions.md` não é alterado.

## 2. Preparação

| Verificação | Resultado |
| --- | --- |
| `git fetch origin` inicial | **falhou**: `Could not resolve host: github.com`, uma falha de rede local. As referências remotas da última obtenção conferiam: `origin/docs/sm-1-domain-decisions` = `3ae8b70`, `origin/docs/sm-1-d-r1-review` = `c18f9e8`. O *fetch* foi repetido antes da publicação (§6) |
| Worktree isolada | `C:/KIL-WT/sm-1-d-r2`, branch local `docs/sm-1-d-r2-local` criada em `3ae8b70`; árvore limpa antes das alterações |
| Leitura | `SM-1-D-R1-M.md` (worktree da revisão, `c18f9e8`), `SM-1-D.md`, `SM-0.md` (SM-RQ-PRD-11), D-019 |

## 3. Matriz dos achados SM1DR1M-01 a 11

| Achado | Gravidade | Tratamento | Onde (SM-1-D salvo indicação) | Evidência |
| --- | --- | --- | --- | --- |
| SM1DR1M-01 | Médio | **Corrigido.** Oito regras conjuntas para cada tipo exacto: (1) construtor privado no TypeScript; (2) símbolo de criação feito com `Symbol()`, não exportado; (3) construtor que recusa chamadas sem o símbolo; (4) fábricas que validam tudo antes de criar; (5) `new.target === Classe`; (6) fábricas que constroem a classe original, nunca `new this`; (7) marca privada nas operações públicas; (8) `Object.freeze` e só acessores de leitura. Inclui uma forma de referência ilustrativa. I-01 a I-07 cobrem construção directa, símbolo forjado, subclasses, `Reflect.construct`, `Object.create`, `structuredClone`, instância legítima e limites da fábrica. Critérios 3 e 8 actualizados | §4.1, §4.2, §9.2, §10, §11 | Prova da §5.1 |
| SM1DR1M-02 | Baixo | **Corrigido.** Passo 4 = limite **estrutural** `INT64_MAX` (`out-of-range`), igual para todos os tipos; passo 5 = limite **funcional** (`zero-quantity`, `invalid-percentage` acima de 1 000 000). `100.0001` → `invalid-percentage`; `922337203685477.5808` → `out-of-range`. Sem sinal na gramática, uma percentagem negativa dá `invalid-decimal`. `TaxRate` não tem limite funcional no núcleo nem em `TAX-DEMO-A`. Vectores PCT-01 a PCT-05 | §4.2, §6.1, §9.2 | Oráculo da §5.2 |
| SM1DR1M-03 | Baixo | **Corrigido.** Condições sem razão passam a usar razões existentes, sem códigos novos: unidade fora do catálogo e lista de entrada vazia ou repetida → `unit-not-allowed`; `kind` desconhecido, campo ausente e `number` no lugar de `bigint` → `invalid-instance`; moeda diferente de `AOA` → `currency-mismatch`; `K < 0` → `out-of-range`. Nova matriz razão → vector, com as 27 razões cobertas. A verificação documental de moeda fica justificada como inalcançável com uma única moeda e é testada nas fábricas. Critério 7 exige um teste negativo por razão | §4.1, §4.2, §4.4, §4.5, §4.6, §9.2 (E-01 a E-07, A-02, D-04, R-03), §9.4, §11 | Matriz §9.4 |
| SM1DR1M-04 | Baixo | **Corrigido.** A operação copia a entrada campo a campo e lê cada campo uma vez. Valida e calcula só sobre a cópia e congela a cópia em profundidade. Os resultados só guardam cópias próprias e valores opacos; nunca congela nem retém objectos do chamador. P-01 passa a cobrir a alteração dos objectos do chamador, a escrita no resultado e *getters* instáveis | §4.1, §4.3 (`input`), §4.5 etapa 0, §9.2 P-01, §10, §11 critério 4 | Oráculo da §5.3 |
| SM1DR1M-05 | Baixo | **Corrigido.** Texto passa de «leitura» a **restrição proposta do âmbito da D-019** (identidade, tenant, autorização, interfaces de repositório multiempresa), **sem efeito normativo até ratificação** numa nova entrada que cite a D-019, sem reescrever a histórica | §3.1, §12 | — |
| SM1DR1M-06 | Baixo | **Registado como pendência SM1-PEND-01.** Desconto de documento por valor na primeira implementação. O percentual exigido pela SM-RQ-PRD-11 fica pendente de especificação e decisão. O requisito **mantém o estatuto Aprovado** e a funcionalidade não é eliminada (extensão aditiva de `DocumentDiscount`). Nenhuma camada converte a percentagem em valor antes da decisão. Ligação acrescentada na coluna de dependências da SM-RQ-PRD-11 | §4.3, §12; SM-0 §17.3 (SM-RQ-PRD-11) | — |
| SM1DR1M-07 | Baixo | **Corrigido.** `toDto`/`fromDto` (e `toCanonicalString`) para `InputQuantity`, `DiscountPercentage` e `TaxRate`. `fromDto` é fábrica com a mesma gramática, os mesmos limites e as mesmas razões, e devolve a classe original. `PercentageDto` partilhado com limites funcionais próprios. Vector DTO-01 | §4.1, §4.2, §9.2 | — |
| SM1DR1M-08 | Baixo | **Corrigido.** V-01 e V-08: a parte aritmética fica na SM-1a (`commerce`, com duas entradas distintas) e a fusão efectiva na SM-1b (`retail-supermarket`). A fusão não se declara validada antes da SM-1b. Valores esperados inalterados | §9.1, §11 critérios 2 e 6 | Comparação da §5.4 |
| SM1DR1M-09 | Informativo | Registado na §7.4 como insumo da SM-3 (21 de 15 000 pares com incremento de imposto negativo); sem solução proposta | §7.4 | Reportado pelo revisor; não reproduzido aqui |
| SM1DR1M-10 | Informativo | Sem alteração: o `TenantId` chega validado pelo contexto autenticado, conforme o desenho; a chamada opcional a `parseTenantId` fica para o mandato da SM-1 | — | — |
| SM1DR1M-11 | Informativo | Etapa 3 deixa de exigir «ambos não negativos» (garantido por `Money`) e exige dois `Money` legítimos com `base + imposto = finalAmount` | §4.5 | — |

## 4. Contratos finais propostos (resumo)

A versão completa está na [SM-1-D](SM-1-D.md) §4.

- **Tipos exactos:** `Money`, `UnitPrice` (com `perUnit`), `CommercialQuantity`, `InputQuantity`, `DiscountPercentage`, `TaxRate` e `ProductUnitSpec`.
  - São classes com campos `#` e obedecem às oito regras da §4.1.
  - Cada uma tem fábricas `parse`/`fromScaled`/`fromDto` e acessores de leitura; as que têm DTO têm também `toCanonicalString` e `toDto`.
  - Não há `number` monetário.
- **Validação decimal:** comprimento → forma → escala → estrutural `INT64_MAX` → funcional do tipo. Cada passo tem a sua razão.
- **Documento:** `calculateDocument` copia, valida (etapa 0, por ordem fixa), calcula os passos 1 a 3 por linha, reparte o desconto de documento por valor, extrai base e imposto e soma. O resultado é congelado em profundidade e sem resultado parcial.
- **Primitivas:** `roundHalfUp`, `allocateLargestRemainder` e `accumulatedFinalReturn`. A devolução cobre só o montante final, e `K` negativo dá `out-of-range`.
- **Erros:** as mesmas 27 razões da R1, sem códigos novos. As condições sem razão própria usam razões existentes.

## 5. Provas e oráculos

Tudo fora do repositório, em `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-r2-oracles`. Os comandos correram com Node `v24.22.3`.

### 5.1 Instâncias opacas (SM1DR1M-01)

Módulo `proto/money.mts` com a forma de referência da §4.1, compilado com TypeScript 5.9.3 da worktree (`--strict --target ES2022 --module nodenext`). Depois foi executado como JavaScript em `proto/run.mjs`, fora do verificador de tipos.

| Caso | Resultado |
| --- | --- |
| `new Money(-1n)` | `invalid-instance` |
| `new Money(Symbol('commerce.money.create'), 'AOA', -1n)` | `invalid-instance` |
| `new Money(Symbol.for('commerce.money.create'), 'AOA', -1n)` | `invalid-instance` |
| subclasse com construtor (`super(undefined, 'AOA', -5n)`) | `invalid-instance` |
| subclasse sem construtor (`new Evil2(undefined, 'AOA', -5n)`) | `invalid-instance` |
| `Reflect.construct(Money, args, Evil2)` | `invalid-instance` |
| `Evil2.fromMinorUnits(5n)` | aceite, mas devolve `Money` (protótipo `Money.prototype`), nunca a subclasse |
| objecto literal, `Object.create(Money.prototype)`, `structuredClone` numa operação | `invalid-instance` |
| instância legítima; `addMoney(legit, legit)` | aceite; 200n |
| fábrica `-1n`; `INT64_MAX`; `INT64_MAX + 1n`; `number`; `USD` | `negative-amount`; aceite; `out-of-range`; `invalid-instance`; `currency-mismatch` |
| `Object.setPrototypeOf(legit, …)`; escrita em `legit.minorUnits` | `TypeError` (não extensível; só acessor) |
| símbolos visíveis na classe e no protótipo | 0 |

Resultado: 18 casos, **0 falhas** (`run=0`).

**Compilação.** `proto/misuse.mts` tem três usos indevidos marcados com `@ts-expect-error`: literal, `new` directo e `extends Money`. Compilou com saída 0, por isso as três directivas foram consumidas.

**Controlo de compilação.** A mesma fonte sem as directivas falhou com os três erros esperados: TS2739 (literal sem os campos `#`), TS2673 (construtor privado) e TS2675 (classe com construtor privado não extensível).

**Controlo de mutação.** Sem a linha `if (token !== CREATE || new.target !== Money) throw …`, `new Money(undefined, 'AOA', -1n)` foi **aceite** com `minorUnits = -1n` e passou a marca. Este é exactamente o defeito SM1DR1M-01 e mostra que I-02 detecta a remoção.

### 5.2 Percentagens (SM1DR1M-02)

Oráculo `oracle-r2.mjs`, com a ordem de validação da §4.2:

| Entrada | Resultado |
| --- | --- |
| `0`, `0.0000` | bruto 0 |
| `100`, `100.0000` | bruto 1 000 000 |
| `5` | bruto 50 000 |
| `100.0001` | `invalid-percentage` |
| `922337203685477.5807` | `invalid-percentage` |
| `922337203685477.5808`; 30 algarismos | `out-of-range` |
| `-5`, `-0.0001`, `5,0`, `abc`, vazio | `invalid-decimal` |
| `100.00001` | `scale-exceeded` |

### 5.3 Instantâneos (SM1DR1M-04)

Oráculo `oracle-r2.mjs`, que copia primeiro e congela a cópia em profundidade:

- um *getter* de `priceVersion` que muda a cada leitura foi lido **uma vez**; a validação e o cálculo viram ambos `v1`;
- depois de alterar `callerLine.lineDiscount.kind` e substituir `callerLine.price`, o resultado manteve `PERCENT` e `v1`;
- escrever em `result.input.price.priceVersion` ou em `result.input.promotion.kind`, ou substituir `result.input`, lançou `TypeError`;
- os objectos do chamador continuaram não congelados (`false` / `false`);
- **controlo:** um resultado que retém a referência do chamador mudou para `AMOUNT`, que é o defeito descrito em SM1DR1M-04.

### 5.4 Vectores preservados

- **Comparação textual entre `3ae8b70` e a árvore corrigida:** a coluna do valor esperado e a de cobertura são iguais em V-02 a V-07, V-09 a V-19, MR-01, N-01 a N-04 e U-01 a U-05. V-01 e V-08 mantêm o valor esperado e só mudam na coluna de cobertura (SM1DR1M-08).
- **Novo cálculo pelo oráculo `oracle-r1.mjs` da SM-1-D-R1, com Node `v24.22.3`:**
  - V-02 = 981,49;
  - V-04 = 1,67 + 3,34 + 5,00;
  - V-16: desconto de documento 22,68 + 27,32 e imposto 78,89 / 95,06 = **173,95** (ordem proibida: 180,09);
  - V-09 = 307,01 + 42,99;
  - V-12 = 0,33 + 0,34 + 0,33; 0,67 + 0,33; 0,01 + 0,00 + 0,01 + 0,00 + 0,01;
  - contraexemplo da devolução 307,02 + 42,99 = 350,01, com 18 896 de 60 000 divergências.

## 6. Validação

| Verificação | Resultado |
| --- | --- |
| Runtime | `node --version` = `v24.22.3`, activado só no processo; pnpm `9.15.9`; TypeScript `5.9.3` (worktree) |
| `pnpm.cmd install --frozen-lockfile` | saída 0 |
| `pnpm.cmd check` #1 | **saída 1**: lint e typecheck aprovados; testes com 2 175 aprovados, **2 falhados** e 2 *expected fail*; *build* não executado. As 2 falhas são *timeouts* de 5 s, sem asserção: `local-authentication` «refuses a second primary credential…» (6 515 ms) e `[G22]` (`identity-persistence-gate`, 6 586 ms) |
| Isolados depois do #1 | `local-authentication`, filtro do teste: 1/1 (2,17 s); `identity-persistence-gate` `-t G22`: 4/4 (2,68 s) |
| `pnpm.cmd check` #2 | **saída 1**: 2 175 aprovados e **2 falhados** por *timeout* de 5 s, sem asserção: `[G05]` (`identity-persistence-gate`, 9 540 ms) e `[S30]` (`local-sessions`, 10 012 ms); *build* não executado |
| Isolados depois do #2 | `-t G05`: 1/1 (3,12 s); `-t S30`: 1/1 (2,72 s). CPU da máquina a 0 % na medição seguinte |
| `pnpm.cmd check` #3 | **saída 0**: 38 ficheiros de teste aprovados; 2 177 aprovados e 2 *expected fail* (2 179); 13 `Done` de *build*; 77,86 s de testes; 205 s no total |
| Classificação das falhas | **classe PD-65**: *timeouts* intermitentes de 5 s em testes com Argon2id/SQLite, já registados nestes ficheiros (G22, `local-authentication`). Testes diferentes em cada execução, aprovados isolados. A alteração só toca em Markdown, que nenhuma etapa do `check` processa. Causa de carga **plausível, não verificada**. Limites, *workers* e *heap* inalterados |
| Eventos PD-65 (`[kil-test-cleanup]`) | 39 em cada uma das três execuções (33 `retry`, 6 `gave-up` em 5 caminhos lógicos); 27 directórios `kil-business-infra-*` distintos citados no conjunto, **todos verificados ausentes** de `%TEMP%`. Registos gravados por `cmd`, sem linhas partidas |
| `git diff --check` | saída 0 (árvore final, antes do commit) |
| `docs/decisions.md` | sem alterações |
| Conferência pedida | nenhuma regra fiscal real; `ARIT-DEMO-1`/`TAX-DEMO-A` só demonstrativas; documento por etapas; nenhuma multiplicação de `G` por preço/KG (`CommercialUnit` sem `G`, `perUnit`, `unit-mismatch`); devolução só do montante final; V-01 a V-19 preservados (§5.4); nenhum pacote, serviço, migração ou código operacional criado |

**Não executado:**

- implementação, testes de implementação e mutações sobre código de produção, porque não existe código SM-1; as provas da §5 são temporárias e ficam fora do repositório;
- revisão independente desta correcção, que é o passo seguinte;
- PR #82 no GitHub, que não foi consultado.

## 7. Pendências que continuam abertas

- **SM1-PEND-01:** desconto de documento percentual (SM-RQ-PRD-11, Aprovado); a regra de conversão em valor e o seu arredondamento estão por especificar e decidir.
- **Ratificação das cinco DP**, numa nova entrada de `docs/decisions.md` que cite a D-010 e a D-019, restrinja expressamente o âmbito desta e repita que não autoriza a SM-1.
- **Reconciliação de montante, base e imposto nas devoluções** (SM-3); SM1DR1M-09 é insumo.
- **Interfaces de repositório comerciais** (SM-4), à luz da D-019.
- **PI-07, DP-SM0-07, variantes B e C, V-13 e V-14.**
- **Mandato, recorte e autorização da SM-1a e da SM-1b.**
- **Nomes propostos** `TAX-DEMO-A` e `tests/commerce-architecture.test.ts`, sujeitos a ajuste editorial.

## 8. Descrição actualizada do PR #82

Ver a [SM-1-D](SM-1-D.md) §13.3, que substitui a descrição anterior.

## 9. Pedido de revisão incremental independente

- **Revisor:** `kil-independent-reviewer`, em worktree própria e branch documental própria.
- **Objecto:** o commit desta correcção na branch `docs/sm-1-domain-decisions`, comparado com `3ae8b70`.
- **Âmbito:** limitado a SM1DR1M-01 a 08 e aos riscos que estas correcções introduzam. Não repetir a SM-1-D-M nem a SM-1-D-R1-M.

Pontos a verificar:

1. **01:** se as oito regras da §4.1 impedem, em JavaScript compilado, a construção directa, os símbolos forjados, as subclasses, `Reflect.construct`, `Object.create` e os clones. Reproduzir com protótipo próprio, sem usar o desta tarefa.
2. **02:** se a ordem estrutural/funcional é inequívoca para todos os tipos, e se PCT-01 a PCT-05 dão as razões indicadas.
3. **03:** se cada uma das 27 razões tem vector negativo e se as atribuições das condições novas a razões existentes são coerentes.
4. **04:** se cópia prévia, cálculo sobre a cópia e congelamento em profundidade garantem P-01 sem efeitos laterais nos objectos do chamador.
5. **05 a 08:** a redacção da restrição da D-019, a SM1-PEND-01 sem desclassificar a SM-RQ-PRD-11, os pares `toDto`/`fromDto` e a separação de V-01/V-08 entre SM-1a e SM-1b.
6. **Transversal:** se algum valor esperado mudou, se surgiu complexidade sem problema concreto, ou se algum texto passou a sugerir ratificação ou autorização.

Validação esperada do revisor: oráculos e protótipo próprios, `git diff --check` e `pnpm.cmd check` com Node `v24.22.3`, com os eventos PD-65.

## 10. Recursos temporários

- **Pasta de provas e registos:** `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-r2-oracles`. Contém:
  - `proto/` com `money.mts`, `misuse.mts`, `control-misuse.mts`, `run.mjs`, `dist/` e `mut/`;
  - `oracle-r2.mjs`;
  - `old-SM-1-D.md`, cópia de `3ae8b70`;
  - `install.log`;
  - `check.log`, `check2.log` e `check3.log`, com as listas `*-dirs.txt`;
  - `isolated-*.log`.
- **Oráculo da SM-1-D-R1** reutilizado para os vectores: `…\sm-1-d-r1-oracles\oracle-r1.mjs`.
- **Worktree:** `C:/KIL-WT/sm-1-d-r2`, com `node_modules`, que o Git ignora.

Nada foi eliminado.

## 11. Nota de fecho — SM-1-D-R2-E

Fecho editorial antes da ratificação, executado em 2026-12-12 por Claude Code, a partir de `a7de4cb` na branch `docs/sm-1-domain-decisions`. Origem: revisão SM-1-D-R2-M (branch `docs/sm-1-d-r2-review`, commit `3e4d31a`, ficheiro `docs/tasks/SM-1-D-R2-M.md` nessa branch, preservado sem alteração), com veredicto GO condicionado, SM1DR1M-01 a 08 fechados e quatro achados novos. Só documentação; sem reformulação arquitectural, sem alteração a `docs/decisions.md`.

### 11.1 Achados e correcção

| Achado | Gravidade | Correcção na [SM-1-D](SM-1-D.md) |
| --- | --- | --- |
| SM1DR2M-01 | Baixo | Critério 8 da §11 reescrito: é obrigatório detectar a remoção da verificação do símbolo de criação (I-02 ou I-03); a remoção isolada de `new.target` é mutação equivalente nos testes externos enquanto o símbolo for secreto; `new.target` fica como defesa adicional (§4.1, regra 5); não se exige detectar mutações equivalentes |
| SM1DR2M-02 | Baixo | §4.2: passo 0 de tipo em `parse` (só primitivo `string`, por `typeof`, antes da expressão regular, de conversões e de `BigInt`), proibição de conversões implícitas e ordem de validação de `fromDto`. §4.4: `weight` só `bigint` (`invalid-instance`; acima de `INT64_MAX` → `out-of-range`). §4.3 e §4.5: `tenantId` validado por `parseTenantId` e `productId`/`priceListId`/`promotionId` por `parseRequiredText`, de `shared-types`, com falha → `invalid-reference`; contexto de tenant ausente ou inválido recusado antes, pela composição, com o `TenantContextError` existente. Vectores novos I-08, DTO-02, A-03, E-08, T-03 e R-04 (`K` que não seja `bigint`); matriz da §9.4 actualizada **sem razões novas** (continuam 27) |
| SM1DR2M-03 | Informativo | §4.1: requisito da futura implementação — `Object.freeze(Classe.prototype)` e `Object.freeze(Classe)`, verificação de marca numa função privada do módulo (bloco `static`), nunca pública nem substituível; vector de adulteração I-09; critério 3 e risco correspondente actualizados |
| SM1DR2M-04 | Informativo | §3.1 e §12: a entrada de ratificação cita expressamente a D-010 e a D-019 e preserva ambas; a delimitação da D-019 só tem efeito normativo depois da ratificação |

### 11.2 Provas dirigidas

Fora do repositório, em `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-r2-e-oracles` (`brand.mjs`, `brand-ts.mts`, `run-e.mjs`, `run-e.log`), com Node `v24.22.3`:

- `run-e.mjs`: 19 verificações, 0 falhas. Um `parse` com a expressão regular primeiro aceitou o objecto de `toString` instável e devolveu 21 algarismos (2 chamadas a `toString`); com `typeof` primeiro, recusou-o e as outras cinco entradas que não são `string` com `invalid-instance`, com 0 chamadas. Com a classe e o protótipo congelados, a reatribuição da fábrica, o membro estático novo, a redefinição do acessor, `Object.setPrototypeOf` sobre o protótipo e a reatribuição de uma exportação lançaram `TypeError`; a classe não expõe verificação de marca; depois disso, literal forjado, `Object.create(Money.prototype)` e primitivo continuaram recusados e a soma legítima deu 5. Controlo: numa classe não congelada, a mesma reatribuição foi aceite;
- `brand-ts.mts`: a forma de referência da §4.1, com o bloco `static`, compila com TypeScript `5.9.3` em `--strict` (saída 0).

### 11.3 Validação

| Verificação | Resultado |
| --- | --- |
| Runtime | Node `v24.22.3`, activado só no processo |
| V-01 a V-19 | as 19 linhas da §9.1 são idênticas às de `a7de4cb`; todas as linhas de vectores complementares anteriores estão inalteradas; só se acrescentaram I-08, I-09, E-08, A-03, R-04, DTO-02 e T-03 |
| Oráculo aritmético da SM-1-D-R1 | reexecutado, saída 0, mesmos resultados |
| Matriz §9.4 | 27 razões, cada uma com pelo menos um vector negativo |
| `git diff --check` | saída 0 |
| `pnpm.cmd check` | **saída 0 na primeira execução**: 38 ficheiros de teste; 2 177 aprovados e 2 *expected fail* (2 179); 13 `Done` de *build*; 119 s. Sem repetições |
| Eventos PD-65 (`[kil-test-cleanup]`) | 39 (33 `retry`, 6 `gave-up` em 5 caminhos lógicos); 9 directórios `kil-business-infra-*` citados, **todos verificados ausentes**. Registo `check.log` na pasta acima, gravado por `cmd` |
| `docs/decisions.md` | sem alterações |

Limites e configurações de teste inalterados. **Não executado:** implementação, testes de implementação e merge.

### 11.4 Estado e passo seguinte

As cinco DP continuam **propostas e não ratificadas**; a SM-1 continua em **NO-GO** até ratificação e autorização próprias. O passo seguinte é só uma **verificação dirigida** de SM1DR2M-01 a 04 (dois Baixos e dois Informativos), sem repetir oráculos nem revisões já validados. Nada foi eliminado; a worktree `C:/KIL-WT/sm-1-d-r2` mantém-se.
