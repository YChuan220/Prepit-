# docs 索引

先讀 `HANDOFF.md` 和 `DECISIONS.md`（見根目錄 `CLAUDE.md`）。以下是背景研究與規格，做介面時依需要查。程式碼與這些文件衝突時，以程式碼和 `DECISIONS.md` 為準。

## 核心文件

| 檔案 | 內容 |
|---|---|
| `HANDOFF.md` | 產品背景、研究結論、功能規格、工作守則 |
| `DECISIONS.md` | 已定的決策、版本狀態、待確認、下一步 |
| `LLM_PIPELINE.md` | LLM 流程 |

## 規格（`specs/`）

| 檔案 | 做介面時看什麼 |
|---|---|
| `specs/onboarding-v2.md` | **現行**：先練再定計畫。4 題 → 裝置檢查 → 暖身 → 回顧（猜測對照）→ 日期與每週次數 → 計畫卡 → 按住 → 今天；猜測對照規則、資料 key |
| `specs/onboarding-v1.md` | 已被 v2 取代：Rae 對話 7 題、先定計畫再練 |
| `specs/3d-practice-room-v1.md` | 五種場地、觀眾反應規則、追蹤方式、回顧頁 |

## 研究（`research/`，2026-12-07）

| 檔案 | 做介面時看什麼 |
|---|---|
| `research/app-store-education-top10.md` | 美國＋台灣教育類前十名的 UI/UX、onboarding 與付費牆時間點、核心循環比較；「對 Prep! 的建議」一節是可直接用的機制清單 |
| `research/app-store-followup-qa.md` | 第 2 節遊戲化該借與不該借（八角框架）；第 5 節可以先測的 A/B 題目；第 7 節手機與電腦的分工（完整練習在電腦、手機做練前與練後）；第 8 節習慣提醒的風險 |
| `research/walkthrough-2026-12-07.md` | 照訪談腳本模擬一輪的結果：每個任務的實際路徑與點擊數、13 個問題與嚴重度、無法在模擬中驗證的項目 |
| `research/recording-sheet.csv` | 訪談手動紀錄表（P01–P10 × 任務一、T1–T5） |
| `research/user-interview-script.md` | 對齊 v0.3.0（2026-12-07）：假設 H1–H9；每場前的設備準備；onboarding（先練再定計畫）的段落與計時；「今天」該出現什麼、任務 T1–T5 的預期路徑與目標點擊數；機制分類卡與 v0.3 現況 |

## 行銷用小遊戲（`marketing-games/`，不在這個 repo 的程式內）

| 檔案 | 內容 |
|---|---|
| `marketing-games/offer-dojo-gdd.md` | 《Offer 道館》設計文件（另一個 repo：`YChuan220/Prepit-interview-game`） |
| `marketing-games/offer-dojo-dev-guide.md` | 《Offer 道館》程式修改指南 |
| `marketing-games/scenario-map-and-threads-viral-games.md` | 101 個表達情境地圖、Threads 爆紅網頁遊戲研究 |
| `marketing-games/mini-game-prototypes-v0.1.md` | 4 個小遊戲原型與比較 |

線上版研究文件（含圖表）：https://claude.ai/artifact/YRyurKvUgfV2KpABpMtuuC
