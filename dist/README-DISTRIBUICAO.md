# Guia de Distribuição — Jogo de Ludo

Versão atual: `1.0.0`  
Repositório oficial: https://github.com/rafaelmendoncadev/jogo-ludo

---

## Instaladores Oficiais

| Plataforma | Arquivo | Arquitetura / SDK |
|---|---|---|
| Linux Desktop | `dist/linux/jogo-ludo_1.0.0_amd64.deb` | `amd64` (x86_64) — Debian / Ubuntu / Linux Mint |
| Android | `dist/android/jogo-ludo-1.0.0.apk` | Android 7.0+ (API 24+) — `universal` (`arm64-v8a`, `armeabi-v7a`, `x86_64`) |

Os instaladores binários também são publicados nas **GitHub Releases** do projeto.

---

## 1. Como instalar no Linux

### Instalação pelo pacote `.deb`

```bash
sudo apt install ./dist/linux/jogo-ludo_1.0.0_amd64.deb
```

Ou utilizando o script automatizado (que também cria o atalho na Área de trabalho):

```bash
./scripts/install-linux.sh
```

Após instalar:
- O executável fica disponível em `/usr/bin/jogo-ludo`.
- O atalho aparece automaticamente no menu de aplicativos na categoria **Jogos**.
- Os dados e partidas salvas do usuário ficam em `~/.local/share/jogo-ludo/ludo.sqlite`.

### Atualizar no Linux

Instale a nova versão do `.deb` por cima da anterior com `sudo apt install ./dist/linux/jogo-ludo_<versao>_amd64.deb` ou `./scripts/install-linux.sh`. O banco SQLite em `~/.local/share/jogo-ludo/` é preservado integralmente.

### Desinstalar no Linux

```bash
sudo apt remove jogo-ludo
```

A desinstalação remove o aplicativo em `/opt/jogo-ludo`, `/usr/bin/jogo-ludo` e os ícones de sistema, **preservando os dados salvos** em `~/.local/share/jogo-ludo/`.

---

## 2. Como instalar no Android

1. Baixe ou copie o arquivo `dist/android/jogo-ludo-1.0.0.apk` para o aparelho Android.
2. Abra o arquivo `.apk` no gerenciador de arquivos e autorize a instalação de apps desconhecidos para o gerenciador utilizado, se solicitado.
3. Ou instale via computador com ADB:

```bash
adb install -r dist/android/jogo-ludo-1.0.0.apk
```

### Atualizar no Android

Todas as versões usam o mesmo identificador (`br.com.techzone.jogoludo`) e a mesma chave criptográfica de release. Basta instalar o novo APK por cima da instalação existente para atualizar mantendo partidas, jogadores, histórico e estatísticas no SQLite local.

### Desinstalar no Android

Mantenha pressionado o ícone **Jogo de Ludo** e selecione **Desinstalar**, ou execute `adb uninstall br.com.techzone.jogoludo`.

---

## 3. Requisitos Mínimos e Ambientes Testados

- **Linux:** Ubuntu 22.04+, Debian 12+, Linux Mint 21+, arquitetura `amd64`, bibliotecas GTK3/NSS/ALSA (`libgtk-3-0t64 | libgtk-3-0`, `libnss3`, `libasound2t64 | libasound2`, `libgbm1`, `libdrm2`).
  - **Testado em:** Linux Mint 22.3 (Zena, base Ubuntu 24.04 Noble), kernel `7.0.0-44-generic`, `amd64`, Cinnamon.
- **Android:** Android 7.0 (API 24) ou superior, Android System WebView atualizado, ~25 MB livres.
  - **Testado em:** Emulador Android API 35 (`VoxFlow_API35`) + `apksigner` / `aapt2` (Build-Tools 35.0.0).

---

## 4. Limitações Conhecidas

- O backup `.sqlite` gerado na tela **Configurações** fica armazenado na pasta privada de backups da plataforma (`~/.local/share/jogo-ludo/backups/` no Linux e armazenamento interno do app no Android), podendo ser exportado como arquivo `.sqlite` via botão **Baixar**.
- A instalação do pacote `.deb` no sistema Linux requer privilégios `sudo` no computador do usuário.
