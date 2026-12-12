# Jogo de Ludo (Multiplataforma — Linux, Android & Web Local)

Jogo de tabuleiro **Ludo** completo, moderno e 100% offline, com armazenamento local em **SQLite**, inteligência artificial estratégica em três níveis, multiplayer local, histórico de partidas, estatísticas, sistema de backup/restauração e empacotamento nativo para **Linux Desktop (`.deb`)** e **Android (`.apk`)**.

Versão atual: `1.0.0`  
Repositório: https://github.com/rafaelmendoncadev/jogo-ludo

---

## Principais Recursos

- **Tabuleiro clássico 15x15**: 52 casas no percurso principal, 8 casas seguras (4 saídas e 4 estrelas), 4 retas finais coloridas e zona central de chegada.
- **Modos de partida**:
  - **Contra computador**: 1 jogador humano contra 1, 2 ou 3 oponentes controlados por IA (Fácil, Médio e Difícil).
  - **Multiplayer local**: de 2 a 4 jogadores humanos alternando turnos no mesmo dispositivo.
- **Perfis personalizados e avatares**: cadastro persistente no SQLite com cor preferida, 12 emblemas em SVG, iniciais ou foto local redimensionada offline.
- **Persistência SQLite e retomada automática**: todas as jogadas, partidas, estatísticas e configurações ficam gravadas localmente (inclusive ao fechar e reabrir o aplicativo).
- **Áudio tátil offline**: efeitos sonoros sintetizados via Web Audio API (sem dependência de rede).
- **Backup e restauração `.sqlite`**: exportação e restauração local com validação de integridade do banco.

---

## Arquitetura Multiplataforma

| Plataforma | Stack de Execução | Persistência SQLite |
|---|---|---|
| **Web Local** | React 19 + Vite + Express 5 | `better-sqlite3` + Drizzle ORM (`./data/ludo.sqlite`) |
| **Linux Desktop** | Electron + Express embarcado | `better-sqlite3` em `~/.local/share/jogo-ludo/ludo.sqlite` |
| **Android** | WebViewAssetLoader offline + Java Bridge | `SQLiteDatabase` nativo em `ludo.sqlite` (`br.com.techzone.jogoludo`) |

O motor de regras (`src/game-rules/`), o controlador de turnos (`src/game-engine/`) e a IA (`src/ai/`) são compartilhados entre todas as plataformas.

---

## Estrutura do Projeto

```text
jogo-ludo/
├── src/                  # Frontend React, motor de regras, IA, banco e API
├── assets/               # Ícones mestres vetoriais
├── docs/                 # Relatórios técnicos de auditoria
├── linux/                # Empacotamento Electron, .desktop, ícones e scripts Debian
├── android/              # Projeto Android Gradle (WebView + LudoSqliteBridge)
├── scripts/              # Automação de build, testes, validação e release
├── tests/                # Suíte de testes automatizados (Vitest + Supertest)
├── dist/
│   ├── linux/            # Instalador jogo-ludo_1.0.0_amd64.deb
│   ├── android/          # Instalador jogo-ludo-1.0.0.apk
│   └── README-DISTRIBUICAO.md
├── CHANGELOG.md
└── README.md
```

---

## Desenvolvimento e Testes

```bash
# Instalar dependências
npm install

# Executar migrações e seed inicial
npm run db:migrate
npm run db:seed

# Iniciar ambiente de desenvolvimento (API :3001 + Vite :5173)
npm run dev

# Executar typecheck, testes e builds
./scripts/test.sh
```

---

## Geração de Instaladores e Publicação Automática

```bash
# Gerar pacote Linux (.deb) em dist/linux/
./scripts/build-linux.sh

# Instalar pacote Linux no computador e criar atalho na Área de trabalho
./scripts/install-linux.sh

# Gerar APK Android assinado em dist/android/
./scripts/build-android.sh

# Validar integridade dos instaladores em dist/
./scripts/validate-dist.sh

# Ciclo completo automático (bump opcional -> testes -> builds -> validação -> commit/push/release)
./scripts/release.sh [patch|minor|major] "mensagem"
```

Consulte também [dist/README-DISTRIBUICAO.md](dist/README-DISTRIBUICAO.md) para instruções detalhadas de instalação, atualização e desinstalação no Linux e no Android.
