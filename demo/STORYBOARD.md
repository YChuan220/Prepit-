# Prep! demo 動畫：分鏡 v0.9

- 規格：1920×1080、30 fps、**47.6 秒（24 小節、1428 格）**、正常速度、英文、無旁白（字卡）、有配樂與音效
- 原則（Felix 12/16）：45–48 秒、只講三件事：**痛點 → 練習室（即時讀眼神手勢、三種形式、給分數）→ 計畫（每日任務、面試前的進步與準備清單、沿著路徑走到面試日、拿到 offer）**，最後 slogan 收尾。不用加速：音樂維持原速、畫面加速的話動畫會對不上拍子，所以用刪減
- 配樂：Mixkit 的「What About Action?」（Diego Nava，121 BPM，Mixkit 免費授權）。所有元件出現、轉場、游標點擊都對在拍點上（時間寫成 `b(拍數)`，見 `src/beat.ts`）。歌曲在和弦相同的小節第一拍剪接（`scripts/audio.mjs` 的 `SEGMENTS`）：前奏尾 → 主段（標誌落在主段第一拍）→ breakdown 的漸強 → **drop 打在白光上** → 歌曲本身的結尾
- 音效（程式合成）：轉場 whoosh、游標點擊、標誌彈出 pop、警示音、分數與錄取的鈴聲
- 不做「一頁一頁跳」：整支是一條連續的鏡頭，用圓形收合（iris）、3D 升起與翻面、放大鏡、色帶轉場、游標點擊串起來
- 字卡用美式英文（Felix 12/16）
- 瀏覽器框上方不顯示網址；所有瀏覽器框下緣離畫面底部約 100 px（Felix 12/16）
- 產品畫面都是真實網站（`capture/capture.mjs` 照流程錄）；人物、痛點與錄取那一幕是插畫
- 每一幕一個檔：`src/scenes/*.tsx`；時間軸在 `src/timeline.ts`

| 影片小節 | 時間 | 段落 | 歌曲小節 |
|---|---|---|---|
| 0–3 | 0:00–0:06 | 1. 痛點 | 5–8（前奏尾） |
| 3–15 | 0:06–0:30 | 2. 練習室＋三種形式＋分數 | 8–20（主段） |
| 15–21 | 0:30–0:42 | 3. 計畫 → offer | 24、29–34（breakdown 漸強 → drop） |
| 21–24 | 0:42–0:48 | 4. 結尾 | 53–56（歌曲結尾） |

## 1. 痛點（0:00–0:06）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:00 | 對著筆記練習的人；右邊清單一拍一項：Content ✓、Eye contact ✗、Gestures ✗ | Practicing alone, you only rehearse the words. |
| 0:02 | 小節第一拍：紅色警示膠囊「0 feedback beyond your words」連三拍閃紅框、晃動、畫面四周泛紅，配警示音；人物冒汗 | Nobody tells you how you come across. |
| 0:05 | 紫色圓形從中間收合 | — |

> 簡報的 Problem 頁最後一張卡片逐字引用這兩句字卡，影片接在它後面播。改字卡時要通知 pitch 簡報的 session 一起改。

## 2. 練習室＋三種形式＋分數（0:06–0:30）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:06 | 主段第一拍：紫底，Prep! 標誌彈出 | A practice room that tells you the truth. |
| 0:08 | 紫色往上滑走，3D 傾斜的瀏覽器升起、轉正：一對一練習室（真實錄影） | — |
| 0:09 | 畫面左移，右邊滑進「你的鏡頭」卡；低頭看稿 → 放大鏡對準 HUD「Looking down」、Hands still | Your camera reads your eye contact and gestures… |
| 0:13 | 抬頭、有手勢 →「Eyes on the interviewer」「Gesturing」，面試官反應 | …and the interviewer reacts, like a real one. |
| 0:17 | 畫面回到中間 | — |
| 0:18 | 縮小成三張 3D 卡片的輪播：1-on-1 → 多對一（三位面試官）→ 團體（其他面試者搶話），轉到哪張那張就放大 | 1-on-1: just you and the interviewer. / Panel: three interviewers, three reactions. / Group: other candidates jump in. |
| 0:25 | 團體那張翻面變成成果頁（真實畫面），框出分數 | After every session: your eyes and hands, scored. |

## 3. 計畫 → offer（0:30–0:42）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:30 | 三色色帶掀開 → 推近「Today's tasks」，游標按「I'm here」簽到 | Every day: check in and practice. |
| 0:32 | 計畫頁從下方升起：「Before and after」卡（第一次 51 → 最新 70）＋準備清單，一拍勾一項 | Days before: your progress and a prep list. |
| 0:35 | 練習首頁的路徑（由下往上，現在這步在下面）整個往後倒成地面 | Your plan, step by step, to the interview day. |
| 0:36 | 第一人稱沿著微彎的路徑往深處走：關卡變成 3D 踏墊（紫色麥克風＝今天、灰色鎖、旗子＝週末），每經過一個就被踩下、彈起、發光變成黃色打勾；一拍一個、愈走愈快，畫面慢慢變白 | （同上） |
| 0:38 | 走到「Interview day」時白到底，打在 drop 上；彩帶、手機跳出錄取通知 | Walk in ready. Walk out with the offer. |
| 0:41 | 紫色圓形展開 | — |

## 4. 結尾（0:42–0:48）

| 時間 | 畫面 | 字卡 |
|---|---|---|
| 0:42 | 紫色收成 Prep! 標誌方塊，slogan 落下；標誌、slogan、按鈕整組在畫面垂直置中 | **From preparation to Execution.** |
| 0:44 | 「Let’s prep!」按鈕彈出，游標滑上去在最後一個小節第一拍按下：按鈕壓進陰影再放大跳出，外圈波紋和一圈小彩條 | 按鈕「Let’s prep!」 |

## 為了縮短拿掉的（git 歷史可找回）

- 「You know what to say」筆記卡、朋友與時間兩個痛點
- 「A real interview room」字卡、推近面試官的臉（Read the room）
- 成果頁的「下一個要練的」
- 設定面試日期的表單、倒數天數
- 結尾的「No more guessing」核心價值字卡

## 待 Felix 決定

- 中文字幕版、直式 9:16 版
- 要不要換成真人畫中畫（目前「你的鏡頭」是插畫，眼神是模擬訊號）
- 痛點的情境是示意，不是訪談來的真實故事
- 錄取那一幕是插畫示意，不代表真實使用者成果
- 計畫那段的示範資料：使用者 Alex 前四天都有簽到（擷取腳本寫進 localStorage），面試日設成三天後
