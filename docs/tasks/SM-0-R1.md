# SM-0-R1 — Correcção dirigida da SM-0 após a revisão independente SM-0-M

- Estado: **correcções C-01 a C-10 aplicadas (documentação apenas); conferência independente em §6.** Sem merge.
- Mandato: «KIL BUSINESS — SM-0-R1 — Correcção dirigida após a revisão independente SM-0-M», decisão do responsável de 2026-12-11. Executor: Claude Code.
- Decisão registada: **[D-285](../decisions.md)**:
  - aprova a DP-SM0-01, com alteração (três entregas), e a DP-SM0-29 (a) (piloto apenas demonstrativo);
  - as outras 28 DP-SM0 **não** são ratificadas;
  - dá GO às correcções C-01 a C-10, só em documentação.
- Proibições respeitadas: nenhuma alteração de código, migrações, testes operacionais, serviços ou `apps/desktop`; não inicia código comercial, autenticação operacional, D3-A, D4, E1.08 nem facturação AGT; não usa dados comerciais nem identidade KIL SYSTEM em vez dos dados da empresa cliente.
- Regra de leitura: **(verificado)** = executado ou lido nesta sessão; **(não verificado)** = não confirmado, com o motivo.

## 1. Preparação (verificado)

| Verificação | Resultado |
| --- | --- |
| `origin` | `https://github.com/SilveiraGomes/kilsystem-business.git` |
| `git fetch origin` | executado em 2026-12-11 |
| `main` | `origin/main` = `9030e6e889b4823f2e8a85794d7caa6693707bf4` |
| Branch da proposta | `docs/sm-0-supermarket-requirements` = `4415a5a2930bc34ee5ed3ceaf58f5de4ad5d8829` (checkpoint revisto), local = remoto |
| Branch da revisão | `docs/sm-0-m-review` = `f12a3b776c8b1ff8588931384079f74b4a2bd1ca`; **não alterada** |
| Árvore | a da autoria (`C:/KIL-BUSINESS`) estava limpa |
| Worktree | isolada, `C:/KIL-WT/sm-0-r1`, branch local `docs/sm-0-r1` criada em `4415a5a`; para publicar na branch da proposta por *fast-forward*. A confirmação do *push* fica no relatório de entrega |
| Leitura integral | os cinco documentos SM-0 e a revisão SM-0-M |
| Próximo D-xxx livre | **D-285**: a última era D-284 em `docs/decisions.md`, e `git grep D-285` em todas as branches remotas não encontrou nenhuma ocorrência |
| PR #78 | não consultado pela sessão autora (a ferramenta `gh` não existe nesta máquina). A conferência independente confirmou, pela página pública, que está em rascunho (§6) |

## 2. Resumo das correcções

| ID | Correcção | Achados SM-0-M | Onde |
| --- | --- | --- | --- |
| C-01 | Estatuto (o «o quê») separado da prioridade; coluna «Entrega» D1/D2/PF; §18 com as três entregas da D-285; nenhum requisito eliminado | RV-SM0M-06, 15, 17 (parcial) | SM-0 §17, §18, §19; ui-map §2.4, §2.5, §4 |
| C-02 | Quatro mecanismos separados; SM-RQ-PAG-04 só divisão por artigos; **SM-RQ-PAG-09** divisão por valores (produto final, requisitos do Anexo C); «proibida» substituída | RV-SM0M-04 | SM-0 §4, INV-06, §17.6; DP-SM0-19; F-08; ui-map UI-POS-10 |
| C-03 | Calendário fiscal em quatro categorias de fonte; 1-1-2027 para os regimes Geral e Simplificado; excepções por regime; limiar de 25 milhões Kz como questão aberta; sem declaração de conformidade | RV-SM0M-03 | SM-0 §12.1 (F7 a F12), §12.2, PI-01; DP-SM0-29; dependências §6 |
| C-04 | Política provisória `ARIT-DEMO-1`: ordem das operações, maior resto com desempate, fusão de linhas, devolução parcial, troco. Variantes A, B e C de base e imposto. Vectores V-01 a V-19. Fluxo F-17. Critérios de PRD-11 e VND-02 | RV-SM0M-01, 02, 18 | SM-0 INV-07, INV-17, §11.1 a §11.3, §17; DP-SM0-06, 08, 14, 18; F-06, F-10, F-17 |
| C-05 | Stock negativo `BLOQUEAR` por omissão; excepções explícitas; **SM-RQ-STK-12** `OPENING_BALANCE`; fluxo F-18; tela UI-STK-09 | RV-SM0M-05 | SM-0 INV-10, §9, §10, §17.8; DP-SM0-20; F-18; ui-map |
| C-06 | Matriz única de bloqueios; DP-SM0-25 só na SM-4; condições de SM-UX, SM-1, SM-4 e SM-7; aprovação documental ≠ autorização | RV-SM0M-16, 13 | SM-0-decisions §1; dependências §4, §5 |
| C-07 | Um âmbito por permissão; `pos.limits.manage`; autorização por segundo actor (requisitos, mecanismo pendente); perfil comercial da empresa | RV-SM0M-09, 10 | SM-0 §9, CX-03; DP-SM0-14, 26; F-01 a F-03 (dados), F-10, F-17; ui-map UI-POS-06, UI-ADM-05 |
| C-08 | Idempotência ligada ao *digest* do pedido; importação por preparação e promoção curta; escalas; leitura de inteiros de 64 bits (`better-sqlite3` com `safeIntegers`) | RV-SM0M-07, 08, 19 | SM-0 INV-16, §11 pontos 8 e 9, §15, §16, ARQ-08; DP-SM0-24; F-14 |
| C-09 | Fronteira entre protótipo, testes e operação | RV-SM0M-14 | dependências §3.5; DP-SM0-27; flows §1; ui-map §5 |
| C-10 | PI-05, PI-06 e PI-08 actualizadas; novas PI-11 (registo do estabelecimento) e PI-12 (fonte fiscal da divisão por valores); etiquetas: precedência, preço codificado, peso manual proibido por omissão | RV-SM0M-11, 21 | SM-0 §12.9; DP-SM0-12 |

Quando a política não está aprovada, os documentos mostram as alternativas e o estado pendente. Por exemplo: o mecanismo do segundo actor, a variante fiscal de base e imposto, o valor *X* da importação, a leitura do limiar de 25 milhões Kz e a política de stock negativo, que é proposta e não está ratificada.

## 3. C-01 — Estatuto e prioridade

O estatuto (Aprovado, Proposto, Pendente) refere-se só à funcionalidade pretendida. A coluna «Entrega» é a prioridade de implementação e substitui a classificação OBR, DEM, SEG, FORA, PEN. Segue a SM-0-M §5, aprovada pela D-285. **Os 100 requisitos originais mantêm-se**; acrescentam-se dois (PAG-09 e STK-12), num total de 102.

Correspondência aplicada (registo do script de substituição, verificado: 11 cabeçalhos e 102 linhas alteradas):

| Prioridade anterior | Entrega | Requisitos |
| --- | --- | --- |
| OBR | D1 | ARQ-01 a 04, 07, 08, 10; EMP-01 a 06; PRD-01, 02, 04 a 06, 09, 11 a 14; BAL-03, 07; CX-01 a 03, 05; VND-01, 02, 05; PAG-01, 02, 06 a 08; STK-10; EQP-06; FIS-01 a 03; REL-01 |
| OBR | D1 com variante | ARQ-09 (catálogo de teste / oficial PF); BAL-02 (regra fictícia / real PF); EQP-01, 03 (simulador); EQP-02 (térmica / convencional PF); EQP-05 (manual / integração PF); FIS-04 (série de demonstração) |
| OBR | D2 | PRD-15, 16; VND-03, 04; DEV-01 a 04; STK-07 (OBR «sem encomenda») |
| OBR | PF | ARQ-05 (operação local real e continuidade *offline*, SM-C) |
| OBR (estrutural) | D1 (restrição) / PF (operação) | ARQ-06 |
| OBR / DEM | D1 / PF | ARQ-11 (eventos de domínio / auditoria E1.07-E) |
| OBR / SEG | D1 / D2 | STK-01 (1 local / vários); STK-02 (entrada e saída / transferência) |
| DEM | D1 | BAL-01, 05; PAG-03, 04; EQP-04 |
| DEM | D2 | CX-04; STK-04, 05; FIS-06; REL-02 |
| DEM / SEG | D2 (/ PF) | PRD-10; FIS-05 (forma D2 / fiscal PF); REL-03 (valorização PF) |
| SEG | D2 | PRD-07, 08; STK-03, 06, 08, 09 |
| SEG | PF | CX-06; PAG-05 |
| FORA | PF | ARQ-13; FIS-07 a 11 |
| FORA (eventos: OBR) | D1 (eventos) / PF | ARQ-14 |
| PEN | D1 | STK-11 (com a política proposta `BLOQUEAR`) |
| PEN | D1 / PF | PRD-03 (recusa fora do catálogo / unidades novas); BAL-06 (política provisória / regra fiscal) |
| PEN | D2 | BAL-08; DEV-05 |
| PEN | PF | ARQ-12; BAL-04; VND-06 |
| — (novo) | D1 | STK-12 |
| — (novo) | PF | PAG-09 |

**Divergência resolvida e registada.** A tabela da SM-0-M §5 põe a SM-RQ-CX-03 (supervisão) na demonstração expandida. O texto da mesma secção, e a D-285, incluem na demonstração inicial o «desconto com limite fixo e supervisor». A SM-0-R1 coloca a CX-03 na **D1**, porque sem ela a D1 não tem autorização acima do limite. Não é decisão nova: fica a indicação para o responsável confirmar. O mesmo vale para os requisitos que a tabela da SM-0-M §5 não lista (por exemplo STK-11, STK-12, EQP-01 a 06, ARQ-05, ARQ-06, ARQ-12 a 14, PRD-03, PRD-13, BAL-04, BAL-06, BAL-08, VND-06, FIS-01): foram distribuídos por proposta da SM-0-R1. A D-285 aprova as três entregas, não esta distribuição linha a linha (RV-R1-04).

**Requisitos aprovados que deixam a D1.** Os requisitos aprovados que estavam como OBR e passam a D2 ou PF continuam aprovados e no produto (por exemplo, importação, devoluções, suspensão). Só muda a entrega, conforme o recorte aprovado.

## 4. Matriz de achados da SM-0-M

| Achado | Gravidade | Estado depois da SM-0-R1 | Evidência ou pendência |
| --- | --- | --- | --- |
| RV-SM0M-01 | Alto | **Fechado** documentalmente. A relação fiscal fica pendente por natureza (PI-07) | SM-0 §11.2; DP-SM0-08; V-09, V-15 |
| RV-SM0M-02 | Alto | **Fechado** | SM-0 §11.1 (devolução parcial por arredondamento do acumulado, depois do RV-R1-02); INV-17; V-01 a V-08, V-10 a V-12, V-18, V-19; F-17; PRD-11; VND-02; DP-SM0-06, 18 |
| RV-SM0M-03 | Alto | **Fechado** documentalmente. Texto oficial do comunicado e limiar de 25 milhões Kz por verificar (PI-01) | SM-0 §12.1, §12.2; DP-SM0-29; dependências §6 |
| RV-SM0M-04 | Alto | **Fechado** | SM-RQ-PAG-04, PAG-09; DP-SM0-19; F-08; UI-POS-10; PI-12 |
| RV-SM0M-05 | Médio | **Fechado** (política proposta, não ratificada) | DP-SM0-20; INV-10; STK-11, STK-12; F-18 |
| RV-SM0M-06 | Médio | **Fechado** | SM-0 §17 (legenda), §18 |
| RV-SM0M-07 | Médio | **Fechado**. Valor *X* pendente da DP-SM0-24 | SM-0 §16; CA-14.4 |
| RV-SM0M-08 | Médio | **Fechado** | INV-16; §15; §16 |
| RV-SM0M-09 | Médio | **Fechado**. Mecanismo pendente da DP-SM0-26 | SM-0 §9; CX-03; UI-POS-06; UI-ADM-05 |
| RV-SM0M-10 | Médio | **Fechado** | SM-0 §9; DP-SM0-26; flows §1 |
| RV-SM0M-11 | Médio | **Fechado** documentalmente. PI-08 aberta | DP-SM0-12; PI-08 |
| RV-SM0M-12 | Médio | **Pendente**. Logotipo em ficheiro ou BLOB: fora de C-01 a C-10; fica para a DP-SM0-03 | — |
| RV-SM0M-13 | Médio | **Fechado** | dependências §4 (SM-1 com dados AGT por linha; política injectada) |
| RV-SM0M-14 | Médio | **Fechado** | dependências §3.5 |
| RV-SM0M-15 | Médio | **Fechado** pela D-285 | SM-0 §18 |
| RV-SM0M-16 | Baixo | **Fechado** | SM-0-decisions §1; dependências §4, §5 |
| RV-SM0M-17 | Baixo | **Parcial**: legenda «RESP; PROP» explicada. Os 17 critérios «—» restantes ficam (não exigidos por C-01 a C-10) | SM-0 §17 |
| RV-SM0M-18 | Baixo | **Fechado**. Denominação mínima do numerário não verificada | INV-07; DP-SM0-14; V-13, V-14 |
| RV-SM0M-19 | Baixo | **Fechado** | SM-0 §11 pontos 8 e 9; ARQ-08 |
| RV-SM0M-20 | Baixo | **Pendente** (DP-SM0-10 contra PRD-13): fora de C-01 a C-10 | — |
| RV-SM0M-21 | Baixo | **Registado** como PI-11. Campo do `BranchProfile` por decidir | PI-11 |
| RV-SM0M-22 | Informativo | Pendente: caminho crítico externo (Plataforma Central) | — |
| RV-SM0M-23 | Informativo | **Fechado** | ui-map §4 (STK-02, 03, 06) |
| RV-SM0M-24 | Informativo | Fora do âmbito (`E1.08.md`) | — |
| RV-SM0M-25 | Informativo | **Fechado** neste registo: os resultados escrevem-se «2 *expected fail*» | §5 |

## 5. Validação

### 5.1 Primeiro commit (`7e3d227`)

Registo histórico do primeiro commit: os números (17 vectores, 620 ligações) são os desse estado. A validação do segundo commit está em §5.2.

Executado em 2026-12-11 na worktree `C:/KIL-WT/sm-0-r1`, sobre o conteúdo das correcções C-01 a C-10, antes do primeiro commit. Node.js `v24.22.3`, igual a `.node-version`. Os *scripts* de verificação ficaram fora do repositório, no *scratchpad* da sessão.

| Verificação | Resultado |
| --- | --- |
| Requisitos (fase D.1, D.3) | **102** definidos, sem duplicados. Os **100** originais de `4415a5a` estão todos presentes; novos: PAG-09 e STK-12. Estatutos: 73 Aprovado, 21 Proposto, 8 Pendente. Todos com entrega D1, D2 ou PF |
| Decisões, fluxos, telas, pendências, vectores | 30 DP-SM0; 18 fluxos (F-01 a F-18, sequenciais); 36 telas; 12 PI; 17 vectores. Nenhum identificador referido sem definição |
| Referências a requisitos (D.2), com intervalos expandidos | 93 referidos nos seis documentos SM-0, no `project-status.md`, no `implementation-plan.md` e no `decisions.md`; 0 inexistentes |
| Cobertura de telas | todos os requisitos D1 e D2 têm tela ou estão marcados como estruturais (6 lacunas encontradas na primeira passagem, corrigidas na matriz §4 do mapa) |
| Requisitos D1 fora do campo «Requisitos» de qualquer fluxo | 17, informativo: estruturais e transversais (ARQ, EQP, FIS-01/03), PRD-03, PRD-13 e BAL-06 |
| Ligações relativas e âncoras (*slug* ao estilo do GitHub) | 620 verificadas, 0 em falta. As ligações para a SM-0-M são absolutas, para a branch `docs/sm-0-m-review`, porque o ficheiro não existe nesta branch |
| Vectores numéricos | V-01 a V-17 e o exemplo do F-17 recalculados com `decimal` do Python (precisão 60); o V-17 confirmado em `binary64` (99,9999999999986). Coincidem com a SM-0-M, Anexo A, incluindo 49 124 e 12 281 no varrimento. Depois da conferência (§6), também recalculados o V-12 revisto (0,33 + 0,34 + 0,33; linha de 0,03 em 5 unidades: 0,01 + 0,00 + 0,01 + 0,00 + 0,01), o V-18 (2,50 vs 2,45) e o V-19 (*half-up* 0,13; metade para par 0,12; `round` em `binary64` 0,12) |
| Fins de linha e espaços | 0 CR, sem BOM, 0 espaços finais, 0 caracteres de controlo nos 9 ficheiros |
| `git diff --check` (D.4), com o ficheiro novo incluído por `git add -N` | saída 0, sem avisos |
| Âmbito do diff (D.6) | só `docs/`: `decisions.md`, `implementation-plan.md`, `project-status.md` e seis ficheiros em `docs/tasks/` (um novo). Nenhum ficheiro de código, teste, migração, serviço ou `apps/desktop` |
| `pnpm.cmd install --frozen-lockfile` | saída 0 (7 s) |
| `pnpm.cmd check` #1 (D.5) | **saída 1** em 143 s: 7 *timeouts* de 5 000 ms em 4 ficheiros (`local-authentication` ×2, `identity-persistence-gate` ×2 `[G24b]` `[G25]`, `local-sessions` ×2 `[S27]` `[S28]`, `database-exclusivity` ×1 `[X03]`); 2 170 aprovados, 7 falhados, 2 *expected fail* (2 179) |
| `pnpm.cmd check` #2 | **saída 1** em 184 s: 2 *timeouts* de 5 000 ms noutros testes (`local-sessions` `[S41]` `[S42]`); 2 175 aprovados, 2 falhados, 2 *expected fail* |
| Ficheiros afectados, isolados | `local-sessions` 81/81, `local-authentication` 47/47, `identity-persistence-gate` 56/56, `database-exclusivity` 29/29; todos com saída 0 |
| `pnpm.cmd check` #3 | **saída 0**: 38/38 ficheiros, 2 177 aprovados e 2 *expected fail* (2 179), 13 *builds* concluídos, 0 *timeouts*. Duração anormal de 3 729 s: o `eslint` sozinho levou cerca de 10 minutos, com a máquina sem carga de outros processos. Causa não verificada |
| PD-65, nas três execuções | 39 avisos `[kil-test-cleanup]` (33 `retry`, 6 `gave-up`) e 9 pastas distintas, todas ausentes no fim. Perfil igual ao de referência |

**Leitura das falhas.** As duas primeiras execuções falharam só por *timeouts* de 5 s em testes de Argon2id, SQLite e sessões, e os testes afectados mudaram de uma execução para a outra. É o padrão da **PD-65** (aberta). A alteração é só documental e não toca em código nem em testes. Os ficheiros afectados passam isolados, e a terceira execução completa passou. **As falhas #1 e #2 não são declaradas aprovadas**: ficam registadas como ocorrência da PD-65, com causa não verificada.

**Não executado:**
- consulta do estado do PR #78 no GitHub: não há `gh` instalado;
- leitura do texto oficial do comunicado da AGT de Outubro de 2026: o portal devolveu uma página vazia;
- leitura do PDF da PLMJ: sem texto extraível;
- confirmação das fontes no Diário da República;
- revisão visual das tabelas no GitHub.

### 5.2 Segundo commit (correcções RV-R1)

Executado em 2026-12-11 na mesma worktree, sobre o conteúdo final, antes do segundo commit. Node.js `v24.22.3`.

| Verificação | Resultado |
| --- | --- |
| Requisitos, decisões, fluxos, telas, pendências, vectores | 102 requisitos (os 100 originais presentes; estatutos inalterados), 30 DP-SM0, 18 fluxos, 36 telas, 12 PI, **19 vectores** (V-01 a V-19). Nenhum identificador referido sem definição |
| Ligações relativas e âncoras | **622** verificadas, 0 em falta |
| Vectores revistos | V-12 (0,33 + 0,34 + 0,33; 0,03 em 5 unidades: 0,01 + 0,00 + 0,01 + 0,00 + 0,01), V-18 (2,50 vs 2,45) e V-19 (0,13 / 0,12 / 0,12) recalculados com `decimal` pela autoria e, de forma independente, pelo revisor (§6.1) |
| Fins de linha e espaços | 0 CR, sem BOM, 0 espaços finais, 0 caracteres de controlo |
| `git diff --check` | saída 0, sem avisos |
| Âmbito do diff | só `docs/`: 7 ficheiros já alterados no primeiro commit; nenhum ficheiro de código, teste, migração, serviço ou `apps/desktop` |
| `pnpm.cmd check` (#4, sobre o conteúdo final, antes de preenchida esta linha) | **saída 0** em 199 s: 38/38 ficheiros de teste, 2 177 aprovados e 2 *expected fail* (2 179), 0 *timeouts*. PD-65: 39 avisos `[kil-test-cleanup]` (6 `gave-up`), 9 pastas distintas, todas ausentes no fim; perfil igual ao de referência |

## 6. Revisão incremental independente

| Campo | Valor |
| --- | --- |
| Commit conferido | `7e3d2273c5905f482eb08cb4eabdb1680c220d11` (primeiro commit da SM-0-R1), sobre `4415a5a` |
| Worktree | `C:/KIL-WT/sm-0-r1-m`, destacada, só leitura; nenhum ficheiro do repositório alterado |
| Revisor | agente independente `kil-independent-reviewer`, sessão distinta da autora |
| Data | 2026-12-11 |
| Âmbito | conferência dirigida de C-01 a C-10, sem repetir a SM-0-M; sem `pnpm check`, a pedido, para não sobrecarregar a máquina |

**Veredicto por correcção.** Todas as referências são ao commit `7e3d227`.

| ID | Veredicto | Evidência resumida |
| --- | --- | --- |
| C-01 | **Fechada** | estatuto «só da funcionalidade pretendida» (`SM-0.md:596`, 601); coluna «Entrega»; §18 com três entregas. Os 100 IDs originais presentes e o estatuto dos 100 inalterado |
| C-02 | **Fechada** | PAG-02 a 04 e PAG-09 separados (`SM-0.md:698-705`); PAG-09 com os 10 pontos do Anexo C; «proibida» substituída (`SM-0-decisions.md:175`, `SM-0-flows.md:133`) |
| C-03 | **Fechada**, ressalva RV-R1-05 | §12.2 em quatro categorias (`SM-0.md:399-425`); F8 e F10 usados; excepções por enquadramento; sem conformidade declarada |
| C-04 | **Fechada**, ressalvas RV-R1-02 e 03 | ordem das operações, maior resto, fusão, devolução e troco (`SM-0.md:313-334`); variantes A, B e C (`:336-348`); vectores; F-17; PRD-11 e VND-02 |
| C-05 | **Fechada** | `BLOQUEAR` por omissão, excepção auditada, `OPENING_BALANCE`, STK-12, F-18, UI-STK-09; política continua proposta |
| C-06 | **Fechada** | matriz de `SM-0-decisions.md:11-32` igual linha a linha à de `SM-0-dependencies.md:96-121`; DP-SM0-25 só na SM-4 |
| C-07 | **Fechada**, ressalva RV-R1-06 | um `authorityScope` por permissão (conferido em `permission.ts`, D-149, D-153); segundo actor; `pos.limits.manage` |
| C-08 | **Fechada** | INV-16 com *digest*; importação em três fases; escalas e 64 bits; critério > 2^53 |
| C-09 | **Fechada** | tabela protótipo / testes / operação (`SM-0-dependencies.md:84-94`) |
| C-10 | **Fechada** | PI-05, 06, 08 actualizadas; PI-11, PI-12; DP-SM0-12 com precedência, preço codificado e peso manual proibido por omissão |

**Quatro Altos da SM-0-M:**
- **RV-SM0M-01:** fechado documentalmente; a relação fiscal fica na PI-07.
- **RV-SM0M-02:** fechado.
- **RV-SM0M-03:** fechado documentalmente; texto oficial e limiar ficam na PI-01.
- **RV-SM0M-04:** fechado.

**Outras verificações do revisor:**
- Nenhuma das 28 DP não ratificadas aparece como aprovada.
- A CX-03 na D1 é «defensável, sem contradição interna», mas o responsável deve confirmá-la.
- Recalculou V-01 a V-17 (os vectores existentes em `7e3d227`) e o F-17 com `decimal`: todos coincidem.
- `git diff --check 4415a5a 7e3d227` saiu com 0; o diff é só `docs/`.
- O PR #78 está em rascunho, pela página pública.
- Não executou `pnpm check` nem a revisão visual das tabelas.

**Achados novos:** nenhum Bloqueante, Alto nem Médio; 7 Baixos e 2 Informativos. Tratamento, aplicado no segundo commit da SM-0-R1:

| Achado | Gravidade | Problema | Tratamento |
| --- | --- | --- | --- |
| RV-R1-01 | Baixo | o parágrafo antigo da SM-0 em `project-status.md` ainda indicava o gate SM-0-M e PI-01 a PI-10 | **corrigido**: marcado como registo histórico, com o gate e as PI actuais |
| RV-R1-02 | Baixo | a devolução parcial `L × k / n` por devolução podia exceder a linha (0,03 em 5: 4 × 0,01 > 0,03) | **corrigido**: arredondamento do acumulado (SM-0 §11.1, DP-SM0-18, INV-17, DEV-03, CA-10.7). O V-12 passa a 0,33 + 0,34 + 0,33 e inclui o caso de 0,03 |
| RV-R1-03 | Baixo | os casos 4b e o empate 0,125 do Anexo A não eram vectores | **corrigido**: V-18 e V-19 |
| RV-R1-04 | Baixo | a D-285 acrescentava «distribuição proposta e revisível», que o mandato não diz | **corrigido**: a frase sai da D-285. SM-0 §17 e §3 desta tarefa dizem que a distribuição linha a linha é proposta da SM-0-R1, sujeita a confirmação do responsável, e listam os requisitos que a tabela da SM-0-M §5 não cobria |
| RV-R1-05 | Baixo | F8 a F12 sem URL; datas relativas («três semanas») | **corrigido**: URL em F7 a F12; datas absolutas (1-1-2027, registo de 2026-12-11). A terceira leitura do limiar (Edicom), referida pelo revisor e não lida pela SM-0-R1, fica em §12.2 (4) |
| RV-R1-06 | Baixo | `pos.drawer.open` sem segundo actor na tabela | **corrigido**: tabela alinhada com o parágrafo do segundo actor |
| RV-R1-07 | Baixo | a publicação era declarada antes de confirmada; o PR #78 aparecia como «não consultado» e também como «rascunho» | **corrigido**: «para publicar», com confirmação no relatório de entrega; estado do PR atribuído à conferência |
| RV-R1-08 | Informativo | coluna «MVP» na §14 | **corrigido**: coluna «Nas demonstrações (D1/D2)» com valores alinhados. A interface ligada ao serviço passa a «não» nas demonstrações (§3.5). A linha da balança na §15 fica alinhada com o peso manual proibido por omissão |
| RV-R1-09 | Informativo | ambiguidade entre o preço promocional (passo 2) e o passo 1 | **corrigido**: o preço promocional entra no passo 1. O escopo da idempotência fica como está (o revisor não o considera defeito) |

**Veredicto global do revisor:**
- **GO** para publicar a SM-0-R1 na branch da proposta, sem merge;
- **GO** para que o responsável possa autorizar a SM-UX, com autorização própria e a fronteira de [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional).

A conferência do tratamento dos RV-R1, depois da correcção, está na secção seguinte.

### 6.1 Conferência das correcções RV-R1

| Campo | Valor |
| --- | --- |
| Conteúdo conferido | alterações não confirmadas sobre `7e3d227` na worktree `C:/KIL-WT/sm-0-r1` (7 ficheiros em `docs/`), só leitura |
| Revisor | o mesmo agente independente `kil-independent-reviewer` |
| Data | 2026-12-11 |
| Âmbito | RV-R1-01 a 09; recálculo dos vectores revistos; estatuto das DP. Sem `pnpm check` |

**Veredicto por achado.** As linhas são as do conteúdo conferido.

| Achado | Veredicto | Evidência |
| --- | --- | --- |
| RV-R1-01 | **Fechado** | `project-status.md:11`, parágrafo marcado como registo histórico, com o gate e as PI actuais |
| RV-R1-02 | **Fechado** | regra `arred(L×(K+k)/n) − R` em `SM-0.md:334-338`, `SM-0-decisions.md:160`, INV-17, DEV-03 e CA-10.7. Da regra antiga resta só a menção explícita à regra substituída |
| RV-R1-03 | **Fechado** | V-18 e V-19 em `SM-0.md:377-378`; «V-01 a V-19» em ARQ-08, DP-SM0-06 e `SM-0-dependencies.md:105,143` |
| RV-R1-04 | **Fechado** | glosa retirada da D-285 (`decisions.md:291`); `SM-0.md:614` declara a distribuição linha a linha proposta da SM-0-R1 |
| RV-R1-05 | **Fechado**, com ressalva | URL em F7 a F12; datas absolutas; leitura da Edicom em `SM-0.md:428`. **Ressalva:** o revisor não abriu os URL; o seu estado é «não verificado pelo revisor» |
| RV-R1-06 | **Fechado** | `SM-0.md:245`, alinhado com o parágrafo da linha 265 |
| RV-R1-07 | **Fechado** | `project-status.md:4` «para publicar»; `SM-0-R1.md:25,175` |
| RV-R1-08 | **Fechado** | §14 (`SM-0.md:542-553`); §15 e BAL-07 com peso manual proibido por omissão |
| RV-R1-09 | **Fechado** | `SM-0.md:321-322`, sem contradição |

**Recálculo do revisor**, com `decimal` exacto:
- **V-12:** 0,33 + 0,34 + 0,33 = 1,00;
- **0,03 em 5 unidades:** 0,01 + 0,00 + 0,01 + 0,00 + 0,01;
- **V-18:** 2,50 / 2,45;
- **V-19:** 0,13 / 0,12 / 0,12.

Num ensaio aleatório de 20 000 casos (n de 1 a 40, L de 0,00 a 50,00), a soma das devoluções é sempre exactamente L e nenhuma devolução é negativa.

**Estatuto das DP:** nenhuma DP mudou de estatuto. Continuam aprovadas apenas a DP-SM0-01 (com alteração) e a DP-SM0-29 (a). Não há contradições novas de fundo.

**Resíduos Baixos, tratados antes do segundo commit:**
- Referências a «V-01 a V-17» nesta tarefa: as de §5.1 e de §6 ficam rotuladas como estado do primeiro commit. A tabela C-04 de §2 já indicava V-01 a V-19 no conteúdo final.
- A matriz RV-SM0M-02 (§4) passa a citar V-18, V-19 e a regra do acumulado.
- A validação do segundo commit foi registada em §5.2.

**Veredicto do revisor:** **GO** para o segundo commit e para a publicação na branch da proposta, sem merge. Não há achados Bloqueantes, Altos nem Médios.

## 7. Condições restantes para a SM-UX

1. Conferência independente da SM-0-R1 sem achados bloqueantes (§6).
2. **Autorização própria** da SM-UX pelo responsável, com a fronteira de [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional).
3. Não exige mais nenhuma DP: a DP-SM0-01 e a DP-SM0-29 (a) estão aprovadas pela D-285. As DP-SM0-04, 19 e 26 seguem como variantes desenhadas.
4. Em paralelo, sem bloquear a SM-UX: decisão comercial e jurídica sobre a validação AGT (DP-SM0-29 (c)); conversão das PI em PD, se o responsável o entender.

## 8. Descrição actualizada do PR #78

```text
docs: caderno de requisitos do Supermercado/POS (SM-0, SM-0-R1)

Proposta documental do primeiro módulo comercial, Supermercado/POS,
corrigida depois da revisão independente SM-0-M (branch
docs/sm-0-m-review):
- D-285: DP-SM0-01 aprovada com alteração (demonstração inicial,
  demonstração expandida, produto final) e DP-SM0-29 (a) (piloto apenas
  demonstrativo); as outras 28 DP-SM0 continuam propostas;
- C-01 a C-10: estatuto separado da entrega; quatro mecanismos de
  pagamento e SM-RQ-PAG-09 (divisão por valores, produto final);
  calendário fiscal revisto (1-1-2027, fontes classificadas); política
  aritmética provisória ARIT-DEMO-1 e vectores V-01 a V-19; stock
  negativo bloqueado por omissão e saldo inicial (SM-RQ-STK-12);
  matriz de bloqueios reconciliada; permissões e segundo actor;
  idempotência, importação e inteiros de 64 bits; fronteira
  demonstração/testes/operação; pendências PI-11 e PI-12.

Só documentação. Sem código, migrações, endpoints, alterações ao parser
criptográfico nem à interface desktop. Não inicia D3-A, D4, E1.08 nem
facturação AGT. Não declara conformidade AGT.
Não fazer merge sem aprovação do responsável.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```
