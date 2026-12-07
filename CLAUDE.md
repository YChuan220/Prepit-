# CLAUDE.md — Prep!

開始任何工作前，先讀：

1. `docs/HANDOFF.md`：產品背景、研究結論、功能規格、工作守則
2. `docs/DECISIONS.md`：已定的決策、目前版本狀態、待確認、下一步（有新決策或進度就更新這份）
3. `README.md`：執行方式與檔案結構
4. `docs/README.md`：研究與規格索引（做介面前，依需要查 `docs/specs/` 與 `docs/research/`）

兩者與程式碼衝突時以程式碼為準，並回報差異。

- 不直接改 `main`；新工作開新 branch
- 介面英文為主、可切中文（`public/js/i18n.js` 每個字串都要有 `en` 與 `zh`）
- 影像與聲音只在使用者裝置上運算，不上傳
- 改完要實際跑過流程（`npm run dev`，`http://localhost:5173`），不能只靠語法檢查
