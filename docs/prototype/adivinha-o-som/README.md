# Adivinha o som: protótipo e especificação

Minijogo diário: uma música por dia, igual para todo mundo. O jogador ouve só o começo da prévia e tenta descobrir a música em até 6 tentativas. A cada erro ou pulo, o trecho liberado cresce.

"Adivinha o som" é um nome provisório.

![Prévia do protótipo](preview.png)

## Como abrir o protótipo

Abra `index.html` no Chrome ou no Safari. As fontes estão nesta pasta, e o protótipo funciona sem internet.

- **Quatro cenas em loop** (entrada, tocando, palpite e acerto), cada uma com um botão "Repetir".
- **Um celular jogável:**
  - Tem som: uma melodia original, sintetizada no navegador só para o protótipo.
  - A resposta é **Maré Alta**, da Banda Farol.
  - Todas as músicas e artistas do protótipo são fictícios.

## Decisões já tomadas

- **É um minijogo auxiliar.** Ele não cria recorda nem aparece no feed. No fim, a única ação é "Compartilhar resultado".
- **A entrada fica na aba Buscar**, num card acima do ranking de recordas (`RankingSection` no `UserSearchScreen`).
- **O áudio é a prévia de 30 s do Deezer**, que o backend já usa.
  - A prévia costuma começar no meio da música, não na introdução. O jogo é "adivinhe pelo começo da prévia".
  - Tocar a música inteira não é viável. A API pública do Deezer só entrega a prévia. O Spotify e o Apple Music exigem assinatura do usuário, e hospedar o áudio exige licença.
- **Linguagem visual: a do sulco**, a mesma da Retrospectiva e da revelação da trend. Usa vinil, braço da agulha, papel creme e carimbo, com a paleta verde, preto vinil e creme.

## Regras do jogo

| Item | Regra |
| --- | --- |
| Música do dia | A mesma para todos. Vira à meia-noite de São Paulo (`app/core/time.py`). |
| Trecho liberado | 1 s, 2 s, 4 s, 7 s, 11 s e 16 s (tentativas 1 a 6). |
| Palpite | Só é possível escolher uma faixa da busca de músicas. Não existe texto livre, então não há erro de digitação. |
| Resultado de cada tentativa | **Errou** (vermelho), **Pulou** (cinza), **Artista certo** (amarelo: mesmo artista, outra música) ou **Acertou** (verde). |
| Fim | Acertar ou usar as 6 tentativas. Depois disso, o jogo do dia fica travado no resultado. |
| Estatísticas | Jogos, % de acertos, sequência atual e recorde de sequência. |
| Compartilhar | Card sem spoiler: número do desafio e os seis quadradinhos coloridos. |

## Telas e comportamento (ver protótipo)

1. **Entrada (aba Buscar)**
   - O card é uma capa de papel creme com o disco escondido.
   - Ao aparecer, o disco desliza para fora girando, e os avatares dos amigos que já jogaram entram um a um.
   - Também mostra a sequência atual.
   - Depois de jogar, o card mostra o resultado, por exemplo "Você acertou em 3".
   - Ao tocar em **Jogar**, o disco voa para o centro e vira a tela do jogo.
2. **Tocando**
   - Um anel em volta do disco é a linha do tempo de 16 s, com marcas fixas nos seis tempos.
   - O trecho liberado aparece em creme, e o progresso corre em verde durante a reprodução.
   - O braço da agulha desce no disco e avança para dentro enquanto toca.
   - **Pular** abre mais trecho: o anel cresce com mola e aparece o aviso "+Ns de sulco".
3. **Palpite**
   - O autocompletar usa a mesma busca de músicas do app.
   - A escolha desce para a vaga dela.
   - Se errar, um risco vermelho atravessa a linha e a tela treme.
   - "Artista certo" ganha um selo amarelo carimbado.
4. **Acerto (ou fim)**
   - O disco desacelera e para, o rótulo gira e mostra a capa, e o nome da música entra prensado palavra por palavra.
   - Um carimbo mostra "Acertou na Nª tentativa". Se perder, mostra "Fica pra amanhã".
   - Os quadradinhos acendem em ordem, a sequência sobe com contador, e no fim vêm o "Compartilhar resultado" e a contagem para o próximo disco.

### Referência de motion

Os valores estão no `<script>` do `index.html`, nas funções `s1` a `s4` e `reveal`.

| Momento | Duração | Curva |
| --- | --- | --- |
| Entrada do card | 700 ms | mola (`SPRING`) |
| Disco saindo da capa | 900 ms | mola |
| Agulha descendo | 520 ms | `SOFT` |
| Anel crescendo ao pular | 700 ms | `cubic-bezier(.16,1,.3,1)` |
| Linha do palpite entrando | 480 ms | mola |
| Risco do erro | 260 ms, e depois um tremor de 220 ms | `cubic-bezier(.7,0,.3,1)` |
| Disco parando na revelação | 1900 ms | `cubic-bezier(.2,.6,.2,1)` |
| Rótulo virando | 220 ms para fechar e 520 ms para abrir | `IN` e depois mola |
| Carimbo | a mesma função `stamp` do motion da Retrospectiva | |

## O que já existe e pode ser reaproveitado

**Frontend**
- `src/components/ui/GrooveBackground.tsx`: o fundo de sulcos em Skia, que é o mesmo shader do protótipo.
- `src/features/get-started/components/RecordDraw.tsx`: disco e braço da agulha.
- `src/features/music/hooks/useTrackSearch.ts`: busca de faixas para o autocompletar.
- `src/features/recorda-creation/hooks/useSongPreviewPlayback.ts`: referência de reprodução com `expo-audio`.
- `src/features/share/`: base para o card de compartilhar.
- `src/features/ranking/`: exemplo recente de seção na aba Buscar, com hook, serviço e testes.

**Backend**
- `app/services/music_service.py`: busca, faixas populares e `get_track_preview_url`, que renova o link da prévia (os links do Deezer expiram em cerca de 15 min).
- `app/core/time.py`: horário de São Paulo e meia-noite local.

## Proposta de implementação

Esta é uma sugestão. Quem implementar pode ajustar.

### Backend

As migrations devem ser **só aditivas**, porque há usuários reais em produção.

- **Tabela `daily_song_games`**
  - Campos: `id`, `game_date` (único), `number`, `deezer_track_id`, `deezer_artist_id`, `title`, `artist_name`, `album_title`, `cover_url`, `created_at`.
  - Seleção da música do dia: criada sob demanda no primeiro acesso do dia, ou por um job.
  - Fonte: faixas com prévia, vindas das mais postadas no Recorda nos últimos meses e das populares do Deezer.
  - Não repetir faixas dos últimos 365 dias.
- **Tabela `daily_song_plays`**
  - Campos: `id`, `user_id`, `game_id`, `guesses` (lista com o tipo e o `deezer_track_id` de cada tentativa), `attempts_used`, `solved`, `finished_at`, `created_at`.
  - `UNIQUE (user_id, game_id)`.
- **Endpoints (sugestão)**
  - `GET /games/daily-song/today`: número, data, tempos, estado da partida do usuário e trecho liberado.
    - **Nunca devolve o id, o nome ou a capa da faixa** enquanto a partida não terminar.
    - Quando terminar, devolve a música revelada.
  - `GET /games/daily-song/today/audio`: o áudio cortado até o trecho liberado para aquele usuário.
    - A prévia do Deezer é um MP3 de cerca de 128 kbps. Dá para guardar os primeiros 16 s do dia e devolver só o prefixo correspondente, cortado em frames MP3, sem reencodar.
    - Assim, o app nunca recebe o link da prévia nem a resposta.
  - `POST /games/daily-song/today/guess` com `{ "deezer_track_id": "..." }` ou `{ "skip": true }`.
    - Devolve `wrong`, `skip`, `artist` ou `correct`, o novo trecho liberado e, se terminou, o resultado.
    - "Artista certo" compara o `deezer_artist_id`.
  - `GET /games/daily-song/friends`: quem dos amigos já jogou hoje e os quadradinhos de cada um, sem spoiler.
  - `GET /games/daily-song/me/stats`: jogos, % de acertos, sequência atual e recorde.
- **Testes:** seguir o padrão de `tests/test_ranking_routes.py`.

### Frontend

- **Organização:** uma nova feature, `src/features/daily-song-game/`, com `services`, `hooks`, `components` e `screens`, como em `ranking`.
- **Entrada:** um card no `UserSearchScreen` (só quando `asTab`), acima da `RankingSection`.
- **Navegação:** a rota `DailySongGame` entra no `SearchStackParamList`, e o `SearchStackParamList` já está incluído no `RootStackParamList`.
- **Reprodução:** com `expo-audio`, a partir do endpoint de áudio. O arquivo já vem cortado, então a parada exata não depende de timer.
- **Textos:** adicionar i18n em pt-BR, en e es.
- **Acessibilidade:** respeitar o "reduzir movimento", como o `GrooveBackground` já faz. Botões com rótulos claros: "Tocar trecho", "Pular, mais N segundos".

## Pontos em aberto

- Nome final do jogo.
- Como escolher a música do dia: só músicas do Recorda, só as populares do Deezer, ou uma mistura.
- Se haverá um placar semanal do jogo entre amigos, separado do ranking de recordas.
- Se haverá push de "novo disco do dia" e em que horário.
