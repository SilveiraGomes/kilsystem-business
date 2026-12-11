# SM-0 — Fluxos de negócio e critérios de aceitação

- Estado: **proposta.** Parte de [SM-0](SM-0.md). Descreve comportamento esperado; não descreve implementação.
- Todos os dados são **fictícios**. Não representam pessoas, empresas, NIF, códigos GS1, fabricantes nem equipamentos reais. Valores monetários em kwanzas (Kz) e **ilustrativos**: o imposto e os arredondamentos dependem das DP-SM0-06 e DP-SM0-07.
- Todos os documentos produzidos nestes cenários são **«SEM VALOR FISCAL»**, numa série de demonstração (DP-SM0-04).
- Telas referidas: [SM-0-ui-map.md](SM-0-ui-map.md). Requisitos: [SM-0 §17](SM-0.md#17-catálogo-de-requisitos).

## 1. Dados fictícios comuns

| Elemento | Valor fictício |
| --- | --- |
| Empresa cliente | Razão social «Mercado Exemplo Demo, Lda.»; nome comercial «Mercado Exemplo»; NIF `DEMO-NIF-0001` (marcador, não é um NIF); morada «Rua Fictícia, n.º 1, Luanda»; telefone `+244 000 000 000`; correio `contacto@exemplo.invalid`; logotipo «logo-exemplo.png» (imagem gerada para a demonstração) |
| Estado da empresa | `ACTIVE` só no ambiente de demonstração, com uma `TaxIdPolicy` de teste como nos testes actuais; nunca em produção (PD-09) |
| Estabelecimento | Código `LOJA-01`, nome «Loja Demo Centro», sector `SUPERMARKET`, telefone próprio `+244 000 000 001` |
| Posto | `CAIXA-01` |
| Identidades | «Operador Demo A» (perfil-modelo Operador), «Supervisor Demo B» (perfil-modelo Supervisor), «Gestor Demo C» (perfil-modelo Gestor de loja) — criadas por *fixtures* (DP-SM0-27 (c)) |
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
- **Requisitos:** SM-RQ-BAL-02, 03, 05, 07, 08.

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

Duas variantes, porque os mecanismos 2 e 3 têm regras diferentes (DP-SM0-19).

- **Variante A — vários pagadores, um documento (mecanismo 2):** total 1 590,40 Kz; «Pagador 1» paga 800,00 em numerário; «Pagador 2» paga 790,40 por cartão. Um documento para «Consumidor final».
  - CA-08A.1 Um só documento e um só adquirente; as linhas de pagamento identificam o pagador por etiqueta livre, não fiscal.
  - CA-08A.2 Se um pagador pedir factura com o seu NIF, o POS indica que é preciso a variante B.
- **Variante B — divisão por artigos (mecanismo 3):** antes do pagamento, o operador move a banana para uma venda nova. Resultado: venda 1 (2 águas, 700,00 Kz, Pagador 1) e venda 2 (banana, 890,40 Kz, Pagador 2, com o NIF fictício `DEMO-NIF-0002`).
  - CA-08B.1 Dois documentos, dois números, cada um com o seu adquirente; a soma é igual ao total original.
  - CA-08B.2 Nenhuma linha fica duplicada nem perdida (soma das quantidades conservada).
  - CA-08B.3 A divisão por **valores** não está disponível no MVP (pendente, DP-SM0-19).
- **Requisitos:** SM-RQ-PAG-03, 04.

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
- **Passos:** o cliente devolve 1 água do documento de F-06; o operador procura o documento pelo número; selecciona 1 unidade e o motivo «Embalagem danificada»; o supervisor autoriza com a sua credencial; o artigo vai para o local «quebras»; o reembolso de 350,00 Kz é feito em numerário; é emitida uma nota de crédito de demonstração que refere o documento original.
- **Critérios de aceitação:**
  - CA-10.1 A NC refere o documento de origem e o motivo; tem número próprio da série de NC de demonstração e «SEM VALOR FISCAL».
  - CA-10.2 Uma segunda devolução de 2 unidades do mesmo documento é recusada (só resta 1 por rectificar, INV-12).
  - CA-10.3 O operador que pede não pode autorizar a sua própria devolução (DP-SM0-18).
  - CA-10.4 O movimento de stock vai para «quebras» e não para o stock vendável.
  - CA-10.5 Evento com os dois actores, o motivo e o documento.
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

### F-15 — Recuperação depois de uma falha

O serviço termina a meio de F-07, depois do pagamento em numerário e antes do cartão.
- CA-15.1 No reinício, a venda reaparece `EM_PAGAMENTO` com a linha de numerário; nenhum documento foi emitido.
- CA-15.2 Se a falha ocorrer durante a transacção de finalização, ou existe documento completo com stock e pagamentos, ou não existe nada.

### F-16 — Isolamento entre tenants

Um segundo tenant fictício «Comércio Teste Demo, Lda.» tem um produto com o mesmo SKU `DEMO-AGUA-15`.
- CA-16.1 Cada tenant vê e vende só o seu produto; preços, stock, documentos e logotipos nunca se cruzam.
- CA-16.2 Pedidos com um identificador do outro tenant obtêm a mesma resposta que um recurso inexistente.
