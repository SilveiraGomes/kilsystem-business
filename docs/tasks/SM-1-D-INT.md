# SM-1-D-INT — Fecho do Gate documental, revisões independentes e ratificação

- **Data:** 2026-12-12.
- **Estado:** pareceres independentes arquivados e decisões ratificadas pela [D-289](../decisions.md). **Sem autorização de implementação por este documento.**
- **Proposta técnica:** [SM-1-D](SM-1-D.md), [SM-1-D-R1](SM-1-D-R1.md), [SM-1-D-R2](SM-1-D-R2.md), incluindo SM-1-D-R2-E.
- **PR #82:** integrado na `main`, merge `3c536ccd4de58d329b2ba54e52aad7d5c1e99cdd`, cabeça `ae0fd877315175c77809d9754b0ce325d039c3da`.
- **PR #83:** revisão inicial SM-1-D-M integrada, merge `e2c7bf86342a785cbce91cd427b4aee9b0328c7b`.

## 1. Revisões preservadas

| Documento | Branch de origem | Commit de origem | Resultado |
| --- | --- | --- | --- |
| [SM-1-D-M](SM-1-D-M.md) | `docs/sm-1-d-review` | `56655ada1c76069d40344b031d2b7eb15eab82cf` | GO condicionado: C-01 a C-06 encerradas na R1 |
| [SM-1-D-R1-M](SM-1-D-R1-M.md) | `docs/sm-1-d-r1-review` | `c18f9e8b9f38029ef2a5a5214eb336c043b3bb74` | GO condicionado: SM1DR1M-01 a 08 encerrados na R2 |
| [SM-1-D-R2-M](SM-1-D-R2-M.md) | `docs/sm-1-d-r2-review` | `3e4d31a9e951bbf39446fabe124e2938c1200ebc` | GO condicionado: SM1DR2M-01 a 04 encerrados na R2-E |
| [SM-1-D-R2-E-M](SM-1-D-R2-E-M.md) | `docs/sm-1-d-r2-e-review` | `e06743f` | **GO final para integração documental**; só dois informativos novos |

Os três relatórios incrementais são copiados como conteúdo original integral, sem alteração; os registos históricos conservam o seu contexto temporal, mesmo quando descrevem um PR anteriormente em Draft.

## 2. Ratificação D-289

Ratificadas **DP-SM0-02**, **DP-SM0-05**, **DP-SM0-06 apenas demonstrativa**, **DP-SM0-08 apenas demonstrativa** e **DP-SM0-09 para o recorte inicial**, conforme a SM-1-D corrigida e o conteúdo de [D-289](../decisions.md). A delimitação da D-019 refere-se somente aos contratos comerciais em `packages/commerce`; a D-010 e as demais decisões históricas mantêm-se.

Permanece expressamente **NO-GO** para qualquer implementação por efeito da ratificação documental. SM-1a requer mandato próprio. A SM-1b requer outro mandato posterior. SM-F e conformidade fiscal AGT não estão aprovadas.

## 3. Pendências transferidas

- **SM1DR2EM-01:** distinguir identificador ausente de valor `null` presente, com ensaios negativos na SM-1a (D-289).
- **SM1DR2EM-02:** estabelecer a precedência dos erros de `allocate` entre partes com falhas distintas, por validações globais em etapas (D-289).
- **SM1-PEND-01:** desconto percentual de documento exigido pela SM-RQ-PRD-11 continua aprovado como requisito, mas sem regra aritmética decidida para o primeiro recorte.
- **PI-07**, **DP-SM0-07**, componentes fiscais da DP-SM0-06/08, **SM-3** (reconciliação total/base/imposto na devolução), interfaces de repositório da **SM-4**.

## 4. Evidência e limites

A revisão SM-1-D-R2-E-M documenta Node v24.22.3, 2 177 testes aprovados, duas falhas esperadas e 13 builds, com 39 eventos de limpeza PD-65 e zero timeouts na execução final. Isto é **evidência da revisão remota**; este fecho apenas documental não reexecuta `pnpm check` nem declara execução de código SM-1. O diff deste fecho contém apenas relatórios de revisão, decisão e estado documental. Sem dependências, alterações operacionais ou migrações.
