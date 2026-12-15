# Prep! demo 動畫：分鏡 v0.1（Claude 草稿，等 Felix 精修）

- 規格：1920×1080、30 fps、66 秒、英文、無旁白（只有字卡；配樂之後加）
- 主線：內容準備好了 → 面試時看不見自己的問題 → Prep! → 四個特色 → 行動呼籲
- 產品畫面全是本機網站的真實畫面（`capture/capture.mjs` 照 first-run 流程錄），外面套一個瀏覽器外框
- 每一幕一個檔：`src/scenes/*.tsx`；秒數在 `src/timeline.ts`（改一個數字，後面自動順延）

| # | 時間 | 檔案 | 畫面 | 字卡 |
|---|---|---|---|---|
| 1 | 0:00–0:06 | `Prepared.tsx` | 三張筆記卡依序蓋上勾勾：Tell me about yourself／Why this company?／Your top 10 questions | **You've prepared every answer.** |
| 2 | 0:06–0:15 | `Interview.tsx` | 幾何小人面試中，眼睛往下看稿、冒汗；右邊的練習夥伴說「Looked good!」；最後跳出 Eyes on the notes、Hands frozen 兩個標籤 | Then the interview starts. → Your practice partner says it looked good. → **But nobody tells you what they actually saw.** |
| 3 | 0:15–0:20 | `Pains.tsx` | 三張卡砸進畫面 | Practice alone, and three things are missing.：No honest feedback／No real pressure／No idea what to fix first |
| 4 | 0:20–0:24 | `Brand.tsx` | Prep! 標誌彈出、彩色幾何點 | **Prep!** From preparation to presentation. |
| 5 | 0:24–0:36 | `Room.tsx` | 真實練習室錄影（1.3 倍速）：題目卡 → 按嘴巴回答 → 低頭看稿，HUD 顯示 Looking down、面試官皺眉 → 看鏡頭＋手勢，面試官微笑點頭；右側三張說明卡依時間出現 | **Practice with an interviewer who reacts.** |
| 6 | 0:36–0:41 | `Privacy.tsx` | 開鏡頭卡（真實畫面）＋盾牌、Eye contact／Gestures／No uploads | **Read on your device. Nothing is uploaded.** |
| 7 | 0:41–0:50 | `Result.tsx` | 第一次成果（真實畫面），鏡頭推近並框出「Fix this one first」 | **Then get the one thing to fix first.** |
| 8 | 0:50–0:58 | `Plan.tsx` | 練習首頁（路線、今日任務、倒數 28 天）與計畫頁（真實畫面）疊在一起 | **A practice path to interview day.** |
| 9 | 0:58–1:06 | `Brand.tsx`（cta） | 標誌＋網址按鈕 | **Practice before it matters.** prepit-xi.vercel.app |

## 待 Felix 決定

- 第 2 幕的痛點故事要不要換成訪談來的真實故事（pitch 大綱說不能虛構；目前只是情境示意，沒有說是誰）
- 要不要加真人畫中畫（例如 Michaela 練習的錄影），讓「看鏡頭 → 面試官點頭」更有說服力；目前眼神是模擬訊號
- 前後對比報告（`/aha`）要練兩次才解鎖，v0.1 沒入鏡
- 配樂（免費素材庫，例如 YouTube Audio Library）、中文字幕版、直式短影音版（9:16）
- 長度：66 秒，pitch 的 demo 段落只有 20–30 秒的話，可以只剪第 5–8 幕
