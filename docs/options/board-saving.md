# #533: Board's Mark on a Card While Its Move Saves

**The question:** while a card's move saves (`onMove`'s promise not settled), what mark does Board draw on the card itself, and where?

Today Board marks the card `aria-busy` and hands `renderCard` `{ saving }`, but draws nothing; an app draws its own. Each picture is a board of projects with one card, "Fix the gate latch", just dropped in Active and saving. Harness: `Options/board-saving`, 1200px, light and dark. Options 2 and 3, as drawn, fail the axe sweep (`e2e/fixtures-visual.spec.ts`) on contrast: this branch is for looking, not merging as it is.

## 1. "Saving…" at the Card's Foot (recommended)

![1 light](board-saving/1-light.png) ![1 dark](board-saving/1-dark.png)

- **What it does:** a muted line under the card's content: a small spinner and "Saving…", the foundation's own saving words (SaveStatus's look). Gone when the save settles.
- **What it costs:** nothing for an app: Board draws it from the state it already keeps. An app that draws its own `<Saving>` from `renderCard`'s `saving` drops it, or would show two. The card grows by a line while it saves, and the cards under it move down for that moment.
- **Why recommended:** it says what's happening in words, the same words a saving field shows, and the card stays readable and draggable-looking; it's what apps already draw by hand.

## 2. The Card Dimmed

![2 light](board-saving/2-light.png) ![2 dark](board-saving/2-dark.png)

- **What it does:** the whole card at 60% opacity until the save settles; no words, no spinner.
- **What it costs:** nothing for an app, and nothing moves. But dimmed reads as "disabled" as much as "saving", and it fails the package's axe sweep: dimmed, the card's muted note measures 3.4:1 in dark (4.5:1 needed), so building it means a dimmed tone of the card's text colours, not opacity.

## 3. Dimmed, a Spinner Before the Title

![3 light](board-saving/3-light.png) ![3 dark](board-saving/3-dark.png)

- **What it does:** option 2 plus a small spinner in front of the card's title.
- **What it costs:** nothing for an app; nothing moves except the title shifting right by the spinner. Says "in progress" more clearly than 2, and fails axe the same way.
