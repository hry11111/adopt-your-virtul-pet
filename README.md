# Adopt Your Virtual Pet (WorkBuddy液晶脸机械猫桌宠)

## 已提交课程验收的完整猫猫版本

最新交付位于 **[workbuddy/](workbuddy/README.md)**，包含液晶脸猫猫、五种人格、65% 默认尺寸、站立走动、摄像头/麦克风入口、16 款工具及《山间一盏》茶铺玩法。

- [功能、技术与运行说明](workbuddy/README.md)
- [三分钟路演 PPT](workbuddy/submission/WorkBuddy-3min-roadshow-with-game.pptx)
- [课程提交 PR #21](https://cnb.cool/cnb-courses/seu/ai-engineering-hackathon-template/-/pulls/21)：四项必需检查均通过，等待教师评审。

此目录是完整、独立的课程交付工程。Docker 构建请在仓库根目录执行 `docker build -t workbuddy-cat ./workbuddy`；源码开发先进入 `workbuddy`，再按其 README 安装依赖。根目录原有工程及 TOOL 保留。摄像头与语音的完整现场验收状态见交付说明。

本项目基于`moeru-ai/airi`（MIT）主工程底座构建，整合多模态感知、中文语音情感线索、2D分层液晶脸渲染与确定性行为状态机，打造有性格、会察言观色的Windows桌面宠物（并保留硬件扩展接口）。

## 仓库整合架构

| 模块 | 集成来源 | 仓库位置 / 集成方式 | 说明 |
| :--- | :--- | :--- | :--- |
| 完整桌宠主工程 | `moeru-ai/airi` | 仓库根目录（`upstream`指向原仓库） | 复用Windows Electron桌宠(`apps/stage-tamagotchi`)、角色系统、音频输入、语音供应商与设置界面 |
| 人脸表情线索 | `google-ai-edge/mediapipe` | `@mediapipe/tasks-vision` + `packages/model-driver-mediapipe` | 低频采样(2-5fps)，自研个体校准、时间平滑与事件生成 |
| 中文语音与声音线索 | `QwenAudio/SenseVoice` | `services/third_party/SenseVoice` (Submodule) + `services/sensevoice/` | 独立推理进程，保留情感与声音事件原始标签直通状态判断 |
| 说话起止检测 | `snakers4/silero-vad` | `packages/stage-ui/src/workers/vad` + `services/third_party/silero-vad` | 优先沿用AIRI已有VAD链路，避免重复采集麦克风 |
| 液晶脸与身体动画 | `pixijs/pixijs` | `@pixi/*`（`stage-ui-live2d` / `stage-ui-tachie`） | 猫猫2D分层(2.5D质感)动画与实时参数化液晶脸绘制 |
| 行为状态机 | `statelyai/xstate` | `xstate`（`packages/stage-ui/package.json`） | 倾听、说话、休眠、安慰等确定性行为优先级编排 |
| 可选本地配音 | `QwenAudio/CosyVoice` | `services/third_party/CosyVoice` (Submodule) | 后续本地化TTS按人格配置音色 |
| 可选轻量本地语音运行时 | `k2-fsa/sherpa-onnx` | `services/third_party/sherpa-onnx` (Submodule) + `@sherpaw/*` | 目标Windows电脑实测后按需选定本地ASR/TTS/VAD接口 |

## 自研核心目录
- `packages/stage-ui/src/libs/buddy/`：陪伴模式、五类人格行为包、三层情绪判断与行为调度骨架
- `assets/workbuddy-cat/`：独立猫猫形象资源包（与代码解耦，便于替换）
- `services/sensevoice/`：SenseVoice独立推理服务适配约定

## 快速开始

```bash
# 1. 如需拉取本地语音推理子模块源码
git submodule update --init --recursive --depth 1

# 2. 安装前端/桌面端依赖
pnpm install

# 3. 启动Windows桌面端开发模式
pnpm dev:tamagotchi
```
