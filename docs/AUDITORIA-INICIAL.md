# Relatório Técnico de Auditoria Inicial — Jogo de Ludo

**Data:** 2026-12-12  
**Workspace:** `/home/rafael/Projetos/Ludo`  
**Versão auditada:** `1.0.0`

---

## 1. Estrutura e Stack Tecnológica Identificada

| Camada | Tecnologias | Observações |
|---|---|---|
| Frontend | React 19.3, TypeScript 7, Vite 8.4, Tailwind CSS v4.3, Framer Motion 15, Lucide | Fontes `@fontsource/fraunces` e `@fontsource/plus-jakarta-sans` empacotadas offline |
| Motor de Regras & IA | Módulos TypeScript puros (`src/game-rules/`, `src/game-engine/`, `src/ai/`) | 100% desacoplado de Express e DOM, reutilizável em Node e WebView |
| Backend | Node.js v26.13.1 + Express 5.3 (`src/api/`, `src/services/`) | API REST local na porta `3001`, servindo SPA em produção |
| Banco de Dados | SQLite via `better-sqlite3` 13.2 + Drizzle ORM 0.45 (`src/database/`) | 7 tabelas (`players`, `games`, `game_players`, `pieces`, `moves`, `statistics`, `settings`), FKs ativas, WAL |
| Testes | Vitest 5.1 + Supertest 7.3 (`tests/`) | 4 suítes / 28 testes aprovados |

---

## 2. Funcionalidades Existentes Verificadas

- Modos **Contra Computador** (1 a 3 bots, dificuldades Fácil, Médio e Difícil) e **Multiplayer Local** (2 a 4 jogadores).
- Cadastro e gerenciamento de **Jogadores personalizados** (nome, 12 avatares SVG + iniciais + foto local redimensionada, cor preferida).
- Regras tradicionais completas: saída da base no 6, jogada extra (6, captura e chegada), 8 casas seguras (4 saídas + 4 estrelas), captura com retorno à base, reta final, chegada exata configurável e regra de três 6 consecutivos.
- **Persistência SQLite offline**: salvamento automático a cada jogada, pausa e retomada após recarregamento, histórico completo com detalhe de jogadas, estatísticas/ranking e backup/restauração `.sqlite`.
- Síntese de **efeitos sonoros via Web Audio API** sem arquivos externos.

---

## 3. Auditoria de Ambiente para Compilação e Distribuição

### Linux Desktop (`amd64`)
- **Sistema operacional:** Linux Mint 22.3 (Zena, base Ubuntu 24.04 Noble), kernel `7.0.0-44-generic`, arquitetura `x86_64` (`amd64`), ambiente gráfico `X-Cinnamon`.
- **Ferramentas de empacotamento:** `dpkg`, `dpkg-deb`, `fakeroot`, `desktop-file-validate`, `xdg-desktop-menu`, `gtk-update-icon-cache`, `python3` + Pillow (`PIL`), `g++`, `make`.
- **Área de trabalho:** `/home/rafael/Área de trabalho` (sistema em PT-BR).
- **Permissão administrativa:** `sudo -n true` solicita senha interativa (não há `NOPASSWD`). A compilação e validação do `.deb` rodam sem privilégios via `fakeroot`, enquanto `dpkg`/`apt-get install` exige senha do usuário.

### Android (`arm64-v8a` / `armeabi-v7a` / `x86_64`)
- **Java:** OpenJDK 17 (`17.0.21.1`) em `/home/rafael/.local/share/android-toolchain/jdk-17`.
- **Build tool:** Gradle `8.11.1` em `/home/rafael/.local/share/android-toolchain/gradle-8.11.1`.
- **Android SDK:** `/home/rafael/Android/Sdk` com `platforms/android-35` e `android-36`, `build-tools/35.0.0` (`apksigner`, `zipalign`), `platform-tools/adb`, emulador com `/dev/kvm` habilitado e AVD `VoxFlow_API35` disponível.

### Git & GitHub
- `git 2.56.1` instalado; diretório ainda sem repositório Git inicializado.
- CLI `gh` autenticado na conta `rafaelmendoncadev` com escopo `repo`. Repositório `rafaelmendoncadev/jogo-ludo` ainda não existente.

---

## 4. Problemas Identificados e Estratégia de Adaptação

1. **Conflito de pasta `dist/`:** `vite build` escrevia diretamente em `dist/`, colidindo com a estrutura exigida (`dist/linux/*.deb` e `dist/android/*.apk`).
   - **Adaptação:** mover a saída do Vite para `build/web/` (com `base: './'`) e a saída TypeScript do servidor para `build/server/`, reservando `dist/` exclusivamente para os instaladores finais e `README-DISTRIBUICAO.md`.
2. **Empacotamento Linux independente:** `npm run dev` dependia de terminal e gravava `data/ludo.sqlite` dentro da pasta do projeto (que em `/opt/jogo-ludo` seria somente leitura).
   - **Adaptação:** empacotar com **Electron** em `/opt/jogo-ludo`, iniciando o servidor Express em `127.0.0.1` (porta efêmera) com `LUDO_DB_PATH` apontando para `$XDG_DATA_HOME/jogo-ludo/ludo.sqlite` (`~/.local/share/jogo-ludo/ludo.sqlite`) e recompilando `better-sqlite3` no stage para a ABI do Electron.
3. **Execução Android com SQLite local nativo:** o Android não executa servidor Node/Express em localhost nem usa `better-sqlite3` nativo de Linux.
   - **Adaptação:** criar projeto Android nativo (`br.com.techzone.jogoludo`) com `WebView` + `WebViewAssetLoader` servindo `build/web/` 100% offline, expondo uma ponte Java `SQLiteOpenHelper` (`window.__LUDO_ANDROID_SQLITE__`) consumida por `src/api/localSqliteAdapter.ts` dentro de `src/api/client.ts`. Assim, todas as telas React, motor de regras (`src/game-engine/`), regras (`src/game-rules/`) e IA (`src/ai/`) funcionam de forma idêntica sobre o banco SQLite nativo do Android.
