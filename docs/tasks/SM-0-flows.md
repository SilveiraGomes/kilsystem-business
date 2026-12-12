# SM-0 — Fluxos de negócio e critérios de aceitação

- Estado: **proposta.** Parte de [SM-0](SM-0.md). Descreve comportamento esperado; não descreve implementação.
- Todos os dados são **fictícios**. Não representam pessoas, empresas, NIF, códigos GS1, fabricantes nem equipamentos reais. Valores monetários em kwanzas (Kz) e **ilustrativos**: o imposto e os arredondamentos dependem das DP-SM0-06 e DP-SM0-07.
- Todos os documentos produzidos nestes cenários são **«SEM VALOR FISCAL»**, numa série de demonstração (DP-SM0-04).
- Telas referidas: [SM-0-ui-map.md](SM-0-ui-map.md). Requisitos: [SM-0 §17](SM-0.md#17-catálogo-de-requisitos).

## 1. Dados fictícios comuns

| Elemento | Valor fictício |
| --- | --- |
| Empresa cliente | Razão social «Mercado Exemplo Demo, Lda.»; nome comercial «Mercado Exemplo»; NIF `DEMO-NIF-0001` (marcador, não é um NIF); morada «Rua Fictícia, n.º 1, Luanda»; telefone `+244 000 000 000`; correio `contacto@exemplo.invalid`; logotipo «logo-exemplo.png» (imagem gerada para a demonstração) |
| Estado da empresa | `ACTIVE` só em **testes**, com uma `TaxIdPolicy` de teste injectada como nos testes actuais (D-030), numa base de teste separada. A política de teste não existe na composição de produção (PD-09; fronteira em [SM-0-dependencies §3.5](SM-0-dependencies.md#35-fronteira-entre-protótipo-demonstrativo-testes-e-autorização-operacional)). No protótipo da SM-UX o estado é só um valor ilustrativo, sem serviço |
| Estabelecimento | Código `LOJA-01`, nome «Loja Demo Centro», sector `SUPERMARKET`, telefone próprio `+244 000 000 001` |
| Posto | `CAIXA-01` |
| Identidades | «Operador Demo A» (perfil-modelo Operador, `BRANCH` em `LOJA-01`), «Supervisor Demo B» (perfil-modelo Supervisor, `BRANCH` em `LOJA-01`), «Gestor Demo C» (perfil-modelo Gestor comercial da empresa, atribuição `COMPANY_WIDE`, D-153) — criadas só por *fixtures* de teste, com concessões explícitas (D-151; DP-SM0-27 (c), não ratificada) |
| Limites (ilustrativos) | desconto do operador até 5 % por linha e 5 % no documento; acima, segundo actor. Definidos por `pos.limits.manage` (DP-SM0-14, DP-SM0-26) |
| Produto por unidade | «Água mineral 1,5 L (demo)», SKU `DEMO-AGUA-15`, código `DEMO-EAN-0001` (sem estrutura GS1 presumida), categoria «Bebidas», 350,00 Kz com IVA (DP-SM0-08), classificação fiscal ilustrativa |
| Produto por peso | «Banana (demo)», SKU `DEMO-BANANA`, unidade `KG`, 1 200,00 Kz/kg, categoria «Frutas», classificação fiscal ilustrativa |
| Regra de etiqueta | `R-DEMO-01`, definida só no simulador; não representa nenhum fabricante nem norma (DP-SM0-12) |
| Equipamentos | simuladores de leitor, balança, impressora térmica e gaveta (DP-SM0-13) |
| Modalidades | Numerário; Cartão (TPA manual, DP-SM0-15) |

## 2. Cenários de demonstração (missão §7)

### F-01 — Cadastro da empresa cliente e do logotipo

- **Actor:** Gestor Demo C (permissão `company.update` ou `company.branding.update`, DP-SM0-26).
- **Telas:** UI-ADM-01, UI-ADM-02.
- **Passos:** 1. Abre o cadastro comercial da empresa. 2. Preenche razão social, nome comercial, contactos e morada. 3. Carrega `logo-exemplo.png`. 4. Pré-visualiza o cabeçalho dos documentos. 5. Grava. 6. Abre o estabelecimento `LOJA-01` e define o telefone próprio.
- **Critérios de aceitação:**
  - CA-01.1 O cabeçalho pré-visualizado mostra o logotipo, a razão social, o nome comercial, o NIF e a morada **da empresa cliente**; nenhum dado KIL no cabeçalho.
  - CA-01.2 Um ficheiro SVG, demasiado grande ou corrompido é recusado sem alterar o logotipo anterior.
  - CA-01.3 O documento emitido em `LOJA-01` mostra o telefone do estabelecimento; noutro estabelecimento sem telefone, mostra o da empresa.
  - CA-01.4 Um utilizador de outro tenant não lê nem substitui este logotipo (resposta igual à de um recurso inexistente).
  - CA-01.5 A alteração gera um evento de auditoria com actor e correlação (E1.07-E).
  - CA-01.6 Alterar a morada depois de um documento emitido não altera a 2.ª via desse documento.
- **Requisitos:** SM-RQ-EMP-01 a 06.

### F-02 — Cadastro de um produto por unidade

- **Actor:** Gestor Demo C (`catalog.products.manage`, `catalog.prices.manage`).
- **Telas:** UI-CAT-01, UI-CAT-02.
- **Passos:** cria «Água mineral 1,5 L (demo)», unidade `UN`, SKU `DEMO-AGUA-15`, código `DEMO-EAN-0001`, categoria «Bebidas», preço 350,00 Kz com vigência a partir de hoje, classificação fiscal ilustrativa, estado `ACTIVO`.
- **Critérios de aceitação:**
  - CA-02.1 SKU ou código de barras já existentes no tenant são recusados; o mesmo SKU noutro tenant é aceite.
  - CA-02.2 A quantidade de venda de um produto `UN` é inteira; `1,5` é recusado.
  - CA-02.3 Sem classificação fiscal o produto não fica vendável.
  - CA-02.4 O produto aparece na pesquisa do POS de `LOJA-01`.
  - CA-02.5 Inactivar o produto torna-o não vendável; não existe opção de eliminar.
- **Requisitos:** SM-RQ-PRD-01, 04, 05, 06, 09, 12, 14.

### F-03 — Cadastro de um produto vendido por peso

- **Actor:** Gestor Demo C.
- **Telas:** UI-CAT-02, UI-CAT-04.
- **Passos:** cria «Banana (demo)», unidade `KG`, preço 1 200,00 Kz/kg, liga o produto à regra `R-DEMO-01` com o código de produto de etiqueta `00042` (fictício) e tara 0.
- **Critérios de aceitação:**
  - CA-03.1 A quantidade aceita até 3 casas decimais (grama), conforme DP-SM0-09.
  - CA-03.2 O produto só pode ser associado a regras de etiqueta aprovadas e activas.
  - CA-03.3 Dois produtos não podem partilhar o mesmo código de produto de etiqueta na mesma regra.
- **Requisitos:** SM-RQ-PRD-02, SM-RQ-BAL-02, 03.

### F-04 — Leitura de etiqueta de balança

- **Actor:** Operador Demo A, com caixa aberta.
- **Telas:** UI-POS-02.
- **Passos:** 1. O simulador emite uma etiqueta `R-DEMO-01` para o produto `00042` com 0,742 kg. 2. O operador lê a etiqueta. 3. O POS acrescenta «Banana (demo) 0,742 kg × 1 200,00 Kz/kg = 890,40 Kz».
- **Critérios de aceitação:**
  - CA-04.1 A linha mostra o produto, o peso líquido, o preço por kg e o montante calculado com a regra aprovada (DP-SM0-06).
  - CA-04.2 Uma etiqueta com dígito de controlo inválido é recusada e não acrescenta linha.
  - CA-04.3 Uma etiqueta de um produto inactivo ou inexistente é recusada com mensagem genérica.
  - CA-04.4 A mesma etiqueta lida duas vezes cria duas linhas e um aviso (DP-SM0-12 decide se exige confirmação).
  - CA-04.5 Se a etiqueta codificar o preço e este divergir do vigente, aplica-se a DP-SM0-12.
  - CA-04.6 Variante de balança directa: peso instável ou negativo nunca é aceite; o peso é lido só quando a balança está estável.
- **Requisitos:** SM-RQ-BAL-01, 02, 03, 05, 07, 08.

### F-05 — Abertura de caixa

- **Actor:** Operador Demo A (`pos.cash_sessions.open`).
- **Telas:** UI-POS-00 (autenticação), UI-POS-01.
- **Passos:** autentica-se; selecciona `CAIXA-01`; conta o fundo inicial de 10 000,00 Kz por denominações; confirma.
- **Critérios de aceitação:**
  - CA-05.1 Recusado se `CAIXA-01` já tiver uma sessão aberta (mostra quem e desde quando, só a quem tem permissão).
  - CA-05.2 Recusado se a empresa ou o estabelecimento não estiverem `ACTIVE` (D-159).
  - CA-05.3 Recusado sem a permissão no **estabelecimento** `LOJA-01`; uma concessão noutro estabelecimento não vale (D-153).
  - CA-05.4 Depois de um reinício do serviço, a sessão de caixa continua aberta; o operador volta a autenticar-se (PD-41).
  - CA-05.5 Evento `CashSessionOpened` com actor, posto e fundo.
- **Requisitos:** SM-RQ-CX-01, SM-RQ-ARQ-04, 10.

### F-06 — Venda com pagamento único

- **Actor:** Operador Demo A.
- **Telas:** UI-POS-02, UI-POS-03, UI-POS-07.
- **Passos:** lê `DEMO-EAN-0001` duas vezes (2 × 350,00 = 700,00 Kz); escolhe «Consumidor final»; paga 1 000,00 Kz em numerário; o POS calcula 300,00 Kz de troco; abre a gaveta; imprime o documento.
- **Critérios de aceitação:**
  - CA-06.1 O documento tem número sequencial da série de demonstração, o cabeçalho do cliente, «Consumidor final», as linhas, o resumo por taxa e «SEM VALOR FISCAL».
  - CA-06.2 Stock de `DEMO-AGUA-15` em `LOJA-01` diminui 2 unidades na mesma transacção da emissão.
  - CA-06.3 Repetir a finalização com a mesma chave de idempotência devolve o mesmo documento; não cria outro número nem outro movimento.
  - CA-06.4 Se a impressão falhar, o documento continua emitido e pode ser reimpresso como «2.ª via».
  - CA-06.5 A gaveta só abre porque houve numerário.
  - CA-06.6 Nenhum montante é calculado em binary64 (verificação por testes de propriedade e revisão).
  - CA-06.7 A segunda leitura do mesmo artigo `UN` incrementa a linha existente para quantidade 2 (fusão de linhas, [SM-0 §11.1](SM-0.md#111-política-aritmética-provisória-de-demonstração-proposta-arit-demo-1-c-04)); o imposto calcula-se sobre a linha fundida (V-08).
- **Requisitos:** SM-RQ-VND-01, 05, SM-RQ-PAG-01, 06, 07, SM-RQ-FIS-02, 04, SM-RQ-EQP-02, 03.

### F-07 — Venda com pagamento misto (mecanismo 1)

- **Actor:** Operador Demo A.
- **Telas:** UI-POS-02, UI-POS-03.
- **Passos:** venda com 2 águas (700,00) e banana 0,742 kg (890,40) → total 1 590,40 Kz; paga 1 000,00 Kz em numerário e 590,40 Kz por cartão, com a referência `TPA-DEMO-0001` registada manualmente.
- **Critérios de aceitação:**
  - CA-07.1 Um só pagador, um só documento, duas linhas de pagamento com modalidade e referência.
  - CA-07.2 A venda só finaliza quando a soma dos pagamentos iguala o total; o excesso só é aceite em numerário e devolvido como troco (DP-SM0-14).
  - CA-07.3 Cartão acima do valor em falta é recusado.
  - CA-07.4 Uma linha de cartão `INCERTA` impede a finalização até confirmar ou cancelar (SM-RQ-PAG-08).
  - CA-07.5 O fecho de caixa reparte os totais pelas duas modalidades.
- **Requisitos:** SM-RQ-PAG-02, 06, 07, 08.

### F-08 — Conta dividida entre dois pagadores

Os quatro mecanismos de pagamento são distintos (DP-SM0-19, revista na SM-0-R1):
- o 1, pagamento misto com um pagador, está no F-07;
- este fluxo tem duas variantes, para os mecanismos 2 e 3, que entram na demonstração inicial (D1);
- o mecanismo 4, divisão por valores, está descrito no fim e fica para o produto final.

- **Variante A — vários pagadores, um documento (mecanismo 2):** total 1 590,40 Kz; «Pagador 1» paga 800,00 em numerário; «Pagador 2» paga 790,40 por cartão. Um documento para «Consumidor final».
  - CA-08A.1 Um só documento e um só adquirente; as linhas de pagamento identificam o pagador por etiqueta livre, não fiscal.
  - CA-08A.2 Se um pagador pedir factura com o seu NIF, o POS indica que é preciso a variante B.
- **Variante B — divisão por artigos (mecanismo 3):** antes do pagamento, o operador move a banana para uma venda nova. Resultado: venda 1 (2 águas, 700,00 Kz, Pagador 1) e venda 2 (banana, 890,40 Kz, Pagador 2, com o NIF fictício `DEMO-NIF-0002`).
  - CA-08B.1 Dois documentos, dois números, cada um com o seu adquirente; a soma é igual ao total original.
  - CA-08B.2 Nenhuma linha fica duplicada nem perdida (soma das quantidades conservada).
  - CA-08B.3 Um desconto de documento ou uma promoção aplicados antes da divisão ficam repartidos pelas linhas (maior resto, [SM-0 §11.1](SM-0.md#111-política-aritmética-provisória-de-demonstração-proposta-arit-demo-1-c-04)); cada linha leva para a nova venda o seu montante já descontado.
- **Mecanismo 4 — divisão por valores (produto final, SM-RQ-PAG-09):** **não está disponível na demonstração inicial**, mas fica no produto planeado. A formulação anterior, «não está disponível no MVP», ficou substituída.
  - Na D1, se um cliente pedir «dividir por valores», o POS propõe a variante A: um documento e cada pagador paga a sua parte.
  - Quando a SM-RQ-PAG-09 for activada, a variante C terá por critérios os requisitos mínimos dessa linha: soma exacta, um documento por parte, stock baixado uma vez, finalização de todas as partes ou de nenhuma.
- **Requisitos:** SM-RQ-PAG-03, 04 (D1); SM-RQ-PAG-09 (PF).

### F-09 — Suspensão e retoma

- **Actor:** Operador Demo A.
- **Telas:** UI-POS-02, UI-POS-04.
- **Passos:** regista 2 águas; o cliente esqueceu a carteira; suspende com a referência «Cliente de camisola azul»; atende outra venda; retoma a suspensa e conclui com pagamento único.
- **Critérios de aceitação:**
  - CA-09.1 A venda suspensa não tem número fiscal, não movimenta stock e não pode ser impressa como documento.
  - CA-09.2 A retoma mantém linhas e preços capturados (DP-SM0-08).
  - CA-09.3 Retomar uma venda de outro operador exige supervisor (DP-SM0-17).
  - CA-09.4 Duas retomas simultâneas da mesma venda: só uma vence (compare-and-set).
  - CA-09.5 O fecho de caixa não confirma com vendas suspensas pendentes.
- **Requisitos:** SM-RQ-VND-03.

### F-10 — Devolução autorizada

- **Actores:** Operador Demo A (`pos.returns.create`), Supervisor Demo B (`pos.returns.authorize`).
- **Telas:** UI-POS-05, UI-POS-06.
- **Passos:** o cliente devolve 1 água do documento de F-06; o operador procura o documento pelo número; selecciona 1 unidade e o motivo «Embalagem danificada»; o supervisor autoriza por autorização de segundo actor ([SM-0 §9](SM-0.md#9-operações-e-permissões-proposta)); o artigo vai para o local «quebras»; o reembolso de 350,00 Kz é feito em numerário; é emitida uma nota de crédito de demonstração que refere o documento original.
- **Critérios de aceitação:**
  - CA-10.1 A NC refere o documento de origem e o motivo; tem número próprio da série de NC de demonstração e «SEM VALOR FISCAL».
  - CA-10.2 Uma segunda devolução de 2 unidades do mesmo documento é recusada (só resta 1 por rectificar, INV-12).
  - CA-10.3 O operador que pede não pode autorizar a sua própria devolução (DP-SM0-18).
  - CA-10.4 O movimento de stock vai para «quebras» e não para o stock vendável.
  - CA-10.5 Evento com os dois actores, o motivo e o documento. A autorização do supervisor é de uso único, ligada a esta devolução, e não substitui a sessão do operador.
  - CA-10.7 Devolução parcial com arredondamento: numa linha de 3 unidades que vale 1,00, devolver 1 + 1 + 1 dá 0,33 + **0,34** + 0,33 (arredondamento do acumulado: 0,33 / 0,67 / 1,00); a soma é exactamente 1,00 e nunca a excede (V-12, DP-SM0-18). A base e o imposto de cada devolução seguem a regra de reconciliação a decidir na SM-3, com base + imposto = montante devolvido; não se aplica a fórmula a cada componente de forma independente (SM-1-D-R1, C-05).
  - CA-10.6 Variante de anulação: um documento nunca entregue ao adquirente é anulado com motivo `N`; um documento com NC activa não pode ser anulado (F3 n.º 31).
- **Requisitos:** SM-RQ-DEV-01 a 04, SM-RQ-FIS-06.

### F-11 — Fecho de caixa e relatório

- **Actores:** Operador Demo A; Supervisor Demo B se houver divergência acima do limite.
- **Telas:** UI-POS-08, UI-REL-01.
- **Passos:** inicia o fecho; o POS bloqueia novas vendas; o operador conta o numerário e regista o total do TPA; o POS calcula o esperado e a divergência; confirma; imprime o relatório.
- **Exemplo (ilustrativo; considera F-06, F-07, F-08 variante A, F-09 pago em numerário exacto e F-10; a variante B de F-08 não entra):** fundo 10 000,00; numerário recebido 1 000,00 (F-06) + 1 000,00 (F-07) + 800,00 (F-08A) + 700,00 (F-09); troco 300,00 (F-06); reembolso 350,00 (F-10); esperado em numerário 12 850,00 Kz. Cartão: 590,40 + 790,40 = 1 380,80 Kz.
- **Critérios de aceitação:**
  - CA-11.1 Esperado = fundo + numerário recebido − troco − reembolsos − sangrias + reforços.
  - CA-11.2 O relatório mostra totais por modalidade, número de documentos, anulações, devoluções, descontos e divergência.
  - CA-11.3 Divergência acima do limite exige supervisor e motivo.
  - CA-11.4 Uma sessão fechada não é reaberta; correcções posteriores são ajustes auditados.
  - CA-11.5 O relatório é reproduzível: emitido de novo, dá os mesmos valores.
- **Requisitos:** SM-RQ-CX-02, 05, SM-RQ-REL-01.

## 3. Fluxos de negócio complementares

### F-12 — Anulação de venda em curso

Operador regista linhas e o cliente desiste. O supervisor autoriza a anulação com motivo.
- CA-12.1 Sem número fiscal nem movimento de stock; evento `SaleVoided` com os dois actores.

### F-13 — Recepção de mercadorias sem encomenda

Gestor regista a recepção de 24 águas (2 caixas de 12, DP-SM0-09) do fornecedor fictício «Fornecedor Demo, Lda.», com custo unitário.
- CA-13.1 Entrada de 24 UN no local de loja; custo registado; o histórico mostra a origem.
- CA-13.2 Repetir a confirmação com a mesma chave não duplica a entrada.

### F-14 — Importação de catálogo

Gestor carrega um XLSX ou CSV com 50 produtos fictícios; uma linha tem um SKU duplicado.
- CA-14.1 Só XLSX e CSV são aceites; outros formatos são recusados.
- CA-14.2 A pré-visualização mostra a linha inválida e o motivo; a confirmação fica bloqueada até corrigir; nada é gravado parcialmente.
- CA-14.3 Os produtos importados pertencem só ao tenant do actor, mesmo que o ficheiro contenha outro identificador.
- CA-14.4 A validação e a preparação não bloqueiam as vendas. A promoção é uma transacção curta, que torna visível todo o ficheiro ou nada. Se o catálogo mudou desde a pré-visualização, a promoção é recusada. Uma venda durante a promoção espera no máximo *X* ms, valor da DP-SM0-24 ([SM-0 §16](SM-0.md#16-concorrência-e-integridade-proposta)).

### F-15 — Recuperação depois de uma falha

O serviço termina a meio de F-07, depois do pagamento em numerário e antes do cartão.
- CA-15.1 No reinício, a venda reaparece `EM_PAGAMENTO` com a linha de numerário; nenhum documento foi emitido.
- CA-15.2 Se a falha ocorrer durante a transacção de finalização, ou existe documento completo com stock e pagamentos, ou não existe nada.

### F-16 — Isolamento entre tenants

Um segundo tenant fictício «Comércio Teste Demo, Lda.» tem um produto com o mesmo SKU `DEMO-AGUA-15`.
- CA-16.1 Cada tenant vê e vende só o seu produto; preços, stock, documentos e logotipos nunca se cruzam.
- CA-16.2 Pedidos com um identificador do outro tenant obtêm a mesma resposta que um recurso inexistente.

## 4. Fluxos acrescentados na SM-0-R1

### F-17 — Descontos de linha e de documento

Fluxo novo da SM-0-R1 (C-04; RV-SM0M-02). Valores **ilustrativos**, com a política provisória `ARIT-DEMO-1` ([SM-0 §11.1](SM-0.md#111-política-aritmética-provisória-de-demonstração-proposta-arit-demo-1-c-04)). O imposto usa a taxa ilustrativa de 14 % e a variante A; não é regra fiscal (DP-SM0-06, DP-SM0-07).

- **Actores:** Operador Demo A; Supervisor Demo B (segundo actor).
- **Telas:** UI-POS-02, UI-POS-06, UI-POS-03.
- **Passos e resultados esperados:**
  1. Venda com 2 águas (linha fundida, 700,00) e banana 0,742 kg (890,40).
  2. Desconto de linha de 5 % na água, dentro do limite do operador: 35,00, linha **665,00**.
  3. Desconto de linha de 10 % na banana, acima do limite: o POS pede o segundo actor; o Supervisor Demo B autoriza; 89,04, linha **801,36**.
  4. Desconto de documento de 50,00 Kz (3,41 % de 1 466,36), dentro do limite do operador, sem segundo actor. Repartição pelo maior resto, proporcional a 665,00 e 801,36: quotas exactas 22,6751… e 27,3248…; truncadas 22,67 + 27,32 = 49,99; o cêntimo em falta vai para a maior parte fraccionária (linha 1: 0,51… cêntimo contra 0,48…): **22,68 + 27,32 = 50,00**.
  5. Montantes finais: água **642,32**, banana **774,04**, total **1 416,36**.
  6. Imposto ilustrativo por linha (variante A): água 78,89 (base 563,43), banana 95,06 (base 678,98). Totais por soma: imposto 173,95, base 1 242,41, total 1 416,36.
- **Critérios de aceitação:**
  - CA-17.1 A ordem é sempre promoção → desconto de linha → desconto de documento → base e imposto por linha → totais por soma.
  - CA-17.2 A soma das parcelas do desconto de documento é exactamente o desconto (50,00); também nos vectores V-03, V-04 e V-05.
  - CA-17.3 Um desconto maior do que a linha, negativo ou acima de 100 % é recusado.
  - CA-17.4 Acima do limite, o desconto exige autorização de segundo actor. O evento regista os dois actores e o motivo, e o operador não autoriza o próprio desconto.
  - CA-17.5 Os limites só são alterados com `pos.limits.manage`. Um actor com `catalog.prices.manage` sem essa permissão não os altera.
  - CA-17.6 O documento mostra o desconto por linha, sem valores negativos, e a política `ARIT-DEMO-1`, com «SEM VALOR FISCAL».
  - CA-17.7 Totais do documento = soma das linhas, sem recálculo ao nível do documento.
  - CA-17.8 Repetir a aplicação do desconto com a mesma chave e o mesmo pedido não o duplica; com outro conteúdo, é conflito (INV-16).
- **Requisitos:** SM-RQ-PRD-11, SM-RQ-VND-02, SM-RQ-CX-03, SM-RQ-ARQ-08.

### F-18 — Saldo inicial e venda sem stock

Fluxo novo da SM-0-R1 (C-05; RV-SM0M-05). Política proposta da DP-SM0-20, não ratificada.

- **Actores:** Gestor Demo C (`stock.opening_balances.create`); Supervisor Demo B (`stock.adjustments.approve`); Operador Demo A.
- **Telas:** UI-STK-09, UI-STK-02, UI-POS-02.
- **Passos:** 1. O gestor regista o saldo inicial de 48 UN de `DEMO-AGUA-15` no local de loja, com o motivo «Abertura da demonstração». 2. O supervisor aprova. 3. Ainda sem saldo inicial de «Banana (demo)», o operador tenta vendê-la.
- **Critérios de aceitação:**
  - CA-18.1 O movimento é `OPENING_BALANCE`, com motivo, os dois actores e a origem visível no histórico. Quem regista não aprova.
  - CA-18.2 Só existe um `OPENING_BALANCE` por produto e local. Correcções posteriores são ajustes de inventário (SM-RQ-STK-03), nunca um segundo saldo inicial.
  - CA-18.3 Com a política `BLOQUEAR` (por omissão), a venda da banana sem saldo é recusada na mesma transacção, com mensagem operacional. Nenhum documento nem movimento é criado.
  - CA-18.4 A venda de 2 águas deixa o saldo em 46. Uma venda que o levaria abaixo de 0 é recusada.
  - CA-18.5 Uma excepção `PERMITIR_COM_ALERTA` só existe por acto explícito com `stock.negative_policy.manage`, com motivo e prazo. Aparece no relatório diário de negativos e nunca se aplica a produtos com lote e validade.
  - CA-18.6 Repetir o registo do saldo com a mesma chave e o mesmo pedido não duplica a entrada.
- **Requisitos:** SM-RQ-STK-01, 02, 10, 11, 12.
