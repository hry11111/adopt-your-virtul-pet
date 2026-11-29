# WorkBuddy · 液晶脸猫猫

一个会陪伴、能互动、带有工具箱与山间茶铺的 AI 猫猫。项目以 Windows 桌宠为主要使用形态，提供 CNB 浏览器预览，便于课程评审直接体验。

## 一键体验

点击仓库右上角「🐱 认识 Buddy」。容器监听 `0.0.0.0:8686`，首页进入 `/buddy`。

1. 鼠标移到猫猫上，临时工具栏出现；移开后自动收起。
2. 打开设置，选择活泼、文静、黏人、傲娇或理性人格，调整大小（默认 65%）、活跃度、亲近度和记忆。
3. 点击游戏手柄，进入《山间一盏》：制茶 → 营业 → 阅读来客故事 → 入夜。五日经营、每日两次行动，进度自动保存。
4. 点击工具箱，打开上游移植的 16 款小工具。
5. 主动开启摄像头和麦克风权限，尝试表情互动与语音交流。浏览器需 HTTPS 和设备权限；游戏和工具箱如被拦截，请允许弹出窗口。

## 功能与技术

| 用户功能 | 对应技术 |
|---|---|
| 液晶脸表情、站立走动、缩放与拖动 | Vue 3 + TypeScript + Canvas 2D；Windows Electron 原生窗口与 Eventa 通信 |
| 五种人格、记忆、专注与睡眠模式 | Pinia 状态管理、人格提示词、localStorage 持久化 |
| 摄像头表情反馈 | MediaPipe 人脸关键点与 blendshapes，状态映射到猫猫表情 |
| 语音转文字、语音回复 | 本地 sherpa-onnx；SenseVoice INT8 + VITS zh-ll；FastAPI OpenAI 兼容端点 |
| 模型对话 | 后端代理 CNB AI API，CNB 请求使用流式输出，平台密钥留在服务端 |
| 茶铺玩法 | 复用原项目游戏引擎、故事、场景素材与存档；桌面独立小窗，网页独立窗口 |
| 工具箱 | 复用上游 TOOL 目录，桌面保留窗口状态，网页直接打开 |

## 三分钟演示

- 0:00–0:30：介绍陪伴场景，展示猫猫液晶脸、65% 尺寸和隐藏工具栏。
- 0:30–1:15：切换人格，演示设置、语音与表情反馈入口。
- 1:15–2:00：打开工具箱，再进入茶铺制茶、营业、入夜；关闭重开保留存档。
- 2:00–3:00：解释 Vue/Electron、MediaPipe、Sherpa、FastAPI、CNB 接口及开源复用。

[路演 PPT](submission/WorkBuddy-3min-roadshow-with-game.pptx)

![茶铺实际运行截图](submission/buddy-teahouse-restored.png)

## 部署与源码构建

提交 Dockerfile 使用本仓库源码构建的前端归档 `submission/web-preview.part*`，安装 Python 服务依赖并下载两组本地语音模型。首次镜像构建需要访问 PyPI 和 GitHub；不包含任何用户密钥。

```bash
docker build -t workbuddy-cat .
docker run --rm -p 8080:8686 -e LLM_API_KEY -e LLM_BASE_URL -e LLM_MODEL workbuddy-cat
```

本地访问 `http://localhost:8080`。CNB 预览自动注入 `CNB_API_ENDPOINT`、`CNB_REPO_SLUG`、`CNB_TOKEN`；也可以设置 `BASE_URL`、`API_KEY`、`MODEL_ID` 使用课程兼容接口。详见 `buddy-service/.env.example`。无有效模型配置时对话连接会提示错误。

完整源码重建使用 Node 26.12.1、pnpm 11.24.0：

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build:packages
pnpm -F @proj-airi/model-driver-mediapipe run postinstall
pnpm -F @proj-airi/stage-web build
```

也可执行 `docker build -f Dockerfile.source -t workbuddy-source .`，从源码完成前端与服务构建。更新前端源码后，应重新构建并将 `apps/stage-web/dist` 内容打成 tar.gz，再按顺序切分为 `submission/web-preview.part00` 等 48 MiB 文件。

桌面源码位于 `apps/stage-tamagotchi`：先构建共享包，再运行 `pnpm -F @proj-airi/stage-tamagotchi build`，使用 `electron-builder.buddy.config.ts` 打包。`buddy-service/launcher.py` 为 Windows 本地语音服务启动器，要求同级 `app/BuddyApp.exe` 与 `models`；不把依赖当前开发目录的启动脚本当作独立安装包。

## 已验证范围

- 茶铺已在实际 Electron 窗口完成制茶、营业（灵石 4→8）、入夜至第二日、关闭重开存档恢复。
- 桌面茶铺接入的两个行为测试、浏览器游戏/工具窗口的两个行为测试通过；此前相关桌面及共享 UI 类型检查、桌面构建通过。
- 摄像头/麦克风具有权限与设备依赖；完整现场语音及情绪识别验收尚未完成，不将情绪反馈解释为医疗判断。
- 默认大小、站立行走、气泡区域和闪烁问题已有实现；最终主机视觉验收仍需按实际环境确认。

## 开源来源与改造

- 主体框架：[moeru-ai/airi](https://github.com/moeru-ai/airi)，MIT；保留根目录 LICENSE，原始 README 见 README-AIRI.md。
- 工具箱：[hry11111/adopt-your-virtul-pet](https://github.com/hry11111/adopt-your-virtul-pet) 的 TOOL，保留目录内 LICENSE 与 SOURCE.txt。
- 茶铺：同仓库 `feat/mountain-teahouse-widget` 分支，固定提交 `3132cdd41441063e4313384c958379315ccfb5d0`；完整源代码和 MIT 许可见 `widgets/mountain-teahouse`。
- 语音：[k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)。模型使用各发布包随附许可；不以本项目 MIT 许可覆盖模型或第三方素材。
- WorkBuddy 猫猫为本次课程演示指定形象，第三方品牌与形象权利归原权利人；根目录 MIT 不授予该品牌授权。

本次改造包括猫猫 Canvas/LCD 渲染、状态与人格、原生移动/缩放、权限和语音适配、工具与茶铺接入，以及 CNB 部署与路演材料。

## 课程提交

从教师模板 Fork，保留中心流水线 include。向 `cnb-courses/seu/ai-engineering-hackathon-template:main` 提交 PR；以 PR 页面流水线结果作为平台验收状态。不要将本地构建结果等同于云端已经通过。
