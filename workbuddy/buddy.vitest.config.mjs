// Isolated behavior tests do not need the renderer's asset-download plugins.
export default {
  test: {
    // Tea-house integration is selected explicitly when running its focused cases.
    include: ['apps/stage-tamagotchi/src/renderer/composables/mountain-teahouse.test.ts', 'apps/stage-tamagotchi/src/main/windows/buddy-toolbox.test.ts', 'packages/stage-ui/src/libs/buddy/*.test.ts', 'apps/stage-tamagotchi/src/main/services/electron/buddy-permissions.test.ts', 'apps/stage-tamagotchi/src/main/services/electron/media-permissions.test.ts'],
    environment: 'node',
  },
}
