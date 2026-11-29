# Daily fortune widget

The desktop pet opens this game from its menu with **Daily fortune**.
The Chinese game uses wb as its companion.
It draws one fortune per day and stores the latest 30 draws in the current browser profile.

## Run and test

From this directory, run:

```sh
node server.mjs
node --test tests/*.test.mjs
node bundle.mjs
```

The server prints its local address.
The game has no install or build dependencies.
After you change a source file, run the bundler and commit the generated `game.html` with the source.

## Desktop integration

The widget registry uses `daily-fortune` as its component name.
The desktop menu prepares a persistent widget window, adds the game, then shows the window.
The window starts at 460 × 780 pixels and supports the existing pin and close controls.

The Vue wrapper embeds a trusted, bundled document through `srcdoc`.
The bundle includes the styles, scripts, and character image.
It needs no remote server and resolves no module requests from a `file:` URL.
The iframe inherits the application origin so its local storage survives closing and reopening the window.
The approved standalone game keeps its own typography and palette inside the iframe.

## Daily rules

- A day starts at midnight in Asia/Shanghai, using the device clock.
- All 32 fortunes have equal probability. Each of the four grades has eight fortunes.
- The result saves before the animation starts. Replays keep the same result.
- Storage events synchronize open windows. Web Locks serialize concurrent draws when the runtime supports them.
- Without Web Locks, concurrent draws rely on storage events and can race.
- Storage errors show a notice. The current page keeps its in-memory result.
- Clearing application storage clears the history. Records do not synchronize across devices or website origins.

## Assets

The wb portrait comes from the supplied robot-cat reference.
It preserves the grey-purple shell, black face, and green eyes.
The source image is included in `src/assets/`.
