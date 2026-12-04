# `@kil-business/crypto-primitives`

Biblioteca pura e isolada de primitivas criptográficas do perfil E1. A superfície
pública está limitada à exportação `.` do manifesto; submódulos e auxiliares não
são API pública.

No checkpoint P1-S2 o pacote exporta apenas Base64url estrito e instantes E1
canónicos. Não acede a aplicações, serviços, persistência, Electron, rede, sistema
de ficheiros, relógio, ambiente, autenticação, autorização ou contexto empresarial.
