# SM-1b-D — Proposta de recorte técnico do Supermercado (sem GO de implementação)

- **Estado:** **PROPOSTA DOCUMENTAL, NÃO RATIFICADA. SM-1b em NO-GO para implementação.** Preparação autorizada pelo responsável depois do PR #86 (SM-1a) e do arquivo PR #87. Nenhuma decisão fiscal real é tomada.
- **Base:** `main` em `1526acbb5c2704c61e6bfba5b9e92d7fa3452830` (PR #86 e PR #87 integrados).
- **Documentos normativos já ratificados:** [D-289/D-290](../decisions.md), [SM-1-D](SM-1-D.md), [SM-1a](SM-1a.md), [SM-1a-INT](SM-1a-INT.md).
- **Fontes de escopo:** [SM-0 §11.1](SM-0.md#111-política-aritmética-provisória-de-demonstração-proposta-arit-demo-1-c-04), [SM-0-flows F-06/CA-06.7](SM-0-flows.md#f-06--venda-com-pagamento-único) e [SM-0-decisions DP-SM0-09](SM-0-decisions.md#dp-sm0-09--unidades).
- **Pacote proposto:** `packages/retail-supermarket`, não existente neste gate. **A aprovação desta proposta não autoriza automaticamente a programação.**

## 1. Resultado de negócio desejado

Duas leituras do mesmo artigo vendido por unidade (`UN`), nas mesmas condições comerciais, produzem **uma linha** com a quantidade acumulada e a posição da primeira leitura. É o recorte puro, demonstrativo e sem I/O da regra CA-06.7. A fusão deve acontecer **antes** de entregar as linhas a `@kil-business/commerce` para calcular o documento. Não se aplicam impostos, descontos ou arredondamentos antecipados no módulo sectorial.

A regra está expressa na SM-0 §11.1: artigo `UN` com **mesmo produto, preço, promoção e desconto** incrementa a linha existente; artigos de **peso variável nunca** se fundem. A SM-1-D delega a fusão efectiva da V-01 e V-08 à SM-1b. Aqui apenas se concretiza um contrato candidato para cumprir essa regra.

## 2. Fronteira de pacotes e dependências

| Pacote | Responsabilidade neste recorte |
| --- | --- |
| `@kil-business/retail-supermarket` | Agrupar leituras elegíveis por regras do supermercado; preservar identidade, referências e ordem; devolver linhas prontas para cálculo puro |
| `@kil-business/commerce` | Tipos exactos, validação documental, rateios, políticas `ARIT-DEMO-1` / `TAX-DEMO-A` e `calculateDocument`; não recebe lógica sectorial |
| `@kil-business/shared-types` | Identidade e `TenantId` já existentes, sem novo contrato transversal não autorizado |
| `database`, `fiscal`, `services`, `apps` | **Sem alterações**; não há POS operacional, stock, venda persistida ou emissão fiscal |

**Direcção única:** `retail-supermarket -> commerce` (e `shared-types` se necessário); **nunca** `commerce -> retail-supermarket`, nem dependência entre verticais. `commerce` continua reutilizável em Farmácia, Combustíveis e Restauração.

**CM-A05:** `tests/commerce-architecture.test.ts` proíbe todos os consumidores de `commerce` **apenas no incremento SM-1a**. Na futura SM-1b será necessário substituir essa asserção por uma regra explícita que aceite `retail-supermarket -> commerce`, mas mantenha todas as dependências inversas e não autorizadas proibidas. Testar o grafo real e os manifestos, não apagar simplesmente o teste.

## 3. Contrato funcional proposto

### 3.1 Entrada e saída

- Receber uma sequência de **leituras de linhas de demonstração** representadas por valores do contrato `CommercialLineInput`, sem leitores físicos, números de documento ou efeitos colaterais. A API exacta e se inclui metadados adicionais de leitura continuam propostas sujeitas a avaliação técnica.
- Processar por ordem de entrada; ao encontrar leitura elegível, incrementar a quantidade da **primeira linha equivalente**, preservando a sua posição original e ordem na lista. Uma leitura não elegível mantém-se como linha própria.
- Não mutar estruturas ou objectos do chamador. O resultado deve usar novos objectos congelados e preservar instâncias exactas imutáveis do núcleo; o módulo não duplica o cálculo de `commerce`.
- Antes de qualquer fusão, validar entradas malformadas, quantidade positiva, unidade `UN`, política, tenant e outros campos do contrato, sem aceitar mistura entre tenants nem contornar as validações do núcleo. A ordem de erros e a API concreta exigem desenho e testes antes de codificar.
- Quantidades somadas por `bigint`, verificando `INT64_MAX` antes de criar a nova `CommercialQuantity`. Não usar `number` para valores comerciais.

### 3.2 Identidade para fusão (proposta conservadora)

Só fundir quando forem **semanticamente iguais**, no mínimo: `tenantId`, `productId`, unidade de comercialização `UN`, preço por unidade e moeda, `priceListId` / `priceVersion`, promoção (tipo, identificador e parâmetros), desconto de linha (tipo e parâmetros), classificação/taxa demonstrativa e as referências versionadas `arithmeticPolicy` e `taxBreakdownPolicy`. `ProductUnitSpec` deve ser compatível (não confiar só em identidade referencial dos objectos).

- **Preço alterado depois da primeira leitura:** não recalcular nem fundir com a linha antiga se a nova versão ou preço diferir; preserva o instantâneo comercial da primeira linha (SM-RQ-PRD-09).
- **Mesmo SKU em tenants distintos:** nunca fundir; se o contrato de entrada proibir a mistura, recusar antes da fusão. Não substituir `tenantId` por SKU.
- **`KG` / peso variável:** nunca fundir, mesmo que o produto, preço e peso coincidam. `G` é apenas unidade de entrada e deve ser convertida antes do cálculo, não uma unidade comercial de linha. **`L`:** manter linhas separadas no primeiro recorte até decisão expressa sobre volume/leituras.
- **Promoções/percentagens:** comparar valores efectivos e versões, nunca apenas o nome da promoção. Com fusão `UN`, o imposto e os descontos percentuais arredondam sobre a linha agregada conforme `commerce`; diferenças em cêntimos são parte da regra declarada V-01/V-08, não um erro.

### 3.3 Decisão pendente antes de implementar: desconto de linha `AMOUNT`

A SM-0 autoriza fundir leituras com «mesmo desconto», mas não fixa como um desconto de linha **por valor** funciona quando passa de 1 para N unidades. Três opções:

| Opção | Efeito | Avaliação |
| --- | --- | --- |
| **A — não fundir automaticamente leituras com `LineDiscount.AMOUNT`** | Cada desconto em valor mantém a sua linha e evita alteração silenciosa do valor total concedido | **Recomendação conservadora inicial** |
| B — somar os descontos por valor ao fundir | Exige novo contrato para acumular os descontos e preservar semântica do valor original por leitura | Depende de decisão explícita e testes |
| C — aplicar uma vez o desconto depois da fusão | Pode alterar o desconto total em relação a leituras separadas | **Não adoptar sem decisão** |

A opção A é **proposta, não ratificada**. O primeiro recorte recomendado aplica fusão apenas quando `LineDiscount.kind = NONE` ou `PERCENT` e as restantes condições são iguais. `DocumentDiscount.AMOUNT` permanece no nível documental, aplicado por `commerce` **depois da fusão**. O desconto documental percentual SM1-PEND-01 permanece por decidir e fora desta implementação.

### 3.4 Posições e duplicação

- Manter `originalPosition` da primeira ocorrência agregada; não reutilizar posições retiradas nem reordenar leituras subsequentes.
- Se o chamador fornecer posições duplicadas entre leituras independentes, recusar ou normalizar **somente mediante escolha explícita**; nunca atribuir posições sem contrato. O núcleo `commerce` exige posição válida e única no documento final.
- A decisão sobre entrada bruta `UN` por leitura versus linhas já agrupadas deve definir como evitar fundir repetidamente uma entrada já agregada sem duplicar quantidades. Não criar identidade de transacção ou protocolo de leitor físico neste recorte.

## 4. Vectores mínimos de aceitação

| Caso | Entrada | Resultado a demonstrar |
| --- | --- | --- |
| SM1B-01 / V-01 | Três leituras equivalentes de 1 UN a 0,3333 Kz | Uma linha 3 UN = **1,00 Kz**; sem fusão, três linhas = **0,99 Kz** |
| SM1B-02 / V-08 | Três leituras equivalentes de água a 350,00 Kz, com `TAX-DEMO-A` ilustrativa | Uma linha 3 UN, imposto **128,95 Kz**; sem fusão, três linhas, imposto **128,97 Kz** |
| SM1B-03 / F-06 | Duas leituras do mesmo artigo `UN`, preço e política iguais | Quantidade 2 e uma linha; subtotal demonstrativo 700,00 Kz para preço 350,00 |
| SM1B-04 | Duas leituras `KG` iguais | Duas linhas; nunca fundir peso variável |
| SM1B-05 | Mesmo produto com diferente preço, lista ou versão | Linhas separadas; instantâneos preservados |
| SM1B-06 | Mesma identidade comercial, mas promoção ou desconto percentual diferente | Linhas separadas |
| SM1B-07 | Taxa ou referência de política diferentes | Linhas separadas ou entrada incompatível recusada pelo contrato; sem combinação silenciosa |
| SM1B-08 | `UN` com desconto de linha em valor | Com opção A aprovada: linhas separadas; total de descontos preservado |
| SM1B-09 | Produto `UN` igual em tenants diferentes | Rejeição de documento misto, sem fusão entre tenants |
| SM1B-10 | Duas quantidades `UN` cuja soma excede `INT64_MAX` | Erro determinístico antes de produzir resultado; nunca wrap ou `number` |
| SM1B-11 | Leituras permutadas com posições originais fixas e duas combinações distintas | Ordem estável e desempate determinístico conforme a regra adoptada |
| SM1B-12 | Entradas do chamador alteradas depois do agrupamento | Resultado inalterado; sem retenção de objectos mutáveis |
| SM1B-13 / CM-A05 | Verificação de dependências de workspaces | `retail-supermarket -> commerce` permitido; inverso, ciclos e ligações proibidas bloqueados |

Testar também conservação de quantidades, repetição de leituras em sequência, critérios de igualdade transitivos, alterações de versão e ausência de dependências de I/O. Não reclamar cumprimento de F-06 quanto a pagamento, impressão, gaveta, estoque ou idempotência: aqui apenas CA-06.7.

## 5. Fora deste recorte

- Leitura EAN real, decodificação de código de barras, etiquetas de balança, configuração de equipamento, tara, entrada manual de peso, integração de scanner e protocolos metrológicos (**SM-2 / PI-08 / DP-SM0-12**).
- Cadastro real de produtos, preços persistidos, base de dados SQLite, movimentos de stock, vendas persistidas, segurança/permissões POS, sessões de caixa, impressão e documentos com séries (**SM-3/SM-4 ou mandatos futuros**).
- Autorizações de desconto, pagamentos, troco e divisão entre pagadores (**SM-3**); V-13 e V-14 continuam fora.
- Novas regras de imposto fiscal, certificação, taxas AGT, `packages/fiscal`, variantes B/C e PI-07 (**SM-F**).
- Conversões de embalagem (SM-RQ-PRD-08, produto planeado D2) e novas unidades não aprovadas.
- A SM-1a já integrada não deve ser reescrita. Só o ajuste fundamentado de CM-A05 e eventuais testes de integração sectorial, com revisão, são antecipados neste desenho.

## 6. Gate de preparação, autorização e execução

**Antes de implementar, um executor independente deve:**

1. Rever esta proposta em relação a D-289, SM-0 §11.1, CA-06.7, SM-1-D V-01/V-08 e os tipos públicos reais de `commerce`.
2. Resolver formalmente a **opção A/B/C de `LineDiscount.AMOUNT`** e a política para `originalPosition` duplicada e entrada já agregada; documentar escolhas e alternativas sem inventar regras implícitas.
3. Fechar API pura mínima, chave de fusão, precedência de validações, razões existentes e os vectores de teste; rever a alteração indispensável no CM-A05.
4. Produzir parecer documental dirigido, sem abrir código do pacote nem instalar hardware.

**A implementação da SM-1b exige uma decisão de autorização distinta da D-290**, branch técnica nova, commits e testes, revisão independente e GO de merge. Não integrar a proposta documental como se fosse decisão ratificada.

## 7. Deliberação do responsável — D-291 (2026-12-13)

As decisões finais diferem parcialmente da recomendação do parecer [SM-1b-D-M](SM-1b-D-M.md), preservado integralmente como evidência histórica. O presente §7 prevalece sobre todas as alternativas ainda não aprovadas das §§3 e 6; ver [D-291](../decisions.md) e o mandato [SM-1b](SM-1b.md).

1. **Aprovada opção A**: leituras com `LineDiscount.AMOUNT` nunca se fundem, preservando desconto por leitura. Apenas `NONE`/`PERCENT` equivalente é fusível.
2. **Posições:** menor `originalPosition` do grupo, saída em ordem da primeira ocorrência, `sourcePositions` ascendentes; duplicadas → `duplicate-position`; sem normalização implícita; `mergeUnitReadings` recebe sempre as leituras originais. O teste de idempotência `merge(merge(R))` de §5 não se aplica, pois a saída contém proveniência e não tem o formato de entrada. Exige-se determinismo de `merge(R)` sobre a mesma entrada e invariância monetária à permutação quando as posições são fixas.
3. **Segurança:** o responsável **não adopta R-A** (usar `calculateDocument` completo apenas para validar). A operação calcula já descontos, impostos e totais e pode executar a porta de política antes da fusão, introduzindo erros ou comportamento dependente de estado. Adopta-se **R-B restrita**: adicionar à política `commerce` uma operação pública **apenas de validação/normalização** que reutiliza a etapa 0 interna, captura a entrada uma única vez e devolve snapshots congelados com marcas genuínas. Nenhum cálculo ou porta fiscal é executado nesta validação. Não expor `isMoney`, `isCommercialQuantity` ou marcas internas. O teste arquitectural CM-A06 pode mudar apenas para a adição autorizada.
4. **Limites:** `UN` somada por `bigint`; acima de `INT64_MAX` → `arithmetic-overflow` no campo da leitura que excedeu, antes da criação da quantidade. Erros estruturais da etapa 0 precedem esta verificação.
5. **Unidades:** `KG` e `L` nunca se fundem neste recorte. `G` não é unidade comercial.
6. **Vectores e arquitectura:** incorporar L-05..07, corrigir SM1B-03 (700,00 e imposto 85,97; separadas 85,98), SM1B-07 (taxas diferentes = linhas separadas; referências de políticas diferentes = rejeição) e acrescentar SM1B-14..22; adaptar CM-A05 e acrescentar RS-A. Para SM1B-17, testar determinismo sobre a lista original, conservação e proveniência; não prometer idempotência de entrada de resultados fundidos.

**Estado:** D-291 autoriza iniciar exclusivamente a implementação da SM-1b nas fronteiras do mandato [SM-1b](SM-1b.md). Não autoriza integrar o futuro PR sem revisão independente nem activar POS, fiscalidade ou qualquer serviço.
