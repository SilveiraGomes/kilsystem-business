# SM-0-M — Revisão independente do caderno de requisitos do Supermercado/POS

- Estado: **revisão concluída — veredicto GO condicionado** (ver §1). Documento de revisão; **não altera** a proposta SM-0, não regista decisões e não autoriza implementação. As decisões DP-SM0-01 a DP-SM0-30 continuam **todas por ratificar**.
- Objecto revisto: [SM-0](SM-0.md), [SM-0-decisions](SM-0-decisions.md), [SM-0-flows](SM-0-flows.md), [SM-0-ui-map](SM-0-ui-map.md) e [SM-0-dependencies](SM-0-dependencies.md), mais as alterações a `docs/implementation-plan.md` e `docs/project-status.md` do mesmo commit.
- Escala de gravidade (a do repositório): **Bloqueante** (impede o merge ou o passo seguinte), **Alto**, **Médio**, **Baixo**, **Informativo**. «Crítico», no pedido do responsável, corresponde a **Bloqueante**: não há nenhum.
- Regra de leitura: **(verificado)** = lido no repositório ou executado nesta revisão; **(fonte secundária)** = lido em texto não oficial; **(não verificado)** = não confirmado, com o motivo.

## Metadados

| Campo | Valor |
| --- | --- |
| Branch revista | `docs/sm-0-supermarket-requirements` (PR #78, Draft) |
| Checkpoint revisto | `4415a5a2930bc34ee5ed3ceaf58f5de4ad5d8829`; local = remoto (`git ls-remote origin` confirmado nesta revisão) |
| `main` | `origin/main` = `9030e6e889b4823f2e8a85794d7caa6693707bf4` (confirmado por `git ls-remote`); a SM-0 tem um único commit sobre a `main` |
| Worktree da revisão | `C:/KIL-WT/sm-0-m`, branch `docs/sm-0-m-review` em `4415a5a` |
| Data | 2026-12-11 |
| Revisor | sessão independente `kil-independent-reviewer` (distinta da sessão autora) |
| Ambiente | Node.js `v24.22.3` (`.node-version`), pnpm 9.15.9, Windows |
| Artefacto | só este ficheiro; nenhum ficheiro da proposta, decisão ou código foi alterado; sem commit, *push* nem merge |

## 1. Veredicto geral

**GO condicionado**, por âmbito:

| Âmbito | Parecer | Condição |
| --- | --- | --- |
| Integrar a SM-0 como **proposta documental** (sem registar decisões) | **GO**, depois das correcções obrigatórias C-01 a C-06 (§7) | São todas documentais e pequenas |
| Iniciar a **SM-UX** (design e protótipo isolado, dados fictícios, sem tocar em `apps/desktop`) | **GO condicionado** | DP-SM0-01 ratificada **com alteração** (recorte em duas entregas, §5); C-01 e C-02 feitas; autorização própria da SM-UX com a fronteira da §6. Nenhuma das outras 29 DP é necessária |
| Domínio puro e simuladores (SM-1 a SM-3) | **GO condicionado**, depois de autorização própria | DP-SM0-02, 05, 06 e 08 ratificadas **com alteração**; os casos do Anexo A passam a vectores de teste |
| Ratificação das 30 DP em bloco | **NO-GO** | Recomendações em §4: 9 ratificar como estão, 17 ratificar com alteração, 4 adiar |
| Persistência SM (migrações, repositórios) | **NO-GO** | DP-SM0-25, 03, 10 (e C-06) |
| POS operacional com operadores ou dados reais | **NO-GO** | Confirma o parecer da SM-0: D3-A, D4, E1.07-E/F, E1.08, PD-09, DP-SM0-27/30 |
| Documento com valor fiscal; piloto «sombra» com dados reais | **NO-GO** | Validação AGT e fase fiscal; gates de segurança |

**Razão principal.** A SM-0 é rigorosa na rastreabilidade (100 requisitos, 30 decisões, 16 fluxos e 35 telas sem IDs duplicados nem referências em falta, verificado mecanicamente) e respeita D-272, D-276, D-278 e D-284: não propõe atalhos aos gates de segurança. Os defeitos estão em **quatro zonas**: (a) a **aritmética monetária** está declarada mas não especificada, e o próprio exemplo de preço da SM-0 produz uma divergência de um cêntimo (RV-SM0M-01, -02); (b) a **divisão por valores** fica sem estatuto claro e arrisca desaparecer do produto (RV-SM0M-04); (c) o **calendário fiscal** da §12.2 está provavelmente desactualizado e subestima a urgência comercial (RV-SM0M-03); (d) o recorte do MVP é **demasiado largo** para uma primeira demonstração (§5). Nenhum defeito exige mudar a arquitectura nem contraria uma decisão em vigor.

## 2. Achados

Não há achados Bloqueantes. **4 Altos, 11 Médios, 6 Baixos, 4 Informativos.**

| ID | Gravidade | Resumo | Evidência (ficheiro:linha) |
| --- | --- | --- | --- |
| RV-SM0M-01 | **Alto** | Preço com IVA incluído + imposto «por excesso» não soma ao preço: a regra de derivação da base não está especificada | SM-0.md:287; SM-0-decisions.md:70-75; SM-0-flows.md:17 |
| RV-SM0M-02 | **Alto** | Rateio de descontos, linhas fundidas e devolução parcial sem regra determinística; o critério de PRD-11 remete para fluxos que não têm desconto | SM-0.md:502, 533; SM-0-decisions.md:56-62; SM-0-flows.md:90-115 |
| RV-SM0M-03 | **Alto** | Calendário fiscal da §12.2 (21-09-2026) contrariado por fontes posteriores; PI-01 e o risco comercial subavaliados | SM-0.md:311, 379; SM-0-decisions.md:178-182; SM-0-dependencies.md:114 |
| RV-SM0M-04 | **Alto** | Divisão por valores: requisito misturado com a divisão por artigos, «proibida» na DP-SM0-19, sem requisito futuro próprio | SM-0.md:546; SM-0-decisions.md:121-125; SM-0-flows.md:127 |
| RV-SM0M-05 | Médio | Stock negativo «permitido» por defeito no piloto (DP-SM0-20) sem política de produção; falta requisito de saldo inicial | SM-0-decisions.md:127-130; SM-0.md:216, 576 |
| RV-SM0M-06 | Médio | Prioridade apresentada como «classificação da missão» (§17) e como «proposta» (§18); 10 requisitos Aprovados com prioridade SEG/FORA/PEN | SM-0.md:456, 613-627 |
| RV-SM0M-07 | Médio | Importação «atómica» e «sem bloquear vendas» é incompatível com uma única transacção `IMMEDIATE` em SQLite | SM-0.md:451, 445-446 |
| RV-SM0M-08 | Médio | Idempotência sem vínculo ao conteúdo do pedido (reutilização de chave com dados diferentes) | SM-0.md:222, 433, 450 |
| RV-SM0M-09 | Médio | Autorização de supervisor por credencial noutro utilizador sem mecanismo definido; limites de desconto editáveis por `catalog.prices.manage` | SM-0.md:528; SM-0-ui-map.md:31, 46 |
| RV-SM0M-10 | Médio | Catálogo de permissões: âmbito único por permissão vs «COMPANY/BRANCH»; perfil «Gestor de loja» com permissões `COMPANY`; catálogo oficial v2 antes do tempo | SM-0.md:254, 257; SM-0-flows.md:16; SM-0-decisions.md:157-160 |
| RV-SM0M-11 | Médio | Etiquetas de balança: colisão entre códigos normais e prefixos internos; preço codificado; peso manual e metrologia (PI-08) | SM-0.md:496, 514, 520; SM-0-decisions.md:88-92 |
| RV-SM0M-12 | Médio | Logotipo em ficheiro fora da base: risco de inconsistência com cópias e restauro (D-278 (1)) | SM-0-decisions.md:34-40 |
| RV-SM0M-13 | Médio | SM-1 não está obrigada a produzir já os dados que a AGT exige; fiscal fica depois do núcleo (risco de retrabalho) | SM-0-dependencies.md:86, 94; SM-0.md:326 |
| RV-SM0M-14 | Médio | «Demonstração ponta a ponta» (SM-6) e «TaxIdPolicy de teste» sem fronteira escrita contra atalhos | SM-0-dependencies.md:91; SM-0-flows.md:13, 16; SM-0-decisions.md:166-170 |
| RV-SM0M-15 | Médio | Recorte do MVP demasiado largo: o «obrigatório» inclui importação/exportação, devoluções, suspensão e 17 telas de POS | SM-0.md:621-622 |
| RV-SM0M-16 | Baixo | Contradições internas de dependências/DP (qual DP bloqueia o quê) | SM-0-decisions.md:11 vs SM-0-dependencies.md:89, 103-104 |
| RV-SM0M-17 | Baixo | Inconsistências de estatuto/prioridade/origem/critério em 20 requisitos | SM-0.md (ver §3.2) |
| RV-SM0M-18 | Baixo | Troco (INV-07) incompleto; moeda sem denominação inferior ao cêntimo por verificar | SM-0.md:213 |
| RV-SM0M-19 | Baixo | Critério de SM-RQ-ARQ-08 («lint/revisão») fraco; leitura de `INTEGER` 64 bits em JavaScript | SM-0.md:469 |
| RV-SM0M-20 | Baixo | Descrição de produto: recomendação (b) da DP-SM0-10 contradiz PRD-13 e a tabela §6 | SM-0-decisions.md:79-82; SM-0.md:125, 504 |
| RV-SM0M-21 | Baixo | Falta o registo do estabelecimento na AGT no perfil do estabelecimento (fonte secundária) | SM-0.md:124, 387 |
| RV-SM0M-22 | Informativo | O caminho crítico para produção passa por componentes externos (Plataforma Central, ferramenta CE) sem plano | SM-0-dependencies.md:92, 105 |
| RV-SM0M-23 | Informativo | Telas UI-STK-06/07/08 sem requisito mapeado na matriz §4 | SM-0-ui-map.md:68-70, 96-129 |
| RV-SM0M-24 | Informativo | `E1.08.md` ainda cita a PD-17 como pré-requisito (já resolvida); fora do âmbito da SM-0 | docs/tasks/E1.08.md:19 |
| RV-SM0M-25 | Informativo | As «2 falhas esperadas» da SM-0 são testes `expected fail` do vitest (reproduzido: 2177 aprovados + 2 *expected fail*, saída 0); sugere-se escrever «2 *expected fail*» para não parecer falha | SM-0-dependencies.md:151 |

### Detalhe dos Altos e Médios

**RV-SM0M-01 (Alto) — Preço com IVA incluído.** A DP-SM0-08 recomenda (a) preço de venda com IVA incluído e a SM-0 §11.4 fixa o imposto da linha «por excesso» (DE 683/25, `taxContribution`). Não diz como se obtém a base. Cenário: «Água mineral» a 350,00 Kz com IVA à taxa ilustrativa de 14 % (SM-0-flows.md:17): imposto 42,98246… → **42,99** (por excesso); base arredondada à metade para cima **307,02**; soma **350,01 ≠ 350,00**. Em 100 000 preços testados (0,01 a 1 000,00) a soma «base arredondada + imposto por excesso» falha o preço em **49 124**. Se a base for obtida por subtracção (350,00 − 42,99 = 307,01), a soma fecha, mas o imposto recalculado sobre a base (`⌈307,01 × 14 %⌉`) diverge do extraído em **12 281** preços. Logo é preciso decidir (e confirmar com a AGT, PI-07) qual das duas relações a validação exige. Correcção: C-04.

**RV-SM0M-02 (Alto) — Descontos, linhas e devoluções.** Casos do Anexo A: desconto de documento de 10,01 Kz rateado por linhas de 100/200/300 dá 1,67 + 3,34 + 5,01 = **10,02**; um desconto de 0,01 por três linhas iguais dá **0,00** em cada (cêntimo perdido); o mesmo artigo registado três vezes ou numa linha de 3 unidades dá IVA diferente (**128,97 vs 128,95**). A DP-SM0-06 lista o que decidir mas não fixa a ordem das operações nem o método de repartição do resto. Além disso, SM-RQ-PRD-11 (OBR) cita «Fluxo F-06/F-07 com desconto» e esses fluxos não têm desconto; SM-RQ-VND-02 não tem critério. Correcção: C-04.

**RV-SM0M-03 (Alto) — Calendário fiscal.** A §12.2 assume (via EY, abril de 2025) a 2.ª fase em 21-09-2026 e conclui que, em 2026-12-11, um supermercado nos regimes Geral/Simplificado «já está obrigado». As fontes posteriores consultadas (Anexo B) indicam que a 1.ª fase começou em 2026-01-01 (grandes contribuintes e fornecedores do Estado) e que os regimes Geral e Simplificado ficam obrigados a **2027-01-01**, com inscrição automática a 2026-12-31 (todas **secundárias**; o texto do comunicado da AGT sobre 2027 não foi lido). O efeito comercial é **mais** urgente, não menos: a obrigação começa daqui a ~3 semanas, e a lista AGT de software validado já existe. A conclusão da SM-0 (nenhum documento fiscal sem validação; piloto «SEM VALOR FISCAL») mantém-se. Correcção: C-03.

**RV-SM0M-04 (Alto) — Divisão por valores.** SM-RQ-PAG-04 junta artigos e valores (`DEM / PEN`); a DP-SM0-19 recomenda «proibida no MVP»; F-08 CA-08B.3 diz «não está disponível». «Proibida» e «pendente» não são «preservada para o produto final»: sem requisito próprio, a divisão por valores pode desaparecer. Ver §3.3 e Anexo C para a classificação e os requisitos futuros. Correcção: C-02.

**RV-SM0M-05 (Médio) — Stock negativo.** A DP-SM0-20 recomenda (b) «permitido com alerta» no piloto porque «o stock inicial é incerto». O INV-10 deixa a política ao estabelecimento sem dizer o valor por omissão. O remédio certo para stock inicial incerto não é admitir negativos, é um **saldo inicial** (movimento `OPENING_BALANCE` ou inventário inicial), e **não existe requisito** para isso (STK-03 inventário é SEG). Propostas em §4 (DP-SM0-20) e Anexo D.

**RV-SM0M-06 (Médio).** A §17 diz que a prioridade é a «classificação MVP da missão §5»; a §18 e a DP-SM0-01 dizem que é uma proposta a aprovar. O texto da missão não está no repositório (não verificado). Resultado: ARQ-13, PRD-07, PAG-05, STK-03, STK-06, STK-08, STK-09 (Aprovados, prioridade SEG/FORA) e ARQ-12, PRD-03, BAL-04 (Aprovados, PEN) parecem «aprovados mas opcionais». O «o quê» está aprovado; a prioridade, não. Correcção: C-01.

**RV-SM0M-07 (Médio).** SM-0.md:445-446 impõe uma base SQLite com um escritor e transacções `IMMEDIATE`; :451 pede importação «atómica por ficheiro» e «sem bloquear vendas além do necessário». Uma importação de milhares de linhas numa transacção única bloqueia todas as vendas durante a sua duração. Cenário: 50 000 linhas → vendas recusam com `SQLITE_BUSY` ou esperam. Correcção: validar e preparar fora da transacção (tabela de preparação por tenant) e fazer uma transacção final curta de promoção; critério: «uma venda durante a promoção espera menos de X ms» (valor a decidir).

**RV-SM0M-08 (Médio).** INV-16 e §16 dizem «chave de idempotência por operação, guardada com o resultado», mas não ligam a chave ao conteúdo. Cenário: dois pedidos com a mesma chave e pagamentos diferentes devolvem o primeiro documento, ocultando o erro do cliente (ou, pior, a chave de um posto serve outro). Correcção: chave com escopo `(tenant, posto, sessão de caixa, operação)` e *digest* do pedido; repetição com *digest* diferente é conflito, nunca devolve o resultado antigo.

**RV-SM0M-09 (Médio).** CX-03 e UI-POS-06 exigem «credencial do supervisor» no posto do operador. O modelo de sessões (E1.07-C) é uma sessão por actor; a D-157 revalida identidade e associação em cada operação; não existe «autorização por segundo actor» definida (nem a protecção contra tentativas repetidas, E1.07-E). Sem isso, o desenho natural é alternar a sessão, o que quebra a auditoria dos dois actores (CA-10.5). Acresce que UI-ADM-05 deixa os **limites de desconto e de divergência** editáveis por `catalog.prices.manage`: quem altera preços pode alargar o seu próprio limite, contra o espírito da D-156. Correcção: C-07 e uma permissão própria para limites.

**RV-SM0M-10 (Médio).** `Permission` tem **um** `authorityScope` (packages/shared-types/src/permission.ts:139; D-149), por isso a linha `purchases.*` «COMPANY/BRANCH» (SM-0.md:254) não é um valor válido; o perfil «Gestor de loja» (F-02/F-01) receberia permissões `COMPANY` (`catalog.products.manage`), isto é, poder sobre o catálogo de **toda** a empresa (D-153: alvo `COMPANY` só com atribuição `COMPANY_WIDE`). Por fim, SM-6 usa permissões POS em testes, o que só exige um catálogo de **teste**; o catálogo oficial v2 (código de produção) deve esperar pela SM-7. Estas questões são para a DP-SM0-26.

**RV-SM0M-11 (Médio).** PRD-05 garante unicidade dos códigos de barras, mas nada impede que um código normal caia no espaço de prefixos de uma regra de etiqueta (leitura ambígua). Falta a regra de precedência. Também não há regra para etiquetas que codificam o **preço total** (quantidade derivada, imposto, arredondamento) nem para a **entrada manual de peso**: em venda por peso, uma balança de uso comercial está sujeita a controlo metrológico (PI-08; Lei n.º 17/02 e regulamento de controlo metrológico, só por resumo de pesquisa, não verificado). O peso manual com supervisor (DP-SM0-12) pode ser incompatível; recomenda-se **proibido por omissão**.

**RV-SM0M-12 (Médio).** A DP-SM0-03 (i) guarda o logotipo em pasta da instalação com *digest* na base. Cópias e restauro (E1.10, D-278 (1)) passam a ter dois conjuntos de dados que podem divergir; um documento reimpresso (EMP-04) perde o logotipo original se o ficheiro faltar. Um logotipo limitado a 256 KB num BLOB, versionado e imutável por *digest*, mantém tudo na mesma transacção e na mesma cópia. Recomenda-se reavaliar (ii) com limite de tamanho.

**RV-SM0M-13 (Médio).** A SM-1 (domínio puro) vem antes da fase fiscal (SM-F) e só depende de DP-SM0-01/02/05/06/08/09. O modelo AGT (SM-0.md:326) pede preço unitário **sem impostos**, preço após desconto, desconto por linha e imposto por linha. Se a SM-1 calcular só totais, a SM-F obriga a refazer o núcleo. A política de arredondamento deve ser um objecto **injectado e versionado**, com a demonstração a usar a política provisória declarada.

**RV-SM0M-14 (Médio).** O texto está certo na intenção (DP-SM0-27 (c), «sem exposição»), mas a «demonstração ponta a ponta» da SM-6 e a «`TaxIdPolicy` de teste» não têm fronteira escrita. Sem D4 não existe `TenantContext` derivado da sessão (AGENTS.md); logo uma demonstração **interactiva** sobre o serviço real não pode existir antes de E1.08 e D4. Fronteira recomendada na §6 (bases separadas, política de teste só em testes, nenhum perfil de «demonstração» que contorne D-161).

**RV-SM0M-15 (Médio).** Ver §5.

## 3. Requisitos contraditórios ou omissos

### 3.1 Verificação mecânica (verificado)

Script próprio (fora do repositório, Node.js 24.22.3) sobre os cinco ficheiros:

| Verificação | Resultado |
| --- | --- |
| Requisitos `SM-RQ-*` definidos / duplicados | **100** / 0 (ARQ 14, EMP 6, PRD 16, BAL 8, CX 6, VND 6, PAG 8, DEV 5, STK 11, EQP 6, FIS 11, REL 3) |
| Estatutos | 72 Aprovado, 20 Proposto, 8 Pendente |
| Referências a requisitos inexistentes (fluxos, mapa, dependências, decisões; intervalos expandidos) | 0 |
| DP-SM0 definidas / referidas mas não definidas | **30** / 0 |
| PI referidas | PI-01 a PI-10, todas definidas em SM-0.md:379-388 |
| Fluxos | **16** (F-01 a F-16), 0 duplicados |
| Telas definidas / referidas sem definição | 35 / 0 |
| Requisitos sem tela na matriz §4 | 19: todos SEG, FORA ou PEN, coerente com SM-0-ui-map.md:129 |
| Requisitos OBR/DEM sem referência no campo «Requisitos» de nenhum fluxo | 36 (incluem os estruturais); relevantes: PRD-11, PRD-13, PRD-15/16, BAL-01, BAL-05 (tara), CX-03/04, VND-02/04, STK-04/05/07, REL-02/03 |
| Dependências circulares | nenhuma: a cadeia SM-UX → SM-1 → … → SM-7 → SM-8 → SM-F é acíclica; ver RV-SM0M-22 |
| Origem DEC conferida com `docs/decisions.md` | D-009, D-018, D-027, D-062 a D-064, D-067, D-068, D-159, D-161 existem e dizem o que a SM-0 lhes atribui |
| Pressupostos de repositório da §3 | `Company`/`Branch` sem logotipo/contactos; `sector_types` com `SUPERMARKET`; migração mais alta = 11; navegação com «Vendas» e «Stock»; nenhum tipo monetário (os resultados da pesquisa são `bigint` na criptografia) |

### 3.2 Contradições e inconsistências

| # | Contradição | Onde | Gravidade |
| --- | --- | --- | --- |
| 1 | A prioridade é «classificação da missão» e também «proposta a aprovar» | SM-0.md:456 vs 613-627 e DP-SM0-01 | Médio (RV-SM0M-06) |
| 2 | A DP-SM0-25 bloqueia «qualquer código SM» na §1, mas só a SM-4 (persistência) a exige | SM-0-decisions.md:11 vs SM-0-dependencies.md:89, 104 | Baixo (RV-SM0M-16) |
| 3 | A §5 das dependências diz que SM-1 a SM-3 só precisam de DP-SM0-02/05/06; a §4 lista DP-SM0-01, 08, 09, 12, 13, 14, 16 a 19 | SM-0-dependencies.md:86-88 vs 103 | Baixo |
| 4 | PRD-13 «não alterável retroactivamente» e §6 «descrição imutável», mas a DP-SM0-10 recomenda descrição **mutável** com instantâneo | SM-0.md:125, 504 vs SM-0-decisions.md:82 | Baixo (RV-SM0M-20) |
| 5 | ARQ-04 e PAG-06 estão «Proposto» com origem «RESP; PROP»; ARQ-12, PRD-03, BAL-04 «Aprovado» com prioridade PEN; FIS-08/09/11 «Pendente» com prioridade FORA | SM-0.md:465, 473, 494, 516, 548, 600-603 | Baixo (RV-SM0M-17) |
| 6 | 17 requisitos sem critério («—»), entre eles Aprovados OBR (VND-02, FIS-01) | SM-0.md:533, 593 | Baixo |
| 7 | A DP-SM0-16 propõe série por tipo **e por posto**, mas as séries fiscais reais são geradas pela AGT (DE 683/25, art. 4.º, SM-0.md:329) | SM-0-decisions.md:109 | Baixo: aplica-se só à série de demonstração |
| 8 | SM-0.md:311 («já está obrigado») vs fontes posteriores | — | Alto (RV-SM0M-03) |
| 9 | A SM-0 diz «não presumir fabricante/estrutura» e propõe peso manual com supervisor | SM-0-decisions.md:92 vs PI-08 | Médio (RV-SM0M-11) |

Não se encontrou **nenhuma proposta apresentada como decisão aprovada**: nenhum requisito `Aprovado` tem origem `PROP`; todas as `DP` estão marcadas «proposta»; as decisões D-xxx citadas existem. Nenhuma contradição com D-272, D-276, D-278 ou D-284.

### 3.3 Mecanismos de pagamento (revistos separadamente)

| Mecanismo | Requisito | Classificação na SM-0 | Parecer |
| --- | --- | --- | --- |
| (1) Pagamento misto, um pagador | PAG-02, PAG-07, F-07 | OBR | Correcto. Falta só a regra do troco completa (RV-SM0M-18) |
| (2) Vários pagadores, um documento | PAG-03, F-08A | DEM | Correcto. É um **requisito de pagamento**, não fiscal: um adquirente, várias linhas de pagamento etiquetadas. É também a resposta imediata a «dividir a conta por valores» sem dividir o documento |
| (3) Divisão por artigos, vários documentos | PAG-04 (parte), F-08B | DEM | Correcto como demonstrativo; exige regra de rateio de descontos globais e promoções (RV-SM0M-02) |
| (4) Divisão por valores e limites fiscais | PAG-04 (parte) | PEN | **Deficiente** (RV-SM0M-04): sem requisito próprio, sem limites, «proibida» |

**Classificação recomendada para a divisão por valores:** requisito próprio **SM-RQ-PAG-09**, estatuto *Aprovado* (o «o quê» da missão), origem RESP, prioridade **SEG — fase seguinte**, dependente de uma fonte fiscal nova (pendência PI proposta) e da DP-SM0-19 revista; entra na «demonstração expandida» só se a fonte fiscal estiver confirmada. Nunca «proibida»: «não disponível na demonstração inicial». Os requisitos futuros mínimos estão no Anexo C. Entretanto o mecanismo (2) cobre o caso comum (cada cliente paga uma fracção do total, um documento).

### 3.4 Omissões (só as que têm cenário de falha)

| ID proposto | Omissão | Porquê |
| --- | --- | --- |
| O-01 | Saldo inicial de stock (movimento `OPENING_BALANCE`) | Sem ele, o stock negativo «resolve» a incerteza (RV-SM0M-05) |
| O-02 | Ordem de aplicação de promoção, desconto de linha e desconto de documento, e base tributável | Sem ordem, os totais não são reprodutíveis (RV-SM0M-02) |
| O-03 | Regra de fusão de linhas do mesmo artigo (fundir ou manter) | Altera o imposto em cêntimos (Anexo A, caso 4) |
| O-04 | Regra de arredondamento do valor devolvido na última unidade | Σ devoluções unitárias ≠ linha original (Anexo A, caso 9) |
| O-05 | Precedência entre código de barras normal e regra de etiqueta; peso manual por omissão proibido | RV-SM0M-11 |
| O-06 | Registo do estabelecimento na AGT no `BranchProfile` | RV-SM0M-21 |
| O-07 | Permissão própria para limites de desconto/divergência | RV-SM0M-09 |
| O-08 | Autorização por segundo actor com os dois actores no evento | RV-SM0M-09 |
| O-09 | Retenção imutável do logotipo usado em documentos emitidos | EMP-04 depende dele |

Não se exigem mais requisitos: as omissões acima são condições dos requisitos existentes, não funcionalidades novas, excepto O-01.

## 4. Matriz das 30 decisões

Recomendação: **R** ratificar como está; **RA** ratificar com alteração; **A** adiar; **X** rejeitar. Prioridade: **UX** bloqueia a SM-UX; **D1** bloqueia a demonstração inicial; **D2** bloqueia a demonstração expandida; **P** bloqueia a produção; **F** posterior. Nenhuma está ratificada. «Rejeitar» só se aplica a alternativas dentro de uma DP, nunca à DP inteira.

| DP | Tema | Rec. | Prior. | Alteração ou razão |
| --- | --- | --- | --- | --- |
| 01 | Recorte do MVP | **RA** | **UX** | Adoptar o recorte em duas entregas da §5; ratificar o «o quê» dos 100 requisitos e deixar a prioridade como proposta revisível |
| 02 | Pacotes | RA | D1 | (a); indicar onde vivem `Decimal`/`Money` (candidato: módulo sem dependências, importado pelo núcleo); regra «o núcleo não importa o módulo SM» testável |
| 03 | Cadastro e logotipo | RA | D1 | (a) com histórico versionado; reavaliar BLOB limitado vs ficheiro (RV-SM0M-12); logotipo imutável por *digest* |
| 04 | Documentos de demonstração | RA | **UX** (hipótese de trabalho) / D1 | (a); sem QR, *hash*, número de certificação nem cabeçalhos «Factura»; título «Talão de demonstração»; reavaliar quando PI-06 estiver respondida |
| 05 | Representação monetária | RA | D1 | (a); precisar escalas (montante 2, preço 4, quantidade 3, intermédio ≥ 7), leitura 64 bits como `bigint`, e vectores do Anexo A |
| 06 | Arredondamento | RA | D1 + P | Dividir: política **fiscal** (c, só com fonte) e política **provisória** de demonstração (a), parametrizável, com ordem de operações, repartição do resto e regra de devolução fixas (Anexo A) |
| 07 | Tabela de IVA | A | P | A demonstração usa tabela ilustrativa marcada; a real só com CIVA consolidado e vigência |
| 08 | Preços e IVA | RA | D1 | (a)+(i), **com** a regra de derivação da base e a relação aceite pela AGT (RV-SM0M-01) |
| 09 | Unidades | R | D1 | — |
| 10 | Descrição de produtos | RA | D1 (persistência) | (b) com instantâneo; alinhar PRD-13 e §6 (RV-SM0M-20) |
| 11 | Promoções | R | D2 | Um tipo; fixar a ordem face a descontos (O-02) |
| 12 | Etiquetas de balança | RA | P (regra real) | Demonstração usa `R-DEMO-01`; acrescentar precedência, preço codificado e peso manual proibido por omissão |
| 13 | Equipamentos homologados | R | P | Simuladores até haver modelos |
| 14 | Troco e limites | RA | D1 | Completar INV-07 (RV-SM0M-18); limites numa permissão própria |
| 15 | TPA | R | D1 | Manual; resultado incerto nunca repetido |
| 16 | Posto e séries | RA | D1 / P | `TerminalId` já; séries reais são da AGT: aplica-se só às séries de demonstração |
| 17 | Suspensão | R | D2 | — |
| 18 | Devoluções | RA | D2 | Acrescentar a regra da última unidade (O-04) |
| 19 | Vários pagadores e divisão | **RA** | **UX** (variantes) / D1 | Manter (a); trocar «proibida» por «não disponível na demonstração inicial»; criar PAG-09 (§3.3) |
| 20 | Stock negativo | **RA** | D1 | Ver abaixo |
| 21 | Vendas durante inventário | R | D2 | — |
| 22 | Crédito a clientes | A | F | Especificação própria |
| 23 | Valorização | R | F | Custo médio ponderado; negativos não valorizam |
| 24 | Bibliotecas XLSX/PDF | A | D2 | Avaliação própria; a demonstração inicial usa dados de arranque, sem importação |
| 25 | Ordem das migrações | RA | D1 (persistência) | (a): «migração 12» nos documentos PD-88 é um **rótulo** («DDL e mapeamento futuros», E1.07-D3-PD88-E1.md:499), não um número reservado; registar em decisão nova, sem reescrever D-276, que «migração de autoridade» recebe o número livre na integração. Não autoriza nenhuma das duas |
| 26 | Permissões POS | RA | P | Catálogo de **teste** nas SM-1 a SM-6; v2 oficial só na SM-7; um `authorityScope` por permissão; permissão própria para limites |
| 27 | Primeira AE | R (c) | P | Confirma o estado actual; (b) fica **adiada**, nunca implícita; não revoga D-272/D-276 |
| 28 | Licenciamento | RA | P | Activação só em configuração de desenvolvimento, inexistente nas compilações de produção |
| 29 | Natureza do piloto | R (a) | P | Ratificar já (a) como enquadramento; (c) é decisão comercial urgente (RV-SM0M-03) |
| 30 | Continuidade offline | A | P | SM-C antes de operadores reais |

**DP-SM0-20 — política segura e explícita.**

| Contexto | Política |
| --- | --- |
| Produção (padrão do estabelecimento) | `BLOQUEAR`: a venda que deixaria o saldo negativo é recusada na mesma transacção que o movimento. Sem opção implícita |
| Excepção em produção | `PERMITIR_COM_ALERTA`, por estabelecimento ou por produto marcado, só por permissão própria, com motivo, auditoria, relatório diário de negativos e prazo de regularização; nunca para produtos com lote e validade |
| Demonstração | Perfil explícito «demonstração» pode usar `PERMITIR_COM_ALERTA`; o perfil não existe em compilações de produção; por omissão também `BLOQUEAR` |
| Stock inicial incerto | Saldo inicial por movimento `OPENING_BALANCE` (requisito O-01), não por negativos |
| Valorização | Saída com saldo negativo não gera custo médio; regista-se pendente até à regularização |

## 5. Proposta de recorte da primeira demonstração

**Diagnóstico (RV-SM0M-15).** O «MVP obrigatório» da §18 reúne mais de vinte itens, incluindo importação e exportação (com a DP-SM0-24 por decidir), devolução com nota de crédito, suspensão, relatório e permissões, e o POS tem 12 telas (UI-POS-00 a 11). Para mostrar o produto e validar a arquitectura isso é largo; e o que há de mais arriscado (dinheiro, descontos, divisão) fica diluído.

**Preservar tudo.** Nenhum dos 100 requisitos é removido: muda apenas a coluna de prioridade (proposta), para três entregas.

| Entrega | Conteúdo | Fluxos | Requisitos (famílias) |
| --- | --- | --- | --- |
| **Demonstração inicial** | Cadastro fictício da empresa, logotipo e estabelecimento; produtos por unidade e por peso (categorias, códigos, preços); etiqueta de balança com regra fictícia e simulador (bruto/tara/líquido); abertura de caixa; venda; **desconto de linha simples com limite fixo e supervisor**; pagamento único e **misto**; **vários pagadores** e **divisão por artigos**; talão «SEM VALOR FISCAL» em série de demonstração; stock com um local, saldo inicial e saídas por venda; **fecho de caixa simulado** com relatório | F-01 a F-08, F-11, F-16 (e novo fluxo de desconto) | EMP-01 a 06; PRD-01, 02, 04 a 06, 09, 11, 12, 14; BAL-01 a 03, 05, 07; CX-01, 02, 05; VND-01, 02, 05; PAG-01 a 04, 06 a 08; STK-01, 02, 10; FIS-02 a 04; REL-01; ARQ-01 a 04, 07 a 11 |
| **Demonstração expandida** | Suspensão e retoma; anulação de linha, de venda e de documento; **devolução com nota de crédito**; sangria e reforço; perdas e quebras; **fornecedores, recepção (parcial) e encomendas**; **promoção simples**; **importação e exportação**; relatórios de vendas e stock; **inventários**; gestão avançada (vários locais, transferências, variantes, embalagens, lotes) em subetapas | F-09, F-10, F-12 a F-14 | VND-03, 04; DEV-01 a 05; CX-03, 04; PRD-07, 08, 10, 15, 16; STK-03 a 09; REL-02, 03; FIS-05, 06 |
| **Produto final** | Divisão por valores (PAG-09), crédito, TPA integrado, impressora convencional, contagem cega, licenciamento, modos B e C, fase fiscal AGT, contabilidade, Monitor | — | PAG-05, 09; EQP-02 (conv.), 05; CX-06; ARQ-05 a 06, 12 a 14; FIS-07 a 11 |

Razões: a demonstração inicial é a **mais curta que exercita as quatro tensões do projecto**: peso (decimais e etiquetas), dinheiro (arredondamento, descontos e divisão), segurança (supervisor, permissões) e multiempresa (F-16). O que fica de fora não tem risco de arquitectura novo: reutiliza máquinas de estados e regras já exercitadas.

**Como a demonstração inicial se vê** (ver §6): em protótipo isolado (SM-UX) sobre domínio puro e repositórios em memória (SM-1 a SM-3), e, depois, em testes de serviço (SM-6). Uma demonstração **interactiva sobre o serviço real** exige E1.08 e D4 e fica fora da primeira entrega.

## 6. Pontos que impedem iniciar a SM-UX

**Mínimos (só estes bloqueiam):**

1. **DP-SM0-01 ratificada com alteração**: o recorte da §5 (única decisão necessária). Sem ela, o desenho não sabe o que ficou de fora.
2. **C-01 e C-02** feitas (prioridade como proposta; PAG-04 dividido), porque determinam as telas UI-POS-03 e UI-POS-10.
3. **Autorização própria da SM-UX** com esta fronteira: protótipo fora de `apps/desktop`, sem imports do serviço, dados fictícios de SM-0-flows.md §1, valores **pré-calculados e marcados «ilustrativo»** (sem aritmética no protótipo, logo sem depender de DP-SM0-05/06), faixa «SEM VALOR FISCAL — DEMONSTRAÇÃO», nenhuma gravação em disco com dados de empresas, nenhum perfil ou permissão simulados no código de produção.

**Não bloqueiam a SM-UX** (podem seguir como hipótese de trabalho revogável): DP-SM0-04 (modelo (a)), DP-SM0-19 (desenhar as duas variantes, SM-0-ui-map.md:135), DP-SM0-05 a 08, 12 a 18, 20 a 30, PI-01 a PI-10, D3-A, D4, E1.07-E/F, E1.08 e PD-09.

**Fronteira da demonstração (RV-SM0M-14), para a SM-UX e a SM-6:** (i) base de demonstração **separada**, nunca a de uma instalação com dados reais; (ii) a `TaxIdPolicy` de teste (D-030) só é injectada em testes e não existe na composição de produção; (iii) nenhum perfil «demonstração» concede permissões: fixtures criam concessões explícitas (D-151) só em testes; (iv) o serviço só expõe o que a E1.08 expuser; (v) nada disto activa autoridade empresarial, consome `@kil/crypto-primitives` nem toca em D-272, D-276, D-278 ou D-284.

## 7. Correcções mínimas exigidas à SM-0

Documentais; **não** aplicadas por esta revisão. **Obrigatórias antes do merge da proposta** (C-01 a C-06); recomendadas antes da ratificação (C-07 a C-10).

| ID | Correcção | Ficheiros |
| --- | --- | --- |
| C-01 | Separar «estatuto do requisito» (aprovado quanto ao «o quê») de «prioridade» (proposta, sujeita à DP-SM0-01); corrigir §17 (SM-0.md:456) | SM-0.md |
| C-02 | Dividir PAG-04; criar PAG-09 (divisão por valores, SEG, pendente de fonte fiscal) com os requisitos do Anexo C; trocar «proibida» por «não disponível na demonstração inicial» | SM-0.md, SM-0-decisions.md (DP-SM0-19), SM-0-flows.md (CA-08B.3) |
| C-03 | Substituir a frase condicional da §12.2 (SM-0.md:311) pelo calendário actualizado, com as fontes do Anexo B e as marcas «secundária»/«não verificado»; ajustar PI-01, DP-SM0-29 e o risco de SM-0-dependencies.md:114 | SM-0.md, SM-0-decisions.md, SM-0-dependencies.md |
| C-04 | Acrescentar às DP-SM0-06 e 08 a ordem das operações, a regra de derivação da base, o método de repartição do resto e a regra da última unidade devolvida; incluir os casos do Anexo A como vectores; criar fluxo e critério de desconto (corrigir PRD-11, SM-0.md:502, e VND-02) | SM-0.md, SM-0-decisions.md, SM-0-flows.md |
| C-05 | Reescrever a DP-SM0-20 (política da §4) e criar o requisito de saldo inicial | SM-0.md, SM-0-decisions.md |
| C-06 | Reconciliar SM-0-decisions.md:11 com SM-0-dependencies.md:86-89, 103-104 (que DP bloqueia o quê) | SM-0-decisions.md, SM-0-dependencies.md |
| C-07 | Tabela de permissões: um âmbito por permissão (SM-0.md:254), permissão própria para limites (SM-0-ui-map.md:46), perfil de gestão do catálogo com nome que não sugira âmbito de loja; autorização por segundo actor | SM-0.md, SM-0-ui-map.md, SM-0-flows.md |
| C-08 | §16: idempotência ligada ao *digest* do pedido; importação por preparação e promoção curta; escalas e leitura 64 bits | SM-0.md |
| C-09 | Escrever a fronteira da demonstração (§6) na DP-SM0-27 (c) e em SM-0-dependencies.md:91 | SM-0-decisions.md, SM-0-dependencies.md |
| C-10 | Registar as pendências novas (§8) e o estado de PI-05/06/08 com as fontes desta revisão | SM-0.md |

## 8. Próximos gates e sequência recomendada

1. **SM-0-R1 (documental):** aplicar C-01 a C-06 (e, de preferência, C-07 a C-10). Revisão curta e dirigida; sem nova revisão completa.
2. **Decisão do responsável:** DP-SM0-01 (RA) e, como enquadramento, DP-SM0-29 (a). Em paralelo e fora do repositório: **decisão comercial/jurídica** sobre a validação AGT (DP-SM0-29 (c)) e contacto com a AGT para PI-01, PI-06, PI-07.
3. **Autorização SM-UX** (§6). Entrega: protótipo e desenho, com a revisão independente habitual.
4. **DP-SM0-02, 05, 06 (provisória), 08, 09, 14, 15, 16 (demonstração)** → autorização **SM-1** (domínio puro, vectores do Anexo A, política de arredondamento injectável, dados AGT desde o início — RV-SM0M-13).
5. **SM-2** (portas, simuladores, descodificador com regra fictícia) → **SM-3** (caixa, venda, pagamentos, divisão por artigos) → entrada na **demonstração inicial** em protótipo ligado ao domínio em memória.
6. **DP-SM0-25, 03, 10** → **SM-4** (persistência) → **SM-6** (testes de serviço com fixtures, fronteira da §6) → demonstração inicial completa.
7. **Demonstração expandida:** DP-SM0-11, 17, 18, 21, 24 → SM-5 e restantes incrementos.
8. **Em paralelo, sem bloquear os anteriores:** PD-09 (NIF AO); decisão de DP-SM0-27 (b) **se** houver intenção de operadores reais antes da Plataforma Central (RV-SM0M-22); D3-A, D4, E1.07-E/F, E1.08 pela ordem do plano.
9. **SM-7, SM-8, SM-F** só com os gates, DP-SM0-26/27/30/28/29 e a fonte fiscal confirmada.

**Pendências novas propostas** (numeração a atribuir pelo responsável): PD-A calendário e validação AGT (PI-01/06 com a fonte oficial e o supermercado cliente); PD-B arredondamento e relação preço/base/imposto aceite pela AGT (PI-07); PD-C divisão por valores (fonte fiscal para vários documentos de um consumo); PD-D controlo metrológico das balanças (PI-08); PD-E registo do estabelecimento na AGT (PI-11 proposta); PD-F atualizar o texto de PI-05 (SAF-T de facturação e de inventário, periodicidade).

## Anexo A — Casos numéricos (aritmética decimal exacta)

Calculados com `decimal` do Python 3.11 (precisão 60); *scripts* no *scratchpad* da sessão, fora do repositório. «ME» = metade para cima; «PE» = por excesso (cêntimo seguinte, regra do DE 683/25 só para o imposto da linha). Taxa de 14 % **ilustrativa**: não é aprovada (DP-SM0-07).

| # | Caso | Resultado exacto | Divergência / lição |
| --- | --- | --- | --- |
| 1 | 3 × preço 0,3333 (4 casas) numa linha vs 3 linhas de 1 | linha: 0,9999 → **1,00**; 3 linhas: 0,33 × 3 = **0,99** | 1 cêntimo por política de fusão de linhas (O-03). Em `binary64`, `0,1 + 0,2 = 0,30000000000000004` |
| 2 | 0,755 kg × 1 299,9900 Kz/kg | **981,4924500** (7 casas) → ME **981,49**; PE **981,50** | O arredondamento do total da linha e do imposto não podem usar a mesma regra sem declaração. Empate exacto: `0,125 × 1,0000` → ME 0,13, par 0,12, `binary64` `round` 0,12 |
| 3 | Desconto de documento 10,00 por 3 linhas de 10,00 | 3,33 × 3 = **9,99** | Falta 0,01 (cêntimo perdido) |
| 3b | Desconto 10,01 por linhas 100/200/300 | exactos 1,66833…; 3,33667…; 5,005 → ME 1,67 + 3,34 + 5,01 = **10,02** | Excede o desconto. Maior resto: 1,67 + 3,34 + 5,00 = **10,01** ✓ |
| 3c | Desconto 0,01 por 3 linhas iguais | 0,00 em cada | Cêntimo perdido; o resto tem de ser atribuído de forma determinística |
| 4 | 3 linhas de 0,99 Kz com IVA 14 %: imposto exacto 0,12158 por linha | PE por linha × 3 = **0,39**; PE por documento = **0,37**; ME por linha ou documento = 0,36 | 2 cêntimos entre «por linha» e «por documento»; o DE 683/25 fixa o arredondamento **por linha** do imposto, não o total |
| 4b | 10 linhas de 1,99 com IVA 14 % | PE por linha × 10 = **2,50**; por documento = **2,45**; ME 2,40 / 2,44 | 5 cêntimos |
| 4c | 3 linhas × 350,00 com IVA 14 % vs 1 linha × 3 | imposto 42,99 × 3 = **128,97**; 1 050,00 → **128,95** | Fusão de linhas muda o imposto |
| 5 | 350,00 com IVA 14 % (produto da SM-0) | imposto PE 42,99; base ME 307,02; soma **350,01**; base por subtracção 307,01 | RV-SM0M-01. 700,00: imposto 85,97; base ME 614,04, soma 700,01 |
| 5b | Varrimento 0,01 a 1 000,00 | ME + PE ≠ preço em **49 124 / 100 000**; imposto recalculado sobre a base por subtracção ≠ extraído em **12 281** | Escolha obrigatória da relação |
| 6 | 100,00 por 3 pagadores | 33,33 × 3 = **99,99** (falta 0,01); com resto ao último: 33,33 + 33,33 + 33,34 | Mecanismo 2 e 4 |
| 6b | 100,00 por 7 pagadores | 14,29 × 7 = **100,03** (excede 0,03) | O arredondamento simples para ME pode exceder; usar maior resto |
| 6c | 1 590,40 por 3 | 530,13 × 3 = **1 590,39** | 0,01 em falta |
| 7 | Troco: total 1 590,40; cartão 1 000,00 + numerário 700,00 | em falta para numerário 590,40; troco **109,60**; Σ pagamentos − troco = 1 590,40 ✓ | INV-07 («não excede o numerário entregue») admite também cartão 100 + numerário 50 com troco 50: aceitável contabilisticamente, inútil; exigir cartão ≤ valor em falta antes do numerário |
| 7b | Numerário 600,00 + cartão 1 000,00 (total 1 590,40) | excesso **9,60**; troco permitido (≤ 600,00) | Reconciliação F-11: 10 000 + 1 000 + 1 000 + 800 + 700 − 300 − 350 = **12 850,00** ✓; cartão 590,40 + 790,40 = **1 380,80** ✓ (o exemplo de SM-0-flows.md:162 está certo) |
| 8 | 1 000 × 0,10 em `binary64` | **99,9999999999986** (decimal 100,00) | Confirma a proibição de D-010 e a necessidade de ARQ-08 |
| 9 | Devolução de unidades de uma linha de 3 un. que vale 1,00 | 1 un. = 0,33; 3 un. = 0,99 | Última unidade devolvida = resto (O-04) |
| 10 | 0,742 kg × 1 200,00 (F-04) | **890,400** exacto | O exemplo de demonstração não exercita o arredondamento: acrescentar o caso 2 |

Conclusões: (i) montantes em cêntimos inteiros e preços/quantidades com escalas 4 e 3 (DP-SM0-05 (a)) são suficientes **se** a ordem das operações e a repartição do resto forem fixas; (ii) o método do **maior resto** (determinístico, desempate por posição de linha) fecha os casos 3, 3b, 3c, 6, 6b e 6c; (iii) a relação entre preço com IVA, base e imposto é a questão fiscal a levar à AGT (PD-B).

## Anexo B — Fiscalidade de Angola

Consultas em 2026-12-11. Nenhum código, dado ou nome do projecto foi enviado a serviços externos. Não foi possível ler o Diário da República nem o portal da AGT: **o DE 683/25 e o DP 71/25 não foram relidos** nesta revisão (a leitura da SM-0 «verificada na imagem do DR» não foi reproduzida; **não verificado**).

| Tema | Fonte e estatuto | Resultado |
| --- | --- | --- |
| Existência do DE 683/25 (data e objecto) | Resumo de pesquisa citando a Thomson Reuters e a PwC Angola (secundária) | Confirma a publicação a 22-08-2025. O conteúdo dos anexos **não** foi confirmado |
| Fases da facturação electrónica | EY Angola, «Novo Regime Jurídico das Facturas» (abril de 2025): https://www.ey.com/pt_ao/technical/tax-alerts/novo-regime-juridico-das-facturas (secundária) | RJF em vigor a 20-09-2025; fase 1 só para grandes contribuintes e fornecedores do Estado; fase 2 a 21-09-2026 para Geral e Simplificado; software «validado ou disponibilizado pela AGT»; facturas de sistemas não validados «tratadas como não emitidas» com penalização de 7 % (15 % na reincidência); contingência por modo *offline* do software ou blocos autorizados; inventário a 15 de Fevereiro e SAF-T a 10 de Abril. **Supera-se por fontes posteriores quanto às datas** |
| Início efectivo e 2027 | Expansão, 2026-01-05: https://expansao.co.ao/empresas/detalhe/facturacao-electronica-ja-em-vigor-e-agt-alerta-contribuintes-para-regularizacao-fiscal-68974.html (secundária) | Em vigor a 2026-01-01 para grandes contribuintes e fornecedores do Estado; regime simplificado com volume > 25 milhões Kz só a partir de 2027-01-01; o arranque original falhou por atraso da certificação; primeira lista de software validado (6 de Dezembro): 21 programas, 16 empresas; mais de 500 programas validados para IVA não cumprem o DE 683/25. (O artigo escreve «Decreto Executivo 71/25 de 22 de Agosto»: provável gralha de 683/25.) |
| 2027 e inscrição automática | allAfrica, 2026-12-04: https://fr.allafrica.com/stories/202612040374.html (agência, secundária) | Seminário da AGT: Geral e Simplificado a partir de Janeiro de 2027; inscrição automática a 31-12-2026; um QR num documento impresso não o torna electrónico; recomenda consultar a lista AGT de software validado |
| Comunicado da AGT, 2026-02-26 | Cópia no sítio da KPMG Angola: https://assets.kpmg.com/content/dam/kpmgsites/ao/pdf/AGT-ComunicadoFE26.02.pdf.coredownload.inline.pdf (**documento da AGT**, lido por extracção própria das *streams* do PDF, com acentos corrompidos) | 28 949 contribuintes aderentes voluntários e 250 000 a 500 000 facturas por dia; sem penalização até 15 de Março para obrigados que submetam todas as facturas desde 1 de Janeiro; facturas de blocos carregadas pelo emitente; sem penalização em 2025 pela não submissão do SAF-T de inventário. **Não** diz a data de 2027. A ECODIMA (associação do comércio e distribuição moderna) participou |
| Nota PLMJ de 2026 sobre 2027 | PDF da PLMJ (secundária) | **Não lido**: ficheiro sem texto extraível. Só se viu o resumo do motor de pesquisa (não verificado) |
| Metrologia (PI-08) | Resumo de pesquisa sobre angolex (Lei n.º 17/02; Regulamento Geral de Controlo Metrológico) (secundária) | O organismo de normalização e metrologia faz a primeira verificação e a periódica, que o utilizador deve pedir no início da actividade; fusão IANORQ/IAAC em 2021 (nome actual não confirmado). Nenhum regulamento específico para balanças encontrado. **Não verificado** |
| IVA de alimentos (DP-SM0-07) | lookuptax e resumos de pesquisa (secundária) | Taxa geral 14 % mantém-se em 2026; 5 % para bens alimentares dos anexos I e II do Código do IVA. **Não** se aprova nenhuma taxa |

**Classificação do que a SM-0 trata:** *confirmado por fonte oficial nesta revisão*: só o conteúdo do comunicado da AGT de 2026-02-26 acima. *Fonte secundária, convergente*: início de 2027 para Geral/Simplificado; validação prévia do software; lista de software validado. *Questões de interpretação* (continuam abertas): PI-02 a PI-05, PI-07, PI-09, PI-10; PI-06 passa a «o processo de validação existe e produz lista pública; obter o procedimento junto da AGT». *Obrigações actuais*: para o KIL, nenhuma emissão fiscal sem validação; para o cliente supermercado, obrigação a partir de 2027-01-01 (secundária). *Só de demonstração*: tudo o que a SM-0 diz sobre séries de demonstração, «SEM VALOR FISCAL» e modo de formação. **Nada aqui autoriza facturação com valor fiscal nem inventa interfaces com a AGT.**

## Anexo C — Divisão por valores: requisitos futuros mínimos (proposta, para a C-02)

Texto proposto para o catálogo; **não** é requisito aprovado. SM-RQ-PAG-09, SEG, origem RESP (a missão aprova a divisão por valores), dependente de pendência fiscal (PD-C) e da DP-SM0-19 revista:

1. A soma das partes é **exactamente** o total da venda; o resto de arredondamento é atribuído de forma determinística (maior resto).
2. Cada parte ≥ 0,01 Kz e o número de partes tem limite configurado.
3. Cada parte gera um documento próprio, com o seu adquirente (ou «Consumidor final»), pagamento e numeração.
4. O imposto de cada parte é repartido por taxa, proporcionalmente, segundo a fonte fiscal confirmada; sem fonte, a funcionalidade não é activada.
5. O **stock é baixado uma vez**, pelas linhas da venda original, nunca pelas fracções dos documentos (artigos `UN` não têm quantidade fraccionária em stock).
6. As devoluções referem a venda original e a parte paga: a regra INV-12 usa valores, não quantidades, nestes documentos.
7. Descontos e promoções são aplicados **antes** da divisão.
8. As partes finalizam todas ou nenhuma, ou a falha de um pagador deixa a conta em `EM_PAGAMENTO` sem emitir documentos.
9. Um identificador de grupo liga as partes nos eventos de auditoria.
10. A função está desligada por omissão e só activa por decisão do responsável depois da fonte fiscal.

## Anexo D — Arquitectura e segurança

| Decisão | Verificação | Parecer |
| --- | --- | --- |
| DP-SM0-25 (migração 12) | Migração mais alta no código: 11 (`packages/database/src/migrations.ts`). «Migração 12» aparece 165 vezes em 37 ficheiros de `docs/` (contagem por pesquisa; o conteúdo de cada ocorrência não foi relido, mas as lidas — D-276, D-278, E1.07-D3-PD88-E1.md:540, architecture.md:442 — dizem «não autorizada»); E1 linha 499 chama-lhe «DDL e mapeamento futuros» | RA (§4): rótulo, não número reservado; decisão nova, sem reescrever D-276; não autoriza nenhuma migração |
| DP-SM0-26 (permissões) | `Permission` tem um `authorityScope`; grammática D-148 aceita todos os códigos candidatos (conferidos à mão); D-151 proíbe hierarquias: `discount` e `discount_override` são independentes | RA: RV-SM0M-10 |
| DP-SM0-27 (primeira AE) | D-272/D-276 exigem inscrição certificada; D-147 e D-271 mantêm AI/AE e `GRANT` fechado | R (c); (b) é uma alteração às condições da D-272/D-276 e não se infere |
| DP-SM0-29 (piloto) | SM-0-dependencies.md §3 conforme E1 §7 (venda não exige CE nem lista; criação de autoridade sim) | R (a); ver RV-SM0M-03 |
| DP-SM0-30 (offline) | D-278 (3) e E1-R2 «continuidade comercial sujeita a contrato separado» | A: SM-C |

O MVP demonstrativo **pode avançar** independentemente dos gates operacionais até SM-3/SM-6, desde que (i) não escreva dados empresariais reais, (ii) não active permissões de produção, (iii) respeite a fronteira da §6. Não propõe atalhos a D-272, D-276, D-278 nem D-284: confirmado por leitura integral destas decisões (decisions.md:278, 282, 284, 290).

## Evidência e verificações executadas

**Executado nesta revisão (verificado):**

| Verificação | Resultado |
| --- | --- |
| `git remote -v`, `git fetch origin`, `git ls-remote` do checkpoint e da `main` | `origin` oficial; `4415a5a…` e `9030e6e…` confirmados; worktree `C:/KIL-WT/sm-0-m` em `4415a5a` |
| Leitura integral dos cinco documentos SM-0; leitura do diff de `implementation-plan.md` e `project-status.md`; leitura de `AGENTS.md`, E1.08, E1.09, E1.10, D-147 a D-161, D-271 a D-284, E1 §7 (linha 291) e E1-R2 §6; leitura de `permission.ts`, `company.ts`, `navigation.ts` e `migrations.ts` (versão 11) | Feito |
| Script de IDs (§3.1) | 100/30/16/35; 0 duplicados, 0 referências em falta |
| Casos numéricos (Anexo A) e varrimento de 100 000 preços | Executados; resultados no Anexo A |
| `pnpm.cmd install --frozen-lockfile` na worktree | Saída 0, 13,5 s |
| `pnpm.cmd check` na worktree (lint, typecheck, test, build) | **Saída 0** em 139 s, sem carga concorrente: 38 ficheiros de teste, 2 177 aprovados e 2 *expected fail* (2 179), *builds* concluídos; coincide com o registo da SM-0. Uma **primeira execução** (com *scripts* e pesquisas em simultâneo) falhou com 5 testes por *timeout* de 5 000 ms em `local-authentication`, `identity-persistence-gate`, `local-sessions` e `installation-recovery`; repetidos sem carga passaram (`local-sessions` isolado 81/81; um conjunto de 4 ficheiros teve ainda 1 *timeout* diferente). **Conclusão: instável sob carga, sem relação com esta alteração documental; não é uma falha reproduzível.** Observação: testes com *timeout* fixo de 5 s dependem do desempenho da máquina |
| Fontes web do Anexo B | As indicadas, nas datas indicadas |

**Não verificado (e porquê):**

- O texto da «missão SM-0» (origem dos requisitos RESP): não está no repositório; a classificação RESP/PROP foi aceite só como rótulo.
- Os diplomas DE 683/25 e DP 71/25: o Diário da República e o portal da AGT não foram lidos; toda a §12.3 a §12.5 da SM-0 sobre o seu conteúdo fica sem reprodução independente.
- O comunicado da AGT sobre 2027, a nota PLMJ, o regulamento metrológico e o Código do IVA consolidado.
- Se a AGT valida a relação base × taxa = imposto por linha (RV-SM0M-01) ou aceita tolerância.
- Denominação mínima de pagamento em numerário em kwanzas.
- O PR #78 no GitHub (não consultado); a existência de outros PRs.
- Não se correu nenhum teste de código SM (não existe código).

**Estado final (ver verificações abaixo):** a única alteração à árvore de trabalho da revisão é este ficheiro, não seguido e não confirmado.

## Nota de encerramento (2026-12-11)

Acrescentada na [SM-0-M-INT](SM-0-M-INT.md). O texto acima é o registo histórico da revisão de `4415a5a` e não foi alterado. As afirmações sobre o estado reportam-se a essa data: «GO condicionado», DP por ratificar, PR #78 em *Draft*, recorte em duas entregas.

| Ponto | Estado em 2026-12-11 |
| --- | --- |
| Correcções C-01 a C-10 (§7) | Corrigidas na [SM-0-R1](SM-0-R1.md), commit `7e3d2273c5905f482eb08cb4eabdb1680c220d11`, só em documentação. Veredicto por correcção em SM-0-R1 §6 |
| Achados da conferência incremental RV-R1-01 a RV-R1-09 | Fechados no commit `0aecca98e334d3fe5cc941e8c27653a07d36544f` e confirmados pelo revisor (SM-0-R1 §6.1) |
| PR #78 | Integrado na `main`, merge `c4b89f4a9eb7a30fa8c7e7dc5f69b6599ed87668` |
| Achados RV-SM0M-01 a RV-SM0M-25 | Estado final em SM-0-R1 §4. Os quatro Altos estão fechados; RV-SM0M-01 e 03 só no plano documental, com PI-07 e PI-01 abertas. RV-SM0M-17 está parcial. RV-SM0M-12 e 20 continuam pendentes. RV-SM0M-22 é caminho crítico externo e RV-SM0M-24 está fora do âmbito |
| Decisões | **D-285:** DP-SM0-01 com alteração (três entregas, em vez das duas propostas na §5) e DP-SM0-29 (a). **D-286:** integração documental, CX-03 na D1 só com supervisor simulado, distribuição D1/D2/PF como referência revisível, PI-01 a PI-12 mantidas, GO para a SM-UX isolada, estudo fiscal/AGT sem submissão de certificação, NO-GO mantido. As outras 28 DP-SM0 continuam por ratificar |
| Gate da SM-UX (§6 e §8) | GO pela D-286, dentro da fronteira do protótipo definida em [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional) |
