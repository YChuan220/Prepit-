# Prep! — 用開源 LLM 產生表達回饋

> 整理日期：2026-12-03。決策與進度記在 [`DECISIONS.md`](DECISIONS.md)，背景見 [`HANDOFF.md`](HANDOFF.md)。
> 目前程式裡**只有** `public/js/llm-input.js`（決定 LLM 讀哪些資料）和它的測試；還沒有任何地方呼叫 LLM。

## 0. 三條原則

1. **分數用規則算，LLM 只負責寫回饋。** 同一段練習每次都要得到同樣的分數，HANDOFF §3.3 也要求「不給會被刷的黑箱總分」。LLM 的工作是判斷內容吻合度、從規則列出的候選裡挑一件，並把它寫成人話。
2. **LLM 看不到影像和聲音。** 它只讀 `buildLlmInput()` 交出來的摘要：數字、時間點、逐字稿。肢體語言由 MediaPipe 量出來，不靠 LLM 去「看」。
3. **全部在使用者的裝置上跑。** Prototype 用 Ollama（在 Felix 的筆電上），MVP 用 WebLLM（在使用者的瀏覽器裡）。兩種都不需要後端，也不會產生 API 費用。

## 1. 三個階段

| 階段 | LLM | 語音轉文字 | 內容吻合度 | 後端 |
|---|---|---|---|---|
| **Prototype**（使用者訪談） | [Ollama](https://github.com/ollama/ollama) ＋ Qwen3 4B/8B，在 Felix 的筆電上；另一半受試者用真人寫回饋（Wizard-of-Oz）當對照 | 可以先省略 | 呼叫 A（LLM 判斷） | 不用 |
| **MVP**（只做肢體語言＋內容吻合度） | [WebLLM](https://github.com/mlc-ai/web-llm) ＋ Qwen3 1.7B/4B，在瀏覽器裡 | [Transformers.js](https://github.com/huggingface/transformers.js) ＋ Whisper | embedding 先算相似度，呼叫 A 再判斷 | 不用 |
| **Final** | 加上使用者主動同意的多模態模型（MiniCPM-o、Qwen3-Omni），以及用自家真人評分資料微調的評分模型 | 同 MVP | 同 MVP | 多模態模式需要（自架 GPU，資料用完即刪） |

### 什麼時候才需要後端

| 情況 | 需要後端？ |
|---|---|
| Ollama 在本機，網頁開在 `localhost:5173` | 不用。如果遇到 CORS 錯誤，設定環境變數 `OLLAMA_ORIGINS=http://localhost:5173` 後重開 Ollama |
| WebLLM 在使用者的瀏覽器裡 | 不用。Vercel 只放靜態網站 |
| 付費 API 或自架 GPU | 要。API key 放在 Vercel Function；資料會離開使用者的裝置，必須先取得同意 |
| 帳號、跨裝置紀錄、提醒 | 要（跟 LLM 無關） |

注意：Vercel 的 https 網址去呼叫 `http://localhost:11434`，可能會被 Chrome 的 Private Network Access 擋下。訪談一律用 `npm run dev` 在本機跑。

## 2. 資料流

```
使用者裝置（全部在這裡，不上傳）
① 感測      tracker.js（每 0.25 秒）  face, eyeOn, down, gazeX, gesture, speaking …
            【新增】Whisper（Transformers.js）→ [{ t, text }]
② 累積      room.js tick()           看著觀眾、看稿、手勢、說話的累計時間，左中右分布；
                                      事件：reading 6 秒、silence 7 秒、eye_good 12 秒，以及觀眾反應
③ 場次摘要   room.js summary()        session.metrics → sessionStorage
④ 規則      insights.js              5 個分數、時間軸、firstFixFrom
            llm-input.js             fixCandidates() → 候選清單
            【新增】embedding         每個重點 × 逐字稿的相似度 → hints
⑤ 白名單    llm-input.js             buildLlmInput() → 唯一交給 LLM 的資料
⑥ LLM       【新增】呼叫 A 內容吻合度 → 呼叫 B 先改這一件 → （規則決定）下一個目標
⑦ 存檔      review.js addHistory()   【新增】回饋、下一個目標 → setIntent() → 練習中心
```

## 3. LLM 讀哪些資料：`buildLlmInput()`

要新增或移除給 LLM 的資料，**只改 `public/js/llm-input.js`**，並同步修改 `tests/llm-input.test.mjs`。測試會確認錄影、原始訊號、講者備註、簡報檔名都不會出現在輸出裡。

| 欄位 | 來源 | 內容 |
|---|---|---|
| `context` | `getConfig()`、`session`、`getProfile()` | 情境、場地、練習語言、暖身題目、練習重點（第一個擔心；選了 unsure 就是 unsure）、目標日期 |
| `prediction` | 練前的輸入框（還沒做） | 使用者練前寫下的預期 |
| `metrics` | `session.metrics` | 各項百分比；觀眾專注度只給開始、最低點、結尾，不給每秒數值；沒有姿勢追蹤時 `gesturePct` 是 `null`；`simulated` |
| `moments` | `metrics.events` | 已知的事件類型，依時間排序，最多 8 個，格式 `mm:ss` |
| `keyPoints` | `config.keyMessages`，沒有的話用 `config.script` | 最多 7 點；暖身練習沒有重點 |
| `transcript` | Whisper（還沒做） | `[mm:ss] 句子`，最多 60 行；`allowTranscript: false` 時是 `null` |
| `similarityHints` | embedding（還沒做） | 每個重點最多 2 個候選時間點 |
| `history` | `getHistory()` | 最近 3 次的眼神、看稿、結尾專注度、當次「先改這一件」的類型 |
| `candidates` | `fixCandidates()` | 優先順序和 `firstFixFrom()` 一樣，但列出全部符合條件的問題；測試會確認第一個候選和 `firstFixFrom()` 的結果相同 |

**永遠不給**：錄影、音訊、每一幀的訊號（`signals.raw`）、講者備註、簡報 PDF 本身。

## 4. 三次 LLM 呼叫

小模型一次只做好一件事，所以拆成好幾次呼叫。System prompt 用英文寫，輸出語言用參數控制，資料用 `promptBlocks()` 包成 XML 標籤。

### 呼叫 A：內容吻合度（只有在 `keyPoints` 不是空的時候才跑）

```
You check whether a spoken answer covered the speaker's OWN prepared points.
Judge coverage only. Do not judge delivery, grammar, or whether the points are good.

For each item in <key_points>:
1. Find transcript lines that express the same idea, even reworded or in another language.
2. Quote them exactly, with their timestamp.
3. Label: "covered" = idea clearly stated with its key detail;
          "partial" = mentioned but the key detail (number, example, reason) is missing;
          "missing" = not found.
No quote found means "missing". Never invent or edit quotes.
<similarity_hints> are rough machine guesses; use them to look, not to decide.
```
使用者訊息：`promptBlocks(input, ['keyPoints', 'transcript', 'similarityHints'])`
輸出 schema：`[{ point, label: "covered"|"partial"|"missing", evidence: [{ at, quote }] }]`

### 呼叫 B：先改這一件

```
You are Rae, the delivery coach in Prep!. Turn measurements into ONE thing to fix.

Rules:
- Use only facts in <metrics>, <moments>, <content_check>. No guesses about feelings or personality.
- Pick exactly one id from <candidates>. Never invent another.
- Name the moment (mm:ss) where it happened.
- Give one technique the speaker can try in the next 60 seconds.
- If <metrics>.simulated is true, say the data is simulated and give no judgment.
- No praise and no overall score, unless the pick is "keep".
- Ignore how fluent or polished the transcript sounds; judge only what was measured.

Before answering, check the candidates against:
(a) which one cost the most audience attention,
(b) <context>.focus, the user's own goal,
(c) <history>: prefer an issue that has NOT improved since last time,
(d) <prediction>: if the user predicted this issue, say whether it matched.

Write in {lang}. Each field at most 2 short sentences.
```
使用者訊息：2 個真人評好的 `<example>`，加上 `promptBlocks(input, ['context', 'prediction', 'metrics', 'moments', 'history', 'candidates'])`，再加上呼叫 A 的結果 `<content_check>`
輸出 schema：`{ pick: enum(candidates), moment_at, what_happened, why_it_matters, try_next_time, prediction_matched: true|false|null }`

### 下一個練習目標：規則決定，LLM 只寫說明文字

| 條件 | 下一次練習 |
|---|---|
| 最近 3 次有 2 次 `pick` 不是同一個問題，或已經是 `keep` | 換大一級的場地（office → meeting → classroom → lecture → conference） |
| 最近 2 次都被觀眾結束對話或有人離席 | 換小一級的場地 |
| 其他 | 同一個場地、同類型的新題目，目標是改善這次 `pick` 的指標（例如 `notesPct < 20`） |

這對應 HANDOFF §3.3「難度要逐步升級」和「立刻用同類新題重試」。

## 5. 呼叫參數（Ollama）

```js
await fetch('http://localhost:11434/api/chat', {
  method: 'POST',
  body: JSON.stringify({
    model: 'qwen3:8b',
    messages: [{ role: 'system', content: SYSTEM_B }, { role: 'user', content: examples + blocks }],
    format: FEEDBACK_SCHEMA,              // JSON schema 限定輸出，pick 是 enum
    options: { temperature: 0, seed: 42 },
    think: false,
    stream: false,
  }),
});
```

## 6. 怎麼知道準不準

「好的表達」沒有客觀標準，所以「準」的定義是**和真人評分者的判斷一致**。

1. 收集 10–20 段練習（可以趁訪談收），請 2–3 個人照同一份 rubric 各自評：呼叫 A 每一點的 label，以及呼叫 B 應該挑哪一件。
2. 每改一次 prompt 或換一次模型，就和這組資料比：呼叫 A 的 label 一致率、呼叫 B 的 `pick` 一致率。
3. 從這組資料挑 2 個當 few-shot 範例；**拿來當範例的那幾段，不能再拿來算一致率**。
4. 調整 prompt 已經提升不了，而且有幾百筆真人評分之後，才考慮 LoRA 微調（匯出 GGUF，用 Modelfile 載入 Ollama）。

## 7. 參考

- 評分 prompt 模板：[prometheus-eval](https://github.com/prometheus-eval/prometheus-eval)（每一分都附具體描述，先寫回饋、再給分）、[G-Eval](https://arxiv.org/abs/2303.16634)（先列評估步驟）、[FastChat llm_judge](https://github.com/lm-sys/FastChat/tree/main/fastchat/llm_judge)（公正評審、處理偏差）
- 偏差研究：[A Survey on LLM-as-a-Judge](https://arxiv.org/abs/2411.15594)；[arXiv 2604.23178](https://arxiv.org/abs/2604.23178) 發現最大的偏差是被文字風格影響，所以呼叫 B 明確要求忽略逐字稿講得順不順
- 一句話的角色 prompt（例如 awesome-chatgpt-prompts 的 public speaking coach）只會產生空泛的建議，不採用
