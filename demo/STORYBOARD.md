# Prep! demo 動畫：分鏡 v0.6

- 規格：1920×1080、30 fps、**39.7 秒（20 小節、1190 格）**、正常速度、英文、無旁白（字卡）、有配樂與音效
- 原則（Felix 12/16）：最多 40 秒、只講三件事：**痛點 → 練習室（即時讀眼神手勢、給分數）→ 計畫（設日期、每日任務、拿到 offer）**，最後 slogan 收尾。不用加速：音樂維持原速、畫面加速的話動畫會對不上拍子，所以用刪減
- 配樂：Mixkit 的「What About Action?」（Diego Nava，121 BPM，Mixkit 免費授權）。所有元件出現、轉場、游標點擊都對在拍點上（時間寫成 `b(拍數)`，見 `src/beat.ts`）。歌曲在和弦相同的小節第一拍剪接（`scripts/audio.mjs` 的 `SEGMENTS`）：前奏尾 → 主段（標誌落在主段第一拍）→ breakdown 的漸強 → **drop 打在白光上** → 歌曲本身的結尾
- 音效（程式合成）：轉場 whoosh、游標點擊、標誌彈出 pop、警示音、分數與錄取的鈴聲
- 不做「一頁一頁跳」：整支是一條連續的鏡頭，用圓形收合（iris）、3D 升起與翻面、放大鏡、色帶轉場、游標點擊串起來
- 瀏覽器框上方不顯示網址；所有瀏覽器框下緣離畫面底部約 100 px（Felix 12/16）
- 產品畫面都是真實網站（`capture/capture.mjs` 照流程錄）；人物、痛點與錄取那一幕是插畫
- 每一幕一個檔：`src/scenes/*.tsx`；時間軸在 `src/timeline.ts`

| 影片小節 | 時間 | 段落 | 歌曲小節 |
|---|---|---|---|
| 0–3 | 0:00–0:06 | 1. 痛點 | 5–8（前奏尾） |
| 3–11 | 0:06–0:22 | 2. 練習室＋分數 | 8–16（主段） |
| 11–17 | 0:22–0:34 | 3. 計畫 → offer | 24、29–34（breakdown 漸強 → drop） |
| 17–20 | 0:34–0:40 | 4. 結尾 | 53–56（歌曲結尾） |

## 1. 痛點（0:00–0:06）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:00 | 對著筆記練習的人；右邊清單一拍一項：Content ✓、Eye contact ✗、Gestures ✗ | Practising alone, you only rehearse the words. |
| 0:02 | 小節第一拍：紅色警示膠囊「0 feedback beyond your words」連三拍閃紅框、晃動、畫面四周泛紅，配警示音；人物冒汗 | Nobody tells you how you come across. |
| 0:05 | 紫色圓形從中間收合 | — |

> 簡報的 Problem 頁最後一張卡片逐字引用這兩句字卡，影片接在它後面播。改字卡時要通知 pitch 簡報的 session 一起改。

## 2. 練習室＋分數（0:06–0:22）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:06 | 主段第一拍：紫底，Prep! 標誌彈出 | A practice room that tells you the truth. |
| 0:08 | 紫色往上滑走，3D 傾斜的瀏覽器升起、轉正：一對一練習室（真實錄影） | — |
| 0:09 | 畫面左移，右邊滑進「你的鏡頭」卡；低頭看稿 → 放大鏡對準 HUD「Looking down」、Hands still | Your camera reads your eye contact and gestures… |
| 0:13 | 抬頭、有手勢 →「Eyes on the interviewer」「Gesturing」，面試官反應 | …and the interviewer reacts, like a real one. |
| 0:18 | 畫面回到中間翻面，變成成果頁（真實畫面），框出分數 | After every session: your eyes and hands, scored. |

## 3. 計畫 → offer（0:22–0:34）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:22 | 三色色帶掀開 → 計畫表單（真實畫面），游標選日期、按「Save my plan」 | Set your interview date. |
| 0:25 | 練習首頁一路捲到 Interview day | Get a plan, all the way to the day. |
| 0:27 | 推近「Today's tasks」，游標按「I'm here」簽到 | Every day: check in and practise. |
| 0:30 | 白光打在 drop 上；彩帶從中心四散，手機跳出錄取通知（Marketing Associate），後面有旋轉光芒 | Walk in ready. Walk out with the offer. |
| 0:33 | 紫色圓形展開 | — |

## 4. 結尾（0:34–0:40）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:34 | 紫色收成 Prep! 標誌方塊，slogan 落下 | **From preparation to Execution.** |
| 0:36 | 「Let’s prep!」按鈕彈出，游標滑上去在最後一個小節第一拍按下：按鈕壓進陰影再放大跳出，外圈波紋和一圈小彩條 | 按鈕「Let’s prep!」 |

## 為了 40 秒拿掉的（git 歷史可找回）

- 「You know what to say」筆記卡、朋友與時間兩個痛點
- 「A real interview room」字卡、推近面試官的臉（Read the room）
- 1-on-1／多對一／團體 三種形式的輪播、成果頁的「下一個要練的」
- 倒數天數、準備清單
- 結尾的「No more guessing」核心價值字卡

## 待 Felix 決定

- 中文字幕版、直式 9:16 版
- 要不要換成真人畫中畫（目前「你的鏡頭」是插畫，眼神是模擬訊號）
- 痛點的情境是示意，不是訪談來的真實故事
- 錄取那一幕是插畫示意，不代表真實使用者成果
- 計畫那段的示範資料：使用者 Alex 前四天都有簽到（擷取腳本寫進 localStorage），面試日設成三天後
