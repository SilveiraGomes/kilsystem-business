# SM-0 — Decisões pendentes e alternativas

- Estado: **proposta — nenhuma destas decisões está tomada.** Nada aqui é registado em `docs/decisions.md` até o responsável decidir (AGENTS.md, «Continuidade entre agentes»).
- Parte de [SM-0](SM-0.md). Numeração própria DP-SM0-01 a DP-SM0-30, para não colidir com D-xxx, PD-xxx nem DP de outras tarefas.
- Formato: contexto, alternativas, recomendação, o que bloqueia. A recomendação é só uma proposta.

## 1. Decisões que bloqueiam implementação

| Bloqueia | Decisões |
| --- | --- |
| Qualquer código SM | DP-SM0-01 (recorte), DP-SM0-02 (pacotes), DP-SM0-05 e DP-SM0-06 (dinheiro e arredondamento), DP-SM0-25 (ordem das migrações) |
| Persistência do catálogo e do cadastro | DP-SM0-03, DP-SM0-07, DP-SM0-09, DP-SM0-10 |
| Operações POS com actores | DP-SM0-26 (permissões) e **DP-SM0-27 (primeira autoridade empresarial sem certificação central)** |
| Piloto com operadores ou dados reais | DP-SM0-27, DP-SM0-29 (natureza do piloto), DP-SM0-30 (contrato comercial separado), PD-09 |
| Adaptadores de equipamentos | DP-SM0-12, DP-SM0-13, DP-SM0-15 |
| Design das telas de pagamento e documentos | DP-SM0-04, DP-SM0-19 (podem ser desenhadas em variantes até à decisão) |

## 2. Decisões

### DP-SM0-01 — Aprovação do recorte do MVP

- **Contexto:** SM-0 §18 classifica cada funcionalidade.
- **Alternativas:** (a) aprovar como proposto; (b) mover funcionalidades entre classes; (c) piloto só demonstrativo, sem classe «obrigatório» operacional.
- **Recomendação:** (a), lido em conjunto com a DP-SM0-29.
- **Bloqueia:** planeamento dos incrementos SM-1 em diante.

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

- **Contexto:** só uma regra oficial encontrada: imposto por linha (`taxContribution`) arredondado **por excesso** ao cêntimo (DE 683/25). PI-07 aberta para as restantes.
- **A decidir:** total da linha (peso × preço/kg); desconto percentual; desconto global e o seu rateio pelas linhas; imposto total (soma das linhas vs. por taxa); troco; quantidade lida da balança.
- **Alternativas para o que não tem fonte:** (a) metade para cima (*half-up*) ao cêntimo; (b) metade para par (*half-even*); (c) aguardar fonte normativa antes de codificar.
- **Recomendação:** (c) para o fiscal; para a demonstração, (a) declarado como provisório e parametrizável.
- **Bloqueia:** SM-RQ-BAL-06, cálculo de totais.

### DP-SM0-07 — Tabela fiscal de IVA

- **Contexto:** os códigos `NOR`/`INT`/`RED`/`ISE`/`OUT` (DE 683/25) não fixam percentagens; as taxas só se encontraram em fontes secundárias.
- **Recomendação:** tabela versionada taxa ↔ código ↔ vigência, com fonte e artigo do CIVA consolidado, aprovada antes do código; na demonstração, valores marcados como ilustrativos.
- **Bloqueia:** SM-RQ-PRD-14.

### DP-SM0-08 — Preços e IVA

- **Alternativas:** (a) preço de venda ao público com IVA incluído e base calculada; (b) preço sem IVA e IVA acrescido. Recálculo durante a venda: (i) preço fixado na linha ao registar; (ii) recalcular até ao pagamento.
- **Recomendação:** (a) + (i), por ser o uso no retalho. A AGT pede `unitPrice` sem impostos: o adaptador deriva-o com a regra da DP-SM0-06.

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
- **Recomendação:** regras configuráveis por estabelecimento, aprovadas e versionadas; preço da etiqueta respeitado se estiver dentro da vigência; peso manual só com supervisor.

### DP-SM0-13 — Equipamentos homologados

- **Recomendação:** o responsável indica os modelos do piloto; cada um recebe um perfil (protocolo, parâmetros, limitações) e um adaptador próprio; sem adaptador genérico «adivinhado». Até lá, só simuladores.

### DP-SM0-14 — Troco e limites de desconto

- **Recomendação:** troco só em numerário; limite de desconto por perfil (percentagem e valor), com supervisor acima.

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

### DP-SM0-19 — Vários pagadores e divisão por valores

- **Contexto fiscal:** um documento tem **um** adquirente (`customerTaxID` único, DE 683/25). Vários pagadores que querem facturas próprias com o seu NIF exigem documentos separados.
- **Alternativas:** (a) vários pagadores = linhas de pagamento etiquetadas com o pagador, um documento (consumidor final ou um NIF); divisão por artigos = vendas separadas; divisão por valores proibida no MVP; (b) divisão por valores com uma linha «fracção de conta» (fiscalmente duvidosa); (c) divisão por valores repartindo quantidades fraccionárias (impossível para artigos `UN`).
- **Recomendação:** (a). A divisão por valores fica pendente de fonte fiscal.

### DP-SM0-20 — Stock negativo

- **Alternativas:** (a) proibido; (b) permitido com alerta; (c) permitido só para produtos marcados.
- **Recomendação:** (b) no piloto (o stock inicial é incerto), com relatório de negativos.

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

### DP-SM0-25 — Ordem das migrações

- **Contexto:** a próxima migração SQLite seria a 12. A documentação PD-88 usa «Migração 12» para a autoridade empresarial e as decisões D-276 a D-284 dizem que ela **não** está autorizada.
- **Alternativas:** (a) as migrações SM usam o número seguinte livre no momento, e a documentação PD-88 passa a dizer «migração de autoridade» sem número; (b) reservar a 12 para a PD-88.
- **Recomendação:** decisão explícita do responsável antes de qualquer migração SM. Esta é uma divergência documental que não pode ser resolvida por inferência.

### DP-SM0-26 — Catálogo de permissões POS

- **Contexto:** SM-0 §9 propõe códigos candidatos; é preciso uma nova versão do catálogo oficial (D-148/D-149) e validação funcional (PD-60).
- **A decidir:** códigos finais; granularidade; reutilizar `company.update`/`branches.update` ou criar `company.branding.update`/`branches.profile.update`; perfis-modelo sem privilégio implícito; segregação de funções.

### DP-SM0-27 — Primeira autoridade empresarial num piloto sem certificação central

- **Contexto:** a arquitectura documental ratificada com condições (D-272, D-276; PD88-P-C3 §3) exige, para o «primeiro vínculo e primeira AE», certificado inicial da Plataforma Central KIL e confirmação CE. Sem AE não há quem crie perfis nem atribua operadores (AO). A PD-88 bloqueia a D3-A-P e a D3-A.
- **Alternativas:**
  - (a) esperar pela Plataforma Central, pela ferramenta CE e pela D3-A completas;
  - (b) decisão nova que admita, só em piloto controlado, uma designação inicial local **provisória** — por exemplo marcada como «não certificada», sem recuperação empresarial, com promoção obrigatória ao vínculo certificado antes de distribuição comercial — preservando a exclusão mútua AI/AE (D-147) e D-271 (`GRANT` fechado);
  - (c) piloto apenas demonstrativo, sem operadores reais nem autoridade administrativa: perfis e atribuições criados só por *fixtures* de teste, sem exposição;
  - (d) concessão das permissões operacionais por outro canal que não a AE (contraria D-147 e PD-88; desaconselhado).
- **Recomendação:** (c) para o MVP imediato. Se o responsável quiser operadores reais antes da Plataforma Central, (b), com especificação e revisão próprias. Ver [SM-0-dependencies.md §3](SM-0-dependencies.md#3-resposta-é-possível-operacionalizar-o-pos-local-de-uma-loja-com-autenticação-e-rbac-locais-sem-activar-a-autoridade-criptográfica-central).
- **Não se infere** nenhuma revogação de D-272/D-276.

### DP-SM0-28 — Licenciamento no piloto

- **Contexto:** sem contrato do servidor de licenciamento (D-009).
- **Recomendação:** no piloto demonstrativo, o módulo fica disponível por configuração explícita de desenvolvimento, nunca por omissão em produção; a integração da licença fica para quando o contrato existir.

### DP-SM0-29 — Natureza do piloto

- **Contexto:** a facturação electrónica parece já obrigatória para os regimes Geral e Simplificado (PI-01); o KIL não está validado pela AGT.
- **Alternativas:** (a) piloto só demonstrativo (dados fictícios); (b) piloto «sombra» numa loja real, com o software certificado do cliente a emitir os documentos e o KIL a registar só para comparação (dados reais — exige protecção de dados e as decisões de segurança); (c) iniciar já o processo de validação AGT (decisão comercial e jurídica).
- **Recomendação:** (a) agora; (c) como decisão de negócio paralela; (b) só depois das gates de segurança.

### DP-SM0-30 — Contrato comercial separado (continuidade e *offline*)

- **Contexto:** a D-278 (3) e a E1-R2 §6 deixam a continuidade comercial, a tolerância *offline* e o modo degradado de escrita comercial para um contrato separado. A E1 §7 diz que CE e lista não são exigidas por venda, mas que as escritas são bloqueadas no escopo após restauro não reconciliado.
- **A decidir:** o que pode vender sem rede e por quanto tempo (articulado com as 24 h da AGT, §12.5); comportamento após restauro de cópia; que operações POS continuam com sessão e RBAC válidos e quais exigem frescura.
- **Recomendação:** especificação própria (SM-C) antes do piloto com operadores reais; para o MVP demonstrativo basta registar que não existe restauro nem rede.
