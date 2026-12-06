# Prep! — Playful Geometric 版

依照精簡後的 sitemap 重做的前端原型：純 HTML + 原生 JavaScript + Tailwind CSS，用一個很小的 Node.js 伺服器在 localhost 提供網頁。頁面之間都用相對路徑連結，所以 `/setup` 與 `/setup.html` 兩種網址都能開。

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
| `/onboarding` | `public/onboarding.html` | 先練再定計畫（腳本模擬，沒有接 LLM）：4 題一題一頁（場合、關卡或場地、語言、練前猜自己哪裡會出狀況）→ 鏡頭與麥克風檢查 → 60 秒暖身 → 回顧（「先改這一件」和猜測對照）→ `onboarding.html#plan`：日期、每週次數 → 用實測結果產生計畫 → 按住承諾 → 今天 |
| `/today` | `public/today.html` | 產品首頁：主要目標的倒數、下一次練習（重點來自上一次的「先改這一件」）、本週進度、上一次練習與「看那一刻」 |
| `/practice` | `public/practice.html` | 所有面試關卡與五種簡報場地，選長度或先加簡報；練習算進主要目標 |
| `/progress` | `public/progress.html` | 目標（新增、設為主要、封存）與所有練習紀錄；點一筆會用 `review.html?id=` 重開回顧（最近 5 次有影片） |
| `/study` | `public/study.html` | 研究團隊用：訪談場次的開始／結束、每人一列的彙整、匯出 CSV 與 JSON（資料只在這台電腦） |
| `/setup` | `public/setup.html` | 3 步驟設定：場合與觀眾 → 素材（PDF 簡報，可略過）→ 重點與時間；每一項都能自訂 |
| `/room` | `public/room.html` | 3D 練習室（three.js）：辦公室、會議室、教室、學校講堂、會議廳五種場地，以發表者視角看觀眾。鏡頭追蹤眼神、頭部、手勢與聲音（MediaPipe，只在本機運算），觀眾會點頭、困惑、滑手機；小場合對方會結束對話，大場合有人離席。筆記與簡報在畫面下方，低頭看就算沒看觀眾。開始前有 4 秒校正 |
| `/review` | `public/review.html` | 分析中 → 報告（同一頁）：回放、分數、時間軸回饋、觀眾理解度；從 onboarding 暖身過來時，最上面多一張「先改這一件」與「現在再試一次」，下方有邀請練習夥伴 |
| `/prep-note` | `public/prep-note.html` | 上場前小卡：複製、儲存、再練一次、完成 |

## 結構

```
server.js              靜態伺服器（含乾淨網址）
tailwind.config.js     設計 tokens 對應到 Tailwind
src/input.css          Playful Geometric tokens、字型、元件樣式
public/js/i18n.js      中英文文案（沿用原版）
public/js/data.js      模擬資料（沿用原版）
public/js/store.js     頁面間狀態：設定存 sessionStorage，onboarding 回答存 localStorage，PDF 與錄影存 IndexedDB
public/js/onboarding.js  onboarding 對話腳本、回答轉成練習設定、按住承諾、裝置與眼神追蹤檢查
public/js/venues.js    五種練習場地
public/js/presets.js   所有練習情境（面試關卡、簡報場地）與題目，onboarding 和練習中心共用
public/js/goals.js     目標的純函式：倒數、每週次數、主要目標、練前猜測對照（tests/goals.test.mjs）
public/js/app-common.js  產品頁共用：目標名稱、倒數文字、走進練習室
public/js/today.js     今天
public/js/practice.js  練習（所有情境）
public/js/progress.js  進度（目標與紀錄）
public/js/study.js     訪談場次的紀錄（prepstudy:*，只在這台電腦）
public/js/study-core.js  訪談資料彙整的純函式（tests/study-core.test.mjs）
public/js/study-page.js  /study 頁
public/js/scene3d.js   3D 場地與觀眾（表情、姿勢、點頭、滑手機、離席）
public/js/tracker.js   眼神、頭部、手勢、聲音追蹤與校正；無法啟動時改用模擬訊號
public/js/audience.js  觀眾專注度模型：看著誰、看稿、沉默、手勢如何影響每個人
public/js/insights.js  把練習數據轉成回顧頁的分數、時間軸與「先改這一件」
public/js/llm-input.js 決定 LLM 能讀哪些練習資料的白名單（純函式，還沒接上 LLM；見 docs/LLM_PIPELINE.md）
public/js/package.json 讓 node --test 把 public/js 當 ES module 載入；瀏覽器不會讀
public/js/deck.js      PDF.js 讀取與繪製簡報頁面
public/js/labels.js    設定（含自訂值）轉成顯示文字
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
