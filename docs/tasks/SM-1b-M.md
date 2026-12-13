# SM-1b-M — Revisão independente de M1 + M2

- **Data:** 2026-12-13.
- **Revisor:** Codex, em sessão independente da autoria.
- **PR auditado:** [#89](https://github.com/SilveiraGomes/kilsystem-business/pull/89), em Draft.
- **Base fixa:** `a12756965056fea614251094585ac0f492d18cbc`.
- **Commit auditado:** `21397216f1b9a6b8dc3e02fa2314b1cb9fa8b736` (M1 `d08d93b4886c79917889273ffab1012152fd0db4`, M2 `2139721`).
- **Branch de revisão:** `review/sm-1b-independent`, criada exactamente no commit auditado, em worktree própria.
- **Âmbito:** incremento conjunto `a127569..2139721`; nenhum commit posterior foi misturado.

## 1. Veredicto

**GO técnico para o conjunto M1 + M2, sem achado bloqueante.**

Não foram encontrados defeitos de código com severidade Crítica, Alta, Média ou Baixa. A extensão `validateReadings` reutiliza apenas a etapa 0 do núcleo comercial; a fusão sectorial conserva os contratos de tenant, instâncias opacas, exactidão monetária, posições, proveniência e overflow; os testes arquitecturais fixam a direcção das dependências e a superfície pública.

Este GO é um parecer técnico sobre o commit fixo. **Não autoriza merge.** A integração do PR #89 continua dependente de GO expresso e posterior do responsável. Também não autoriza SM-2/SM-3/SM-4/SM-F, fiscalidade real, POS operacional, SQLite, serviços, desktop, stock, pagamentos, impressão ou dispositivos.

## 2. Achados e observações classificados

| ID | Classe | Bloqueia | Resultado |
| --- | --- | --- | --- |
| SM1BM-I01 | Informativo — fronteira de confiança | Não | `mergeUnitReadings` confia semanticamente no `validateReadings` da política injectada. Uma sonda com política deliberadamente hostil devolveu uma linha de B num contexto de A e uma quantidade plana forjada; o sector aceitou ambas porque a política mentiu sobre a validação. Com `createAritDemo1Policy`, as mesmas entradas são recusadas por `tenant-mismatch` e `invalid-instance`. Não existe neste incremento composição, transporte ou entrada que permita a um cliente escolher a política; portanto não foi demonstrada vulnerabilidade através de dados empresariais. A futura composição tem de injectar uma política fixa e confiável e nunca aceitar a implementação da política do cliente. |
| SM1BM-I02 | Informativo — O-M1-01 | Não | Confirmou-se a necessidade preexistente de criar `dist` antes do lint tipado numa worktree nova. A ordem mandatada foi respeitada: instalação limpa, `build` com saída 0 e só depois `check`. Nenhuma configuração foi alterada. |
| SM1BM-I03 | Informativo — O-M2-01 | Não | `sameUnitSpec` compara unidade e conjunto de `inputUnits`, mas a diferença genuína entre dois `ProductUnitSpec` de `UN` não é construível: a fábrica só admite `['UN']`. A defesa permanece coerente; objectos forjados são recusados antes de agrupar. |

### 2.1 Leitura de SM1BM-I01

`CommercialArithmeticPolicy` é uma porta injectável e estrutural. A função sectorial não possui uma marca pública que lhe permita provar a origem da implementação sem contrariar a decisão de manter privadas as marcas do núcleo. Assim, o resultado acima é registado como **pré-condição explícita de composição confiável**, não como isolamento de tenant aprovado para uma política arbitrária. Se no futuro a política se tornar seleccionável por pedido, plugin não confiável ou dados do cliente, SM1BM-I01 deve ser reclassificado como defeito de segurança antes de qualquer operação.

## 3. Conferência do código e dos contratos

### 3.1 Âmbito e histórico

- `origin` foi confirmado como `https://github.com/SilveiraGomes/kilsystem-business.git`.
- Após `git fetch origin`, `origin/main` era exactamente `a12756965056fea614251094585ac0f492d18cbc` e `origin/feat/sm-1b-retail-line-merge` era exactamente `21397216f1b9a6b8dc3e02fa2314b1cb9fa8b736`.
- A cadeia é linear e separa os checkpoints: `a127569` → `d08d93b` → `2139721`.
- Foram auditados os 15 ficheiros alterados: documentação da tarefa/estado, quatro ficheiros de `commerce`, novo pacote `retail-supermarket`, lockfile e quatro ficheiros de testes/arquitectura.
- O lockfile acrescenta somente o importador do novo pacote, com ligações de workspace para `commerce` e `shared-types`; nenhuma dependência externa foi introduzida.
- Não há alteração a `database`, `fiscal`, serviços, aplicações, persistência ou contratos operacionais.

### 3.2 M1 — segurança L-01 e `validateReadings`

- `validateDemonstrationReadings` lê apenas `tenantId`, `currency` e `lines`, acrescenta internamente `DocumentDiscount.NONE` congelado e chama a mesma `validateDocument` da etapa 0.
- O contexto de leitura é `Pick<DocumentPolicyContext, 'arithmeticPolicy' | 'taxBreakdownPolicy'>`. A função `splitIncludedTax` não existe nesse contexto e não fica alcançável por `validateReadings`.
- As etapas monetárias (`lineAmounts`, desconto documental, rateio, decomposição de imposto e totais) permanecem depois da validação e não são chamadas por esta operação.
- A validação continua a copiar os campos uma vez, validar as instâncias opacas privadas, normalizar tenants e identificadores, verificar tenant, moeda, unidade, posição e referências de política, e devolver linhas próprias congeladas.
- A lista de 27 razões de erro e as 18 exportações de execução de `commerce` não mudaram. O único contrato público aditivo é o tipo `CommercialReadingsInput` e o método da política.
- Porta instrumentada, valores monetariamente não representáveis e desconto de linha excessivo confirmaram que a validação estrutural não chama a porta nem antecipa erros das fases monetárias.

### 3.3 M2 — fusão, posições, overflow e dinheiro

- Só linhas `UN`, com `unitSpec.commercialUnit === 'UN'` e desconto `NONE`/`PERCENT`, são elegíveis. `KG`, `L` e `LineDiscount.AMOUNT` permanecem sempre separados.
- A chave compara por valor normalizado: tenants da linha e do preço, produto, `ProductUnitSpec`, lista e versão de preço, `UnitPrice`, promoção, desconto percentual, taxa/classificação e as duas referências versionadas. Quantidade e posição ficam correctamente fora da chave.
- A relação é transitiva e não depende da identidade de objectos. O caso A/B/A não adjacente foi confirmado, incluindo normalização de produto, lista e promoção e separação por uma única versão de preço diferente.
- A ordem da saída é a primeira ocorrência do grupo; a linha usa a menor `originalPosition`; `sourcePositions` contém cada origem uma vez e fica ordenada e congelada.
- Toda a lista é validada antes do agrupamento. Uma quantidade forjada na terceira linha venceu, com `invalid-instance` e campo exacto, um overflow que as duas primeiras linhas produziriam; isto confirma a precedência da etapa 0.
- A soma usa exclusivamente `bigint`. Foram confirmados `2^53 + 1 + 2 = 2^53 + 3`, o limite `INT64_MAX` e `arithmetic-overflow` no índice da primeira leitura que excede o limite.
- O sector não calcula dinheiro. Os cálculos posteriores por `commerce`, a partir da saída real de `mergeUnitReadings`, reproduziram V-01, V-08 e CA-06.7.

### 3.4 Arquitectura

- `retail-supermarket -> commerce` e `retail-supermarket -> shared-types` usam `workspace:*`; não existe dependência inversa nem ciclo.
- CM-A05 identifica exactamente um consumidor de `commerce`. CM-A06 fixa os membros da política sem publicar verificadores de marca.
- RS-A fixa raiz única, `source`/`types`/`default`, `sideEffects: false`, imports permitidos, ausência de I/O/relógio/aleatoriedade/`number` monetário, API pública exacta e pacote sectorial folha.
- O `pnpm-lock.yaml` e os manifestos são coerentes com 16 projectos de workspace e 15 projectos com `build`.

## 4. Provas executadas nesta sessão

Todos os comandos válidos abaixo usaram Node `v24.22.3`, pela instalação local documentada, e pnpm `9.15.9`. Uma primeira tentativa com o Node do sistema `v20.16.0` foi recusada por `engine-strict`; não conta como validação e não alterou a configuração global.

| Prova | Resultado verificado |
| --- | --- |
| `pnpm.cmd install --frozen-lockfile` na worktree nova | Saída 0; 398 pacotes reutilizados, lockfile sem alteração. |
| `pnpm.cmd build` **antes** do check | Saída 0; 15 projectos com build, incluindo `commerce` e `retail-supermarket`. |
| Oito ficheiros dirigidos (`commerce` + `retail-supermarket`, CM-A e RS-A) | 8 ficheiros, **139/139** testes aprovados. Abrange VR-01..VR-14, SM1B-01..22, P1, CM-A05/06 e RS-A. |
| Sonda adversarial própria sobre `dist` | **16/16**: A/B/A, normalização, versão diferente, posição mínima, proveniência, congelação profunda, exactidão acima de `2^53`, precedência estrutural, tenant, instância forjada, API e fronteira de política hostil. |
| Smoke próprio sobre `dist` | **14/14**: V-01 `1,00` contra `0,99`; V-08 imposto `128,95` contra `128,97`, total `1.050,00`; CA-06.7 total `700,00`, base `614,03`, imposto `85,97` contra `85,98`; todas as fusões feitas por `mergeUnitReadings`. |
| `pnpm.cmd check` | Saída 0: lint e typecheck aprovados; **46 ficheiros, 2.316 aprovados + 2 expected fail**; 15 builds. |
| `git diff --check a127569..2139721` | Saída 0. |
| Estado antes de redigir o relatório | Branch de revisão no commit fixo e árvore limpa; worktree da autoria não foi alterada. |

### 4.1 PD-65 e recursos temporários

- `check`: **0 timeouts**.
- 39 eventos `[kil-test-cleanup]`: 21 `EPERM`, 11 `ENOTEMPTY`, 7 `EBUSY`; 33 `retry` e 6 `gave-up`.
- Foram extraídos nove caminhos literais `kil-business-infra-*`; todos estavam ausentes no fim.
- Log temporário: `C:/Users/silve/AppData/Local/Temp/kil-sm1b-m-review-20261213/check.log`, SHA-256 `AF53203C0B31BF3460113A810DBEF4EBD374EE42A5CF345EFC2E17F1164E037D`; pasta removida por caminho literal e ausência confirmada.
- Sonda adversarial: `C:/KIL-BUSINESS/.codex-sm1b-review-20261213/sm1b-adversarial.mjs`, SHA-256 `A9772D214649D28FF722D5866F2AD456BB671C83F5385633F8357D4502996D0B`; removida e ausência confirmada.
- Smoke do `dist`: `C:/KIL-BUSINESS/.codex-sm1b-review-20261213/sm1b-dist-smoke.mjs`, SHA-256 `A2D573DCB8EA8E092B30BE55109B35840217FFAB859842B48637D64C071072F4`; removido e ausência confirmada.
- Não foram removidos recursos de outras sessões e não foram alterados limites de timeout, workers ou heap.

## 5. Mutações e limitações

As 17 mutações M2 declaradas no §6.4 de `SM-1b.md` foram conferidas contra o diff e os testes: cada alteração possui uma asserção específica e coerente (validação prévia, `AMOUNT`, KG/L, posição mínima, identidade de preço, `number`, duplicadas, razão de overflow, congelação, ordenação da proveniência, versão, taxa, promoção, ordem, dependência inversa, import proibido e export adicional). As cinco mutações M1 têm igualmente cobertura dirigida em VR e CM-A06.

Os scripts `mutate.mjs` e as cópias `.orig` ficaram fora do repositório na sessão do autor; por isso **as 17 execuções de mutantes não foram repetidas** nesta revisão. O resultado `17/17` do autor não é reivindicado como reexecutado. A revisão compensou parcialmente esta limitação com as duas sondas próprias compiladas e com a suite dirigida de 139 testes.

Não foram executados ensaios fiscais reais, AGT, POS, persistência, serviços ou dispositivos, pois estão expressamente fora do âmbito e continuam sem autorização.

## 6. Condições para integração do PR #89

1. O responsável deve emitir GO expresso de merge depois de apreciar este relatório.
2. O commit a integrar tem de permanecer `21397216f1b9a6b8dc3e02fa2314b1cb9fa8b736`. Qualquer avanço funcional da branch exige nova revisão do incremento adicional.
3. A futura composição deve fornecer o tenant autenticado e uma instância de política confiável, criada/configurada pelo sistema; a implementação de `CommercialArithmeticPolicy` não pode vir do pedido ou de código não confiável.
4. O alcance continua exclusivamente demonstrativo; não há validade fiscal nem autorização operacional.

Cumpridas estas condições de governação, o parecer técnico para M1 + M2 é **GO**.
