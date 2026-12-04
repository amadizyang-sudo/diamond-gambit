# 《DIAMOND GAMBIT：魔球牌局》數據分析模型名單（20 個小丑牌模型）

> **唯一資料來源**：`src/data/sabermetric_models.json`（由 `src/data/models.ts` 直接匯入）  
> **自動同步指令**：覆蓋 JSON 後執行 `npm run sync-lists` 即可驗證格式並自動更新本文件（0 Token）  
> **槽位規則**：玩家最多同時裝備 **5 個數據分析模型**，結算時依頂欄由左至右順序觸發（可自由調換排序）。開局隨機贈送 1 個 `common` 模型。

---

## 給 Gemini 的修改／擴充 Prompt 範本（直接整段複製）

```text
請幫我修改或擴充《DIAMOND GAMBIT：魔球牌局》的「數據分析模型名單」（類似 Balatro 小丑牌），改完後我會直接覆蓋 src/data/sabermetric_models.json。

【輸出規範】
1. 請嚴格維持下方 JSON 欄位結構與型別：
   - id（如 "M01" ~ "M25"）
   - name（中文名稱）、enName（英文名稱）
   - category："mult"（數值連乘）| "rule"（規則改寫）| "economy"（魔球經濟）| "pitching"（牛棚防禦）
   - rarity："common"（建議 5G）| "uncommon"（建議 6~7G）| "rare"（建議 8~9G）| "legendary"（建議 10G）
   - price（數字）、desc（遊戲內顯示效果說明）
   - stacks（選填，僅跨場永久疊層模型需設為 0，如 M17）
2. 凡是修改了「現有模型的數值／觸發公式」或「新增全新模型」，請在該物件補上 "engineSpec": "精確說明觸發時機、條件與數值公式"，方便後續只貼這幾條給 Antigravity 同步更新 gameEngine.ts。
3. 請先用條列式提供「變更摘要」，再輸出完整合法的 JSON 區塊（不可有註解或尾逗號）。

【我的修改需求】
（在此填入你的需求）

【目前名單 JSON】
（直接上傳 src/data/sabermetric_models.json 或貼上下方 JSON 區塊）
```

---

## 一、完整 20 個數據分析模型總表

| ID | 模型名稱 | 英文名稱 | 分類 | 稀有度 | 價格 | 效果說明 | 引擎狀態 |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| M01 | 上壘至上主義 | OBP First | `mult` | common | 5G | 本場每獲得 1 次四壞保送，全隊進攻倍率累計 +0.35x | 已實作 |
| M02 | 飛球革命理論 | Launch Angle | `rule` | uncommon | 7G | 全隊打者 PWR +25，擊出 1B 時有 40% 自動升級為 2B（K 權重 +5） | 已實作 |
| M03 | 極致省錢總管 | Payroll Hack | `economy` | common | 5G | 庫存每保留 5G，攻守倍率額外 +0.10x（最高 +0.8x） | 已實作 |
| M04 | 低價怪才紅利 | Undervalued Gems | `economy` | uncommon | 6G | 身價 ≤ 4G 的低價球員上場時，攻守基礎威力 ×1.35 | 已實作 |
| M05 | 左右病調度 | Platoon Split | `mult` | common | 5G | 打者與投手慣用手相反（或左右開弓）時，進攻威力 +35 且 ×1.2 | 已實作 |
| M06 | 得點圈殺手 | RISP Clutch | `mult` | uncommon | 7G | 二壘或三壘有人時，進攻倍率 ×1.75；守備局壓制倍率 ×1.5 | 已實作 |
| M07 | 三振或全壘打 | Three True Outcomes | `rule` | rare | 8G | 場內出局 (OUT) 權重歸零並平分至 K 與 HR；每次 HR 額外 +3G | 已實作 |
| M08 | 小球推進美學 | Small Ball | `rule` | uncommon | 6G | 每次 BB 或 1B 自動觸發免費盜壘；連續上壘每層提供 +20 威力 | 已實作 |
| M09 | 魔球牛棚輪盤 | Bullpen Committee | `pitching` | common | 5G | 更換後援投手時，前 3 打席壓制倍率 ×1.6 並回復 1 點能量 | 已實作 |
| M10 | 高轉速速球數據 | Spin Rate Lab | `pitching` | uncommon | 6G | 守備局選擇「內角火球」時壓制力 +30，三振對手額外 +2G | 已實作 |
| M11 | 雙殺製造機 | Groundball Machine | `pitching` | common | 5G | 守備局一壘有人時雙殺率 +40%，成功雙殺回復 1 點能量 | 已實作 |
| M12 | 保送擠壘機 | Walk-a-Thon | `rule` | rare | 8G | 每次保送額外抽 1 張牌；單半局累計第 3 次保送直接強制得 1 分 | 已實作 |
| M13 | 後段打線逆襲 | Bottom Order Spark | `mult` | common | 5G | 第 7、8、9 棒打擊倍率 ×1.5，上壘後使下一棒威力 +40 | 已實作 |
| M14 | 盲砲極限連乘 | Exit Velocity Max | `mult` | rare | 9G | 本半局每累積 1 個出局數，進攻倍率額外 +0.5x（2 出局 +1.0x） | 已實作 |
| M15 | 球探暗號室 | Video Room | `rule` | rare | 8G | 球路猜拳猜中倍率升至 ×2.1，猜錯懲罰減輕為 ×0.9 | 已實作 |
| M16 | 鐵人先發 | Workhorse Ace | `pitching` | uncommon | 6G | 先發投手體力消耗減半，且體力高於 60% 時壓制力 +35 | 已實作 |
| M17 | 魔球複利引擎 | WAR Compounder | `economy` | legendary | 10G | 每場以低身價贏球永久疊加 +0.15x 攻守倍率（最高 +1.05x，跨場保留） | 已實作 |
| M18 | 再見逆轉劇本 | Walk-off Script | `mult` | legendary | 10G | 落後或平手進入最後一局時攻守倍率 ×2.5，前 2 張戰術牌回 1 能量 | 已實作 |
| M19 | 高飛推進理論 | Sac Fly Analytics | `rule` | common | 5G | 三壘有人時 SF 權重 +25；成功 SF 回復 1 能量、抽 1 牌且下棒 +30 威力 | 已實作 |
| M20 | 強迫取分魔學 | Squeeze Mastery | `rule` | uncommon | 6G | 戰術短打突襲內安權重 +20；成功推進或強迫取分 +2G 且下棒 ×1.35 | 已實作 |

---

## 二、JSON 結構（與 `src/data/sabermetric_models.json` 同步）

```json
[
  {"id":"M01","name":"上壘至上主義","enName":"OBP First","category":"mult","rarity":"common","price":5,"desc":"本場每獲得 1 次四壞保送，全隊進攻倍率累計 +0.35x"},
  {"id":"M02","name":"飛球革命理論","enName":"Launch Angle","category":"rule","rarity":"uncommon","price":7,"desc":"全隊打者 PWR +25，擊出 1B 時有 40% 自動升級為 2B（K 權重 +5）"},
  {"id":"M03","name":"極致省錢總管","enName":"Payroll Hack","category":"economy","rarity":"common","price":5,"desc":"庫存每保留 5G，攻守倍率額外 +0.10x（最高 +0.8x）"},
  {"id":"M04","name":"低價怪才紅利","enName":"Undervalued Gems","category":"economy","rarity":"uncommon","price":6,"desc":"身價 ≤ 4G 的低價球員上場時，攻守基礎威力 ×1.35"},
  {"id":"M05","name":"左右病調度","enName":"Platoon Split","category":"mult","rarity":"common","price":5,"desc":"打者與投手慣用手相反（或左右開弓）時，進攻威力 +35 且 ×1.2"},
  {"id":"M06","name":"得點圈殺手","enName":"RISP Clutch","category":"mult","rarity":"uncommon","price":7,"desc":"二壘或三壘有人時，進攻倍率 ×1.75；守備局壓制倍率 ×1.5"},
  {"id":"M07","name":"三振或全壘打","enName":"Three True Outcomes","category":"rule","rarity":"rare","price":8,"desc":"場內出局 (OUT) 權重歸零並平分至 K 與 HR；每次 HR 額外 +3G"},
  {"id":"M08","name":"小球推進美學","enName":"Small Ball","category":"rule","rarity":"uncommon","price":6,"desc":"每次 BB 或 1B 自動觸發免費盜壘；連續上壘每層提供 +20 威力"},
  {"id":"M09","name":"魔球牛棚輪盤","enName":"Bullpen Committee","category":"pitching","rarity":"common","price":5,"desc":"更換後援投手時，前 3 打席壓制倍率 ×1.6 並回復 1 點能量"},
  {"id":"M10","name":"高轉速速球數據","enName":"Spin Rate Lab","category":"pitching","rarity":"uncommon","price":6,"desc":"守備局選擇「內角火球」時壓制力 +30，三振對手額外 +2G"},
  {"id":"M11","name":"雙殺製造機","enName":"Groundball Machine","category":"pitching","rarity":"common","price":5,"desc":"守備局一壘有人時雙殺率 +40%，成功雙殺回復 1 點能量"},
  {"id":"M12","name":"保送擠壘機","enName":"Walk-a-Thon","category":"rule","rarity":"rare","price":8,"desc":"每次保送額外抽 1 張牌；單半局累計第 3 次保送直接強制得 1 分"},
  {"id":"M13","name":"後段打線逆襲","enName":"Bottom Order Spark","category":"mult","rarity":"common","price":5,"desc":"第 7、8、9 棒打擊倍率 ×1.5，上壘後使下一棒威力 +40"},
  {"id":"M14","name":"盲砲極限連乘","enName":"Exit Velocity Max","category":"mult","rarity":"rare","price":9,"desc":"本半局每累積 1 個出局數，進攻倍率額外 +0.5x（2 出局 +1.0x）"},
  {"id":"M15","name":"球探暗號室","enName":"Video Room","category":"rule","rarity":"rare","price":8,"desc":"球路猜拳猜中倍率升至 ×2.1，猜錯懲罰減輕為 ×0.9"},
  {"id":"M16","name":"鐵人先發","enName":"Workhorse Ace","category":"pitching","rarity":"uncommon","price":6,"desc":"先發投手體力消耗減半，且體力高於 60% 時壓制力 +35"},
  {"id":"M17","name":"魔球複利引擎","enName":"WAR Compounder","category":"economy","rarity":"legendary","price":10,"desc":"每場以低身價贏球永久疊加 +0.15x 攻守倍率（最高 +1.05x，跨場保留）","stacks":0},
  {"id":"M18","name":"再見逆轉劇本","enName":"Walk-off Script","category":"mult","rarity":"legendary","price":10,"desc":"落後或平手進入最後一局時攻守倍率 ×2.5，前 2 張戰術牌回 1 能量"},
  {"id":"M19","name":"高飛推進理論","enName":"Sac Fly Analytics","category":"rule","rarity":"common","price":5,"desc":"三壘有人時 SF 權重 +25；成功 SF 回復 1 能量、抽 1 牌且下棒 +30 威力"},
  {"id":"M20","name":"強迫取分魔學","enName":"Squeeze Mastery","category":"rule","rarity":"uncommon","price":6,"desc":"戰術短打突襲內安權重 +20；成功推進或強迫取分 +2G 且下棒 ×1.35"}
]
```
