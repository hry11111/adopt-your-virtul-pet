# Mountain tea house widget

The desktop pet menu opens **Mountain tea house** in a persistent, resizable widget window.
The game contains five days, two visitors, farming, tea sales, cultivation, and three endings.
The Chinese story features wb, a cat-eared spirit doll.

## Run

From this directory:

```sh
node server.mjs
node --test tests/*.test.mjs
node bundle.mjs
```

The server prints its preview address. The package has no install dependencies.
After source changes, run the bundler and commit both generated game documents.

## Desktop integration

The widget registry key is `mountain-teahouse`.
The menu prepares a window, adds the widget once, then opens that window.
The initial size is 1280 by 820 pixels. Existing host controls handle pinning and closing.
The Vue wrapper embeds the trusted bundled document through `srcdoc`.
All art, styles, and modules are inline. The widget makes no external requests.
The approved illustrated game retains its own typography and controls inside the iframe.

## Storage

Progress uses `mountain-teahouse.save.v1` in browser local storage.
Closing the window keeps progress in the application profile.
Restart requires confirmation. Clearing profile storage removes progress.
Multiple simultaneous instances are not synchronized. Open one game window per profile.

## Art

The courtyard and wb art use the supplied visual references and the built-in image generation tool.
The scene image contains no controls. Buttons, resources, dialogue, goals, and the character remain separate elements.
The asset prompt files describe the generation inputs and style.

## Verification

The Node tests cover three endings, resource limits, stale commands, save recovery, and generated legal action sequences.
The browser preview verifies the illustrated layout and story dialog.
Electron execution requires the repository desktop development environment.

The integration checkout lacks working `moeru-lint`, `vue-tsc`, `vitest`, and `x18n` binaries.
Dependency installation returned package download errors.
Repository lint, desktop typecheck, Eventa tests, and locale checks therefore remain unverified.
