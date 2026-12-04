# Plano de melhorias de UI (ui-v4)

Montado em 03/12/2026 a partir da lista de pedidos. Base: branch `dev` do `recorda-frontend` (org Recorda-ages).

Restrições que guiam a ordem:

- **Não há `expo-updates`**: toda versão sai por build nova na loja. Então "subir amanhã" = build de amanhã.
- **Não há `react-native-gesture-handler`, `reanimated` nem `skia`** no projeto. Tudo que entra na versão de amanhã usa só o que já está instalado (RN `Animated`, `Pressable`, `ScrollView` nativo). Dependência nativa nova fica para a versão seguinte, com tempo de teste.
- O backend segue intocado nas entregas de UI; o que depende dele vai para a seção de backend.

---

## P0 — Segurança (antes de qualquer outra coisa)

### Redefinição de senha permite tomar qualquer conta

Confirmado no código: `POST /auth/reset-password` (`recorda-backend/app/api/routes/auth.py:40` → `auth_service.reset_password`) recebe **e-mail + senha nova, sem autenticação e sem token**, e troca a senha direto. Não existe SMTP/Resend nem nenhum envio de e-mail no backend. Qualquer pessoa que saiba o e-mail de alguém troca a senha e entra na conta.

- **Agora (mitigação):** desligar a rota no backend (ou exigir login) e esconder "Esqueci minha senha" no app (`PasswordRecoveryScreen`) até o fluxo certo existir.
- **Fluxo certo (backend):** `POST /auth/forgot-password` gera token aleatório de uso único com validade curta (guardar só o hash), envia link/código por e-mail (Resend é o caminho mais curto), sempre responde 200 (não revela se o e-mail existe), com rate limit. `POST /auth/reset-password` passa a exigir o token. App: tela de "digite o código" + nova senha.

---

## Versão de amanhã — só UI, sem dependência nova

> **Status (04/12/2026, branch `feat/ui-v4`):** itens 1–8 e 10 implementados, um commit por item; o 9 ficou só com o sheet (a escolha do destaque precisa de backend, ver abaixo). O item 10 adiciona `@shopify/react-native-skia` (dependência nativa) num commit próprio, que pode ser revertido sem afetar os outros.

Ordem sugerida (do mais barato/visível ao mais arriscado). Cada item: onde mexer e como.

1. ✅ **Label "Seja o primeiro a comentar" aparecendo atrasada** — `feed/components/RecordaCard.tsx`
   Causa: os comentários só são buscados quando o card ganha foco (`enabled: isFocused`), então ao passar de card a contagem fica vazia e a label surge depois.
   Correção: no `onViewableItemsChanged` do `FeedScreen`, fazer `queryClient.prefetchQuery` dos comentários dos 2 próximos itens (mesma `recordaCommentsQueryKey`). Como reforço, enquanto a query não terminou, reservar o espaço e mostrar a label/contagem com fade-in curto em vez de "pular".

2. ✅ **Descrição sem contexto** — `RecordaCard.tsx` (bloco `caption`)
   Prefixar a descrição com `@usuario` em semibold, no mesmo `AppText` (texto aninhado), como no Instagram. Assim fica claro que é a legenda do autor.

3. ✅ **Ícone da prévia de comentários** — `RecordaCard.tsx` (`commentPreview`)
   A seta `chevron-right` sugere navegação lateral, mas abre um sheet de baixo para cima. Trocar por texto "Ver os N comentários" (sem seta) ou `chevron-up`. Recomendação: o texto, padrão já conhecido de quem usa Instagram.

4. ✅ **Nome de música longo estoura / trunca** — `RecordaCard.tsx` (`songMetadata`) e onde mais o título aparece
   Novo componente `MarqueeText` em `components/ui`: mede texto vs. container no `onLayout`; se couber, texto normal; se não, `Animated.loop` de `translateX` ida-e-volta com pausa nas pontas (estilo Spotify), `useNativeDriver: true`. Respeitar "Reduzir movimento" (`AccessibilityInfo.isReduceMotionEnabled`) → fica truncado. Corrigir também o padding do container que hoje deixa o texto passar.

5. ✅ **Retrospectiva: barra de passos fora de sincronia** — `memories-retrospective/components/StoryProgressBar.tsx` + `screens/RetrospectiveScreen.tsx`
   Hoje são 6 passos (5 slides + resumo) e um único `Animated.Value` compartilhado; cada segmento alterna entre largura animada (`interpolate`) e string estática (`"100%"`/`"0%"`). Essa troca de estilo animado→estático é a suspeita principal de segmento "preso" mostrando o passo errado.
   Correção: cada segmento sempre recebe um valor numérico (anteriores = 1, ativo = `progress`, seguintes = 0) via `transform: scaleX` com origem à esquerda e `useNativeDriver: true`; nada de alternar tipos de estilo. Antes de corrigir, reproduzir no aparelho (tocar rápido para avançar/voltar, segurar para pausar, ir para segundo plano e voltar) e escrever um teste que avança N vezes e checa `accessibilityState.selected` do segmento N.

6. ✅ **Dois toques na foto para curtir** — `RecordaCard.tsx` + `components/ui/LikeButton.tsx`
   `Pressable` sobre a mídia com detecção de toque duplo por tempo (< 250 ms entre toques). No duplo: se ainda não curtiu, chama `onToggleLike(true)` e atualiza `likesCount`/`isLiked` (o `LikeButton` já ressincroniza por `initialLiked`); mostra um coração grande no centro com o `AnimatedHeart` que já existe. Duplo toque em post já curtido não descurte (igual Instagram).

7. ✅ **Salvar a foto do próprio Recorda (só no perfil)** — `RecordaCard.tsx` (menu `RecordaCardMenu`, item só quando `ownership === "own"`) + `profile/screens/ProfileRecordasScreen.tsx`
   Nova prop `onSaveToGallery` passada **apenas** pelo feed do perfil próprio. Reaproveitar o fluxo de salvar na galeria que já existe na criação (`expo-media-library` em `CameraScreen`/`cardExport`): baixar a mídia com o header de auth (`useAuthImageSource`) para arquivo temporário e salvar. Vale para foto e vídeo. Toast "Salvo na galeria".

8. ✅ **Zoom com pinça na foto do feed (dentro da moldura)** — `RecordaCard.tsx` (`RecordaCardMedia`, só imagem)
   Sem dependência nova: envolver a `Image` num `ScrollView` nativo com `maximumZoomScale={3}` e `minimumZoomScale={1}` (zoom nativo do iOS), recortado pela moldura. Ao soltar (`onScrollEndDrag`/fim do zoom), voltar para escala 1 com animação. Conferir que não briga com o scroll vertical do feed nem com o toque duplo.
   Limite: esse zoom nativo só existe no iOS. Se o Android entrar no ar, ou se o comportamento ficar ruim, vira item da próxima versão com `gesture-handler` + `reanimated` (zoom por cima da tela, estilo Instagram).

**Se faltar tempo**, os itens 1–6 já formam a versão; 7 e 8 podem ir na seguinte sem perda.

Depois de cada tela: `npm run typecheck`, `npm run lint`, `npm test` e revisão Rams nos arquivos de UI alterados.

---

## Próxima versão — UI maior ou dependência nativa nova

9. 🟡 **Preferências musicais completas no perfil + escolher o destaque** (sheet feito; destaque depende de backend)
   Hoje o perfil mostra só 1 artista e 1 gênero (`MyProfileScreen.tsx:164`, `slice(0, 1)`).
   - Tocar nos chips abre um sheet com **todos** os artistas e gêneros (dados já vêm de `GET /users/me/music-preferences` e `/{id}/music-preferences`).
   - No próprio perfil, no sheet, "Mostrar no perfil" em um artista/gênero. Caminho só-front: regravar as preferências com o escolhido em primeiro (`POST /me/music-preferences`) — **funciona só se o backend preserva a ordem**; verificar. Se não preservar, precisa de coluna `position`/`featured` (backend).
   - **Verificado em 04/12/2026: o backend não preserva a ordem.** O `POST` apaga e regrava as linhas (`user_favorite_repository.replace_for_user`), mas `get_genres`/`get_artists` fazem `SELECT` sem `ORDER BY` e as tabelas não têm coluna de posição: o Postgres devolve em ordem indefinida. Então "escolher o destaque" **precisa de backend** (coluna `position` ou `featured` + `ORDER BY`) e não foi implementado; o sheet com todos os itens foi.

10. ✅ **Filtros na câmera (estilo Instagram)** (só foto, na revisão; commit separado com o Skia) — `recorda-creation`
    Caminho mais curto: filtros **depois da captura**, na revisão (`CapturedMedia`), não no preview ao vivo. `@shopify/react-native-skia` com `ColorMatrix` (5–8 filtros prontos, carrossel deslizante), exportando a imagem filtrada antes do upload. Foto primeiro; vídeo depois (bem mais caro). Filtro ao vivo no preview exigiria trocar `expo-camera` por `vision-camera` + frame processors — não recomendo agora.

11. **Zoom estilo Instagram (por cima da tela)** se o item 8 não bastar — adiciona `react-native-gesture-handler` + `react-native-reanimated`, que também servem para gestos melhores no feed todo.

---

## Depende do backend

12. **Repostar Recorda**
    - **Backend:** tabela `recorda_repost (user_id, recorda_id, created_at, unique(user_id, recorda_id))`; `POST`/`DELETE /recordas/{id}/repost`; feed e Recordas do perfil passam a trazer reposts com `reposted_by` (quem republicou) e `reposted_at`, ordenados por `reposted_at`; `reposts_count` e `is_reposted` no item; notificação para o autor original; respeitar conta privada e bloqueio.
    - **Regra de cadeia:** repostar um repost = repostar o original. O card sempre mostra o **autor original** e, acima, "🔁 @fulano republicou". Não guardar cadeias (A→B→C), só o original e quem republicou — é o modelo do Twitter/X e evita card ilegível.
    - **Front:** botão de repost na linha de ações do `RecordaCard`, faixa "republicou" no topo do card, aba/feed do perfil incluindo reposts, desfazer repost.
13. **Busca de amigos por nome** (já no `backlog-ui-v3.md`).
14. **Escolher trecho da música** (já no `backlog-ui-v3.md`).

---

## Backlog (futuro)

- **Push notifications** (Expo Notifications + tokens no backend + envio nos eventos de curtida/comentário/repost/seguidor).
- **Abrir a foto em tela cheia** a partir do feed.
- **Ajuste do enquadramento da foto**: hoje o corte no feed é automático e a pessoa não sabe como vai ficar. Mostrar a moldura real na revisão e permitir arrastar/zoom para enquadrar — vale para câmera e **galeria** (salvar o recorte ou o "foco" junto do Recorda).
- **Redesenho da tela de Conta/Configurações** (`account/screens/AccountScreen.tsx`, `settings/screens/SettingsScreen.tsx`).
- **Recuperação de senha por e-mail** — ver P0 acima; precisa de SMTP/Resend.
- **"Não tenho interesse"** no menu do card (botão já existe desabilitado, aguardando contrato do backend).
