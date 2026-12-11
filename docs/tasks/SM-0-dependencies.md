# SM-0 — Gates de segurança, dependências e sequência técnica

- Estado: **proposta documental.** Parte de [SM-0](SM-0.md). Não autoriza nenhuma tarefa, não inicia E1.07-D3-A, D4 nem E1.08, não activa autoridade empresarial e não revoga nem reinterpreta decisões aprovadas (missão §6, §9).
- Base: `main` `9030e6e`. Estados dos gates lidos nos ficheiros de tarefa e em `docs/decisions.md` nesta sessão (verificado).
- Revisto na [SM-0-R1](SM-0-R1.md):
  - sequência e GO/NO-GO reconciliados com a matriz de [SM-0-decisions §1](SM-0-decisions.md#1-decisões-que-bloqueiam-implementação) (C-06);
  - fronteira entre demonstração, testes e operação (§3.5, C-09);
  - risco fiscal actualizado (§6, C-03).

  A [D-285](../decisions.md) aprova a DP-SM0-01 (com alteração) e a DP-SM0-29 (a). **Aprovação documental não é autorização de implementação.**

## 1. Estado dos gates (verificado)

| Gate | Estado na `main` `9030e6e` | O que entrega ao POS |
| --- | --- | --- |
| E1.07-A/B/C | Integradas: identidades locais, credenciais, autenticação e sessões opacas internas ao serviço; sessões revogadas no arranque (PD-41). | Operador autenticado localmente, *offline*. |
| E1.07-D1/D2, G0, R1 | RBAC: contratos, persistência e motor interno **não operacionais** (D-146, D-155); catálogo só com 24 permissões `ADMINISTRATION`. Gate G0 da instalação integrado. | Base de dados de perfis e atribuições, sem autorização efectiva. |
| E1.07-D3 / D3-A | **Não autorizada.** A D3-A-P e a D3-A estão bloqueadas pela PD-88 (E1.07-D3-PD88-P, NO-GO funcional). | Seria quem cria perfis e atribui operadores num tenant (autoridade empresarial, AE). |
| PD-88 (separação AI/AE/AO/DL/AP) | Arquitectura documental ratificada com condições (D-272 a D-276); perfil normativo documental `kil/e1/v1` aprovado com ressalvas (D-278). «Migração 12» e D3-A continuam não autorizadas (D-276 a D-284). | Regra: primeiro vínculo e primeira AE exigem certificação da Plataforma Central KIL e confirmação CE (D-272, D-276). |
| CRYPTO-P1 | `@kil/crypto-primitives` na `main`, **sem consumidores**; uso operacional e homologação em NO-GO (D-280, D-284). | Nada ao POS. A futura assinatura fiscal AGT é outro mecanismo (SM-0 §12.5). |
| E1.07-D4 | **Planeada, não autorizada.** | Contexto empresarial derivado da sessão e autorização em cada operação: RBAC operacional. |
| E1.07-E | **Planeada, não autorizada.** | Protecção contra tentativas repetidas e auditoria imutável de identidade e autorização. |
| E1.07-F | **Planeada, não autorizada.** Deve terminar antes de a E1.08 expor operações. | Validação integrada de isolamento e segurança. |
| E1.08 | **Planeada, não autorizada.** | API local (loopback no modo A) e integração Electron pelo *preload*: única via para a interface chegar ao serviço. |
| E1.09 | **Planeada, não autorizada.** | Serviços centrais, PostgreSQL, modos B/C, sincronização. |
| E1.10 | **Planeada, não autorizada.** | Instalação como serviço Windows, cópias, restauro, empacotamento e Gate E1. |
| PD-09 | Aberta: não há regra de NIF para `AO`. | Sem ela nenhuma empresa fica `ACTIVE`; a D-159 só admite operações comerciais em `ACTIVE`. |

## 2. Matriz capacidade do POS × gates

Legenda: **●** indispensável pelo contrato aprovado; **○** tecnicamente indispensável; **◐** necessário para uso real mas não para demonstração com *fixtures*; **—** não necessário.

| Capacidade | D3-A (AE) | PD-88 / certificação central | CRYPTO-P1 | D4 | E1.07-E | E1.07-F | E1.08 | E1.09 | E1.10 | PD-09 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Domínio puro (dinheiro, catálogo, venda, caixa, pagamentos) com testes | — | — | — | — | — | — | — | — | — | — |
| Portas de equipamentos e simuladores | — | — | — | — | — | — | — | — | — | — |
| Persistência SM (repositórios por tenant) | — | — | — | — | — | — | — | — | — | — |
| Protótipo de telas com dados fictícios, sem serviço | — | — | — | — | — | — | — | — | — | — |
| Operador autenticado no posto | — | — | — | ○ | ◐ | ◐ | ○ | — | — | — |
| Permissões POS aplicadas por operação | ● (quem concede) | ● (primeira AE) | — | ● | — | ◐ | — | — | — | — |
| Cadastro da empresa editado por um utilizador | ● | ● | — | ● | ◐ | ◐ | ○ | — | — | — |
| Venda numa empresa `ACTIVE` | ◐ | ◐ | — | ● | — | — | ○ | — | — | ● |
| Auditoria das operações sensíveis com actor | — | — | — | ○ | ● | ◐ | — | — | — | — |
| Interface ligada ao serviço local | — | — | — | ● (contexto) | — | ● (antes de expor) | ● | — | — | — |
| Instalação numa loja, cópias e restauro | — | — | — | — | — | — | — | — | ● | — |
| Vários postos (modo B) ou sincronização | — | — | — | ● | ● | ● | ● (HTTPS) | ● | ● | — |
| Documentos com valor fiscal | (todos os anteriores) | | — | | | | | | | ● |

A última linha depende ainda da validação AGT, da assinatura fiscal e da comunicação, que não são gates de segurança E1 (SM-0 §12; DP-SM0-29).

## 3. Resposta: é possível operacionalizar o POS local de uma loja com autenticação e RBAC locais, sem activar a autoridade criptográfica central?

**Resposta curta.** **Não, com operadores e dados reais, nos contratos hoje aprovados.** **Sim, como demonstração** com dados fictícios e *fixtures*. Para operadores reais antes da Plataforma Central é preciso uma **decisão nova** do responsável. Nada abaixo revoga ou reinterpreta decisões em vigor.

### 3.1 O que exigem os contratos aprovados

- **RBAC operacional só existe com a D4** (E1.07-D4; D-146, D-155). Sem D4 não há autorização em cada operação. A D-161 proíbe que a protecção dependa só da interface.
- **Alguém tem de conceder as permissões.** Pela D-147 só a autoridade empresarial, dentro de um tenant, dá acesso a dados comerciais; a instalação nunca o faz. A D3-A, que implementa essa autoridade, está bloqueada pela PD-88.
- **A primeira AE exige certificação central.** A D-272 e a D-276 (arquitectura ratificada com condições) exigem, para o primeiro vínculo e a primeira AE, inscrição certificada pela Plataforma Central KIL e prova CE. A D-271 mantém `GRANT` fechado. A D-284 diz que a integração da CRYPTO-P1 não autoriza Plataforma Central, Migração 12, D3-A nem D4.
- **Operações comerciais só em empresa `ACTIVE`** (D-159). `ACTIVE` exige NIF validado e não existe regra para Angola (PD-09).
- **A interface só chega ao serviço pela E1.08**, e a E1.07-F tem de terminar antes (E1.07-F; D-047).

### 3.2 O que é tecnicamente indispensável para vender

- Autenticação local e sessão (já existentes), contexto derivado da sessão e verificação da permissão em cada operação (D4), transporte local (E1.08) e uma empresa e um estabelecimento activos.
- **Não** é tecnicamente indispensável nenhuma verificação criptográfica central por venda. A E1 §7 (perfil `kil/e1/v1`, D-278) diz que CE e lista não são exigidas por venda; a continuidade comercial já adquirida distingue-se da criação de autoridade (D-276 (2)). A CRYPTO-P1 não é consumida pelo POS.
- A dependência da autoridade central está **na criação** da primeira AE, não na venda.

### 3.3 O que pode ser diferido

- Toda a lógica de domínio, os portos de equipamentos, a persistência SM e um protótipo de telas com dados fictícios: não dependem de nenhum gate (§2).
- No **MVP demonstrativo**, perfis e atribuições podem existir só em *fixtures* de teste, sem autoridade administrativa exposta (DP-SM0-27 (c)). Não activa nenhuma autoridade nem contorna a PD-88: não há utilizadores reais nem concessão em produção.
- E1.07-E pode ser diferida para a demonstração (auditoria só como eventos de domínio), mas não para o piloto real.
- E1.09 e os modos B/C não são necessários para uma loja com um computador.

### 3.4 O que exige uma decisão nova do responsável

- **Operadores reais antes da Plataforma Central** (DP-SM0-27 (b)): uma designação inicial local **provisória**, se o responsável o admitir, com especificação e revisão próprias. Teria de preservar a exclusão mútua AI/AE (D-147) e a D-271, e de prever a promoção obrigatória ao vínculo certificado. Esta é uma alteração às condições da D-272/D-276 e **não pode ser inferida**.
- **Regra de NIF para Angola** (PD-09), ou outra via aprovada para a empresa do piloto ficar `ACTIVE`.
- **Contrato comercial separado** de continuidade e *offline* (D-278 (3); DP-SM0-30).
- **Autorização** de D3-A, D4, E1.07-E, E1.07-F e E1.08 pela ordem do plano, que esta tarefa não dá.
- **Natureza do piloto** e validação AGT (DP-SM0-29). A alternativa (a), piloto apenas demonstrativo, foi aprovada pela D-285; (b) e (c) continuam por decidir.

### 3.5 Fronteira entre protótipo demonstrativo, testes e autorização operacional

Acrescentada na SM-0-R1 (C-09; RV-SM0M-14). Torna explícito o que a DP-SM0-27 (c) e a SM-6 deixavam implícito. Sem a D4 não existe `TenantContext` derivado da sessão. Por isso nenhuma demonstração **interactiva sobre o serviço real** pode existir antes da E1.08 e da D4.

| Contexto | O que pode existir | O que nunca pode existir |
| --- | --- | --- |
| **Protótipo da SM-UX** | Telas fora de `apps/desktop`, sem *imports* do serviço local nem de pacotes de persistência; dados fictícios de [SM-0-flows §1](SM-0-flows.md#1-dados-fictícios-comuns); valores **pré-calculados e marcados «ilustrativo»** (sem aritmética, logo sem depender das DP-SM0-05/06); faixa «SEM VALOR FISCAL — DEMONSTRAÇÃO» | Gravação em disco de dados de empresas; perfis ou permissões simulados em código de produção; ligação ao serviço; identidade KIL no lugar do cliente |
| **Testes de domínio e de serviço (SM-1 a SM-6)** | Repositórios em memória ou bases de teste **separadas**, criadas e destruídas pelo teste; `TaxIdPolicy` de teste (D-030) e catálogo de permissões **de teste**, injectados só em código de teste; concessões explícitas por *fixtures* (D-151) | Política de teste, catálogo de teste ou *fixtures* na composição de produção; perfil «demonstração» que conceda permissões; base de uma instalação com dados reais |
| **Operação** (SM-7 em diante) | Só depois de D3-A, D4, E1.07-E, E1.07-F, E1.08, catálogo oficial v2, PD-09 e DP-SM0-26/27/30, com autorização própria | Qualquer atalho que contorne D-272, D-276, D-278 ou D-284; consumo de `@kil/crypto-primitives`; activação de autoridade empresarial fora da D3-A |

Nenhum destes contextos escreve dados empresariais reais, activa permissões de produção, inicia D3-A, D4 ou E1.08, nem activa consumidores criptográficos. A aprovação documental da SM-0, mesmo depois da D-285, **não autoriza** nenhum deles: cada um exige autorização própria do responsável.

## 4. Sequência técnica recomendada (proposta)

Cada incremento exige autorização própria, branch própria, revisão independente e merge autorizado. As decisões prévias são as da matriz única de [SM-0-decisions §1](SM-0-decisions.md#1-decisões-que-bloqueiam-implementação), reconciliada na SM-0-R1 (C-06). Ter as decisões ratificadas é necessário, mas não basta.

| Incremento | Conteúdo | Gates | Decisões prévias | Entrega |
| --- | --- | --- | --- | --- |
| SM-0-M | Revisão independente deste caderno (concluída, branch `docs/sm-0-m-review`) | — | — | — |
| SM-0-R1 | Correcções C-01 a C-10 ([SM-0-R1](SM-0-R1.md)) | — | D-285 | — |
| SM-UX | Design das telas e protótipo navegável **fora** da aplicação, com a fronteira da §3.5 | — | DP-SM0-01 e 29 (a) (aprovadas, D-285); variantes para DP-SM0-04, 19 e 26 | D1 |
| SM-1 | Domínio puro: tipos de dinheiro e quantidade, política `ARIT-DEMO-1` injectável, catálogo, preços, cálculo de linhas e totais com os dados que a AGT exige por linha (preço sem impostos, desconto, imposto), vectores V-01 a V-17, testes de propriedade | — | DP-SM0-02, 05, 06 (provisória), 08, 09 | D1 |
| SM-2 | Portas de equipamentos, simuladores e descodificador de etiquetas com a regra fictícia | — | DP-SM0-12, 13 (parte de demonstração) | D1 |
| SM-3 | Máquinas de estados de caixa, venda, pagamentos, divisão por artigos, stock com saldo inicial, devolução; eventos de domínio | — | D1: DP-SM0-14, 15, 16, 19, 20. D2: DP-SM0-17, 18 | D1 / D2 |
| SM-4 | Persistência SM (migrações e repositórios por tenant, testes de isolamento positivos e negativos), cadastro comercial e logotipos | — | DP-SM0-03, 07, 10, **25** | D1 |
| SM-5 | Importação XLSX/CSV (preparação e promoção curta) e exportação Excel/CSV/PDF | — | DP-SM0-24 | D2 |
| SM-6 | Serviço de aplicação POS com catálogo de permissões **de teste** e *fixtures*, só em testes (§3.5); sem interface ligada ao serviço | — | DP-SM0-26 (catálogo de teste), 27 (c) | D1 |
| SM-7 | Integração operacional: catálogo **oficial** v2, contexto derivado, interface ligada | D3-A, D4, E1.07-E, E1.07-F, E1.08 | DP-SM0-26, 27, 30; PD-09 | PF |
| SM-8 | Instalação numa loja | E1.10 | DP-SM0-28; 29 para lá de (a) | PF |
| SM-F | Fase fiscal AGT (validação, assinatura, comunicação, SAF-T, contingência) | SM-7, SM-8, validação AGT | DP-SM0-06 (fiscal), 07 (real), 12 (real), 22; PI-01 a PI-12; decisão comercial e jurídica | PF |

SM-1 a SM-6 não tocam no parser criptográfico, na autoridade empresarial nem na interface desktop. Alterar `apps/desktop` só depois do design aprovado e de autorização própria.

**Condições verificadas na reconciliação (C-06):**
- **SM-UX:** não depende de mais nenhuma DP além das duas aprovadas, nem de gates; precisa só da autorização própria e da fronteira da §3.5.
- **SM-1:** não depende da DP-SM0-25. A versão anterior de SM-0-decisions §1 dizia que esta DP bloqueava «qualquer código SM»; corrigido. Deve produzir desde já os dados por linha do modelo AGT, para evitar retrabalho na SM-F (RV-SM0M-13).
- **SM-4:** é o primeiro incremento que precisa da DP-SM0-25 (numeração das migrações face à «Migração 12» da PD-88), e também das DP-SM0-03 e 10.
- **SM-7:** é o primeiro incremento que precisa de gates de segurança e do catálogo oficial. As SM-1 a SM-6 usam só o catálogo de teste.

## 5. GO / NO-GO

Reconciliado na SM-0-R1 com a §4 e com SM-0-decisions §1.

| Actividade | Parecer | Condições |
| --- | --- | --- |
| Design das telas (SM-UX) | **GO condicionado** | DP-SM0-01 e 29 (a) aprovadas (D-285); correcções C-01 e C-02 feitas (SM-0-R1); conferência independente da SM-0-R1; **autorização própria** da SM-UX com a fronteira da §3.5; sem alterar `apps/desktop` |
| Domínio puro e simuladores (SM-1 a SM-3) | **GO condicionado** | Autorização própria; as DP da §4 para cada incremento ratificadas |
| Persistência SM (SM-4) | **NO-GO** até decisão | DP-SM0-25 (numeração vs. «Migração 12»), DP-SM0-03 e 10 |
| POS operacional com operadores reais | **NO-GO** | §3: D3-A, D4, E1.07-E/F, E1.08, PD-09 e DP-SM0-27/30; fora do piloto aprovado (D-285) |
| Piloto «sombra» com dados reais | **NO-GO** | DP-SM0-29 (b) não decidida; gates de segurança |
| Documentos com valor fiscal; declaração de conformidade AGT | **NO-GO** | Validação AGT e fase fiscal (SM-0 §12) |

## 6. Riscos

| Risco | Mitigação |
| --- | --- |
| Pressão para um piloto real antes das gates leva a contornar a PD-88 | Esta tarefa não o permite; só uma decisão nova e especificada (DP-SM0-27 (b)) |
| Conflito de numeração de migrações com a «Migração 12» | DP-SM0-25 antes de SM-4 |
| Calendário fiscal (revisto na SM-0-R1, C-03): segundo o comunicado da AGT de Outubro de 2026, conhecido por reprodução de terceiros, e segundo fontes secundárias, os regimes Geral e Simplificado ficam obrigados à facturação electrónica a **1-1-2027**, daqui a cerca de três semanas. O KIL não está validado; um cliente obrigado precisa entretanto de outro software validado. A obrigação depende do enquadramento de cada cliente e o limiar de 25 milhões Kz tem leituras divergentes | Piloto apenas demonstrativo, «SEM VALOR FISCAL» (D-285, DP-SM0-29 (a)); nenhuma declaração de conformidade AGT; decisão comercial e jurídica urgente sobre a validação (DP-SM0-29 (c)); confirmar PI-01 na fonte oficial (texto do comunicado e DP 71/25) |
| Aritmética monetária com perda ou ganho de cêntimos | Política `ARIT-DEMO-1` injectável e vectores V-01 a V-17 desde a SM-1 (SM-0 §11.1 a §11.3); regra fiscal só com fonte (PI-07) |
| Equipamentos de outro fabricante ou protocolo | Portas e simuladores; homologação por modelo (DP-SM0-13) |
| Representação monetária errada difícil de corrigir depois de haver dados | DP-SM0-05/06 antes de SM-1 |

## 7. Descrição do pedido de integração (para preparação; sem merge)

Texto original da SM-0, mantido como registo. A descrição actualizada do PR #78, depois das correcções, está em [SM-0-R1 §8](SM-0-R1.md#8-descrição-actualizada-do-pr-78).

```text
docs: caderno de requisitos do Supermercado/POS (SM-0)

Proposta documental do primeiro módulo comercial, Supermercado/POS:
- SM-0.md: modelo de domínio, estados, invariantes, permissões candidatas,
  dinheiro, fiscalidade de Angola (fontes e pendências), equipamentos,
  catálogo de requisitos e âmbito do MVP;
- SM-0-decisions.md: DP-SM0-01 a 30;
- SM-0-flows.md: 11 cenários de demonstração e 5 fluxos complementares;
- SM-0-ui-map.md: mapa de telas e rastreabilidade;
- SM-0-dependencies.md: gates, resposta à pergunta de segurança,
  sequência e GO/NO-GO.

Sem código, migrações, endpoints, alterações ao parser criptográfico
nem à interface desktop. Não inicia D3-A, D4 nem E1.08.
Gate seguinte: revisão independente SM-0-M. Não fazer merge sem
aprovação do responsável.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

## 8. Validação desta entrega

Executado nesta sessão (2026-12-11), na branch `docs/sm-0-supermarket-requirements`, com Node.js `v24.22.3` (isolado, `.node-version`):

| Verificação | Resultado |
| --- | --- |
| Ligações relativas e âncoras dos cinco documentos SM-0, de `project-status.md` e de `implementation-plan.md` (script próprio fora do repositório, *slug* ao estilo do GitHub) | 503 ligações, 0 ficheiros ou âncoras em falta |
| Coerência de identificadores | todas as telas UI-xx usadas estão definidas no mapa; 100 requisitos SM-RQ definidos, nenhum referido sem definição; todos os OBR/DEM com tela ou marcados como estruturais em §4 do mapa; DP-SM0 só entre 01 e 30; fluxos F-01 a F-16 |
| Fins de linha e espaços | 0 bytes CR, 0 espaços finais, 0 caracteres de controlo nos ficheiros alterados |
| `git diff --check` (árvore) e `git diff --cached --check` (incluindo os ficheiros novos) | saída 0, sem avisos |
| `pnpm.cmd check` | saída 0 em 161 s; 38 ficheiros de teste; 2 177 aprovados e 2 falhas esperadas (2 179); 13 *builds* concluídos |

- O `pnpm.cmd check` correu com o conteúdo completo dos cinco documentos; depois dele só mudaram esta secção e o parágrafo da SM-0 em `project-status.md` (texto), seguidos de novo `git diff --cached --check`.
- **Não executado:** revisão independente (gate SM-0-M); confirmação das fontes secundárias no Diário da República; leitura das páginas do portal da AGT; protótipo de telas.
- A publicação da branch e a igualdade `git rev-parse HEAD` = `git ls-remote origin refs/heads/docs/sm-0-supermarket-requirements` são confirmadas depois do commit e registadas no relatório de entrega (não podem constar do próprio commit).
- Registo da SM-0 original (`4415a5a`). A validação das correcções da SM-0-R1 (102 requisitos, 18 fluxos, 36 telas) está em [SM-0-R1 §5](SM-0-R1.md#5-validação).
