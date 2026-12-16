# Prep! demo 動畫：分鏡 v0.5

- 規格：1920×1080、30 fps、約 72 秒（2172 格）、英文、無旁白（字卡）、有配樂與音效
- 配樂：Mixkit 的「What About Action?」（Diego Nava，121 BPM，Mixkit 免費授權）。所有元件出現、轉場、游標點擊都對在拍點上（時間寫成 `b(拍數)`，見 `src/beat.ts`）。歌曲段落：前奏 0–8 小節、主段 8–24、安靜的 breakdown 24–32、**第 32 小節爆發（drop）**，之後接到歌曲的尾奏。影片從歌曲第 4 小節開始（影片第 v 小節＝歌曲第 v+4 小節）（剪接見 `scripts/audio.mjs`）
- 音效（程式合成）：轉場 whoosh、游標點擊、標誌彈出 pop、分數與錄取的鈴聲
- 四段：**開場（一個痛點）→ 臨場練習 → 計畫建立與完成 → 結尾**（Felix 2026-12-15 定；12/16 開場濃縮成一個痛點，其他痛點改在簡報 Problem 頁講，重點放在練習與計畫）
- 不做「一頁一頁跳」：整支是一條連續的鏡頭，用推近／拉遠、橫移、3D 傾斜的畫面、圓形展開（iris）、放大鏡、翻牌、游標點擊串起來
- 瀏覽器框上方不顯示網址；所有瀏覽器框下緣離畫面底部約 100 px（Felix 12/16）
- 產品畫面都是真實網站（`capture/capture.mjs` 照流程錄：first-run、一對一、多對一、團體、成果頁、每日任務、準備清單）；人物與痛點、錄取那一幕是插畫
- 每一幕一個檔：`src/scenes/*.tsx`；時間軸在 `src/timeline.ts`

## 1. 開場（0:00–0:08，前奏後半 4 小節）：一個痛點

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:00 | 三張筆記卡飛進來、一拍一張打勾 | You know what to say. |
| 0:02 | 推近到對著筆記練習的人；右邊清單一拍一項：Content ✓、Eye contact ✗、Gestures ✗ | Practising alone, you only rehearse the words. |
| 0:04 | 小節第一拍：紅色警示膠囊「0 feedback beyond your words」，連三拍閃紅框、晃動、畫面四周泛紅，配警示音；人物冒汗 | Nobody tells you how you come across. |
| 0:07 | 紫色圓形從中間收合，主段第一拍接 Prep! 標誌 | — |

## 2. 臨場練習（0:08–0:40，主段 16 小節）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:08 | 主段第一拍：紫底，Prep! 標誌彈出 | A practice room that tells you the truth. |
| 0:10 | 3D 傾斜的瀏覽器從下方升起、轉正：一對一練習室（真實錄影），題目卡出現 | A real interview room, right in your browser. |
| 0:14 | 畫面左移，右邊滑進「你的鏡頭」卡（插畫：臉上的偵測點、視線、手的框）。低頭看稿 → 放大鏡對準 HUD「Looking down」→ 面試官皺眉；抬頭看鏡頭、有手勢 →「Eyes on the interviewer」「Gesturing」→ 面試官微笑點頭 | Your camera reads your eye contact and gestures… …and the interviewer reacts. |
| 0:21 | 推近面試官的臉，旁邊浮出題目卡上的情緒「Mood: looks interested」 | Read the room. Adjust what you say. |
| 0:26 | 畫面縮小成三張 3D 卡片的輪播（cover flow）：1-on-1／多對一（三位面試官）／團體（其他面試者搶話、字幕）；轉到多對一、團體時那張卡片放大到眼前再退回；卡片下方不放標籤（字卡已說明） | 1-on-1. Panel. Group. |
| 0:35 | 團體那張翻面變成成果頁（真實畫面）：框出分數，再捲到「Work on: Eye contact」 | Every session: your eyes and hands, scored. …and the one thing to work on next. |

## 3. 計畫建立與完成（0:40–1:01，breakdown → drop）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:40 | 斜向三色色帶掀開 → 計畫表單（真實畫面），游標選日期、按「Save my plan」 | Set your interview date. |
| 0:44 | 練習首頁往下捲，一路捲到 Interview day | Get a plan: week by week, all the way to the day. |
| 0:48 | 倒數膠囊從 28 跳到 3 天 → 推近「Today's tasks」，游標按「I'm here」簽到，本週火焰點亮 | Every day: check in, one session, a one-minute drill. |
| 0:52 | 計畫頁的準備清單，音樂漸強時游標一拍勾一項 | Days before: a prep list. Nothing left to chance. |
| 0:55 | 白光正好打在 drop 上；彩帶從畫面中心四散（不擋上方字卡），手機的錄取通知撐出手機外、後面有旋轉光芒 → 插畫：舉手歡呼、手機跳出錄取通知（Marketing Associate）、彩帶，紫色圓形展開 | Walk in ready. Walk out with the offer. |

## 4. 結尾（1:01–1:12，歌曲尾奏）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 1:01 | 紫底核心價值，紫色再收成 Prep! 標誌方塊 | No more guessing. Know exactly what to fix — before it matters. |
| 1:06 | 標誌、slogan（落在小節第一拍）；「Let’s prep!」按鈕彈出，游標滑上去在小節第一拍按下：按鈕壓進陰影再放大跳出，外圈波紋和一圈小彩條 | **From preparation to Execution.** 按鈕「Let’s prep!」 |

## 待 Felix 決定

- 中文字幕版、直式 9:16 版
- 要不要換成真人畫中畫（目前「你的鏡頭」是插畫，眼神是模擬訊號）
- 痛點的情境是示意，不是訪談來的真實故事
- 錄取那一幕是插畫示意，不代表真實使用者成果
- 計畫那段的示範資料：使用者 Alex 前四天都有簽到（擷取腳本寫進 localStorage），面試日設成三天後，讓倒數與準備清單出現
