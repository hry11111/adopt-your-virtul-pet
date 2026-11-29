<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import document from './game.html?raw'

const { t } = useI18n()
</script>

<template>
  <iframe
    :srcdoc="document"
    :title="t('tamagotchi.stage.controls-island.mountain-teahouse')"
    :class="['h-full w-full border-0']"
  />
</template>
