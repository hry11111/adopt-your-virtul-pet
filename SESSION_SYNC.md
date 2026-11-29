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
