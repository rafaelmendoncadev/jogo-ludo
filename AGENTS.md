# Instruções Permanentes do Projeto — Jogo de Ludo

Este repositório segue a regra automática de publicação multiplataforma definida em [.agents/rules/ludo-auto-release.md](.agents/rules/ludo-auto-release.md).

## Fluxo Automático Obrigatório Após Qualquer Alteração

`ALTERAR CÓDIGO -> TESTAR -> COMMIT -> PUSH -> COMPILAR LINUX -> ATUALIZAR DEB -> INSTALAR NO COMPUTADOR -> COMPILAR ANDROID -> ATUALIZAR APK -> VALIDAR -> RELATAR`

Comando automatizado principal:

```bash
./scripts/release.sh [patch|minor|major] "mensagem opcional do commit"
```

## Preservação de Dados e Chaves

- **Banco SQLite Linux (usuário):** `~/.local/share/jogo-ludo/ludo.sqlite` (nunca remover em atualizações ou desinstalações).
- **Banco SQLite Android:** armazenamento interno privado do pacote `br.com.techzone.jogoludo` (`ludo.sqlite`).
- **Chave de assinatura Android Release:** `~/.config/jogo-ludo/jogo-ludo-android-release.jks` e `~/.config/jogo-ludo/signing.properties` (nunca versionar no Git).
