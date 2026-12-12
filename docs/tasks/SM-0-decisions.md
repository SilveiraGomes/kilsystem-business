# SM-0 — Decisões pendentes e alternativas

- Estado (revisto na [SM-0-R1](SM-0-R1.md)):
  - **aprovadas pela [D-285](../decisions.md):** a DP-SM0-01, **com alteração** (três entregas), e a alternativa (a) da DP-SM0-29 (piloto apenas demonstrativo);
  - **propostas, não ratificadas:** as outras **28**. Nada mais é registado em `docs/decisions.md` até o responsável decidir (AGENTS.md, «Continuidade entre agentes»).
  - **Aprovar uma DP não autoriza implementar:** cada incremento exige autorização própria (§1).
- As recomendações revistas na SM-0-R1 seguem a revisão independente [SM-0-M](https://github.com/SilveiraGomes/kilsystem-business/blob/docs/sm-0-m-review/docs/tasks/SM-0-M.md) §4. Quando a política não está aprovada, ficam as alternativas e o estado pendente.
- Parte de [SM-0](SM-0.md). Numeração própria DP-SM0-01 a DP-SM0-30, para não colidir com D-xxx, PD-xxx nem DP de outras tarefas.
- Formato: contexto, alternativas, recomendação, o que bloqueia. A recomendação é só uma proposta.

## 1. Decisões que bloqueiam implementação

Matriz única, reconciliada com [SM-0-dependencies §4 e §5](SM-0-dependencies.md#4-sequência-técnica-recomendada-proposta) na SM-0-R1 (C-06). As duas tabelas dizem o mesmo. A versão anterior desta secção fazia a DP-SM0-25 bloquear «qualquer código SM»; na verdade só bloqueia a persistência (SM-4).

**Regras de leitura:**
- ter as DP de um incremento ratificadas é **condição necessária, não suficiente**: cada incremento exige ainda autorização própria do responsável, branch própria, revisão independente e merge autorizado;
- «parte de demonstração» quer dizer que basta ratificar a alternativa que serve a demonstração (por exemplo a regra fictícia de etiqueta); a parte real fica para o produto final.

| Incremento | DP que têm de estar ratificadas | Gates | Entrega |
| --- | --- | --- | --- |
| SM-UX (design e protótipo isolado) | DP-SM0-01 (**aprovada**, D-285) e DP-SM0-29 (a) (**aprovada**, D-285). DP-SM0-04 e DP-SM0-19 **não** bloqueiam: seguem como hipótese de trabalho, com variantes desenhadas | — | D1 |
| SM-1 (domínio puro: dinheiro, quantidades, catálogo, linhas e totais) | DP-SM0-02, 05, 06 (parte provisória `ARIT-DEMO-1`), 08, 09 | — | D1 |
| SM-2 (portas, simuladores, descodificador de etiquetas) | DP-SM0-12 e 13 (parte de demonstração: regra fictícia `R-DEMO-01`, só simuladores) | — | D1 |
| SM-3 (caixa, venda, pagamentos, divisão por artigos, stock em memória) | D1: DP-SM0-14, 15, 16 (série de demonstração), 19, 20. D2: DP-SM0-17, 18 | — | D1 / D2 |
| SM-4 (persistência SM, cadastro e logotipo) | DP-SM0-03, 07 (tabela ilustrativa marcada), 10, **25** | — | D1 |
| SM-5 (importação e exportação) | DP-SM0-24 | — | D2 |
| SM-6 (serviço de aplicação com *fixtures*, só em testes) | DP-SM0-26 (catálogo **de teste**), DP-SM0-27 (c) | — | D1 |
| SM-7 (integração operacional) | DP-SM0-26 (catálogo **oficial** v2), 27, 30; PD-09 | D3-A, D4, E1.07-E, E1.07-F, E1.08 | PF |
| SM-8 (instalação numa loja) | DP-SM0-28; DP-SM0-29 para lá da alternativa (a) já aprovada | E1.10 | PF |
| SM-F (fase fiscal AGT) | DP-SM0-06 (parte fiscal), 07 (tabela real), 12 (regra real), 22; PI-01 a PI-12 | SM-7, SM-8, validação AGT | PF |

Adiadas sem bloquear D1 nem D2: DP-SM0-22 (crédito) e DP-SM0-30 (só SM-7). DP-SM0-11 (promoções), 21 (inventário) e 23 (valorização) só são precisas nos incrementos da D2 que as usam.

## 2. Decisões

### DP-SM0-01 — Aprovação do recorte do MVP

- **Estado: APROVADA com alteração pela [D-285](../decisions.md)** (2026-12-11). Adopta-se o recorte em **três entregas** da SM-0-M §5: D1 demonstração inicial, D2 demonstração expandida, PF produto final ([SM-0 §18](SM-0.md#18-entregas-recorte-aprovado-pela-d-285)). Nenhum requisito é removido.
- **Contexto original:** SM-0 §18 classificava cada funcionalidade em cinco classes (OBR, DEM, SEG, FORA, PEN).
- **Alternativas consideradas:** (a) aprovar como proposto; (b) mover funcionalidades entre classes; (c) piloto só demonstrativo, sem classe «obrigatório» operacional. A recomendação inicial era (a); a SM-0-M recomendou ratificar com alteração, e foi essa a decisão.
- **O que a aprovação não faz:** não autoriza nenhum incremento e não ratifica outra DP. A distribuição requisito a requisito é proposta, revisível pelo responsável.

### DP-SM0-02 — Organização em pacotes

- **Contexto:** núcleo comercial partilhado + módulo sectorial (missão §2). Hoje há `shared-types`, `database`, `accounting`, `fiscal`.
- **Alternativas:** (a) novo pacote de domínio `packages/commerce` (núcleo) + `packages/retail-supermarket` (sector), regras fiscais AO em `packages/fiscal`; (b) tudo em `shared-types`; (c) um único pacote `pos`.
- **Recomendação:** (a). Mantém `shared-types` pequeno, separa o sector e deixa o fiscal por jurisdição.
- **Bloqueia:** SM-1.

### DP-SM0-03 — Cadastro comercial e logotipo

- **Contexto:** `Company` e `Branch` não têm logotipo, contactos nem morada. A migração 11 protege jurisdição e NIF; não toca no nome.
- **Alternativas:** (a) agregados `CommercialProfile`/`BranchProfile` separados, versionados, com histórico; (b) colunas novas em `companies`/`branches`; (c) só no módulo SM.
- **Logotipo:** (i) ficheiro em pasta da instalação segregada por tenant, com digest na base; (ii) BLOB na base (aumenta cópias de segurança e WAL).
- **Recomendação:** (a) + (i), formatos PNG/JPEG, limites de tamanho, SVG recusado. Os dados comerciais servem todos os sectores, por isso vão para o núcleo e não para o módulo SM.
- **Bloqueia:** SM-RQ-EMP-01 a 05.

### DP-SM0-04 — Documentos de demonstração

- **Contexto:** a missão exige «SEM VALOR FISCAL» e proíbe pôr a identidade KIL no lugar do cliente. A proposta AGT de 2018 (F3 n.º 4 f) descreve um «modo de formação» com os dados da empresa de software no cabeçalho e «Documento emitido para fins de Formação». A vigência desse texto não está confirmada (PI-06).
- **Alternativas:** (a) cabeçalho do cliente fictício + «SEM VALOR FISCAL» em todas as páginas + série `DEMO` + sem QR, sem *hash*, sem número de certificação; (b) modo de formação F3, com a KIL no cabeçalho; (c) ambos, conforme o contexto.
- **Recomendação:** (a) para as demonstrações do MVP. Reavaliar (b) quando houver certificação e o regime aplicável estiver confirmado.
- **Bloqueia:** modelos de impressão, SM-RQ-FIS-02.

### DP-SM0-05 — Representação monetária

- **Contexto:** D-010; AGT com duas casas nos totais; cálculos com mais casas (F3 n.º 17).
- **Alternativas:** (a) inteiros de cêntimos (`INTEGER`) nos montantes + escala 4 no preço unitário + `bigint` no cálculo; (b) texto decimal na base + biblioteca decimal; (c) uma escala única de 4 casas em tudo.
- **Recomendação:** (a), sem dependência nova. Revisão de conversões e testes de propriedade.
- **Bloqueia:** todo o código com montantes.

### DP-SM0-06 — Regras de arredondamento

- **Contexto:** só uma regra oficial encontrada: imposto por linha (`taxContribution`) arredondado **por excesso** ao cêntimo (DE 683/25). PI-07 aberta para as restantes. A SM-0-M (RV-SM0M-01 e 02) mostrou que, sem ordem das operações e sem regra de repartição do resto, os totais perdem ou ganham cêntimos (vectores V-01 a V-19, [SM-0 §11.3](SM-0.md#113-vectores-de-teste-casos-da-sm-0-m-anexo-a-recalculados)).
- **A decidir, em duas partes separadas (revisto na SM-0-R1, C-04):**
  - **Parte provisória de demonstração:** a política `ARIT-DEMO-1` de [SM-0 §11.1](SM-0.md#111-política-aritmética-provisória-de-demonstração-proposta-arit-demo-1-c-04). Define:
    - a ordem das operações: promoção → desconto de linha → desconto de documento → base e imposto por linha → totais por soma → repartição → troco;
    - *half-up* nos passos sem fonte;
    - o maior resto com desempate por posição;
    - a fusão de linhas `UN` iguais;
    - a devolução parcial por arredondamento do acumulado do montante final (a reconciliação de base e imposto fica para a SM-3; SM-1-D-R1, C-05);
    - a variante A de extracção do imposto.

    É injectada, versionada e registada nos documentos de demonstração.
  - **Parte fiscal:** a regra efectiva para documentos com valor fiscal. Fica dependente de fonte oficial (PI-07, [SM-0 §11.2](SM-0.md#112-base-tributável-imposto-e-o-que-depende-de-regra-fiscal-c-04)) e não usa a política provisória.
- **Alternativas para o que não tem fonte:** (a) metade para cima (*half-up*) ao cêntimo; (b) metade para par (*half-even*); (c) aguardar fonte normativa antes de codificar. Para a repartição de restos: (i) maior resto com desempate por posição; (ii) resto atribuído à última parcela; (iii) resto atribuído à maior parcela.
- **Recomendação (proposta):** parte provisória: (a) + (i), na política `ARIT-DEMO-1`. Parte fiscal: (c).
- **Bloqueia:** SM-1 (parte provisória); SM-F (parte fiscal); SM-RQ-BAL-06.

### DP-SM0-07 — Tabela fiscal de IVA

- **Contexto:** os códigos `NOR`/`INT`/`RED`/`ISE`/`OUT` (DE 683/25) não fixam percentagens; as taxas só se encontraram em fontes secundárias.
- **Recomendação:** tabela versionada taxa ↔ código ↔ vigência, com fonte e artigo do CIVA consolidado, aprovada antes do código; na demonstração, valores marcados como ilustrativos.
- **Bloqueia:** SM-RQ-PRD-14.

### DP-SM0-08 — Preços e IVA

- **Alternativas:** (a) preço de venda ao público com IVA incluído e base calculada; (b) preço sem IVA e IVA acrescido. Recálculo durante a venda: (i) preço fixado na linha ao registar; (ii) recalcular até ao pagamento.
- **Derivação da base com IVA incluído (acrescentado na SM-0-R1, C-04).** A versão anterior não dizia como se obtém a base. Arredondar a base *half-up* e o imposto por excesso, sem fechar por subtracção, faz o exemplo da SM-0 dar 307,02 + 42,99 = 350,01 ≠ 350,00 (RV-SM0M-01, V-09). Variantes, detalhadas em [SM-0 §11.2](SM-0.md#112-base-tributável-imposto-e-o-que-depende-de-regra-fiscal-c-04):
  - **A:** imposto por excesso e base por subtracção. Fecha sempre; o imposto recalculado sobre a base diverge em 12 281 de 100 000 preços;
  - **B:** base *half-up* e imposto por subtracção. Fecha sempre; o imposto diverge de ⌈base × t⌉ em 49 124 de 100 000 preços;
  - **C:** preço definido sem IVA, como na alternativa (b).

  A combinação sem fecho fica proibida.
- **Recomendação (proposta):** (a) + (i), por ser o uso no retalho, com a variante **A** só como provisória da demonstração. A variante fiscal escolhe-se quando se souber que relação a AGT exige ou tolera (PI-07). O adaptador AGT deriva o `unitPrice` sem impostos com a regra fiscal confirmada, nunca com a provisória.

### DP-SM0-09 — Unidades

- **Recomendação:** catálogo inicial `UN`, `KG`, `G` (só para etiquetas e balanças), `L`; conversões de embalagem por factor inteiro positivo; outras unidades só por aprovação.

### DP-SM0-10 — Alteração da descrição de produtos usados

- **Alternativas:** (a) descrição imutável depois de usada; uma correcção cria nova versão de produto; (b) descrição mutável, com documentos a guardar instantâneos.
- **Recomendação:** (b) com instantâneo obrigatório na linha do documento, que já cumpre a finalidade da F3 n.º 28. Confirmar com o regime em vigor (PI-06).

### DP-SM0-11 — Promoções no MVP

- **Recomendação:** um tipo — desconto percentual ou preço promocional por produto com vigência. Leve N pague M, cabazes e cartões de fidelização ficam para a fase seguinte.

### DP-SM0-12 — Etiquetas de balança e peso

- **Contexto:** a missão proíbe presumir a estrutura da etiqueta.
- **A decidir:** modelo de etiqueta (prefixo, comprimento, campos de produto, peso ou preço, casas decimais, dígito de controlo) a partir da documentação do equipamento escolhido; uma ou várias regras por estabelecimento; peso vs. preço codificado; divergência entre o preço codificado e o vigente (respeitar a etiqueta, recusar ou pedir supervisor); entrada manual de peso (proibida, ou permitida com supervisor); tara por produto.
- **Recomendação inicial:** regras configuráveis por estabelecimento, aprovadas e versionadas; preço da etiqueta respeitado se estiver dentro da vigência; peso manual só com supervisor.
- **Revisto na SM-0-R1 (C-10; RV-SM0M-11), proposta:**
  - **Precedência:** uma regra de etiqueta reserva um espaço de prefixos. Um código de barras de produto que caia nesse espaço é recusado no cadastro, para que uma leitura nunca seja ambígua.
  - **Preço codificado:** se a etiqueta codificar o preço total, a quantidade é derivada pela regra aprovada, e o imposto e o arredondamento seguem a DP-SM0-06.
  - **Peso manual: proibido por omissão** enquanto a PI-08 (controlo metrológico) estiver aberta. A alternativa «permitido com supervisor» fica pendente dessa fonte.
  - A demonstração usa só a regra fictícia `R-DEMO-01`; a regra real é do produto final.

### DP-SM0-13 — Equipamentos homologados

- **Recomendação:** o responsável indica os modelos do piloto; cada um recebe um perfil (protocolo, parâmetros, limitações) e um adaptador próprio; sem adaptador genérico «adivinhado». Até lá, só simuladores.

### DP-SM0-14 — Troco e limites de desconto

- **Recomendação:** troco só em numerário; limite de desconto por perfil (percentagem e valor), com supervisor acima.
- **Revisto na SM-0-R1 (C-04, C-07), proposta:**
  - cada pagamento em modalidade que não seja numerário é ≤ ao valor em falta quando é registado; o excesso só vem do numerário (INV-07; vectores V-13 e V-14);
  - os limites de desconto, de divergência de caixa e de reembolso em numerário são definidos por uma permissão própria, `pos.limits.manage`, e não por `catalog.prices.manage`: quem altera preços não alarga os próprios limites.

### DP-SM0-15 — TPA

- **Alternativas:** (a) MVP manual (o operador regista o resultado e a referência); (b) integração com um TPA concreto.
- **Recomendação:** (a). Resultado incerto → linha `INCERTA`, nunca repetida automaticamente.

### DP-SM0-16 — Identificador de posto e séries

- **Recomendação:** `TerminalId` UUID + código por estabelecimento; uma série por tipo de documento e por posto (a AGT exige séries específicas por estabelecimento e programa, F3 n.º 4 i), o que evita colisões quando houver vários postos.

### DP-SM0-17 — Suspensão de vendas

- **A decidir:** expiração (fim da sessão de caixa ou prazo); retoma noutro posto ou por outro operador; tratamento no fecho de caixa; reserva de stock (não reservar, proposto).
- **Recomendação:** retoma no mesmo estabelecimento por qualquer operador com permissão; outro operador exige supervisor; o fecho exige zero vendas suspensas ou a sua anulação auditada.

### DP-SM0-18 — Devoluções

- **A decidir:** prazo máximo; devolução sem documento (proposta: proibida); segregação entre quem pede e quem autoriza; reembolso (modalidade original vs. numerário); produtos de peso variável e perecíveis.
- **Recomendação:** sempre com documento; supervisor autoriza; reembolso em numerário até um limite e acima pela modalidade original.
- **Devolução parcial (acrescentado na SM-0-R1, C-04; corrigido depois da conferência independente, RV-R1-02), proposta:** arredondamento do acumulado. Com `K` unidades já devolvidas no valor `R`, uma devolução de `k` unidades de uma linha de `n` unidades com montante final `L` vale `arred(L × (K + k) / n) − R`, *half-up*. Aplica-se só ao montante final: aplicada a base e imposto de forma independente, pode dar base + imposto ≠ montante devolvido (350,01 para 350,00), por isso a reconciliação dos três fica para a SM-3, com especificação, testes e decisão próprias (SM-1-D-R1, C-05). A soma nunca excede `L` e, quando a linha se esgota, é exactamente `L` (V-12). Nos documentos de divisão por valores (SM-RQ-PAG-09), o INV-12 aplica-se a valores e não a quantidades.

### DP-SM0-19 — Vários pagadores e divisão de contas

- **Contexto fiscal:** um documento tem **um** adquirente (`customerTaxID` único, DE 683/25). Vários pagadores que querem facturas próprias com o seu NIF exigem documentos separados.
- **Quatro mecanismos, tratados em separado (revisto na SM-0-R1, C-02; RV-SM0M-04):**

| Mecanismo | Requisito | Entrega | Proposta |
| --- | --- | --- | --- |
| 1 — Pagamento misto, um pagador | SM-RQ-PAG-02 | D1 | várias linhas de pagamento, um documento |
| 2 — Vários pagadores, um documento | SM-RQ-PAG-03 | D1 | linhas de pagamento etiquetadas com o pagador (etiqueta não fiscal); um adquirente (consumidor final ou um NIF). Também cobre o caso comum de «cada um paga uma parte do total» sem dividir o documento |
| 3 — Divisão por artigos, vários documentos | SM-RQ-PAG-04 | D1 | linhas movidas para vendas novas antes do pagamento; descontos e promoções repartidos antes (§11.1) |
| 4 — Divisão por valores, vários documentos | SM-RQ-PAG-09 | PF | **fica no produto planeado.** Não está disponível na demonstração inicial e só é activada com fonte fiscal confirmada (PI-12). Requisitos mínimos na SM-RQ-PAG-09 |

- **Alternativas para o mecanismo 4:** (a) documentos por parte, com o imposto repartido por taxa segundo a fonte fiscal (SM-RQ-PAG-09); (b) uma linha «fracção de conta» (fiscalmente duvidosa); (c) repartir quantidades fraccionárias (impossível para artigos `UN`).
- **Recomendação (proposta):** mecanismos 1 a 3 como na tabela. Para o mecanismo 4, (a), activada só depois da PI-12 e por decisão do responsável. A formulação anterior, «divisão por valores proibida no MVP», é **substituída**: a divisão por valores não é proibida, está planeada para o produto final.

### DP-SM0-20 — Stock negativo

- **Alternativas:** (a) proibido; (b) permitido com alerta; (c) permitido só para produtos marcados.
- **Recomendação inicial (substituída):** (b) no piloto, porque o stock inicial era incerto, com relatório de negativos. A SM-0-M (RV-SM0M-05) mostrou que o remédio para um stock inicial incerto é o **saldo inicial**, não admitir negativos.
- **Proposta revista na SM-0-R1 (C-05), não ratificada:**

| Contexto | Política |
| --- | --- |
| Produção e demonstração (por omissão) | `BLOQUEAR`: a saída que deixaria o saldo negativo é recusada na mesma transacção que o movimento (§16). Sem opção implícita |
| Excepção | `PERMITIR_COM_ALERTA`, por estabelecimento ou por produto, só por acto explícito com `stock.negative_policy.manage`, com motivo, prazo de regularização, auditoria e relatório diário de negativos. Nunca para produtos com lote e validade |
| Stock inicial incerto | Movimento `OPENING_BALANCE` (SM-RQ-STK-12, fluxo F-18), nunca negativos |
| Valorização | Saída com saldo negativo não gera custo médio; fica pendente até à regularização (DP-SM0-23) |

- **Bloqueia:** SM-3 (D1).

### DP-SM0-21 — Vendas durante inventário

- **Recomendação:** inventário com instante de corte; as vendas após o corte entram como movimentos posteriores e são consideradas no ajuste.

### DP-SM0-22 — Crédito a clientes

- **Contexto:** a venda a crédito usa factura (`FT`) e recibo (`RC`) posterior, não `FR` (DE 683/25). Exige cliente identificado e limites.
- **Recomendação:** fase seguinte, com especificação própria.

### DP-SM0-23 — Valorização do stock

- **Alternativas:** custo médio ponderado; FIFO; custo padrão.
- **Recomendação:** custo médio ponderado por estabelecimento, sujeito a validação contabilística na fase de contabilidade.

### DP-SM0-24 — Bibliotecas de XLSX e PDF

- **Contexto:** dependências novas exigem justificação, versão, manutenção e licença (AGENTS.md). As bibliotecas de XLSX têm historial de vulnerabilidades e de mudanças de licença ou distribuição.
- **Recomendação:** avaliação própria (segurança, licença, manutenção, tamanho), com execução no serviço local e nunca no renderer; limites de tamanho e de linhas na importação; modelo de importação versionado.
- **Acrescentado na SM-0-R1 (C-08):** a importação faz validação fora de transacção, preparação em lotes curtos e promoção numa transacção final curta ([SM-0 §16](SM-0.md#16-concorrência-e-integridade-proposta)). Esta DP fixa também o tempo máximo de espera de uma venda durante a promoção (*X* ms).

### DP-SM0-25 — Ordem das migrações

- **Contexto:** a próxima migração SQLite seria a 12. A documentação PD-88 usa «Migração 12» para a autoridade empresarial e as decisões D-276 a D-284 dizem que ela **não** está autorizada.
- **Alternativas:** (a) as migrações SM usam o número seguinte livre no momento, e a documentação PD-88 passa a dizer «migração de autoridade» sem número; (b) reservar a 12 para a PD-88.
- **Recomendação:** decisão explícita do responsável antes de qualquer migração SM. Esta é uma divergência documental que não pode ser resolvida por inferência.

### DP-SM0-26 — Catálogo de permissões POS

- **Contexto:** SM-0 §9 propõe códigos candidatos; é preciso uma nova versão do catálogo oficial (D-148/D-149) e validação funcional (PD-60).
- **A decidir:** códigos finais; granularidade; reutilizar `company.update`/`branches.update` ou criar `company.branding.update`/`branches.profile.update`; perfis-modelo sem privilégio implícito; segregação de funções.
- **Acrescentado na SM-0-R1 (C-07), proposta:**
  - **âmbito:** um só `authorityScope` por permissão (D-149). Uma permissão `COMPANY` exige atribuição `COMPANY_WIDE` (D-153). Os perfis de loja só reúnem permissões `BRANCH`;
  - **limites:** permissão própria `pos.limits.manage`, separada de `catalog.prices.manage`;
  - **segundo actor:** autorização de uso único ligada à operação e ao pedido, sem substituir a sessão do operador, com os dois actores no evento ([SM-0 §9](SM-0.md#9-operações-e-permissões-proposta)). O mecanismo, alternativas (a), (b) ou (c), fica pendente de E1.07-C/E, D4 e E1.08;
  - **calendário:** um catálogo **de teste**, só em testes, nas SM-1 a SM-6. A nova versão do catálogo **oficial** (código de produção) só na SM-7.

### DP-SM0-27 — Primeira autoridade empresarial num piloto sem certificação central

- **Contexto:** a arquitectura documental ratificada com condições (D-272, D-276; PD88-P-C3 §3) exige, para o «primeiro vínculo e primeira AE», certificado inicial da Plataforma Central KIL e confirmação CE. Sem AE não há quem crie perfis nem atribua operadores (AO). A PD-88 bloqueia a D3-A-P e a D3-A.
- **Alternativas:**
  - (a) esperar pela Plataforma Central, pela ferramenta CE e pela D3-A completas;
  - (b) decisão nova que admita, só em piloto controlado, uma designação inicial local **provisória** — por exemplo marcada como «não certificada», sem recuperação empresarial, com promoção obrigatória ao vínculo certificado antes de distribuição comercial — preservando a exclusão mútua AI/AE (D-147) e D-271 (`GRANT` fechado);
  - (c) piloto apenas demonstrativo, sem operadores reais nem autoridade administrativa: perfis e atribuições criados só por *fixtures* de teste, sem exposição;
  - (d) concessão das permissões operacionais por outro canal que não a AE (contraria D-147 e PD-88; desaconselhado).
- **Recomendação:** (c) para o MVP imediato. Se o responsável quiser operadores reais antes da Plataforma Central, (b), com especificação e revisão próprias. Ver [SM-0-dependencies.md §3](SM-0-dependencies.md#3-resposta-é-possível-operacionalizar-o-pos-local-de-uma-loja-com-autenticação-e-rbac-locais-sem-activar-a-autoridade-criptográfica-central).
- **Fronteira escrita da alternativa (c) (acrescentado na SM-0-R1, C-09):** [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional). Em resumo:
  - perfis, atribuições e a `TaxIdPolicy` de teste existem só no código de teste e em bases de teste separadas;
  - nenhum perfil de «demonstração» concede permissões;
  - nada disto chega à composição de produção.

  A (c) **não** está ratificada (DP-SM0-29 (a) está, D-285); fica proposta.
- **Não se infere** nenhuma revogação de D-272/D-276.

### DP-SM0-28 — Licenciamento no piloto

- **Contexto:** sem contrato do servidor de licenciamento (D-009).
- **Recomendação:** no piloto demonstrativo, o módulo fica disponível por configuração explícita de desenvolvimento, nunca por omissão em produção; a integração da licença fica para quando o contrato existir.

### DP-SM0-29 — Natureza do piloto

- **Estado: alternativa (a) APROVADA pela [D-285](../decisions.md)** (2026-12-11): piloto apenas demonstrativo, com dados fictícios e documentos sem valor fiscal. As alternativas (b) e (c) **não** estão decididas.
- **Contexto (revisto na SM-0-R1, C-03):** a versão anterior dizia que a facturação electrónica «parece já obrigatória» desde 21-09-2026. Segundo o comunicado da AGT de Outubro de 2026, conhecido só por reprodução de terceiros, e segundo fontes secundárias posteriores ([SM-0 §12.2](SM-0.md#122-obrigação-e-calendário)):
  - a obrigação aplica-se em 2026 aos Grandes Contribuintes e fornecedores do Estado;
  - passa a abranger os regimes Geral e Simplificado a **1-1-2027**;
  - o regime de exclusão não está obrigado, mas pode aderir.

  O limiar de 25 milhões Kz e o enquadramento de cada cliente ficam em PI-01. O KIL não está validado pela AGT e não declara conformidade.
- **Alternativas:** (a) piloto só demonstrativo (dados fictícios); (b) piloto «sombra» numa loja real, com o software certificado do cliente a emitir os documentos e o KIL a registar só para comparação (dados reais — exige protecção de dados e as decisões de segurança); (c) iniciar já o processo de validação AGT (decisão comercial e jurídica).
- **Recomendação para o que continua por decidir (proposta):** a (c) é decisão de negócio **urgente** e paralela: a obrigação dos regimes Geral e Simplificado começa a 1-1-2027, segundo fontes secundárias (data do registo: 2026-12-11). A (b) só depois dos gates de segurança. Nenhuma das duas é inferida da D-285.

### DP-SM0-30 — Contrato comercial separado (continuidade e *offline*)

- **Contexto:** a D-278 (3) e a E1-R2 §6 deixam a continuidade comercial, a tolerância *offline* e o modo degradado de escrita comercial para um contrato separado. A E1 §7 diz que CE e lista não são exigidas por venda, mas que as escritas são bloqueadas no escopo após restauro não reconciliado.
- **A decidir:** o que pode vender sem rede e por quanto tempo (articulado com as 24 h da AGT, §12.5); comportamento após restauro de cópia; que operações POS continuam com sessão e RBAC válidos e quais exigem frescura.
- **Recomendação:** especificação própria (SM-C) antes do piloto com operadores reais; para o MVP demonstrativo basta registar que não existe restauro nem rede.
