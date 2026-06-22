# Shoulder Flow — 互動式肩痛臨床流程

提醒醫師問診、理學檢查、X 光與 approach 的互動式單頁工具。純靜態（HTML/CSS/JS，無建置步驟），可離線使用。

## 內容
- **問診流程**：四步驟診斷邏輯 + 問診面板，依作答即時建議鑑別、該做的 PE 模組與 X 光。
- **PE 速查**：5 大模組（ROM/肩胛 → 夾擠 → 旋轉肌 → 不穩定 → 二頭肌/關節唇），每測試含操作、陽性判讀、截圖與 YouTube 教學影片。
- **X光 view**：依用途分組（常規/關節炎、夾擠、不穩定）＋「依懷疑診斷快速選」對照表。
- **疾病卡**：夾擠、旋轉肌撕裂、五十肩、脫位。
- **五十肩 vs 夾擠** 鑑別表 / **紅旗** 清單。

資料來源：個人 Heptabase 肩部筆記（UpToDate / AAFP / Jacobson US 等）。

## 本機預覽
```bash
python3 -m http.server 8731   # 然後開 http://localhost:8731
```

## 部署到 GitHub Pages
1. 建 GitHub repo（例如 `shoulder-flow`），把本資料夾推上去。
2. Settings → Pages → Source 選 `Deploy from a branch`，branch 選 `main`（或 `master`）/ root。
3. 網址：`https://<user>.github.io/shoulder-flow/`

## 結構
```
index.html        外殼 + 導覽
css/style.css      樣式
js/data.js         全部臨床內容（純資料）
js/app.js          渲染與互動
assets/            截圖 / X 光圖
```

## 免責
教學 / 提醒用途，非診斷依據。臨床判斷以實際病人與指引為準。

## 待辦 (v2)
- 補其餘疾病卡：AC joint、internal/subcoracoid impingement、glenohumeral arthritis、biceps/LHBT、acromiohumeral interval。
- 可選：問診流程匯出摘要、列印版。
