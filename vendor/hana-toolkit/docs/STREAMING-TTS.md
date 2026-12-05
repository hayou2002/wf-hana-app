# 流式 TTS：App 现在能进电话列表（需宿主补丁）

实测版本：语音朗读 `0.0.3.1` + Hana `1.6.22-beta`（2026-12-05）。

## 结论

自定义 App 的 TTS 模型**可以**出现在「助手 → 和助手聊天 → 电话 → 流式声音」列表里，
前提是 App 和宿主两侧都满足条件：

1. App 注册 media adapter 时声明 `types: ["speech"]` 和
   `speech: { supportsStreaming: true }`；
2. 宿主把 `speech` 字段透传到 App 适配器描述符；
3. 宿主允许没有 `synthesizeStream`、但声明了 `speech.supportsStreaming` 且实现
   `submit` 的适配器走「生成整段音频后再分块」的回退。

语音朗读 `0.0.3.1` 已满足第 1 条；Hana `1.6.22-beta` 需要应用宿主补丁才能满足第 2、3 条。

## 宿主补丁做了什么

补丁文件：`projects/voice-reader/outputs/host-patch/`。

- 在 `app-host-entry.js` 的 `APP_MEDIA_ADAPTER_DESCRIPTOR_FIELDS` 中加入 `"speech"`；
- 在运行时适配器描述字段列表中加入 `"speech"`；
- `synthesizeSpeechStream` 增加 submit 回退：
  - 没有 `synthesizeStream` 时，若 `speech.supportsStreaming === true` 且有 `submit`，
    调用 `submit` 生成音频文件；
  - 按 64KB 分块发出 `start / audio / done` 事件；
  - WAV 的 `sampleRate` 从文件头读取，读不到才退回 24kHz；
- 试听接口不再写死 `format: "mp3"`，改用
  `preferFormats: ["mp3", "wav", "pcm", "ogg"]`，避免只支持 WAV 的模型（如 MiMo）试听失败。

补丁写入的是 Hana 安装目录里的 `bundle/index.js` 和 `app-host-entry.js`，不是 App 目录。
Hana 升级会覆盖这两个文件，升级后需要对新版本目录重新执行补丁脚本；脚本会自动备份
并按版本记录 hash。

## 实测结果

- `GET /api/media/speech/providers` 中 `voice-reader` 的两个模型均为
  `adapterAvailable=true`、`streaming=true`；
- `POST /api/media/speech/preview`：
  - `seed-tts-2.0-standard`（内置豆包）→ `200 audio/mpeg`；
  - `sch_mx0n3s5wroqs`（MiMo）短句和长句 → `200 audio/wav`；
- 日志确认 `plugin "voice-reader" v0.0.3.1 loaded`。

## 边界

submit 回退是**伪流式**：先完整合成，再分块发送。首段音频延迟等于整段合成时间；
只有适配器自己实现 `synthesizeStream` 才是真正的边生成边播放。

MiMo 本身支持 PCM 流式返回，但语音朗读当前没有实现 `synthesizeStream`，所以电话通道
走的是文件回退。若以后要降低首包延迟，应在 App 适配器里补真正的 `synthesizeStream`。

## 回滚

- 宿主：把备份文件覆盖回 `bundle/index.js`，重启 Hana；
- App：恢复 `~/.hanako\apps\voice-reader\` 的备份目录，或重新安装旧版 zip。

补丁记录（原始 hash、补丁后 hash、备份路径）在
`projects/voice-reader/outputs/host-patch/patch-record.json`。
