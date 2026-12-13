# SM-1a-INT — Integração do núcleo comercial e arquivo da revisão

- **Data:** 2026-12-13.
- **Estado:** SM-1a implementada e integrada na `main`; PR #86, merge `a5ca755a50e44f2fc7be349c76c765148a5a642d`.
- **Base ratificada:** [D-289](../decisions.md) (contratos comerciais) e [D-290](../decisions.md) (autorização restrita de SM-1a).
- **Escopo efectivamente integrado:** `packages/commerce` M1+M2, alterações F1 e teste PO-04 F2; políticas `ARIT-DEMO-1` e `TAX-DEMO-A` **apenas demonstrativas**.

## Pareceres originais arquivados

| Documento | Autor/revisor | Branch | SHA original | Resultado |
| --- | --- | --- | --- | --- |
| [SM-1a-M](SM-1a-M.md) | Codex | `review/sm-1a-independent` | `08f503b16120f3110254b845b8c9e35df9c2288b` | GO condicionado, achado RV-SM1AM-01 (Baixo) |
| [SM-1a-F1-M](SM-1a-F1-M.md) | Revisor Claude Code em worktree separada da autoria | `review/sm-1a-f1-independent` | `857a1754765193b4f260186cbffea7c90992ae7f` | GO para RV-SM1AM-01 e integração, RV-F1M-01 Baixo não bloqueante, RV-F1M-02 Informativo |

Os dois relatórios foram preservados **sem nenhuma alteração de conteúdo**. O segundo revisor foi um agente Claude iniciado da sessão da autoria, pelo que a sua independência operacional não equivale à revisão Codex original.

## Fecho F1 e F2

- **F1:** commit `bd10e8ecec5adc7820f9f449da458a505931d298` eliminou a retenção da porta mutável original em `policy.taxBreakdown`; a fachada própria e a referência capturada são congeladas. A revisão incremental confirmou a correcção.
- **F2:** commit `62235e9e4e0637a3692b675b1e477f7f3b25fdc7` acrescentou PO-04 com `TAX-DEMO-X` v3 e detectou a mutação M7, mantendo o código de produção intacto. RV-F1M-01 ficou encerrado, sem nova revisão externa completa deste único teste.
- **Validação F2 reportada pelo executor:** `commerce` 97/97; `pnpm.cmd check` #1 falhou por 4 timeouts intermitentes PD-65 em testes SQLite não alterados; os 4 ficheiros passaram isolados 430/430; `pnpm.cmd check` #2 passou 2 274 + 2 esperadas e 14 builds com Node 24.22.3. Não se ocultam estas falhas.

## Fronteiras e próxima etapa

- **SM-1a concluída:** domínio comercial puro, sem base de dados, serviços, desktop, equipamento real ou operação fiscal real.
- **SM-1b não autorizada para implementação por este arquivo.** A preparação do escopo deve consultar [SM-0 §11.1](SM-0.md), [SM-0-flows F-06](SM-0-flows.md), [SM-1-D](SM-1-D.md) e a D-289.
- **CM-A05:** o teste arquitectural da SM-1a proíbe consumidores de `commerce` apenas no incremento original. A futura SM-1b deverá adaptá-lo para permitir **`retail-supermarket -> commerce`**, mantendo a proibição de dependências inversas/sectoriais em `commerce`.
- **RV-F1M-02:** a fachada pública `TaxBreakdownPolicy` não promete `classification`; os consumidores futuros não a devem pressupor. `policy.classification` continua `DEMONSTRATION`.
- **Permanecem fora:** SM1-PEND-01 (desconto documental percentual), SM-3, SM-4, SM-F, regras fiscais reais, integrações de balança, impressão e emissão.

Este arquivo não reexecutou testes ou alterou código; o único objectivo é preservar evidências e fixar o estado do gate depois do merge aprovado do PR #86.
