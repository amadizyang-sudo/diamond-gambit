# SABER DECK：魔球牌局

一款結合 **《Balatro》數據連乘爽感**、**《殺戮尖塔》牌組構築** 與 **《魔球（Moneyball）》總管策略** 的攻守雙向棒球 Roguelike 網頁遊戲。

## 遊戲特色

* **25 人基礎隨機球員庫 × 20 名多元進階自由球員**：開局隨機分配 `1 捕手 (C) + 4 內野手 (IF) + 3 外野手 (OF) + 1 指定打擊 (DH)` 與 3 名投手（1 先發 + 2 牛棚），支援**手動拖曳排棒次**與開局免費重骰。
* **攻守雙向 × 16 張雙面戰術卡**：同一張牌在進攻局與守備局擁有完全不同的戰術面，換局自動翻轉不卡手。
* **即時透明機率條（含 `SF` 高飛犧牲打與 `SAC` 戰術短打）**：滑鼠移上戰術卡或短打按鈕即可即時預覽勝率變化，搭配**球路心理猜拳**與 **20 個數據分析模型（小丑牌）** 依序連乘爆發。
* **節奏自由掌控**：開局自選 `3 / 5 / 9` 局賽制，支援 **`AUTO` 自動快轉**，遇關鍵時刻（得點圈有人、中心打線、投手疲勞、決勝局）自動跳出中央告知視窗交回指揮權。
* **完整賽後賽事摘要（Box Score）與輕量 Roguelike 商店**：完賽可查看團隊攻守數據、單場 MVP、9 人打擊成績表與投手登板紀錄；賽後商店提供 `3 打者 + 1 投手`、數據模型、戰術卡與特訓刪牌。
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

## 專案目錄結構

```text
saber-deck/
├── docs/
│   └── GDD.md                  # 完整遊戲設計規格書
├── src/
│   ├── audio/
│   │   └── soundEngine.ts      # Web Audio API 零素材合成音效
│   ├── components/
│   │   ├── DraftView.tsx       # 開局 25 人隨機選秀與手動拖曳排棒次
│   │   ├── FieldDiamond.tsx    # 動態棒球場鑽石圖與跑壘視覺
│   │   ├── MatchView.tsx       # 攻守雙向主對戰、AUTO 彈窗與 Box Score 摘要
│   │   ├── ProbabilityBar.tsx  # 即時透明機率條（含 SF / SAC 與預覽變動）
│   │   ├── RosterModal.tsx     # 球團陣容、拖曳棒次與牌庫檢視
│   │   ├── ShopView.tsx        # 賽後商店（3 打者 + 1 投手、模型、特訓）
│   │   ├── TitleScreen.tsx     # 開局主畫面（局數與主題選擇）
│   │   └── TopBar.tsx          # 頂欄（賽季進度、5 模型槽位排序、主題切換）
│   ├── data/
│   │   ├── enemies.ts          # 例行賽 6 隊 + 季後賽 3 大 Boss + 無盡模式
│   │   ├── models.ts           # 20 個數據分析模型（小丑牌）
│   │   ├── players.ts          # 25 人基礎庫 + 20 名多元自由球員池
│   │   └── tactics.ts          # 16 張攻守雙面戰術卡與起始牌庫
│   ├── engine/
│   │   └── gameEngine.ts       # 核心連乘演算、機率轉換、壘包推進與商店生成
│   ├── types/
│   │   └── game.ts             # TypeScript 完整型別定義
│   ├── App.tsx                 # 主狀態管理與 localStorage 自動存檔
│   ├── index.css               # 三套 CSS 主題變數與動畫
│   └── main.tsx                # 應用程式進入點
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
