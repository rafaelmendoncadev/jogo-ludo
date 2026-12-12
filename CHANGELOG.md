# Histórico de Alterações (Changelog)

Todas as mudanças relevantes do **Jogo de Ludo** são registradas neste arquivo, seguindo versionamento semântico (`MAJOR.MINOR.PATCH`).

## [1.0.0] - 2026-12-12

### Adicionado
- Primeira versão completa multiplataforma do **Jogo de Ludo** para Linux (`amd64` `.deb`) e Android (`.apk` assinado).
- Tabuleiro clássico 15x15 responsivo com 4 bases, 8 casas seguras (4 saídas + 4 estrelas), reta final e animação de peças casa a casa.
- Modos **Contra Computador** (1 a 3 bots com níveis Fácil, Médio e Difícil) e **Multiplayer Local** (2 a 4 jogadores).
- Cadastro de perfis personalizados (12 avatares em SVG, iniciais e foto local) com estatísticas, ranking, histórico de jogadas e configurações persistentes em SQLite.
- Efeitos sonoros táteis sintetizados via Web Audio API 100% offline.
- Versão Desktop Linux empacotada com Electron + Express + `better-sqlite3` armazenando dados em `~/.local/share/jogo-ludo/ludo.sqlite`.
- Versão Android (`br.com.techzone.jogoludo`) com WebViewAssetLoader offline, Splash Screen, ícones adaptativos e bridge nativa `LudoSqliteBridge` sobre SQLite.
- Scripts de automação e regra permanente de CI/CD local em `scripts/` (`test.sh`, `build-linux.sh`, `install-linux.sh`, `build-android.sh`, `validate-dist.sh`, `release.sh`, `sync-version.mjs`).
