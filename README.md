# Ludo Clube

Jogo completo de **Ludo** para rodar localmente no navegador, 100% offline, com banco de dados **SQLite** embarcado, inteligência artificial em três níveis, histórico detalhado, estatísticas de jogadores e sistema de backup e restauração.

## Principais recursos

- **Tabuleiro clássico 15x15**: 52 casas no percurso principal, 8 casas seguras (4 casas de saída e 4 estrelas), 4 retas finais coloridas e zona central de chegada.
- **Modos de partida**:
  - **Contra computador**: 1 jogador humano contra 1, 2 ou 3 oponentes controlados por IA, com nível individual configurável.
  - **Multiplayer local**: de 2 a 4 jogadores humanos alternando turnos no mesmo dispositivo.
- **Perfis de jogadores e avatares**: cadastro persistente no SQLite com escolha de cor preferida, 12 emblemas em SVG, monograma com iniciais ou foto local redimensionada offline no navegador.
- **Persistência automática e recuperação**: cada lançamento de dado e movimento de peça é gravado no banco local. Partidas em andamento ou pausadas podem ser retomadas a qualquer momento, inclusive após recarregar a página.
- **Áudio tátil offline**: efeitos sonoros sintetizados via Web Audio API (sem arquivos externos), com controle rápido de silenciamento e volume.
- **Histórico e estatísticas**: registro de todas as partidas e lances, ranking com taxa de vitória, capturas, tempo médio e sequências de vitórias.
- **Backup e restauração SQLite**: geração de cópias locais, download do arquivo `.sqlite` e restauração a partir de backups salvos ou arquivo enviado pelo usuário.

## Regras implementadas

- **Saída da base**: exige tirar **6** no dado e concede turno extra.
- **Casas seguras**: as 4 casas de início e as 4 casas com estrela protegem contra captura, permitindo que peças de cores diferentes ocupem o mesmo espaço.
- **Capturas**: parar em uma casa comum ocupada por peça adversária envia a peça rival de volta à base e concede turno extra ao atacante.
- **Regra dos três 6 seguidos**: configurável por partida e nas preferências globais (`Cancelar 3º lançamento` passa a vez ao tirar três 6 consecutivos; `Desativar` permite seguir jogando).
- **Reta final e chegada exata**: cada jogador entra em sua reta final exclusiva; quando `Chegada exata` está ativa, a peça só conclui o percurso com o valor exato no dado.
- **Vitória**: vence quem levar todas as 4 peças até a casa central primeiro.

## Níveis de inteligência artificial

- **Fácil**: escolhe aleatoriamente entre as jogadas válidas disponíveis.
- **Médio**: prioriza sair da base com 6, capturar adversários, alcançar a chegada ou casas seguras e evita exposições óbvias.
- **Difícil**: avalia estrategicamente o avanço das peças, valor da captura pelo progresso do oponente, proteção de peças próximas da reta final, ocupação de casas seguras e probabilidade de risco nos próximos turnos adversários.

## Persistência SQLite, backup e restauração

Os dados ficam armazenados localmente em `./data/ludo.sqlite` usando `better-sqlite3` com Drizzle ORM e integridade referencial ativada (`PRAGMA foreign_keys = ON`).

- As tabelas cobrem `players`, `games`, `game_players`, `pieces`, `moves`, `statistics` e `settings`.
- Na tela **Configurações**, é possível criar backups locais em `./data/backups/`, baixar o arquivo `.sqlite`, restaurar um backup listado ou enviar um arquivo `.sqlite` do computador.
- Antes de qualquer restauração, o servidor valida o cabeçalho SQLite e a estrutura de tabelas esperada e gera um backup automático de segurança.

## Comandos

```bash
# Instalar dependências
npm install

# Executar migrações e popular dados iniciais de exemplo
npm run db:migrate
npm run db:seed

# Iniciar servidor API (porta 3001) e frontend Vite (porta 5173) em desenvolvimento
npm run dev

# Verificar tipos TypeScript
npm run typecheck

# Executar suíte de testes automatizados (regras, motor, IA e persistência HTTP/SQLite)
npm test

# Gerar build de produção em dist/
npm run build

# Servir aplicação em modo produção (Express + arquivos estáticos de dist/)
npm start
```

Também estão disponíveis os scripts auxiliares em `scripts/`:
- `./scripts/install.sh`
- `./scripts/dev.sh`
- `./scripts/build.sh`
