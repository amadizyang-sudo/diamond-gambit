# DIAMOND GAMBIT：魔球牌局

一款結合 **《Balatro》數據連乘爽感**、**《殺戮尖塔》牌組構築** 與 **《魔球（Moneyball）》總管策略** 的攻守雙向棒球 Roguelike 網頁遊戲。

> **Diamond** 代表棒球場紅土鑽石，**Gambit** 象徵牌局中的奇謀與心理博弈——運用底薪偏科怪才、雙面戰術卡與進階數據模型，以精算逆襲豪門球團！

## 遊戲特色

* **25 人基礎隨機球員庫 × 20 名多元自由球員**：開局依守位編制隨機分配 `1 捕手 (C) + 4 內野手 (IF) + 3 外野手 (OF) + 1 指定打擊 (DH)` 與 3 名投手（1 先發 + 2 牛棚），支援**手動拖曳排棒次**與**一鍵快速排棒（現代數據流 / 傳統小球流，含左右打交錯與慢腳防塞車演算法）**。
* **攻守雙向 × 16 張雙面戰術卡**：同一張牌在進攻局與守備局擁有完全不同的戰術面，換局自動翻轉不卡手；明確標示能量消耗，易上手無負擔。
* **攻守分類機率儀表板（含 `SF` 高飛犧牲打與 `SAC` 戰術短打）**：
  * 頂部即時對比「球棒（進攻威力）」與「手套（壓制防線）」，以清楚的「我方優勢／劣勢」標籤與宏觀「防守出局率 vs 上壘攻擊率」呈現局勢。
  * 下方卡片式機率格即時預覽每張戰術卡或短打的變動幅度，並經由真實棒球基準線與 `tanh` 軟上限曲線校準，使單隊得分穩定落在 20 分以內的真實區間。
* **球路心理猜拳 × 20 個數據分析模型（小丑牌）**：頂欄獨立 5 格模型列支援左右調整結算順序，享受由左至右依序發光升調連乘的爽感。
* **節奏自由掌控**：開局自選 `3 / 5 / 9` 局賽制，提供 **`AUTO 關鍵暫停`**（遇危機跳出中央告知視窗）與 **`一律自動模擬`**（隨時可點擊紅色 `中斷模擬` 接手）。
* **確定性遊戲種子系統（Seed System）**：開局可輸入或隨機產生種子碼，右下角常駐顯示並支援一鍵複製，賽季結束也能直接用「同種子重玩」重現完整抽籤與對戰序列。
* **球團辦公室雙欄介面與完整賽季總結**：
  * 球團辦公室採「左側 4 頁籤（自由球員市場／數據分析模型／雙面戰術卡／球團訓練設施）× 右側常駐可拖曳陣容與投手」設計，邊看四色放大素質邊補強。
  * 單場賽後可檢視完整 **Box Score 賽事摘要**；賽季結束自動產出**遊戲總結報告**（賽場戰績紀錄、整季 MVP、所有球員累計 AVG／ERA 數據、球員與球團變更時間軸）。
* **三套即時切換視覺主題 + Web Audio 合成音效**：支援「復古魔球計分板」、「現代 Statcast 轉播」與「像素街機棒球風」一鍵切換。

## 快速開始

### 環境需求
* Node.js 18+

### 安裝與啟動開發伺服器
```bash
npm install
npm run dev
```
啟動後開啟瀏覽器前往 `http://localhost:5173/` 即可遊玩。

### 建置正式版
```bash
npm run build
npm run preview
```

### 用 Gemini 編輯名單與本機同步（0 Token 工作流）
球員與數據模型的唯一資料來源為 `src/data/*.json`，由遊戲直接匯入：
* `src/data/basic_players.json`：基礎隨機球員庫
* `src/data/free_agents.json`：自由球員市場池
* `src/data/sabermetric_models.json`：數據分析模型（小丑牌）

用 Gemini 修改完並覆蓋對應的 JSON 檔後，執行以下指令即可驗證格式、檢查是否有未實作的新技能，並自動更新 `docs/lists/*.md`：
```bash
npm run sync-lists
```

## 專案目錄結構

```text
diamond-gambit/
├── docs/
│   ├── GDD.md                      # 完整遊戲設計規格書
│   └── lists/
│       ├── basic_players.md        # 基礎球員名單（由 npm run sync-lists 自動同步）
│       ├── free_agents.md          # 自由球員名單（由 npm run sync-lists 自動同步）
│       └── sabermetric_models.md   # 數據分析模型名單（由 npm run sync-lists 自動同步）
├── scripts/
│   └── sync-lists.mjs              # JSON 防呆驗證與 docs/lists/*.md 自動同步腳本
├── src/
│   ├── audio/
│   │   └── soundEngine.ts          # Web Audio API 零素材合成音效
│   ├── components/
│   │   ├── DraftView.tsx           # 開局 25 人隨機選秀、手動拖曳與快速排棒
│   │   ├── FieldDiamond.tsx        # 動態棒球場鑽石圖與跑壘視覺
│   │   ├── MatchView.tsx           # 攻守雙向主對戰、AUTO 彈窗、中斷模擬與 Box Score
│   │   ├── ProbabilityBar.tsx      # 攻守分類機率儀表板與球棒／手套圖示
│   │   ├── RosterModal.tsx         # 球團陣容、拖曳／快速排棒與牌庫檢視
│   │   ├── RunSummaryView.tsx      # 賽季結束完整遊戲總結報告
│   │   ├── ShopView.tsx            # 球團辦公室（左側頁籤 × 右側常駐陣容）
│   │   ├── TitleScreen.tsx         # 開局主畫面（局數、主題與遊戲種子碼）
│   │   └── TopBar.tsx              # 雙層頂欄（戰績資金、5 格獨立模型列、回主畫面）
│   ├── data/
│   │   ├── basic_players.json      # 基本球員唯一資料來源（可直接編輯覆蓋）
│   │   ├── free_agents.json        # 自由球員唯一資料來源（可直接編輯覆蓋）
│   │   ├── sabermetric_models.json # 數據分析模型唯一資料來源（可直接編輯覆蓋）
│   │   ├── enemies.ts              # 例行賽 6 隊 + 季後賽 3 大 Boss + 無盡模式
│   │   ├── models.ts               # 匯入 sabermetric_models.json
│   │   ├── players.ts              # 匯入 basic_players.json 與 free_agents.json
│   │   └── tactics.ts              # 16 張攻守雙面戰術卡與起始牌庫
│   ├── engine/
│   │   └── gameEngine.ts           # 核心連乘演算、真實分數平衡曲線、壘包推進與商店生成
│   ├── types/
│   │   └── game.ts                 # TypeScript 完整型別定義
│   ├── utils/
│   │   ├── autoLineup.ts           # 現代數據流／傳統小球流自動排棒演算法
│   │   └── rng.ts                  # 純函式確定性種子亂數器
│   ├── App.tsx                     # 主狀態管理、右下角種子膠囊與自動存檔
│   ├── index.css                   # 三套 CSS 主題變數與動畫
│   └── main.tsx                    # 應用程式進入點
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 技術棧
* React 19 + TypeScript
* Vite 6
* Tailwind CSS v4
* Lucide Icons
* Web Audio API
