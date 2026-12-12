# SM-1a — Implementação restrita do núcleo comercial puro (`commerce`)

- **Estado:** **GO de implementação pela [D-290](../decisions.md)**; ainda não implementado. O merge e o avanço para SM-1b continuam a exigir decisões separadas.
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
