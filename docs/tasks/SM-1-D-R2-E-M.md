# SM-1-D-R2-E-M — Conferência independente do fecho editorial da SM-1-D

- **Revisor:** `kil-independent-reviewer` (Claude Code). **Data:** 2026-12-12.
- **Objecto:** branch `docs/sm-1-domain-decisions` (PR #82, Draft), commit `ae0fd877315175c77809d9754b0ce325d039c3da`; `git ls-remote origin refs/heads/docs/sm-1-domain-decisions` devolve o mesmo SHA que a cabeça da worktree.
- **Base da comparação:** `a7de4cbbd6c5d22f88803d1492eda528d873bef9`. Diff `a7de4cb..ae0fd87`: três ficheiros (`docs/project-status.md`, `docs/tasks/SM-1-D.md`, `docs/tasks/SM-1-D-R2.md`), 139 inserções e 35 eliminações.
- **Relatório anterior:** `docs/tasks/SM-1-D-R2-M.md`, branch `docs/sm-1-d-r2-review`, commit `3e4d31a9e951bbf39446fabe124e2938c1200ebc` (achados SM1DR2M-01 a 04).
- **Worktree:** `C:/KIL-WT/sm-1-d-r2-e-m`, branch `docs/sm-1-d-r2-e-review`. Âmbito: só os quatro ajustes e a ausência de regressões contratuais.

## 1. Veredicto

**GO final para integração documental.** Os quatro achados estão fechados, não surgiu nenhum defeito Médio ou superior e o `pnpm.cmd check` passou à primeira. Os dois pontos novos são Informativos.

## 2. Matriz de encerramento

| Achado | Gravidade | Estado | Evidência |
| --- | --- | --- | --- |
| SM1DR2M-01 — mutação equivalente de `new.target` | Baixo | **Fechado** | SM-1-D §11, critério 8: é obrigatório detectar a remoção da verificação do símbolo (I-02 ou I-03); a remoção isolada de `new.target` é mutação equivalente e «não se exige a detecção de mutações equivalentes». §4.1, regra 5, diz o mesmo: defesa adicional, porque a regra 3 recusa antes. As duas formulações são coerentes entre si e com o código de referência (a verificação do símbolo precede `new.target`) |
| SM1DR2M-02 — validação de entradas | Baixo | **Fechado** | Ver §3.2 |
| SM1DR2M-03 — protecção da classe e do protótipo | Informativo | **Fechado** | Ver §3.3 |
| SM1DR2M-04 — decisões históricas D-010 e D-019 | Informativo | **Fechado** | §3.1 (lista de quatro pontos da ratificação) e §12 (DP-SM0-02 e DP-SM0-05) citam D-010 e D-019, preservam as duas entradas e dizem que a delimitação só tem efeito normativo depois da ratificação. `git diff a7de4cb..ae0fd87 -- docs/decisions.md` não devolve nada |

## 3. Evidências

### 3.1 Ambiente e integridade

- `node --version` = `v24.22.3`. `git diff --check a7de4cb..ae0fd87`: saída 0, sem saída. `git diff --check` na worktree: saída 0.
- `docs/decisions.md` e todo o código ausentes do diff; nenhum `package.json`, `pnpm-lock.yaml` ou ficheiro de `apps/` ou `packages/` alterado.
- V-01 a V-19 (linhas 725 a 743 de `docs/tasks/SM-1-D.md`): nenhuma linha aparece no diff, por isso os resultados esperados estão inalterados. Do diff à matriz da §9.4 só aparecem as linhas das razões `out-of-range`, `invalid-reference`, `invalid-instance` e `unit-not-allowed`, que ganharam vectores.
- SHA-256 de `docs/tasks/SM-1-D.md` na cabeça revista: `B2B017D9E0C83F40C75F0E00620EBB9DB1CF850CFD75C5866970B4565A7A352C`.

### 3.2 SM1DR2M-02, contra o código de `packages/shared-types/src`

- **`parse` (§4.2, passo 0):** `typeof` primitivo `string` antes do comprimento, da gramática e de `BigInt`; recusa `number`, `bigint`, `null`, `undefined`, `new String('5')` e objectos com `toString`/`valueOf`/`Symbol.toPrimitive` com `invalid-instance`. A frase «nenhuma conversão implícita» cobre fábricas, operações e mensagens. I-08 inclui o contador de chamadas a `toString`. Correcto.
- **`fromDto` (§4.2):** cinco passos ordenados (não nulo e não lista; leitura única; campo ausente ou não `string` → `invalid-instance`; moeda e unidade; gramática). DTO-02 cobre `null`, `undefined`, cadeia, lista, campo em falta, `350`, `350n`, objecto com `toString` e unidade `KGS` (`unit-not-allowed`). Correcto e sem lacuna.
- **`allocate` (§4.4):** `weight` só `bigint`; `1`, `'1'` e `null` → `invalid-instance`; `-1n` → `negative-weight`; acima de `INT64_MAX` → `out-of-range`; `INT64_MAX` aceite (A-03). A nova ordem é: forma, vazio, posição inválida, peso (tipo, sinal, limite), posição repetida. Os vectores existentes A-01 (pesos zero, partes vazias), A-02 (`-1n`), POS-01 (posição inválida) e POS-02 (posição repetida) têm uma única falha cada, pelo que a ordem não altera nenhum resultado. Só se alteraria um caso com duas falhas simultâneas (posição repetida e peso negativo), que nenhum vector existente define.
- **`tenantId` (§4.3, §4.5):** `parseTenantId` → `parseUuid` aplica `toLowerCase` a `string` e exige a forma canónica com versão 1 a 8 e variante RFC 9562 (exclui o UUID nulo). Logo: `''`, `'abc'`, UUID nulo e `number` recusados; o mesmo UUID em maiúsculas é aceite e normalizado. Isto confirma T-03, incluindo o caso positivo de comparação após normalização.
- **`productId`, `priceListId`, `promotionId`:** `parseRequiredText` exige `string`, faz `trim`, recusa vazio e acima de `MAX_TEXT_LENGTH` = 255. Logo `''`, `'   '`, 256 caracteres não brancos e não `string` são recusados (E-08). A cópia guarda o valor devolvido (aparado), como a §4.3 diz.
- **`TenantContextError`:** `assertTenantContext` lança `missing` (ausente) ou `invalid`; a §4.3 atribui-o à composição, antes de `commerce`, e `commerce` não cria código novo. Coerente com `tenant-context.ts` e `errors.ts`.
- **R-04 e §4.4 (`K`):** `K` que não seja `bigint` → `invalid-instance`; `K < 0` ou `> INT64_MAX` → `out-of-range`; R-03 mantém `-1n` → `out-of-range`. Coerente (linha 509 e linha 559).
- **27 razões:** a lista da §4.6 tem 9 + 4 + 6 + 6 + 2 = 27 razões; a matriz da §9.4 tem 27 linhas (linhas 823 a 849); o diff não acrescenta nem retira nenhuma. O parágrafo novo da §9.4 confirma que I-09 falha por `TypeError` da linguagem, não por razão de `CommerceDomainError`.
- **Ordem da etapa 0 (§4.5):** o passo 1 exclui `priceVersion`, que só é verificado no passo 7 com `price-version-missing`; os identificadores presentes mas recusados dão `invalid-reference` no passo 2; ausentes dão `invalid-instance` no passo 1. A ordem é determinística e sem sobreposição entre `invalid-instance`, `invalid-reference` e `price-version-missing` para um único defeito.

### 3.3 SM1DR2M-03, prova própria

Prova pontual, fora do repositório (`p.mts`, compilada com o TypeScript 5.9.3 do repositório, executada com Node `v24.22.3`): classe `Money` com símbolo não exportado, `new.target`, marca privada `#minorUnits in value` dentro de um bloco `static` que atribui a uma variável `let isMoney` do módulo, e `Object.freeze(Money.prototype)` e `Object.freeze(Money)` a seguir. Resultados:

| Tentativa | Resultado |
| --- | --- |
| reatribuir `Money.fromMinorUnits` | `TypeError` (propriedade só de leitura) |
| acrescentar membro estático | `TypeError` (objecto não extensível) |
| redefinir o acessor do protótipo | `TypeError` |
| `Object.setPrototypeOf(Money.prototype, …)` | `TypeError` |
| construção directa, subclasse, literal forjado, `Object.create(Money.prototype)` | `invalid-instance` (recusados) |
| `isMoney` em `Money` ou em `Money.prototype` | ausente |
| soma legítima 2 + 3 | `5n` |

Conclusão: o congelamento da classe e do protótipo é viável com o bloco `static`, a verificação de marca fica privada do módulo e não há método público substituível como única garantia. A compilação `--strict` do corpo da classe e do bloco `static` não deu erro; o único erro (TS2554, linha 38) vem de uma linha de tentativa de ataque do meu próprio ficheiro de ensaio (`new S(...)` com argumentos numa subclasse de `any`), sem relação com a forma de referência. I-09 descreve estas mesmas tentativas e o resultado esperado (`TypeError`, sem verificação de marca pública, objectos forjados ainda recusados e instâncias legítimas aceites). O critério 3 e o risco da §10 foram actualizados. Nota: o texto da mensagem de `TypeError` do Node para a reatribuição inclui o código-fonte da classe; é comportamento do motor e não afecta a decisão.

### 3.4 `pnpm.cmd check` (worktree `C:/KIL-WT/sm-1-d-r2-e-m`)

- `pnpm.cmd install --frozen-lockfile`: saída 0.
- `pnpm.cmd check`: **saída 0 à primeira**, sem repetições. 38 ficheiros de teste aprovados (38); **2 177 testes aprovados e 2 *expected fail* (2 179)**; 13 `Done` de *build*; duração dos testes 69,72 s. Isto é igual ao que o autor declarou. Nenhuma falha, nenhum *timeout*; **sem ocorrência de PD-65** (nenhum teste falhou por *timeout* de 5 s). Limites e configurações de teste não foram tocados.
- **Eventos `[kil-test-cleanup]`:** 39 (33 `retry` e 6 `gave-up`). Os 9 directórios `kil-business-infra-*` citados (`z42vbo`, `cwRXeK`, `yPcmNa`, `vcXoPa`, `H80Upc`, `xL4XUL`, `9rWbFt`, `o23Sn6`, `2ZPMLF`) foram verificados com `Test-Path -LiteralPath`: **todos ausentes**.
- Após o check, `git status -sb` limpo (só `node_modules`, ignorado pelo Git).

### 3.5 Recursos temporários criados por esta revisão

- `C:\Users\silve\AppData\Local\Temp\claude\s\941352921947\scratchpad\sm-1-d-r2-e-m-oracles\` com `install.log`, `check.log`, `p.mts` e `out\p.mjs`. Nada foi eliminado. `node_modules` da worktree foi criado pelo `pnpm.cmd install` e mantém-se.
- Nada alterado fora da worktree de revisão; a worktree da autoria `C:/KIL-WT/sm-1-d-r2` e o checkout `C:/KIL-BUSINESS` não foram tocados.

## 4. Problemas novos

| ID | Gravidade | Descrição | Proposta |
| --- | --- | --- | --- |
| SM1DR2EM-01 | Informativo | A §4.3 e a §4.5 distinguem «ausente → `invalid-instance`» de «presente mas recusado → `invalid-reference`». Não dizem se `null` conta como ausente ou como presente: pela leitura natural, `undefined` é ausente e `null` é presente, logo `null` num identificador dá `invalid-reference`. T-03 e E-08 não incluem `null`. | Na SM-1a, fixar por um vector que `null` dá `invalid-reference` (ou `invalid-instance`); não bloqueia a ratificação |
| SM1DR2EM-02 | Informativo | Em `allocate` a ordem das regras é descrita por tipo de falha, não por parte. Com várias partes, a primeira falha global pode depender de se a validação percorre «por regra» ou «por parte». Só afecta entradas com duas falhas diferentes em partes distintas; nenhum vector define este caso. | Fixar na SM-1a que cada regra percorre todas as partes antes da regra seguinte (já é o que a lista numerada sugere) |

Nenhum defeito Crítico, Alto, Médio ou Baixo.

## 5. Parecer conclusivo

O diff `a7de4cb..ae0fd87` é exclusivamente documental, não altera `docs/decisions.md`, não toca em V-01 a V-19, mantém as 27 razões de erro e fecha SM1DR2M-01 a 04 com texto coerente com os contratos reais de `shared-types` (`parseTenantId`, `parseRequiredText`, `TenantContextError`) e com uma prova própria de que o congelamento da classe e do protótipo com verificação de marca privada do módulo é viável. `pnpm.cmd check` passou à primeira com Node 24.22.3.

**Recomendação: GO final para integração documental do PR #82**, seguido da ratificação, pelo responsável, das cinco DP (DP-SM0-02, 05, 06 parte demonstrativa, 08 parte demonstrativa e 09), numa entrada nova de `docs/decisions.md` que cite a D-010 e a D-019. Esta revisão não ratifica nenhuma DP, não autoriza a SM-1 (continua em NO-GO até autorização própria), não fez merge e não alterou a branch da autoria. Os dois Informativos podem ser tratados na SM-1a, sem nova ronda de correcções.

## 6. Não verificado

- Nada de código foi implementado nem testado (não existe implementação da SM-1); os vectores novos (I-08, I-09, DTO-02, A-03, E-08, T-03, R-04) são verificados só por leitura contra os contratos existentes e, no caso de I-09, por prova própria.
- Fontes externas não foram consultadas: esta conferência não cita fontes normativas novas.
