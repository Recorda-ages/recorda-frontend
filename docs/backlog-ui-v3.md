# Backlog do refactor de UI (ui-v3)

Anotado em 02/12/2026, testando a branch `feat/new-recorda-review` no iPhone (backend de produção).
Os itens marcados foram feitos nessa mesma branch. Os abertos dependem do backend.

## Feed

- [x] **Tocar na aba Home quando ela já está aberta** deve rolar o feed para o topo e/ou atualizá-lo.
      Pista: `useScrollToTop` do React Navigation no `FeedScreen`, ou um listener de `tabPress` no `MainTabs`.

## Criar recorda

- [x] **Prévia da música no sheet de busca:** hoje a música só toca na tela "Novo recorda". Ela deve tocar já ao escolher.
      Pista: usar o `useSongPreviewPlayback` dentro do `MusicPickerSheet` para a faixa selecionada.
- [x] **A busca de música se apaga** ao fechar o sheet e abrir de novo. Decidir se o texto deve ficar.
      Causa: o sheet só existe enquanto está aberto (`{sheet === "music" ? ... }`), então o estado se perde. Dá para guardar o texto no componente pai ou no draft.
- [x] **A câmera parece estar sempre em 0,5x** e não há como trocar a lente.
      Pista: `zoom` começa em 0 e `MAX_ZOOM = 0.5` no `CameraScreen`. Em iPhones com ultra-wide, o zoom mínimo pode ser a lente 0,5x. Adicionar um seletor 0,5x / 1x / 2x (`zoom` ou `selectedLens`/`availableLenses` do expo-camera) e começar em 1x.
- [x] **O aviso "Salvo na galeria" fica atrás do teclado** quando o teclado está aberto.
      Pista: o Snackbar do `ToastProvider` fica fixo embaixo. Ele precisa subir junto com o teclado (offset pela altura do teclado).
- [x] **Ao tocar em "Sua lembrança", a tela deve rolar** até o campo ficar visível. Hoje o teclado cobre o campo e é preciso rolar na mão.
      Pista: no `onFocus` do campo, chamar `scrollTo`/`scrollToEnd` no `ScrollView` da `NewRecordaScreen`, ou revisar o `KeyboardAvoidingView` (ele está abaixo do header).
- [ ] **Busca de amigos por nome não funciona**, só por @.
      Confirmado: `follow_repository` filtra com `AppUser.username.ilike(...)`, ou seja, só pelo @. A correção é no **backend**: incluir `AppUser.name` no filtro. Fica para quando o backend puder mudar.
- [x] **Sheet "Marcar amigos": falta espaço entre os chips dos marcados e a lista**, e os chips aparecem cortados embaixo (ver print do teste).
      Pista: `chipsRow`/`chips` no `FriendMentionSheet`: dar altura mínima e `marginBottom` à faixa de chips.
- [x] **Swipe da direita para a esquerda fecha a câmera e a tela "Novo recorda".** O fluxo só deve fechar pelo X.
      Pista: a rota `Creation` no `RootNavigator` usa `fullScreenGestureEnabled: true` e `animationMatchesGesture`. Desligar com `gestureEnabled: false` no fluxo de criação.

## Para explorar (entra num plano futuro)

- [ ] **Escolher o trecho da música** que toca no recorda (onde a música começa).
      A prévia do Deezer tem 30 s. Seria preciso guardar um `start_offset` no recorda, o que exige **backend**, e aplicar esse início no feed, no detalhe e no card.

## Próximas etapas já planejadas

- F2: onboarding novo (três favoritos, card, cadastro com @).
- F3: modo visitante (card + app com cadeado).
