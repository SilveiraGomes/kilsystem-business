# SM-1-D-R1 — Correcção dirigida dos contratos do Núcleo Comercial

- **Estado:** correcção documental concluída e publicada na branch da proposta; **aguarda revisão incremental independente** limitada a C-01 a C-06. As cinco DP (DP-SM0-02, 05, 06 parte demonstrativa, 08 parte demonstrativa e 09) continuam **propostas e não ratificadas**. Sem autorização de implementação.
- **Executor:** Claude Code. **Revisor posterior:** `kil-independent-reviewer`.
- **Branch corrigida:** `docs/sm-1-domain-decisions` (PR #82, Draft), a partir do checkpoint `623c286cecb56f2080de1f071b3989dd637412e7`; publicação por *fast-forward*, sem merge.
- **Revisão que origina a correcção:** SM-1-D-M, branch `docs/sm-1-d-review`, commit `56655ada1c76069d40344b031d2b7eb15eab82cf` (PR #83, Draft). Branch e relatório preservados sem alteração.
- **Data:** 2026-12-12.

## 1. Objectivo e limites

Corrigir C-01 a C-06 da SM-1-D-M exclusivamente na documentação, preservando as cinco escolhas técnicas e os vectores aritméticos já confirmados.

**NO-GO mantido:** implementação SM-1a/SM-1b, criação de pacotes, persistência, migrações, serviços, alterações ao desktop e regras fiscais reais. `docs/decisions.md` não é alterado.

## 2. Preparação verificada

| Verificação | Resultado |
| --- | --- |
| `origin` | `https://github.com/SilveiraGomes/kilsystem-business.git` |
| `git fetch origin` | executado |
| `origin/docs/sm-1-domain-decisions` | `623c286cecb56f2080de1f071b3989dd637412e7`, igual ao checkpoint |
| `origin/docs/sm-1-d-review` | `56655ada1c76069d40344b031d2b7eb15eab82cf`, igual ao checkpoint da revisão |
| `origin/main` | `b268b4d`, antepassado da branch da proposta |
| Worktree isolada | `C:/KIL-WT/sm-1-d-r1`, branch local `docs/sm-1-d-r1-local` criada em `623c286`; árvore limpa antes das alterações |
| Leitura | `SM-1-D.md`, `SM-1-D-M.md` (na worktree da revisão), `SM-0.md` §11 e §17.7, `SM-0-flows.md` (F-10, F-17), `SM-0-decisions.md` (DP-SM0-02 a 09 e 18), D-010 e D-019 em `docs/decisions.md` |

## 3. Matriz de correcções

| ID | Achados SM-1-D-M | Correcção feita | Onde |
| --- | --- | --- | --- |
| C-01 | SM1DM-01, 06, 07, 13 | Documento demonstrativo (`CommercialDocumentInput`/`Result`); `Promotion` (percentual ou preço promocional, exclusivos); `LineDiscount`; `DocumentDiscount` por valor; `calculateDocument` em etapas, com validação prévia ordenada (instâncias, referências, tenant, moeda, posições, unidades, preço). O rateio do desconto de documento (etapa 2) precede o resultado tributário (etapa 3). Referências de política aritmética e de decomposição fixadas por linha (`mixed-policy-version`, `policy-mismatch`). Posições inteiras seguras, não negativas e únicas; resultado pela ordem de entrada. Erros `tenant-mismatch`, `invalid-position`, `duplicate-position`, mais `empty-document`, `invalid-reference` e `tax-breakdown-inconsistent`. `allocate(0, [0, 0])` dá zeros. A referência de decomposição fica no resultado da linha. A classificação `'DEMONSTRATION'` é justificada como membro único | SM-1-D §4.3 a §4.6, §7.1, §9.2 (A-01, POS-01 a 03, D-01 a 03, T-01, T-02, P-02, P-03) |
| C-02 | SM1DM-03, 12 | `CommercialUnit = 'UN' \| 'KG' \| 'L'` separado de `InputUnit = CommercialUnit \| 'G'`. `CommercialQuantity` e `InputQuantity` distintas. Escala derivada da unidade (`UNIT_SCALE`), sem campo independente. `UnitPrice.perUnit`. `ProductUnitSpec` e `toCommercialQuantity` (`G → KG` com o mesmo inteiro bruto). `unit-mismatch` entre quantidade, especificação, preço e preço promocional. Nenhuma operação multiplica preço por `InputQuantity`. Corrigida a expressão «miligramas de kg». Conversões de embalagem fora da primeira implementação, mantidas no produto planeado e registadas como divergência face à DP-SM0-09 original | SM-1-D §3.5, §4.1, §4.5 (etapa 0.6), §9.2 (U-01 a U-05) |
| C-03 | SM1DM-04, 05, 14 | `commerce`: contratos, aritmética exacta, primitivas puras e `ARIT-DEMO-1`/`TAX-DEMO-A`. `retail-supermarket`: fusão de linhas, peso variável e unidades de entrada dos produtos. `shared-types`: identidade e isolamento. `fiscal`: sem implementação nem alteração; a condição `source` em falta só se corrige quando `fiscal` receber conteúdo. Delimitação expressa da D-019, sem a reescrever, deixando a localização dos repositórios comerciais para a SM-4. Reutilização pelos quatro sectores (D-018). Teste arquitectural de manifestos e imports previsto, segundo `tests/crypto-primitives-architecture.test.ts`. Critério 2 da §11 deixa de tocar em `fiscal` | SM-1-D §1, §2, §3.1, §5, §11 |
| C-04 | SM1DM-03 (c), 08, 09, 15, 16 | Classes com construtor privado e campos `#`: nominais em TypeScript e com verificação de marca em tempo de execução (`invalid-instance`), instâncias congeladas. Gramática exacta, ordem de validação e códigos de erro, com tabela de casos (`0.0`, `5.`, `.5`, `-0`, `3.0 UN`…). Limites, serialização canónica e DTO em texto, incluindo `perUnit` no DTO do preço. Persistência futura com `safeIntegers` por *statement*, sem `defaultSafeIntegers` e sem `SUM` SQL perto de `INT64_MAX`; o pacote `database` não é alterado. Removidas `precision-not-allowed`, absorvida por `scale-exceeded`, e `conversion-not-exact`, que não ocorre no recorte | SM-1-D §4.1, §4.2, §4.6, §6.2, §9.2 (I-01, N-03, N-04, P-01) |
| C-05 | SM1DM-02 | **Decisão do responsável aplicada:** a SM-1 define só a primitiva de devolução acumulada do montante final (`calculateAccumulatedFinalReturn`, devolve um `Money`), com verificação de `R` (`return-amount-inconsistent`). A reconciliação de montante, base e imposto fica para a SM-3, com especificação, testes e decisão próprias. O contraexemplo 350,00 contra 350,01 fica como solução proibida. V-12 é critério da SM-1 só para a conservação do montante final. Ajustados os textos SM-0 que prometiam a decomposição | SM-1-D §3.3, §4.4, §7.4, §9.1, §9.3, §10, §11, §12; SM-0 §11.1 e SM-RQ-DEV-03; SM-0-flows CA-10.7; SM-0-decisions DP-SM0-06 e DP-SM0-18 |
| C-06 | SM1DM-10 | F-17 passo 4: «maior parte truncada» passa a «maior parte fraccionária (linha 1: 0,51… cêntimo contra 0,48…)». A afirmação sobre vectores passa a dizer que só V-04 e F-17/V-16 distinguem as leituras; V-03, V-05 a V-07, V-11 e MR-01 coincidem. Critério 8 e riscos alinhados. Resultados numéricos inalterados | SM-0-flows F-17; SM-1-D §2, §7.3, §9.1, §10, §11 |

Achados não tratados como correcção obrigatória:

- **SM1DM-11** (base 0,00 para total 0,01): passa a frase explícita na §8 da SM-1-D, como ponto a confirmar na PI-07.
- **Recorte SM-1a/SM-1b:** recomendado pela revisão, fica registado na §12 como decisão do responsável.

## 4. Conferência

| Verificação pedida | Resultado |
| --- | --- |
| As cinco DP continuam propostas e não ratificadas | Sim. Estado da SM-1-D e §12; `docs/decisions.md` sem alteração (`git diff` vazio para o ficheiro) |
| D-010 e D-019 respeitadas | D-010: decimal exacto em `bigint`, sem `number`; regras legais não presumidas (PI-07, DP-SM0-07 abertas). D-019: não reescrita; delimitação expressa e localização dos repositórios comerciais adiada para a SM-4 |
| Arquitectura reutilizável pelos quatro sectores | Sim. `ARIT-DEMO-1` e primitivas em `commerce`; pacotes sectoriais só dependem de `commerce` e `shared-types`; nenhum depende de outro sector |
| Contratos representam todas as operações da SM-1 | Passos 1 a 6 em `calculateDocument`; passo 7 em `allocate`; devolução do montante final em `calculateAccumulatedFinalReturn`; conversão em `toCommercialQuantity`; *parsers*, serializadores e DTO. O passo 8 é só contrato, para a SM-3 |
| Nenhuma unidade incompatível multiplicada pelo preço | `CommercialUnit` sem `G`; `InputQuantity` não é atribuível a `CommercialQuantity`; `perUnit` obrigatório; `unit-mismatch`; U-04 e U-05 |
| Nenhuma devolução da SM-1 com decomposição inconsistente | A primitiva devolve só o montante final; não há operação SM-1 que produza base ou imposto de devolução |
| 19 vectores com a classificação correcta | V-01 a V-12 e V-15 a V-19 na SM-1 (V-12 só montante final; V-06, V-07, V-11 e V-16 no âmbito aritmético); V-13 e V-14 na SM-3 |
| PI-07 e decisões fiscais abertas | Sim. Classificação `DEMONSTRATION` fechada; `fiscal` sem alteração; variantes B e C preservadas |

## 5. Oráculo aritmético dirigido

Oráculo próprio, escrito de raiz com `BigInt` e executado com Node `v24.22.3`, fora do repositório: `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-r1-oracles\oracle-r1.mjs`. Saídas reais:

| Caso | Resultado |
| --- | --- |
| V-02 | exacto 9 814 924 500 (escala 7); 0,755 KG × 1 299,9900/KG = **981,49** |
| U-04 (risco eliminado por C-02) | 755 tratado como `UN` com preço por `KG` = 981 492,45 (erro de 1 000×) |
| V-03, V-05, V-06, V-07, V-11, MR-01 | iguais à SM-1-D; a leitura «maior parte truncada» dá o mesmo resultado: **não distinguem** |
| V-04 | 1,67 + 3,34 + 5,00; leitura truncada 1,66 + 3,34 + 5,01: **distingue** |
| F-17/V-16, passo 4 | 22,68 + 27,32; leitura truncada 22,67 + 27,33: **distingue** |
| V-16 por etapas | linhas 700,00 − 35,00 = 665,00 e 890,40 − 89,04 = 801,36; desconto de documento 22,68 + 27,32; finais 642,32 / 774,04, total 1 416,36; imposto 78,89 / 95,06 = 173,95; base 563,43 / 678,98 = 1 242,41 |
| V-16 com imposto antes do passo 4 (ordem proibida) | imposto total 180,09 |
| V-09 | 307,01 + 42,99 |
| Variante A, total 0,01 | base 0,00, imposto 0,01 |
| V-12 (montante final) | 0,33 + 0,34 + 0,33; 0,67 + 0,33; 0,01 + 0,00 + 0,01 + 0,00 + 0,01 |
| R-01, R-02 | `K + k > n` → `return-quantity-exceeded`; `R = 0,34` depois de 1 de 3 em 1,00 → `return-amount-inconsistent` |
| Contraexemplo C-05 | linha 700,00 (base 614,03, imposto 85,97); devolução de 1 por componente: 350,00 contra 307,02 + 42,99 = 350,01 |
| Varrimento C-05 | 18 896 de 60 000 devoluções unitárias com `base + imposto ≠ final` (totais 0,01 a 30,00, `n` 2 a 6), igual à SM-1-D-M |
| Gramática da §4.2 | aceites `0.0` e `0` (bruto 0), `1.50`, `92233720368547758.07`, `0.755` em escala 3. `invalid-decimal`: `5.`, `.5`, `-0`, `+1`, `1e3`, `1,5`, `00.5`, `01`, `" 1"`, algarismo não ASCII, 65 caracteres. `scale-exceeded`: `1.005`, `3.0` e `3.001` em escala 0, `755.1`, `0.7550`. `out-of-range`: `92233720368547758.08` e 21 algarismos |
| N-01 | `INT64_MAX` cêntimos = `92233720368547758.07` |

Todos os resultados numéricos já confirmados (V-01 a V-19, MR-01, N-01 a N-04) mantêm-se: nenhuma correcção alterou um valor esperado.

## 6. Validação

| Verificação | Resultado |
| --- | --- |
| Runtime | `node --version` = `v24.22.3` (igual a `.node-version`), activado só no processo; pnpm `9.15.9` |
| `pnpm.cmd install --frozen-lockfile` (worktree) | saída 0 |
| `pnpm.cmd check` (worktree) | **saída 0**: 38 ficheiros de teste aprovados; 2 177 testes aprovados e 2 *expected fail* (2 179); 13 `Done` de *build*; 94,08 s de testes; 281 s no total; execução única, sem repetição |
| Âmbito do `check` | executado depois das alterações a `SM-1-D.md`, `SM-0.md`, `SM-0-flows.md` e `SM-0-decisions.md`, e antes de criar este ficheiro e de actualizar `project-status.md`. Os dois são Markdown, que nenhuma etapa do `check` processa: o ESLint só cobre `*.mjs`, `*.ts`, `*.tsx` e `*.cts` |
| Eventos PD-65 (`[kil-test-cleanup]`) | **39** eventos (33 `retry`, 6 `gave-up` em 5 caminhos lógicos), contados num registo gravado por `cmd`, sem linhas partidas; 0 *timeouts*. Os 9 caminhos `kil-business-infra-*` citados foram verificados ausentes de `%TEMP%` depois da execução. Mesmo perfil da SM-1-D e da SM-1-D-M |
| `git diff --check` | saída 0 antes do commit, depois de todas as alterações |
| `docs/decisions.md` | sem alterações |

**Não executado / não verificado:**

- testes de implementação, porque não existe código SM-1;
- mutações, porque a tarefa é documental;
- migrações e persistência, fora do âmbito;
- revisão independente desta correcção, que é o passo seguinte;
- PR #82 e PR #83 no GitHub, não consultados nesta sessão além do *fetch* das branches.

## 7. Pedido de revisão incremental independente

- **Revisor:** `kil-independent-reviewer`, em worktree própria.
- **Objecto:** o commit desta correcção na branch `docs/sm-1-domain-decisions`, comparado com `623c286`.
- **Âmbito:** limitado a C-01 a C-06. Não repetir a revisão completa da SM-1-D-M.

Pontos a verificar:

1. **C-01:** se `calculateDocument` exprime os passos 1 a 6 com o rateio antes do imposto. Se a ordem de validação da etapa 0 é determinística e cobre tenant, moeda, posições e versões. Se V-16, P-02, P-03, T-01, T-02, POS-01 a POS-03, D-01 a D-03 e A-01 têm sede no contrato.
2. **C-02:** se algum caminho do contrato permite multiplicar `G` ou uma unidade diferente da do preço. Se a escala pode divergir da unidade. Se U-01 a U-05 são implementáveis tal como escritos.
3. **C-03:** se o grafo da §5 é acíclico, se a delimitação da D-019 é fiel sem a reescrever, e se o teste arquitectural previsto é suficiente.
4. **C-04:** se a gramática e a ordem de validação são inequívocas, se a opacidade por campos privados e a verificação de marca cobrem I-01, e se a nota SQLite é coerente com `better-sqlite3`.
5. **C-05:** se resta na SM-1-D ou na SM-0 alguma promessa de decompor devoluções por componente, e se V-12 ficou limitado ao montante final.
6. **C-06:** F-17 e a afirmação sobre os vectores que distinguem as duas leituras.
7. **Transversal:** se alguma correcção alterou um resultado numérico confirmado ou introduziu complexidade sem problema concreto.

Validação esperada do revisor: oráculo próprio, `git diff --check` e `pnpm.cmd check` com Node `v24.22.3`, com os eventos PD-65.

## 8. Decisões que continuam com o responsável

- Ratificação, total ou parcial, das cinco DP, numa nova entrada de `docs/decisions.md` que cite a D-010 e a D-019 e repita que não autoriza a SM-1.
- Nomes propostos `TAX-DEMO-A` e `tests/commerce-architecture.test.ts`, que podem receber ajuste editorial.
- Recorte da implementação (SM-1a/SM-1b) e mandato da SM-1.
- Regra de reconciliação de montante, base e imposto nas devoluções (SM-3).
- Localização das interfaces de repositório comerciais (SM-4, à luz da D-019).

## 9. Recursos temporários

- **Pasta de oráculos e registos:** `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-r1-oracles`, com `oracle-r1.mjs`, `install.log` e `check.log`. Fica fora do repositório.
- **Worktree:** `C:/KIL-WT/sm-1-d-r1`, com `node_modules`, que o Git ignora.

Nada foi eliminado nesta tarefa.
