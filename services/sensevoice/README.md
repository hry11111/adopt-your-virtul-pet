# SenseVoice独立语音推理服务

本目录用于封装`services/third_party/SenseVoice`的独立Python推理进程，避免阻塞Electron桌面UI渲染。

## 关键接入要求
1. 保留SenseVoice输出的原始情感标签与声音事件标签（如笑声、叹气等），直通`packages/stage-ui/src/libs/buddy/`状态融合器。
2. 严禁在文本转写清洗阶段丢弃事件标签。
3. 说话起止检测（VAD）优先沿用AIRI现有`packages/stage-ui/src/workers/vad`链路，避免重复采集麦克风。
