# SM-2-D — Proposta técnica de equipamentos e simuladores

- **Estado:** **PROPOSTA DOCUMENTAL, NÃO RATIFICADA. SM-2 em NO-GO para implementação.**
- **Âmbito autorizado:** documentação apenas; nenhum código funcional, dependência, adaptador físico, protocolo, serviço, persistência ou regra fiscal.
- **Base:** `main` em `f3312b654794c86f826983e9ab1947955a5cc907`, depois da integração dos PRs #89 e #90 e do encerramento SM-1b pela D-292.
- **Branch documental:** `docs/sm-2-d-equipment-proposal`.
- **Próximo gate:** revisão independente desta proposta; uma decisão expressa posterior é necessária para ratificar a parte demonstrativa das DP-SM0-12/13 e autorizar qualquer implementação.

## 1. Resultado e limites

Esta proposta prepara a SM-2 prevista em [SM-0-dependencies §4](SM-0-dependencies.md#4-sequência-técnica-recomendada-proposta): portas puras de equipamentos, simuladores determinísticos e descodificação da etiqueta fictícia `R-DEMO-01`. O resultado futuro deverá permitir demonstrar os fluxos F-04 e a parcela de equipamento de F-06, sem ligar o POS a equipamentos reais e sem alterar os cálculos comerciais já aprovados.

Não são decisões aprovadas neste documento. Em particular, não se presume fabricante, modelo, protocolo, simbologia real, estrutura GS1/EAN, capacidade metrológica, comando ESC/POS, interface de gaveta ou regra fiscal. A proposta não autoriza operação com pessoas ou dados reais, não cria `TenantContext` operacional e não altera a fronteira de composição confiável da D-292.

### 1.1 Dentro do futuro recorte SM-2

- contratos TypeScript puros e substituíveis para leitor, balança, descodificador, impressora térmica e gaveta;
- estados, falhas tipadas e resultados determinísticos;
- simuladores dirigidos por guiões imutáveis, sem relógio, aleatoriedade ou I/O implícitos;
- regra de etiqueta exclusivamente fictícia `R-DEMO-01`, apenas com peso;
- testes unitários, de contrato, de arquitectura, de propriedades e de composição com os pacotes já integrados;
- dados e identificadores exclusivamente fictícios.

### 1.2 Fora do recorte

- bibliotecas, drivers, portas série/USB/HID, rede, ficheiros, impressão do sistema operativo e qualquer equipamento físico;
- perfis reais por fabricante/modelo e qualquer adaptador «genérico» que tente adivinhar protocolos;
- entrada manual de peso, enquanto a PI-08 permanecer aberta;
- etiqueta real, preço codificado, divergência de preço e regras de tara por produto além da tara zero da demonstração;
- POS operacional, serviços, APIs, desktop, autenticação, RBAC, persistência, venda, pagamento, stock ou documento emitido;
- TPA, impressora convencional, AGT, assinatura, QR, SAF-T ou fiscalidade real;
- alterações funcionais em `@kil-business/commerce` e `@kil-business/retail-supermarket`.

## 2. Fontes e leitura das DP-SM0-12/13

### 2.1 DP-SM0-12 — etiquetas de balança e peso

A [DP-SM0-12](SM-0-decisions.md#dp-sm0-12--etiquetas-de-balança-e-peso) mantém por decidir a estrutura real da etiqueta, a multiplicidade de regras, peso versus preço, divergência de preço, entrada manual e tara. A revisão SM-0-R1 acrescenta quatro limites que esta proposta preserva:

1. uma regra activa reserva o seu espaço de prefixos e códigos de produto ambíguos devem ser recusados;
2. preço total codificado exigiria uma regra aprovada e a política aritmética aplicável;
3. peso manual fica proibido por omissão enquanto a PI-08 estiver aberta;
4. a demonstração usa só `R-DEMO-01`; regras reais ficam para o produto final.

**Proposta para a parte demonstrativa:** uma regra activa, versionada, que codifica somente produto fictício e peso líquido exacto em gramas. Não codifica preço, tara, imposto, moeda, tenant ou identificador de documento. A divergência de preço continua em D2 e a regra real continua em PF.

### 2.2 DP-SM0-13 — equipamentos homologados

A [DP-SM0-13](SM-0-decisions.md#dp-sm0-13--equipamentos-homologados) recomenda que cada modelo escolhido para o piloto receba um perfil e adaptador próprios, sem adaptador genérico presumido; até essa escolha, só simuladores.

**Proposta para a parte demonstrativa:** ratificar apenas contratos neutros e simuladores. Os contratos não contêm baud rate, VID/PID, comandos, códigos de estado ou capacidades de qualquer fabricante. Adaptadores e perfis físicos continuam bloqueados até indicação dos modelos, documentação oficial e nova autorização.

## 3. Arquitectura e fronteiras propostas

### 3.1 Pacotes e dependências

| Elemento | Responsabilidade proposta | Dependências de produção |
| --- | --- | --- |
| novo `@kil-business/equipment` | contratos neutros, falhas, estados, `R-DEMO-01` e simuladores puros | `shared-types` apenas se necessário para o `TenantId` já aprovado; nenhuma dependência externa |
| `@kil-business/commerce` | mantém tipos exactos, conversão `G → KG`, validação e cálculo comercial | **inalterado** |
| `@kil-business/retail-supermarket` | mantém a regra já integrada de não fundir linhas `KG` | **inalterado** |
| futura composição de aplicação | liga leitura, catálogo tenant-scoped, tipos comerciais e política confiável | fora da SM-2 |
| serviços, aplicações, `database`, `fiscal` | nenhuma alteração | fora da SM-2 |

O nome do novo pacote é recomendação sujeita a aprovação. A direcção permitida seria `equipment -> shared-types`; ficam proibidas `commerce -> equipment`, `retail-supermarket -> equipment` e dependências para aplicações, serviços, persistência ou bibliotecas de dispositivo. Os testes de composição podem importar os três pacotes sem criar uma dependência de produção.

### 3.2 Fronteira de confiança e tenant

- uma instância de porta ou simulador fica vinculada, na construção, a um escopo imutável com `tenantId`, `branchId`, `terminalId` e `deviceId`;
- o equipamento nunca escolhe nem autentica o tenant; o escopo vem da composição confiável;
- na SM-2 só existem escopos de fixture. Sem D4 não se afirma que exista contexto autenticado operacional;
- uma chamada com escopo diferente é recusada antes de consumir o próximo evento do guião;
- valores lidos não podem substituir o escopo nem seleccionar `CommercialArithmeticPolicy`;
- nenhuma mensagem de erro revela produtos, regras ou dispositivos de outro tenant.

### 3.3 Forma comum dos contratos

Os nomes abaixo são pseudocódigo normativo para revisão, não uma API já aprovada:

```ts
type EquipmentResult<T> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; error: EquipmentFailure }>;

interface EquipmentScope {
  readonly tenantId: TenantId;
  readonly branchId: string;
  readonly terminalId: string;
  readonly deviceId: string;
}

interface EquipmentRequest {
  readonly requestId: string;
  readonly scope: EquipmentScope;
}

interface EquipmentFailure {
  readonly reason: EquipmentFailureReason;
  readonly operation: string;
  readonly retryable: boolean;
}
```

Falhas operacionais esperadas são valores de `EquipmentResult`; invariantes quebrados pelo programador podem lançar erro. Entradas e saídas são copiadas, normalizadas e congeladas. Não há geração interna de UUID, data ou sequência: os identificadores e instantes de demonstração vêm do guião ou do chamador.

### 3.4 Razões de falha propostas

| Grupo | Razões candidatas |
| --- | --- |
| contrato/escopo | `invalid-request`, `invalid-scope`, `scope-mismatch`, `not-configured`, `unsupported-operation` |
| estado comum | `device-offline`, `device-busy`, `device-fault`, `script-exhausted`, `script-mismatch`, `simulated-timeout` |
| leitor | `partial-reading`, `noisy-reading`, `invalid-barcode`, `duplicate-sequence` |
| balança | `unstable-weight`, `negative-weight`, `zero-weight`, `over-capacity`, `unexpected-unit`, `invalid-tare`, `invalid-weight-invariant` |
| etiqueta | `unknown-label-rule`, `inactive-label-rule`, `ambiguous-prefix`, `invalid-label-length`, `invalid-label-character`, `invalid-check-digit`, `invalid-label-weight` |
| resolução posterior | `unknown-product-label-code`, `inactive-product`, `label-scope-mismatch` |
| impressora | `paper-out`, `cover-open`, `print-rejected`, `duplicate-command-conflict` |
| gaveta | `drawer-already-open`, `drawer-jammed`, `open-rejected`, `duplicate-command-conflict` |

A lista final, os nomes exportados e a precedência exigem aprovação. `unknown-product-label-code` e `inactive-product` pertencem à resolução tenant-scoped na futura composição, não ao parser puro; são listadas para manter a rastreabilidade da SM-0 sem acoplar o descodificador ao catálogo.

## 4. Contratos por equipamento

### 4.1 Leitor de códigos de barras — `BarcodeInput`

```ts
interface BarcodeInput {
  status(request: EquipmentRequest): EquipmentResult<BarcodeStatus>;
  next(request: EquipmentRequest): EquipmentResult<BarcodeReading>;
}

interface BarcodeReading {
  readonly readingId: string;
  readonly sequence: bigint;
  readonly raw: string;
  readonly source: 'DEDICATED_DEVICE' | 'KEYBOARD';
  readonly symbology?: string;
  readonly capturedAt: string;
}
```

- `raw` é preservado; normalizações de produto ou etiqueta ocorrem depois da leitura;
- a simbologia, quando fornecida, é metadado e não autoridade para escolher uma regra;
- dispositivo dedicado e teclado produzem o mesmo contrato, satisfazendo SM-RQ-EQP-01;
- uma sequência repetida é uma duplicação de transporte e é recusada; duas sequências diferentes com o mesmo `raw` são duas leituras legítimas;
- uma etiqueta lida duas vezes mantém duas leituras e, no futuro F-04, duas linhas `KG` com aviso — nunca é eliminada por igualdade textual.

Estados propostos: `OFFLINE`, `READY`, `READING`, `FAULTED`.

### 4.2 Balança electrónica — `ScaleReader`

```ts
interface ScaleReader {
  status(request: EquipmentRequest): EquipmentResult<ScaleStatus>;
  readStable(request: EquipmentRequest): EquipmentResult<ScaleMeasurement>;
}

interface ScaleMeasurement {
  readonly measurementId: string;
  readonly sequence: bigint;
  readonly unit: 'G';
  readonly grossGrams: bigint;
  readonly tareGrams: bigint;
  readonly netGrams: bigint;
  readonly capturedAt: string;
}
```

O único sucesso de `readStable` é uma medição estável. Validações, pela ordem proposta: escopo; estado; unidade `G`; inteiros `bigint`; `gross >= 0`; `tare >= 0`; `gross >= tare`; `net = gross - tare`; `net > 0`; capacidade de demonstração. Instável, negativo, zero, excesso de capacidade ou unidade inesperada não produz quantidade comercial.

Estados propostos: `OFFLINE`, `ZEROING`, `READY_UNSTABLE`, `READY_STABLE`, `OVER_CAPACITY`, `FAULTED`. A capacidade `60 000 g` é somente um limite da fixture demonstrativa, não uma afirmação sobre equipamento real ou metrologia.

A futura composição converte `netGrams` com a operação exacta `G → KG` já aprovada em `commerce`. A SM-2 não duplica escalas, arredondamento ou cálculo monetário. Tara por produto diferente de zero fica pendente; a D1 usa tara zero, como F-03.

### 4.3 Descodificador de etiquetas — `LabelDecoder`

```ts
interface LabelDecoder {
  decode(input: Readonly<{
    raw: string;
    rule: ApprovedDemoLabelRule;
  }>): EquipmentResult<DecodedWeightLabel>;
}

interface DecodedWeightLabel {
  readonly ruleId: 'R-DEMO-01';
  readonly ruleVersion: '01';
  readonly productLabelCode: string;
  readonly netGrams: bigint;
  readonly labelFingerprint: string;
}
```

O descodificador é função pura: não consulta produto, preço, tenant, relógio ou base de dados. `labelFingerprint` é uma representação determinística não secreta para correlação de testes, não uma chave de idempotência. A resolução de `productLabelCode` acontece depois, no tenant confiável, e deve produzir mensagem genérica para código inexistente ou produto inactivo.

Precedência proposta: tipo e comprimento; prefixo e versão; caracteres; estado da regra; dígito de controlo; peso e limites. A resolução de produto ocorre apenas se a parte estrutural for válida.

### 4.4 Impressora térmica — `ReceiptPrinter`

```ts
interface ReceiptPrinter {
  status(request: EquipmentRequest): EquipmentResult<PrinterStatus>;
  print(request: PrintRequest): EquipmentResult<PrintReceipt>;
}

interface PrintRequest extends EquipmentRequest {
  readonly commandId: string;
  readonly documentReference: string;
  readonly copyKind: 'ORIGINAL' | 'DUPLICATE';
  readonly classification: 'DEMONSTRATION_NON_FISCAL';
  readonly payload: Readonly<{
    format: 'DEMO_TEXT_V1';
    lines: readonly string[];
  }>;
}
```

`DEMO_TEXT_V1` é um formato neutro de teste, não ESC/POS. A aceitação exige a expressão `SEM VALOR FISCAL` no conteúdo de todas as cópias e `2.ª via` quando `copyKind = DUPLICATE`. O simulador guarda uma cópia congelada do trabalho aceite.

Estados propostos: `OFFLINE`, `READY`, `PRINTING`, `PAPER_OUT`, `COVER_OPEN`, `FAULTED`. O mesmo `commandId` e o mesmo conteúdo devolvem o resultado anterior sem segunda impressão; o mesmo identificador com conteúdo diferente dá `duplicate-command-conflict`. Uma falha de impressão não decide nem reverte o estado do documento: essa regra pertence à futura máquina de estados da SM-3.

### 4.5 Gaveta de dinheiro — `CashDrawer`

```ts
interface CashDrawer {
  status(request: EquipmentRequest): EquipmentResult<DrawerStatus>;
  open(request: DrawerOpenRequest): EquipmentResult<DrawerOpenReceipt>;
}

interface DrawerOpenRequest extends EquipmentRequest {
  readonly commandId: string;
  readonly trigger: 'CASH_PAYMENT' | 'AUTHORIZED_NO_SALE';
  readonly reasonReference?: string;
}
```

`trigger` e `reasonReference` são metadados de auditoria da chamada, não prova de autorização. A política «numerário ou permissão + motivo» deve ser verificada por uma camada confiável antes de chamar a porta; a SM-2 não implementa RBAC nem um supervisor fictício em produção. O teste de composição futuro deve provar que uma decisão negada não chama `open`.

Estados propostos: `OFFLINE`, `CLOSED`, `OPENING`, `OPEN`, `JAMMED`, `FAULTED`. Repetição idempotente segue a mesma regra da impressora. Abrir quando já está aberta devolve o estado sem novo accionamento, ou `drawer-already-open`; a escolha final deve ser fixada antes da implementação.

## 5. Regra fictícia `R-DEMO-01`

### 5.1 Formato proposto

`R-DEMO-01` usa exactamente 17 caracteres ASCII e não representa GS1, EAN ou formato de fabricante:

| Posições (1-based) | Comprimento | Conteúdo |
| --- | ---: | --- |
| 1–3 | 3 | literal `K2W`, prefixo reservado da demonstração |
| 4–5 | 2 | versão decimal `01` |
| 6–10 | 5 | código fictício do produto, dígitos; `00000` proibido |
| 11–16 | 6 | peso líquido em gramas, com zeros à esquerda |
| 17 | 1 | dígito de controlo fictício |

O dígito é `soma dos códigos ASCII das posições 1–16 mod 10`, escrito como um algarismo decimal. Esta fórmula simples existe apenas para exercitar validação e mutações; não deve ser reutilizada numa regra real.

Exemplo canónico de F-04:

```text
K2W01000420007426
```

- `K2W`: prefixo fictício;
- `01`: versão;
- `00042`: Banana (demo);
- `000742`: 742 g = 0,742 kg;
- `6`: `856 mod 10`.

### 5.2 Invariantes e decisões preservadas

- só a versão `01`, configurada como activa, pode descodificar;
- peso entre `1` e `60 000` g na demonstração;
- peso codificado é líquido; `R-DEMO-01` não contém tara nem preço;
- `K2W` fica reservado e um código normal de produto com esse prefixo seria recusado quando existir cadastro operacional;
- uma ligação `(tenantId, ruleId, productLabelCode)` identifica no máximo um produto activo;
- o mesmo código pode existir noutro tenant sem criar acesso cruzado;
- o preço por kg e a política aritmética vêm da composição comercial confiável, nunca da etiqueta;
- duas leituras físicas diferentes da mesma etiqueta criam duas linhas `KG` e um aviso. Propõe-se **não exigir confirmação em D1**; esta escolha necessita ratificação;
- entrada manual de peso permanece proibida;
- preço codificado, divergência e etiqueta real permanecem fora da SM-2.

## 6. Simuladores determinísticos

### 6.1 Modelo comum

Cada simulador recebe na construção:

1. escopo imutável;
2. estado inicial explícito;
3. guião imutável de passos;
4. identificadores, sequências e instantes literais;
5. limite de eventos e capacidades de demonstração.

Cada operação consome no máximo o próximo passo compatível. Operação, pedido ou escopo inesperado dá `script-mismatch` e não avança o guião. Fim de guião dá `script-exhausted`. Não se lê `Date.now`, `Math.random`, variáveis de ambiente, rede, disco ou dispositivos. Repetir o mesmo guião produz resultados e registo de chamadas estruturalmente iguais.

O simulador expõe somente um instantâneo congelado de chamadas para testes. `reset` pertence ao harness, nunca ao contrato de produção. Timeouts são eventos literais `simulated-timeout`, sem espera real.

### 6.2 Guiões mínimos

| Simulador | Caminho nominal | Caminhos adversariais obrigatórios |
| --- | --- | --- |
| leitor | `READY → leitura → READY` para dispositivo e teclado | parcial, ruído, sequência repetida, etiqueta repetida com nova sequência, offline, timeout |
| balança | instável → estável → medição exacta | negativo, zero, tara > bruto, net incoerente, excesso, unidade inesperada, offline |
| descodificador | exemplo `00042` / 742 g | comprimento, carácter, prefixo, versão, regra inactiva, checksum, zero, excesso, prefixo ambíguo |
| impressora | pronta → imprimir original/2.ª via → pronta | sem papel, tampa aberta, offline, falha após aceitação, repetição idempotente e conflito |
| gaveta | fechada → abrir → aberta | chamada negada na composição, já aberta, encravada, offline, repetição e conflito |

### 6.3 Regras de repetição e idempotência

- `requestId` correlaciona uma tentativa, não deduplica uma leitura física;
- `readingId`/`sequence` distingue eventos de entrada. Mesmo conteúdo com nova sequência é nova leitura;
- `commandId` deduplica efeitos de saída. Mesmo identificador + mesmo pedido devolve o primeiro resultado; conteúdo diferente é conflito;
- o guião regista tentativas aceites e recusadas na ordem exacta, sem timestamps gerados;
- não se confunde idempotência de equipamento com idempotência futura da finalização de venda.

## 7. Compatibilidade com `commerce` e `retail-supermarket`

O caminho de composição pretendido, apenas para testes futuros, é:

```text
BarcodeReading / ScaleMeasurement
        ↓ validação e R-DEMO-01
DecodedWeightLabel(netGrams, productLabelCode)
        ↓ resolução no tenant confiável
produto KG + preço/vigência + políticas confiáveis
        ↓ conversão exacta G → KG de commerce
CommercialLineInput
        ↓ validação commerce
mergeUnitReadings(retail-supermarket)
        ↓ KG permanece sempre em linha própria
calculateDocument(commerce)
```

Critérios de compatibilidade:

- `netGrams` é `bigint` inteiro e converte exactamente para a escala KG aprovada pela D-289;
- a quantidade comercial, o preço, a moeda, o tenant e a política são instâncias genuínas criadas pelas APIs existentes, não objectos forjados pelo simulador;
- `CommercialArithmeticPolicy` é criada pela composição confiável e nunca escolhida por etiqueta, leitor ou pedido, conforme D-292;
- `retail-supermarket` não funde `KG`, pelo que duas leituras da mesma etiqueta permanecem duas linhas;
- nenhum pacote aprovado recebe nova dependência nem regra de dispositivo;
- o resultado do exemplo usa a política demonstrativa já integrada: `0,742 kg × 1 200,00 Kz/kg = 890,40 Kz`; isto não é fiscalidade real.

## 8. Critérios de aceitação e matriz de testes futura

| ID | Nível | Critério obrigatório |
| --- | --- | --- |
| SM2-A01 | arquitectura | pacote puro, sem I/O, bibliotecas de dispositivo, dependências externas ou imports de aplicações/serviços |
| SM2-A02 | arquitectura | `commerce` e `retail-supermarket` não dependem de `equipment` e não têm código funcional alterado |
| SM2-A03 | arquitectura | escopo vem da composição; nenhum valor lido selecciona tenant ou política |
| SM2-C01 | contrato comum | entradas/saídas copiadas e congeladas; mutação posterior do guião não altera resultados |
| SM2-C02 | contrato comum | razão, precedência e `retryable` são determinísticos; não há mensagens com dados de outro tenant |
| SM2-C03 | contrato comum | escopo divergente é recusado sem consumir o guião |
| SM2-D01 | determinismo | duas execuções do mesmo guião produzem resultados e chamadas iguais |
| SM2-D02 | determinismo | nenhum simulador consulta relógio, aleatoriedade, ambiente, disco ou rede |
| SM2-D03 | determinismo | timeout é evento imediato e literal; não depende da velocidade da máquina |
| SM2-B01 | leitor | dispositivo e teclado entregam o mesmo formato de leitura |
| SM2-B02 | leitor | sequência repetida é recusada; mesmo código com nova sequência é aceite como nova leitura |
| SM2-B03 | leitor | parcial, ruído, offline e timeout seguem o guião sem leitura residual |
| SM2-L01 | etiqueta | exemplo `K2W01000420007426` produz regra 01, produto `00042` e `742n` g |
| SM2-L02 | etiqueta | mutar cada campo, o comprimento ou o checksum produz a razão prevista e nenhuma linha |
| SM2-L03 | etiqueta | regra ausente/inactiva e prefixo ambíguo são recusados antes da resolução de produto |
| SM2-L04 | etiqueta | produto inexistente/inactivo devolve resposta genérica na composição tenant-scoped |
| SM2-L05 | etiqueta | mesmo código em dois tenants resolve apenas dentro do escopo confiável |
| SM2-L06 | etiqueta | duas leituras do mesmo texto com sequências diferentes resultam em duas linhas KG e aviso |
| SM2-S01 | balança | `gross=742`, `tare=0`, `net=742`, estável e `G` é aceite |
| SM2-S02 | balança | instável, negativo, zero, tara superior ao bruto e net incoerente são recusados |
| SM2-S03 | balança | `60 000 g` é aceite e `60 001 g` é recusado na fixture D1 |
| SM2-S04 | balança | entrada manual não existe no contrato |
| SM2-P01 | impressora | original contém `SEM VALOR FISCAL`; cópia contém também `2.ª via` |
| SM2-P02 | impressora | papel, tampa, offline e falha injectada não criam segunda impressão automática |
| SM2-P03 | impressora | mesmo comando/payload é idempotente; mesmo comando/payload diferente é conflito |
| SM2-G01 | gaveta | caminho nominal regista exactamente um accionamento e termina `OPEN` |
| SM2-G02 | gaveta | decisão comercial negada não invoca a porta; metadado não substitui autorização |
| SM2-G03 | gaveta | já aberta, encravada, offline, repetição e conflito seguem a política ratificada |
| SM2-I01 | integração | 742 g converte exactamente em 0,742 KG por `commerce`, sem `number` binário |
| SM2-I02 | integração | F-04 resulta em 890,40 Kz com APIs e política demonstrativa existentes |
| SM2-I03 | integração | duas linhas KG passam por `mergeUnitReadings` sem fusão |
| SM2-I04 | integração | política ou tenant forjado é recusado pelas fronteiras existentes |
| SM2-M01 | mutação | remoção das verificações de escopo, checksum, estabilidade, invariantes de peso e idempotência é detectada |
| SM2-M02 | propriedade | para pesos válidos, `gross - tare = net`; conversão G/KG conserva a quantidade exacta |
| SM2-Q01 | qualidade | `pnpm check`, testes do pacote, testes de arquitectura, smoke de `dist` e mutações dirigidas aprovados com Node `.node-version` |

Os casos de integração não implementam venda, pagamento ou emissão; são composições puras em testes. Testes de isolamento incluem o caso positivo do tenant correcto e negativos de tenant, estabelecimento, terminal e dispositivo divergentes.

## 9. Incrementos propostos para uma autorização posterior

| Marco | Conteúdo | Saída verificável | Exclusões |
| --- | --- | --- | --- |
| **M1 — contratos e arquitectura** | pacote, tipos comuns, escopo, estados, razões, contratos das cinco portas, testes arquitecturais | API pura compilada e grafo de dependências protegido | sem simuladores, regras, I/O ou alterações comerciais |
| **M2 — entradas e etiqueta** | simuladores de leitor/balança, `LabelDecoder`, `R-DEMO-01`, propriedades e composição F-04 | exemplo 742 g/890,40 e casos adversariais | sem equipamento real, preço codificado ou tara de produto |
| **M3 — saídas simuladas** | simuladores de impressora/gaveta, idempotência, falhas e composição contratual mínima | trabalhos não fiscais e accionamentos reproduzíveis | sem emissão, pagamento, RBAC, sistema de impressão ou gaveta física |

Recomendação de governação: uma futura decisão pode autorizar M1–M3 na mesma branch técnica, com um commit auditável por marco, validação completa no fim, revisão independente do HEAD fixo e merge apenas após novo GO expresso. Qualquer necessidade de alterar código funcional aprovado interrompe o incremento e volta ao responsável.

## 10. Dependências, riscos e deliberações necessárias

### 10.1 Dependências

- D-289: tipos exactos, unidades `UN`/`KG`/`L`, entrada `G` e conversão exacta;
- D-291/D-292: comportamento sectorial integrado, composição confiável e tenant autenticado como fronteira futura;
- DP-SM0-12/13, apenas na parte demonstrativa a ratificar;
- PI-08 continua aberta e bloqueia entrada manual e afirmações metrológicas;
- SM-3 será necessária para máquinas de venda/pagamento e para decidir quando chamar impressora/gaveta;
- D4/E1.08 continuam necessárias para operação real e ligação da interface ao serviço.

Não se propõe dependência npm nova.

### 10.2 Riscos e mitigação

| Risco | Mitigação proposta |
| --- | --- |
| formato fictício ser confundido com norma real | prefixo alfanumérico, aviso expresso e proibição de adaptadores físicos |
| simulador cristalizar detalhes de um fabricante | estados sem códigos/protocolos reais e guião neutro |
| equipamento ou etiqueta seleccionar tenant/política | escopo e política só da composição confiável; testes negativos |
| duplicação indevida de leitura ou de comando | sequência para entradas; `commandId` para efeitos; sem deduplicar pelo conteúdo |
| mistura entre falha de impressão e emissão | porta não controla estado documental; SM-3 trata a máquina de estados |
| gaveta confiar em metadado de autorização | regra comercial antes da porta; teste de não invocação |
| erro de precisão em peso | gramas em `bigint` e conversão exacta existente |
| expansão para preço codificado/fiscalidade | `R-DEMO-01` só peso; D2/PF explicitamente fora |
| pacote genérico tornar-se depósito de regras sectoriais | contrato neutro; apenas regra demo isolada; revisão arquitectural |
| mensagens revelarem catálogo de outro tenant | resolução tenant-scoped e mensagem genérica |

### 10.3 Pontos para decisão expressa do responsável

| ID | Deliberação proposta | Recomendação |
| --- | --- | --- |
| SM2-DP-01 | ratificar DP-SM0-12 para D1 | `R-DEMO-01` v01, somente peso, formato §5, tara zero, sem entrada manual e sem preço |
| SM2-DP-02 | ratificar DP-SM0-13 para D1 | somente contratos e simuladores; nenhum perfil/adaptador físico |
| SM2-DP-03 | fronteira do pacote | novo `@kil-business/equipment`, sem dependência de `commerce`/`retail-supermarket` |
| SM2-DP-04 | repetição da etiqueta | duas sequências = duas linhas KG + aviso, sem confirmação em D1 |
| SM2-DP-05 | resultado de falhas esperadas | união discriminada `EquipmentResult`, não excepções para falhas de dispositivo |
| SM2-DP-06 | abertura quando gaveta já aberta | recomendar sucesso idempotente com estado `OPEN`; conflito só para payload divergente |
| SM2-DP-07 | limites demo | peso `1..60 000 g`; limite é fixture, não capacidade metrológica |
| SM2-DP-08 | governação da implementação | M1–M3 numa branch, commits separados, revisão independente única do HEAD final |

Todos estes itens permanecem propostos até decisão posterior em `docs/decisions.md`.

## 11. Proposta de autorização futura da SM-2

Se a revisão independente não encontrar bloqueantes, recomenda-se ao responsável uma decisão com o seguinte alcance:

> Ratificar exclusivamente a parte demonstrativa das DP-SM0-12 e DP-SM0-13 conforme SM-2-D; autorizar M1–M3 de contratos puros, `R-DEMO-01` e simuladores determinísticos na branch própria, sem dependências novas e sem alterar código funcional de `commerce` ou `retail-supermarket`; exigir Node da `.node-version`, matriz SM2-A01..Q01, revisão independente e GO expresso antes do merge. Manter em NO-GO equipamentos físicos, protocolos reais, entrada manual, preço codificado, POS/serviços/persistência, operação e fiscalidade.

Esta redacção é recomendação, não decisão nem GO.

## 12. Descrição proposta do PR Draft

```text
docs: propor contratos e simuladores da SM-2

Proposta exclusivamente documental da SM-2:
- analisa DP-SM0-12/13 na parte demonstrativa;
- propõe contratos neutros para leitor, balança, descodificador,
  impressora térmica e gaveta;
- especifica a regra fictícia R-DEMO-01;
- define simuladores determinísticos, estados, erros e cenários adversariais;
- preserva commerce/retail-supermarket e a fronteira confiável da D-292;
- apresenta matriz de testes, M1–M3, riscos e decisões pendentes.

Sem código funcional, dependências, equipamentos físicos, protocolos reais,
persistência, serviços ou fiscalidade. Não ratifica decisões, não autoriza a
implementação e não deve ser integrado sem revisão independente e GO expresso.
```

## 13. Validação desta proposta

Executada em 2026-12-14, nesta branch, com Node.js `v24.22.3` da `.node-version`:

| Verificação | Resultado |
| --- | --- |
| cálculo independente do exemplo `R-DEMO-01` | carga com 16 caracteres; soma ASCII 856; dígito 6; etiqueta `K2W01000420007426` |
| `pnpm.cmd check` #1 | lint e typecheck aprovados; testes com 2 timeouts PD-65 em ficheiros não alterados, sem falha de asserção: 2 314 aprovados + 2 expected fail; build não iniciado |
| reprodução isolada dos dois timeouts | `local-authentication`: 1/1 em 1,63 s; `local-sessions`: 1/1 em 1,63 s |
| `pnpm.cmd check` #2 | saída 0; lint e typecheck aprovados; 2 316 testes aprovados + 2 expected fail; 15 builds concluídos |
| recursos temporários observados | os 18 caminhos literais reportados e examinados ficaram ausentes; nenhuma remoção manual |
| `git diff --check` | saída 0 depois do conteúdo final |

**Não executado:** revisão independente; testes SM2-A01..Q01, porque não existe implementação neste gate; equipamento físico; confirmação de protocolo ou regra real. A publicação e a igualdade do commit local/remoto são verificadas depois do commit.
