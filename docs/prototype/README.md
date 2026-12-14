# Protótipo de refatoração da UI

Referência visual do refactor de UI (branch `refactor/ui-v3`).

- `prototype_trends_v2.html`: protótipo navegável. Abra no navegador (Chrome ou Safari), de preferência com a largura de um iPhone (393 px) nas ferramentas de desenvolvedor.
- `prototype_assets/previews/`: capturas das principais telas do protótipo.

## O que já foi implementado no app

Primeira onda, só de UI e sem features novas:

- barra de abas;
- Feed paginado, com comentários em sheet e legenda que expande no próprio post;
- câmera, com o molde no mesmo retângulo da mídia do post e a música escolhida em sheet.

Ficaram de fora, por serem features novas: Trends, aba de busca, templates de card e sugestões de tema na câmera.

## Limitações desta cópia

- As prévias de áudio do perfil (`prototype_assets/profile-audio/`, cerca de 140 MB de trechos de músicas) não estão no repositório. No protótipo, essas prévias não tocam.
- Capas de álbum e fontes são carregadas da internet (Deezer CDN e Google Fonts), então o protótipo precisa de conexão.

## Outros protótipos

- `adivinha-o-som/`: minijogo diário de adivinhar a música pelo começo da prévia. Inclui um protótipo animado e jogável (`index.html`) e a especificação para implementação (`README.md`).
