# Prep! demo 動畫：分鏡 v0.2

- 規格：1920×1080、30 fps、約 87 秒（2610 格）、英文、無旁白（字卡；配樂之後加）
- 四段：**開場（痛點）→ 臨場練習 → 計畫建立與完成 → 結尾**（Felix 2026-12-15 定）
- 不做「一頁一頁跳」：整支是一條連續的鏡頭，用推近／拉遠、橫移、3D 傾斜的畫面、圓形展開（iris）、放大鏡、翻牌、游標點擊串起來
- 產品畫面都是真實網站（`capture/capture.mjs` 照流程錄：first-run、一對一、多對一、團體、成果頁、每日任務、準備清單）；人物與痛點、錄取那一幕是插畫
- 每一幕一個檔：`src/scenes/*.tsx`；時間軸在 `src/timeline.ts`

## 1. 開場（0:00–0:18）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:00 | 日曆方塊翻到「7」，三張筆記卡飛進來打勾 | Your interview is in 7 days. You know what to say. |
| 0:04 | 大問號從中間放大，穿過去進入一條橫向長畫面 | But how do you actually practice? |
| 0:06 | 鏡頭往右橫移，三格漫畫：**自己練**（對著筆記，只練到內容；眼神 ✗、手勢 ✗） | Alone, you only rehearse the words. |
| 0:09 | **找人練**：朋友嘴上說「Looked great!」，心裡想的是「一直在看稿…」 | Friends are too polite to tell you the truth. |
| 0:12 | **時間**：時鐘狂轉，沒人有空陪練、0 回饋（朋友那格另有「An hour gone. Nothing to fix.」） | Short on time. Nobody to tell you how it went. |
| 0:15 | 拉遠看到三格，紫色圓形從中間收合 | — |

## 2. 臨場練習（0:18–0:53）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:18 | 紫底，Prep! 標誌彈出，再縮到左上 | A practice room that tells you the truth. |
| 0:21 | 3D 傾斜的瀏覽器從下方升起、轉正：一對一練習室（真實錄影），題目卡出現 | A real interview room, right in your browser. |
| 0:26 | 畫面左移，右邊滑進「你的鏡頭」卡（插畫：臉上的偵測點、視線、手的框）。低頭看稿 → 放大鏡對準 HUD「Looking down」→ 面試官皺眉；抬頭看鏡頭、有手勢 →「Eyes on the interviewer」「Gesturing」→ 面試官微笑點頭 | Your camera reads your eye contact and gestures… …and the interviewer reacts. |
| 0:35 | 推近面試官的臉，旁邊浮出題目卡上的情緒「Mood: looks interested」 | Read the room. Adjust what you say. |
| 0:39 | 畫面縮小成三張 3D 卡片的輪播（cover flow）：一對一／多對一（三位面試官）／團體（其他面試者搶話、字幕） | One-on-one. Panel. Group. |
| 0:49 | 團體那張翻面變成成果頁（真實畫面）：框出分數，再捲到「Work on: Eye contact」 | Every session: your eyes and hands, scored. …and the one thing to work on next. |

## 3. 計畫建立與完成（0:53–1:18）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:53 | 斜向三色色帶掀開 → 計畫表單（真實畫面），游標選日期、按「Save my plan」 | Set your interview date. |
| 0:57 | 練習首頁往下捲，一路捲到 Interview day | Get a plan: week by week, all the way to the day. |
| 1:01 | 倒數膠囊從 28 跳到 3 天 → 推近「Today's tasks」，游標按「I'm here」簽到，本週火焰點亮 | Every day: check in, one session, a one-minute drill. |
| 1:08 | 計畫頁的準備清單，游標一項項打勾 | Days before: a prep list. Nothing left to chance. |
| 1:13 | 白光轉場 → 插畫：舉手歡呼、手機跳出錄取通知（Marketing Associate）、彩帶，紫色圓形展開 | Walk in ready. Walk out with the offer. |

## 4. 結尾（1:18–1:27）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 1:18 | 紫底核心價值，紫色再收成 Prep! 標誌方塊 | No more guessing. Know exactly what to fix — before it matters. |
| 1:23 | 標誌、slogan、網址 | **Practice before it matters.** From preparation to presentation. prepit-xi.vercel.app |

## 待 Felix 決定

- 配樂（免費素材庫，例如 YouTube Audio Library）、中文字幕版、直式 9:16 版
- 要不要換成真人畫中畫（目前「你的鏡頭」是插畫，眼神是模擬訊號）
- 痛點的情境是示意，不是訪談來的真實故事
- 錄取那一幕是插畫示意，不代表真實使用者成果
- 計畫那段的示範資料：使用者 Alex 前四天都有簽到（擷取腳本寫進 localStorage），面試日設成三天後，讓倒數與準備清單出現
