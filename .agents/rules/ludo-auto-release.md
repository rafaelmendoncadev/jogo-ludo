# Regra Permanente de Atualização Multiplataforma — Jogo de Ludo

Sempre que qualquer alteração funcional, visual, de regra, IA, banco SQLite, áudio, ícone ou correção de bug for concluída neste projeto, **execute automaticamente o ciclo completo de publicação e atualização sem aguardar novo comando do usuário**:

1. **Versionamento Semântico**:
   - Correções de bugs / ajustes pequenos: `node scripts/sync-version.mjs patch`
   - Novas funcionalidades compatíveis: `node scripts/sync-version.mjs minor`
   - Mudanças estruturais incompatíveis: `node scripts/sync-version.mjs major`
   - Não incrementar versão em consultas puramente informativas sem modificação de código.
2. **Validação**:
   - Executar `./scripts/test.sh` (typecheck web + backend + toda a suíte Vitest + builds).
   - Nunca publicar ou substituir instaladores quando houver testes ou builds falhando.
3. **Compilação & Atualização dos Instaladores**:
   - Linux: `./scripts/build-linux.sh` gera e valida `dist/linux/jogo-ludo_<versao>_amd64.deb` (mantendo o anterior se falhar).
   - Android: `./scripts/build-android.sh` gera e valida `dist/android/jogo-ludo-<versao>.apk` assinado com a **mesma** chave persistente em `~/.config/jogo-ludo/jogo-ludo-android-release.jks` e o **mesmo** `applicationId` `br.com.techzone.jogoludo`.
   - Validar ambos com `./scripts/validate-dist.sh`.
4. **GitHub & GitHub Releases**:
   - Atualizar `CHANGELOG.md` e `dist/README-DISTRIBUICAO.md` quando houver mudança de versão.
   - Fazer `git add -A`, `git commit`, `git push origin main` (sem incluir bancos pessoais, senhas ou arquivos `.jks` / `signing.properties`).
   - Publicar ou atualizar a release `v<versao>` no GitHub anexando os instaladores `.deb` e `.apk`.
5. **Instalação Local & Preservação de Dados**:
   - Executar `./scripts/install-linux.sh` para atualizar o pacote no computador preservando `~/.local/share/jogo-ludo/ludo.sqlite` e atualizar o atalho na Área de trabalho. Se `sudo` exigir senha em shell não-interativo, solicitar explicitamente ao usuário sem declarar a instalação feita.
   - Se houver dispositivo ou emulador Android conectado via `adb`, instalar e validar o novo APK (`adb install -r`).
6. **Relatório**:
   - Informar versão, hash do commit, status do push/release, resultado dos testes, builds Linux/Android, caminhos dos instaladores e status de instalação.
