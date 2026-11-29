# SESSION_SYNC.md

## [Antigravity] 2026-11-29 架构缝合与仓库初始化
- **当前目标**：将团队讨论确定的8个开源项目按工程最佳实践整合进 `hry11111/adopt-your-virtul-pet`（本地路径 `E:\adopt-your-virtul-pet`）。
- **已完成改动**：
  1. 以 `moeru-ai/airi`（`upstream` remote）为主工程底座合并至本地 `main` 分支。
  2. 核对并确认AIRI已内置 `@mediapipe/tasks-vision`、`@pixi/*`、`workers/vad` 及 `@sherpaw/*`；在 `pnpm-workspace.yaml` 与 `packages/stage-ui/package.json` 补齐 `xstate` 依赖声明。
  3. 将 `QwenAudio/SenseVoice`、`QwenAudio/CosyVoice`、`k2-fsa/sherpa-onnx`、`snakers4/silero-vad` 作为浅克隆Git Submodule挂载至 `services/third_party/`。
  4. 新增自研核心骨架：`packages/stage-ui/src/libs/buddy/{types.ts,companion.ts,index.ts}`、`assets/workbuddy-cat/README.md`、`services/sensevoice/README.md`，并更新 `README.md`。
- **关键文件路径**：
  - `E:\adopt-your-virtul-pet\.gitmodules`
  - `E:\adopt-your-virtul-pet\packages\stage-ui\src\libs\buddy\`
  - `E:\adopt-your-virtul-pet\apps\stage-tamagotchi\`
- **遗留问题与下一步**：
  1. 在目标环境运行 `pnpm install` 验证 `xstate` lockfile 与桌面端 `pnpm dev:tamagotchi` 启动。
  2. 推进 Milestone 1：实现PixiJS猫猫2D分层渲染器与实时液晶脸绘制，以及 `buddy` 状态机与AIRI阶段集成。

## [Antigravity] 2026-11-29 集成电脑硬件检测与AI算力评估工具
- **当前目标**：在Electron桌宠(`apps/stage-tamagotchi`)中内置电脑硬件信息、显卡/CUDA/WebGPU、AI运行时探测与实时CPU/内存监控工具。
- **已完成改动**：
  1. 新增共享纯逻辑与类型：`apps/stage-tamagotchi/src/shared/hardware-probe.ts`及单元测试 `hardware-probe.test.ts`，在 `shared/eventa/index.ts` 注册 `electronHardwareGetStaticSnapshot` 与 `electronHardwareGetRealtimeMetrics`。
  2. 新增Electron主进程硬件服务：`apps/stage-tamagotchi/src/main/services/electron/hardware.ts`及单元测试 `hardware.test.ts`（支持Windows WMI/nvidia-smi显存与CUDA探测、`statfs`磁盘探测、单次Python包探测`torch/onnxruntime/funasr/sherpa_onnx`、及零依赖`os.cpus()`实时采样），并接入 `main/windows/shared/window.ts` 及 `window.test.ts`。
  3. 新增前端Store与UI：`renderer/stores/hardware-monitor.ts`（结合`detectWebGPU`与跨窗口`useLocalStorage`开关）、主舞台实时悬浮胶囊 `components/stage-islands/hardware-status-island/index.vue`（挂载于 `renderer/pages/index.vue`）、系统设置页面 `renderer/pages/settings/system/hardware.vue`（注册于 `settings/system/index.vue`）。
  4. 同步补齐 `packages/i18n/src/locales/{en,zh-Hans}/tamagotchi/settings.yaml` 全部中英文词条。
