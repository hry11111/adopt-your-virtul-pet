# Mountain tea house in Buddy

Open the cat's controls and select the gamepad, **山间一盏 · 茶铺游戏**.
The game opens in a resizable desktop widget. The cat stays on the desktop.

The game contains five days, farming, tea brewing and sales, cultivation, two visitors, and three endings.
Use two actions each day, respond to the evening story, then enter the next day.
Progress is saved automatically under `mountain-teahouse.save.v1` in the application profile.
Closing and reopening the widget retains the saved progress. Restarting a game requires confirmation.
The game does not require a model API or external network requests.

## Source

Reused from https://github.com/hry11111/adopt-your-virtul-pet/tree/3132cdd41441063e4313384c958379315ccfb5d0/widgets/mountain-teahouse

Branch: `feat/mountain-teahouse-widget`. Revision: `3132cdd41441063e4313384c958379315ccfb5d0`.
The repository's MIT license is included in `LICENSE`.
The courtyard and character images come from that revision's generated artwork.
The game source and gameplay are preserved. Buddy uses its own toolbar and the existing Eventa widget host.

## Build

From the repository root, run `node widgets/mountain-teahouse/bundle.mjs` after editing game assets or source.
This creates the standalone game and the bundled document consumed by the desktop widget.
Then run `pnpm --filter @proj-airi/stage-tamagotchi build`.
