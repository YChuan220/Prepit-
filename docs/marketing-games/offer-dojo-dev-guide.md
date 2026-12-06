# 《Offer 道館》開發文件

這份文件寫給之後要改遊戲的人（包括 AI 助手）。想改什麼，先看「我想改……」那一節，找到對應的檔案和欄位，再照步驟改。

- 線上版：https://prepit-interview-game.vercel.app/
- 程式碼：https://github.com/YChuan220/Prepit-interview-game
- 技術：React 19 ＋ Vite ＋ TypeScript ＋ Zustand ＋ vite-plugin-pwa，部署在 Vercel（推上 `main` 就會自動部署）

---

## 1. 快速開始

```bash
npm install
npm run dev        # 本機開發，打開 http://localhost:5173
npm run build      # 打包並檢查型別
npm run sim        # 平衡模擬：每一關在不同等級的勝率
npm run tune       # 自動算出每位面試官建議的疑慮值（hp）
```

改完後一定要跑 `npm run build`，它會順便做 TypeScript 型別檢查；有錯就無法部署。

---

## 2. 我想改……（速查表）

| 我想改 | 檔案 | 位置 |
|---|---|---|
| 某題題目、面試官台詞、提示 | `src/game/companies.ts` | 該面試官的 `questions`、`intro`、`hint`、`winLine`、`loseLine` |
| 新增一間公司或一輪面試 | `src/game/companies.ts` | 見第 5 節 |
| 對戰旁白（暴擊、打空、搶話…） | `src/game/story.ts` | `BATTLE_LINES`、`MISS_LINES`、`INTERRUPT_LINES` |
| 載入畫面的小技巧 | `src/game/story.ts` | `TIPS` |
| 結局卡稱號、被刷掉的原因 | `src/game/story.ts` | `TITLE_ADJ`、`TITLE_NOUN`、`END_REASONS` |
| 全破結局動畫的台詞、職級 | `src/game/story.ts` | `FINALE`、`LADDER_FLOORS`、`FINALE_END` |
| 招式威力、相剋表、各種公式 | `src/game/rules.ts` | 見第 4 節 |
| 每回合秒數、難度分級名稱 | `src/game/rules.ts` | `TIER_INFO` |
| 特殊關卡規則（電話、群面…） | `src/game/rules.ts` | `QUIRKS` |
| 對戰流程本身（回合怎麼跑） | `src/game/battle.ts` | `initBattle`、`playerMove`、`timeoutBattle` |
| 畫面流程、存檔 | `src/store.ts` | 見第 3 節 |
| 角色長相 | `src/game/companies.ts` 的 `sprite`；畫法在 `src/lib/sprites.ts` | 見第 7 節 |
| 結果卡圖片版面 | `src/lib/result.ts` | `renderCard` |
| 數據追蹤事件 | `src/lib/analytics.ts` | `Steps` |
| 遊戲名稱、投稿連結 | `src/config.ts` | `GAME_NAME`、`SUBMIT_URL` |
| 顏色、字型、版面 | `src/index.css` | 最上面的 CSS 變數 |

---

## 3. 遊戲流程

### 3.1 畫面（`Screen`）

```
title ──開始面試──▶ companies ──選公司──▶ (載入畫面) ──▶ briefing ──進入面試──▶ battle
  ▲                    ▲                                    ▲                        │
  │                    │                                    │                        ▼
  │                    │                          重新配點 ─┤               贏了且不是最後一輪 → roundWin ─下一關─▶ briefing
  │                    │                                    │               贏了最後一輪 → ending（拿到 Offer）
  │                    │                                    └────────────── 輸了 → ending（感謝函）
  │                    └──────────────────────────────────────────────────── ending「公司列表」
  └── ending「回首頁」

第一次把所有公司都拿到 Offer → finale（結局動畫）→ ending
任何畫面都可以進 guide（玩法說明），看完回到原畫面
```

畫面切換都在 `src/store.ts`，元件在 `src/screens/`：

| Screen | 元件 | 做什麼 |
|---|---|---|
| `title` | `Title.tsx` | 首頁，對戰構圖，面試官輪流登場 |
| `companies` | `Companies.tsx` | 公司列表；選了之後先顯示載入畫面（天際線＋小技巧），2.4 秒後進配點 |
| `briefing` | `Briefing.tsx` | 面試官檔案＋配點 |
| `battle` | `Battle.tsx` | 對戰、計時 |
| `roundWin` | `RoundWin.tsx` | 過關、經驗值 |
| `ending` | `Ending.tsx` | 結果卡、分享 |
| `guide` | `Guide.tsx` | 玩法說明（文字大多直接讀 `rules.ts` 的數值，改公式後會自動更新） |
| `finale` | `Finale.tsx` | 全破結局動畫 |

### 3.2 存檔

用 Zustand 的 `persist` 存在瀏覽器 `localStorage`，key 是 `offer-dojo-v1`。存的欄位：

| 欄位 | 意思 |
|---|---|
| `level`、`exp` | 等級與經驗值 |
| `cleared` | 已拿到 Offer 的公司 id |
| `stage` | 每間公司打到第幾輪（0 起算），拿到 Offer 後歸零 |
| `allocs` | 每位面試官上次用的配點 |
| `plays` | 按「開始面試」的次數 |
| `battles` | 累計打過的面試場數（結局動畫會用） |

**注意**：如果改了存檔的資料結構，而且舊資料會讓遊戲壞掉，就把 key 改成 `offer-dojo-v2`（所有玩家的進度會重置），或在 `persist` 加上 `version` 與 `migrate`。單純新增公司、改題目不需要。

---

## 4. 數值與公式（全部在 `src/game/rules.ts`）

### 4.1 能力值

7 項：邏輯 `LOG`、專業知識 `KNO`、內容 `CON`（語言表達）；肢體語言 `BOD`、眼神交流 `EYE`、語氣 `TON`、抗壓力 `GRT`（非語言表達）。

| 常數／函式 | 目前值 | 意思 |
|---|---|---|
| `baseStats()` | 每項 1 | 起始值 |
| `STAT_CAP` | 15 | 單項上限 |
| `freePointsForLevel(L)` | 10 + 3 ×（L − 1） | 可分配點數 |
| `expToNext(L)` | 40 + 20 ×（L − 1） | 升到下一級要的經驗值 |

### 4.2 對戰公式

```
心態值上限       = 50 + 抗壓 × 5                         maxComposure()
施壓傷害         = 題目 pressure × 關卡施壓倍率 × (1 − 減傷) × 隨機(0.85~1.15)
減傷             = min(抗壓 × 4%, 60%)                   pressureReduction()
打空機率         = max(3%, 18% − 抗壓 × 1.2%)           missChance()
暴擊機率         = 5% + 語氣 × 1%（用過「真誠眼神」再 +15%）  critChance()、FOCUS_CRIT_BONUS

能力分           = Σ(能力值 × 招式權重)                   statScore()（在 battle.ts）
傷害             = 招式威力 × (1 + 能力分/5) × 倍率 × 隨機(0.85~1.0) × 暴擊 1.5
倍率             = 相剋倍率 × 偏好倍率 × 關卡規則倍率       moveMultiplier()（在 battle.ts）
偏好倍率         = 面試官看重的類別與招式類別相同時 ×1.3     PREF_MULT
```

- 回合上限 `MAX_TURNS` = 8。超過 → `lose-time`（我們再通知你）。
- 心態值歸零 → `lose-hp`。
- 計時到 → `lose-timeout`（`timeoutBattle()`）。
- 「穩住台風」回復 `HEAL_POISE` = 8。

### 4.3 招式（`MOVES`）

| id | 名稱 | 威力 | PP | 權重 | 剋 |
|---|---|---|---|---|---|
| `star` | STAR 案例 | 12 | 5 | 內容 0.6＋邏輯 0.4 | 行為題 |
| `pro` | 專業拆解 | 12 | 5 | 專業 0.6＋邏輯 0.4 | 專業題 |
| `eye` | 真誠眼神 | 10 | 6 | 眼神 0.5＋語氣 0.5 | 動機題 |
| `poise` | 穩住台風 | 9 | 6 | 肢體 0.5＋抗壓 0.5 | 壓力題 |

相剋表在 `TYPE_CHART`：剋制 ×2、不利 ×0.5、其他 ×1。改這裡，對戰畫面和玩法說明的相剋表會一起變。

### 4.4 計時（`TIER_INFO`）

| tier | 名稱 | 建議等級 | 每回合秒數 |
|---|---|---|---|
| 1 | 新手村 | Lv1 | 20 |
| 2 | 進階關 | Lv3 | 15 |
| 3 | 魔王關 | Lv6 | 10 |

實際秒數 ＝ tier 秒數 ＋ 關卡規則的 `timerDelta`（最少 5 秒），算法在 `turnSeconds()`。

### 4.5 特殊關卡規則（`QUIRKS`）

每位面試官可以掛一個 `quirk`。每個規則可以有這些效果，全部都是選填：

| 欄位 | 效果 |
|---|---|
| `moveMods` | 個別招式的倍率，例如 `{ eye: 0.5 }` |
| `verbalMod`／`nonverbalMod` | 整類招式的倍率 |
| `pressureMult` | 施壓傷害倍率 |
| `timerDelta` | 每回合秒數加減 |
| `interrupt` | 每回合被搶話的機率（疑慮值回升 7%） |

目前有：`phone` 電話、`test` 測驗、`async` 錄影、`group` 團體、`panel` 一對多、`coding` 白板程式、`cabin` 儀態初試、`english` 全英文、`boss` 最終面試。

**新增一種規則**：在 `types.ts` 的 `Quirk` 加上名字 → 在 `QUIRKS` 加一筆（`name`、`note` 和效果）。如果需要全新的效果（例如「每回合隨機換題型」），要另外在 `battle.ts` 實作。

### 4.6 經驗值

- 每一輪的 `exp` 寫在 `companies.ts`（贏的時候拿）。
- 輸了固定 10（寫在 `store.ts` 的 `finishBattle`）。

---

## 5. 關卡資料（`src/game/companies.ts`）

### 5.1 結構

```ts
Company {
  id          // 唯一、英文，會出現在存檔和數據追蹤（/play/{id}），上線後不要改
  name        // 顯示名稱（諧音梗，見 5.4）
  kind        // 一句話說明類型，例如「外商儲備幹部」
  desc        // 公司卡片上的說明
  tier        // 1 | 2 | 3，決定分區和計時
  recLevel    // 建議等級（通常跟 tier 一致：1／3／6）
  color       // 卡片左邊色條和對戰背景色
  rounds: Round[]
}

Round {
  id          // 唯一
  name        // 這一輪的名稱，會出現在流程標籤上
  exp         // 贏了拿多少經驗值
  interviewer: Interviewer
}

Interviewer {
  id          // 唯一，配點記憶用
  name, title // 名字與職稱
  sprite      // 長相，見第 7 節
  intro       // 開場白
  values      // 'verbal' | 'nonverbal' | 'balanced'：看重哪一類能力（×1.3）
  typeWeights // 出各題型的權重，例如 { behavior: 4, motivation: 1, pressure: 1, technical: 0.5 }
  hp          // 疑慮值；用 npm run tune 算
  quirk?      // 特殊規則，見 4.5
  hint        // 配點畫面的提示
  winLine, loseLine
  questions: { text, type, pressure }[]
}
```

### 5.2 新增一間公司（步驟）

1. 複製同一個 tier 裡任一間公司的整個物件，貼在同一區。
2. 改 `id`（新的、英文、不重複）、`name`、`kind`、`desc`、`tier`、`recLevel`、`color`。
3. 每一輪改 `id`、`name`、`exp`；每位面試官改 `id`、名字、`sprite`、台詞、`typeWeights`、`questions`。
4. 題目寫 6～8 題。`pressure` 的參考範圍：
   - 新手村 5～15
   - 進階關 8～15
   - 魔王關 9～19
   - 壓力題通常最高
5. `hp` 先隨便填（例如 200），跑 `npm run tune`，把輸出的建議值填回去（見第 6 節）。
6. `npm run build`、`npm run dev` 實際玩一次。

公司列表、玩法說明、流程標籤、首頁輪播都會自動帶入新公司，不用改畫面程式。

### 5.3 題型怎麼標

| type | 題型 | 例子 |
|---|---|---|
| `behavior` | 行為題 | 「分享一次……的經驗」 |
| `technical` | 專業題 | 估算、個案、測驗題、專業知識 |
| `motivation` | 動機題 | 自我介紹、為什麼想來、職涯規劃 |
| `pressure` | 壓力題 | 質疑、追問、刁難、時間壓力 |

### 5.4 命名原則（避免品牌風險）

- 名稱只「讓人聯想」，不要只差一個字就跟原品牌一模一樣，也不要沿用原品牌的完整結構。
  - ✗ 寶橋家品（官方名稱是寶僑家品）、蝦皮購物 → 瞎皮購物
  - ✓ 寶巧日用、蝦米商城、全連超市、長青航空
- 題目和台詞裡不要出現真實公司、產品、吉祥物的名字。
- 人物全部虛構。
- 公司列表最下方有免責聲明，新增內容時維持「改編自網路上的公開分享」。

### 5.5 目前的公司

| tier | id | 名稱 | 原型 | 輪數 |
|---|---|---|---|---|
| 1 | `ontime` | 準時下班科技 | 台灣中小企業 | 2 |
| 1 | `pxmart` | 全連超市 | 連鎖超市儲備幹部 | 2 |
| 1 | `tsmc` | 台雞店 | 半導體技術員 | 3 |
| 2 | `pg` | 寶巧日用 | 外商快消校園招募 | 3 |
| 2 | `google` | 股鴿 | 美商科技 SWE | 4 |
| 2 | `line` | LINK 連結 | 通訊軟體實習計畫 | 3 |
| 2 | `shopee` | 蝦米商城 | 電商暑期實習 | 3 |
| 2 | `eva` | 長青航空 | 空服員 | 3 |
| 3 | `ctbc` | 忠心金控 MA | 金控儲備幹部（規模最大的一家） | 5 |
| 3 | `loreal` | 來呀美妝 MT | 外商儲備幹部（名額最多的一家） | 5 |

`COMING_SOON`（同一個檔案最下面）控制「更多關卡準備中」的標籤。

---

## 6. 平衡

### 6.1 自動調整疑慮值

```bash
npm run tune 2> tune.log > hp.json
```

`scripts/tune.ts` 會針對每位面試官做二分搜尋，找出讓「一般玩家」在建議等級下達到目標勝率的 `hp`。「一般玩家」的定義：一半點數照提示配、一半平均配，而且每回合都出最好的招。

目標勝率（每間公司第一輪 → 最後一輪，線性遞減）：

| tier | 第一輪 | 最後一輪 |
|---|---|---|
| 1 | 97% | 80% |
| 2 | 92% | 65% |
| 3 | 85% | 45% |

這些目標寫在 `scripts/tune.ts` 的 `START`、`END`。新手村第一輪另外手動調低成大約 99%，讓第一場短一點。

### 6.2 驗證

`npm run sim` 用三種機器人各打 2000 場：
- 聰明：照提示配點、永遠出最好的招
- 一般：同 6.1
- 亂玩：隨機配點、隨機出招

健康的狀態是「亂玩」在大部分關卡低於 20%，代表看提示、想出招順序是有回報的。

### 6.3 注意

- 機器人不受計時影響，真人勝率會再低一些。
- 上線後到 Vercel Analytics 看 `/round/lose` 和 `/result/rejected` 的數字，哪一關輸太多就調低那位面試官的 `hp`。
- 改了 `rules.ts` 的公式之後，所有 `hp` 都要重新 tune。

---

## 7. 美術

### 7.1 角色（`src/lib/sprites.ts`）

角色是 32×32 的程式化像素圖，由參數組合：

```ts
sprite: {
  skin: '#FFCCAA',      // 膚色
  hair: '#1D2B53',      // 髮色
  hairStyle: 'short',   // short | side | long | bun | bald | curly | ponytail
  outfit: '#5F574F',    // 外套
  shirt: '#FFF1E8',     // 襯衫
  accessory: 'tie',     // tie | scarf | none | lanyard | headset
  glasses: true,        // 選填
  beard: true,          // 選填
}
```

顏色建議用 PICO-8 調色盤（`src/index.css` 最上面的 CSS 變數），風格比較一致。

**要換成手繪素材**：把 PNG 放進 `public/sprites/`，在 `Interviewer` 加一個 `image` 欄位，然後改 `src/components/ui.tsx` 的 `Sprite`：有 `image` 就直接用 `<img>`。

### 7.2 其他圖

| 圖 | 檔案 | 函式／資料 |
|---|---|---|
| 台北天際線、跑步上班族 | `src/lib/skyline.ts` | `drawSkyline`、`RUNNER` |
| 結局動畫的信封 | `src/lib/sprites.ts` | `ENVELOPE`（字元地圖，每個字元對應一個顏色） |
| 社群預覽圖 | `public/og.png` | 1200×630，靜態檔 |
| App 圖示 | `public/icon-*.png` | 靜態檔 |

字型是俐方體 11 號（Cubic 11，SIL OFL），在 `public/fonts/`。這套字型在 11 的倍數（11、22、33、44px）最清楚。

---

## 8. 全破結局動畫

- **觸發**：第一次讓所有公司都進到 `cleared`（`store.ts` 的 `finishBattle` 裡的 `firstAllDone`）。之後可以從首頁「重看結局」再看一次。
- **內容**：`story.ts` 的 `FINALE`。每一幕有一個 `scene`（目前有 `letter`、`celebrate`、`ladder` 三種畫面）和幾行字；`{battles}` 會換成玩家打過的面試場數。
- **改台詞**：只動 `story.ts`。
- **新增一幕**：在 `FinaleScene` 型別加名字 → 在 `Finale.tsx` 寫一個 Scene 元件並加進 `Scene()` → 在 `FINALE` 加一筆。
- **測試**：在瀏覽器 console 執行下面這段，重新整理後首頁會出現「重看結局」：

```js
const s = JSON.parse(localStorage.getItem('offer-dojo-v1'))
s.state.cleared = ['ontime','pxmart','tsmc','pg','google','line','shopee','eva','ctbc','loreal']
localStorage.setItem('offer-dojo-v1', JSON.stringify(s))
```

---

## 9. 分享與數據

### 9.1 結果卡

- `src/lib/result.ts` 的 `renderCard()` 用 canvas 畫一張 1080×1350 的 PNG。
- 結局畫面用 blob URL 顯示，所以可以長按或右鍵複製。
- 「複製結果卡」用 `navigator.clipboard.write`；不支援的瀏覽器（例如部分舊版 iOS）會提示改用長按。
- 「分享到 Threads」開 `threads.com/intent/post`，文字在 `shareLinkText()`。

### 9.2 數據追蹤（`src/lib/analytics.ts`）

Vercel Hobby 方案沒有自訂事件，所以每個關鍵動作同時送一個「虛擬頁面瀏覽」（在 Analytics 的 Pages 看）和一個 `track()` 自訂事件（升級 Pro 後在 Events 看）。

| 動作 | 虛擬頁面 |
|---|---|
| 開始遊玩 | `/play` |
| 選公司 | `/play/{公司 id}` |
| 每輪輸贏 | `/round/win`、`/round/lose` |
| 拿到 Offer／被刷掉 | `/result/offer`、`/result/rejected` |
| 複製結果卡／分享到 Threads | `/go/share/copy_image`、`/go/share/threads` |
| 打開玩法說明 | `/guide` |
| 看結局動畫 | `/finale` |

要新增事件：在 `Steps` 加一個函式，然後在要追蹤的地方呼叫。

---

## 10. 設定與部署

| 環境變數（Vercel → Settings → Environment Variables） | 用途 |
|---|---|
| `VITE_SUBMIT_URL` | 投稿面試經驗的連結；有設定才會出現投稿按鈕 |
| `VITE_SITE_URL` | 自訂網域；沒設定就用 Vercel 正式網域（社群預覽圖用） |

- **PWA**：`vite.config.ts` 的 `VitePWA`。所有檔案都會被快取，所以可以離線玩。
- **更新**：玩家下次打開時會自動抓新版（`registerType: 'autoUpdate'`），有時要重開一次才看得到。

---

## 11. 已知限制與待辦

- **核心機制**：七項能力目前可以互相替代。是否改成「內容是門檻 × 非語言是倍率」還沒定案，討論記錄在專案的設計文件。
- **團體面試**：現在只是「搶話」機率，還不是真正的雙打。
- **角色**：目前是程式畫的佔位圖，之後可以換成手繪素材（見 7.1）。
- **測試**：沒有自動化測試。改完請至少跑 `npm run build` 和 `npm run sim`，並實際玩一輪。
