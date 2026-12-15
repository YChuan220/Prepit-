# Prep! — Playful Geometric 版

依照精簡後的 sitemap 重做的前端原型：純 HTML + 原生 JavaScript + Tailwind CSS，用一個很小的 Node.js 伺服器在 localhost 提供網頁。頁面之間都用相對路徑連結，所以 `/practice` 與 `/practice.html` 兩種網址都能開。

線上版：https://letsprepit.vercel.app/ · 標語：From preparation to Execution.

## 執行

需要 Node.js 18 以上。

```bash
npm install      # 第一次執行；會自動把字型與圖示複製到 public/
npm run dev      # Tailwind 監看 + 伺服器，開 http://localhost:5173
```

其他指令：

- `npm start`：先建置 CSS 再啟動伺服器（不監看）
- `npm run build`：只建置 `public/css/styles.css`
- `npm test`：跑單元測試（`tests/*.test.mjs`，用 Node 內建的 `node --test`，不需要額外套件）
- 換埠號：`PORT=3000 npm run dev`（PowerShell：`$env:PORT=3000; npm run dev`）

## 頁面（對應 sitemap）

| 網址 | 檔案 | 內容 |
| --- | --- | --- |
| `/`（或 `/index.html`） | `public/index.html` | Home：只有主視覺與「開始練習」（進入 onboarding） |
| `/onboarding` | `public/onboarding.html` | 3 張介紹頁 → 一題一頁（目的、稱呼、面試語言、產業）→「你的第一場面試」→ 練習室（第一次先跑聚光燈導覽、再開鏡頭）→ 1 分鐘一對一 → 結果 → 計畫表單 |
| `/practice` | `public/practice.html` | 首頁：面試倒數、連續天數、今日任務（簽到、今天的練習、1 分鐘小練習）、依週分單元的練習路線（Duolingo 式，點節點開始）、自由練習；`?welcome=1` 會跑一次聚光燈導覽 |
| `/plan` | `public/plan.html` | 計畫總覽（內容、進度、錄影與結果、分數變化圖、前後對比、準備清單）；`?setup=1` 第一次填、`?edit=1` 編輯表單 |
| `/profile` | `public/profile.html` | 個人（格狀）：稱呼、產業、完成的計畫、累積練習、練習次數、連續天數；右上齒輪到設定 |
| `/settings` | `public/settings.html` | 設定：介面語言、鏡頭與麥克風（權限狀態、即時預覽與音量測試）、深色模式（即將推出）、刪除所有資料 |
| `/study` | `public/study.html` | 研究團隊用：訪談場次的開始／結束、每人一列的彙整、匯出 CSV 與 JSON（資料只在這台電腦） |
| `/room` | `public/room.html` | 滿版 3D 面試室（一對一、三位面試官，或團體面試：三位面試官＋三位會搶話／中規中矩／慢但驚豔的其他面試者）：文字提問（題目卡＋字幕，沒有語音）、嘴巴按鈕與回答倒數環、整場倒數；鏡頭追蹤眼神與手勢（MediaPipe，只在本機運算），面試官表情依此反應。參數見 `docs/DECISIONS.md` |
| `/review` | `public/review.html` | 結果：總分（內容 40%〔示意〕＋手勢 30%＋眼神 30%）、階段目標、錄影與逐題跳轉、逐題回顧（手勢、眼神、示意重點）、下一步；`?id=` 重開過去的結果。onboarding 的第一次練習改成恭喜頁＋簡版成果（手勢與眼神各半的總分、兩個子分數、先改這一件；不顯示內容分數）＋「Let's Prep It!」→ `/practice?intro=1` 介紹三頁後到計畫表單 |
| `/aha` | `public/aha.html` | 前後對比報告：第一次 vs. 最近一次面試（進步最多的項目、兩段錄影並排、分數表）；兩次面試後解鎖 |
| `/today`、`/progress`、`/setup` | — | 已停用，轉址到 `/practice`、`/plan`、`/practice` |
| `/prep-note` | `public/prep-note.html` | 上場前小卡：複製、儲存、再練一次、完成 |

## 結構

```
server.js              靜態伺服器（含乾淨網址）
tailwind.config.js     設計 tokens 對應到 Tailwind
src/input.css          Playful Geometric tokens、字型、元件樣式
public/js/i18n.js      中英文文案（沿用原版）
public/js/data.js      模擬資料（沿用原版）
public/js/store.js     頁面間狀態：設定存 sessionStorage，onboarding 回答存 localStorage，PDF 與錄影存 IndexedDB
public/js/onboarding.js  onboarding：介紹頁、一題一頁、進入第一場面試
public/js/plan-core.js  計畫的純函式：路線、單元、今日任務、連續天數、本週七天、個人數字（tests/plan-core.test.mjs）
public/js/group-core.js 團體面試的純函式：其他面試者、發言順序、台詞、搶話判斷（tests/group-core.test.mjs）
public/js/result-core.js 結果的純函式：計分、示意重點、階段目標、錄影保留、前後對比、分數趨勢（tests/result-core.test.mjs）
public/js/practice.js  練習首頁
public/js/plan.js      計畫總覽與表單
public/js/profile.js   個人
public/js/settings.js  設定
public/js/spotlight.js 聚光燈導覽（練習室與練習首頁共用）
public/js/room.js      面試室流程
public/js/questions.js 題庫正規化與排題（tests/questions.test.mjs）
public/js/face-model.js  面試官連續表情參數（tests/face-model.test.mjs）
public/js/interview3d.js 幾何面試官 3D 場景
public/js/presets.js   舊情境與重點（llm-input 仍在用）
public/js/goals.js     舊目標純函式（回顧頁的練前猜測對照仍在用）
public/js/study.js     訪談場次的紀錄（prepstudy:*，只在這台電腦）
public/js/study-core.js  訪談資料彙整的純函式（tests/study-core.test.mjs）
public/js/study-page.js  /study 頁
public/js/tracker.js   眼神、頭部、手勢、聲音追蹤與校正；無法啟動時改用模擬訊號
public/js/insights.js  舊版回顧的分數與時間軸（新結果頁已不使用）
public/js/llm-input.js 決定 LLM 能讀哪些練習資料的白名單（純函式，還沒接上 LLM；見 docs/LLM_PIPELINE.md）
public/js/package.json 讓 node --test 把 public/js 當 ES module 載入；瀏覽器不會讀
public/js/deck.js      PDF.js 讀取與繪製簡報頁面
public/js/ui.js        header、語言切換、圖示
public/js/*.js         各頁邏輯
tests/                 單元測試（npm test）
docs/                  HANDOFF（背景）、DECISIONS（決策與進度）、LLM_PIPELINE（LLM 回饋設計）
```

## 眼神追蹤需要的檔案

`npm install` 會自動把 three.js 與 MediaPipe 複製到 `public/vendor/`，並嘗試把模型下載到 `public/models/`（約 7 MB）。這些檔案不進 git（見 `.gitignore`），Vercel 部署時會在 build 階段自動準備。下載失敗也沒關係，網頁會改從 Google 的 CDN 載入模型。

眼神追蹤需要 `localhost` 或 https 網址。在網址後面加上 `?debug=1`（例如 `/room?debug=1`）會顯示原始數值，方便調整。在 claude.ai 的預覽頁裡鏡頭會被擋，觀眾反應會改用模擬的。

## 仍是模擬的部分

AI 評分、觀眾反應、觀眾理解度與備忘卡內容都是假資料。PDF 簡報、攝影機錄影與回放是真的，而且檔案只存在這個瀏覽器裡，不會上傳。
