# 本地流式 ASR 接入 Hana

这份说明来自语音输入的实测：豆包输入法的 `/stream` 已经能流式返回，
但 provider 模型挂的是批处理协议，所以 Hana 的“流式语音识别”列表里看不到。

## 先判断是“真流式”还是“名字流式”

调用 Hana 的 provider 列表：

```http
GET /api/speech-recognition/providers
Authorization: Bearer <server token>
```

看目标模型的 `streaming`：

- `protocolId` 是 `openai-audio-transcriptions` 或
  `volcengine-bigasr-transcription`：`streaming: false`；
- `protocolId` 是 `openai-realtime-transcription` 或
  `volcengine-sauc-streaming`：`streaming: true`。

模型名、displayName、自定义 `streaming` 字段都不参与这个判断。

## 推荐接入方式

保留原来的批处理模型，再新增一个流式模型：

```json
{
  "id": "doubao-ime-streaming",
  "displayName": "豆包输入法（免费流式）",
  "protocolId": "openai-realtime-transcription",
  "inputs": ["audio"],
  "outputs": ["text"]
}
```

本地服务实现 `ws://127.0.0.1:<port>/v1/realtime?intent=transcription`：

1. 收 `session.update`，回 `session.updated`；
2. 收 `input_audio_buffer.append`，base64 PCM 解出 24kHz 单声道；
3. 有状态重采样到 16kHz，按 320 采样一帧转给后端；
4. 后端累计 partial 转成
   `conversation.item.input_audio_transcription.delta`；
5. 收 `input_audio_buffer.commit`，等后端 final，回
   `conversation.item.input_audio_transcription.completed`。

语音输入仓库的 `service/server.mjs` 中有完整实现，
`service/probe-realtime.mjs` 可做无麦克风探针。

## 验收

```bash
node service/probe-realtime.mjs --seconds 2
```

必须看到：

1. `session.created`
2. `session.updated`
3. `conversation.item.input_audio_transcription.completed`

再用纯音测试时，`completed.transcript` 允许为空；它只证明协议与链路通，
真人语音仍要单独试一次。
