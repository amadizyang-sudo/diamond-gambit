# 《DIAMOND GAMBIT：魔球牌局》自由球員名單（21 人進階自由球員池）

> **唯一資料來源**：`src/data/free_agents.json`（由 `src/data/players.ts` 直接匯入）  
> **自動同步指令**：覆蓋 JSON 後執行 `npm run sync-lists` 即可驗證格式並自動更新本文件（0 Token）  
> **商店出現規則**：每次進入「球團辦公室 → 自由球員市場」出現 **3 名打者（涵蓋不同守位）+ 1 名投手**。買入 `C / IF / OF` 可替換同守備位置或 `DH`；`UT` 可替換 `IF / OF / DH`；`DH` 僅可替換 `DH` 格位。

---

## 給 Gemini 的修改／擴充 Prompt 範本（直接整段複製）

```text
請幫我修改或擴充《DIAMOND GAMBIT：魔球牌局》的「自由球員名單」，改完後我會直接覆蓋 src/data/free_agents.json。

【輸出規範】
1. 請嚴格維持下方 JSON 欄位結構與型別：
   - 打者 (ADVANCED_BATTERS)：id, name, nickname, position("C"|"IF"|"OF"|"UT"|"DH"), bats("L"|"R"|"S"), tag, cost(建議 5~10，底薪撿漏型可 2~4), con, eye, pwr, spd(建議 35~99), passiveId, passiveDesc, isAdvanced(固定 true)
   - 投手 (ADVANCED_PITCHERS)：id, name, role("SP"|"RP"|"CP"), throws("L"|"R"), tag, cost(建議 6~10), stf, ctl, sta, fastballRate(0~100), passiveId, passiveDesc, isAdvanced(固定 true)
2. 守位放置規則：C / IF / OF 可放同守位或 DH；UT（工具人）可放 IF / OF / DH；DH（指定打擊）僅可放 DH。
3. 自由球員需具備鮮明的流派核心定位與高辨識度被動天賦。
4. 被動技能處理方式：
   - 若沿用現有引擎效果，請使用下方「引擎已實作 passiveId」清單中的 ID（覆蓋 JSON 後免改程式碼即可生效）。
   - 若設計全新被動，請取新的英文 snake_case 作為 passiveId，並在該物件補上 "engineSpec": "觸發時機與精確數值公式"。
5. 請先用條列式提供「變更摘要」，再輸出完整合法的 JSON 區塊（不可有註解或尾逗號）。

【我的修改需求】
（在此填入你的需求）

【目前名單 JSON】
（直接上傳 src/data/free_agents.json 或貼上下方 JSON 區塊）
```

---

## 一、自由球員打者名單（15 人：3 捕手 / 5 內野手 / 5 外野手 / 1 工具人 / 1 指定打擊）

| ID | 姓名 | 外號 | 守位 | 慣用手 | 標籤 | 身價 | CON | EYE | PWR | SPD | passiveId | 專屬進階被動天賦 |
| :---: | :--- | :--- | :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| A01 | 鷹眼老教頭 | 透視捕手 | C | R | 選球保送 | 6 | 70 | 90 | 50 | 45 | `always_reveal_pitch` | 打席開始前直接免費揭露敵方 100% 確定球路 |
| A02 | 滿壘清道夫 | 強打捕手 | C | L | 盲砲重擊 | 7 | 58 | 50 | 90 | 35 | `bases_loaded_god` | 滿壘上場時進攻倍率 ×2.2，且 K 機率歸零 |
| A03 | 暗號總司令 | 戰術大腦 | C | R | 戰術輔助 | 5 | 68 | 72 | 48 | 65 | `team_extra_draw` | 團隊被動：每半局抽牌數從 4 張提升為 5 張 |
| A04 | 無死角魔術師 | 兩打宗師 | IF | S | 左右開弓 | 7 | 84 | 78 | 68 | 72 | `always_platoon` | 永遠視為慣用手克制投手，自動獲得 ×1.2 倍率 |
| A05 | 神獸「大谷型二刀流」 | 二刀流傳說 | DH | L | 二刀流奇才 | 10 | 86 | 80 | 96 | 85 | `two_way_legend` | 雙棲天賦：守備局全隊壓制力永久 +25 且投手體力消耗 -10% |
| A06 | 魔球短打忍者 | 強迫取分王 | IF | L | 觸擊強迫 | 6 | 86 | 70 | 35 | 95 | `ninja_bunt` | 戰術短打突襲內安 +30%；強迫取分時額外多送回二壘跑者 |
| A07 | 上壘機器人 | OBP 核彈 | IF | L | 選球保送 | 7 | 68 | 96 | 45 | 62 | `walk_boost_energy` | 每次保送使下一棒獲得 ×1.45 倍率並回復 1 點能量 |
| A08 | 百轟重砲手 | 核爆四棒 | IF | R | 盲砲重擊 | 8 | 48 | 55 | 98 | 35 | `hr_team_buff` | 擊出全壘打時，全隊本場剩餘打席威力永久 +15 |
| A09 | 被釋出的老球皮 | 2G 魔球神偷 | IF | R | 底薪撿漏 | 2 | 66 | 76 | 42 | 55 | `bargain_lefty_killer` | 身價僅 2G（完美吃滿低價模型），面對左投倍率 ×1.6 |
| A10 | 左右重砲手 | 戰術連段砲 | OF | S | 左右開弓 | 8 | 66 | 64 | 88 | 58 | `cards_played_mult` | 本打席每打出 1 張戰術牌，進攻倍率額外 +0.25x |
| A11 | 草根二刀流菜鳥 | 三振蓄能 | OF | R | 二刀流奇才 | 5 | 64 | 60 | 74 | 70 | `k_powers_batter` | 每次我方守備 K，本場自身威力永久 +20（3 局制下改為 +30） |
| A12 | 清壘高飛之王 | 免死高飛球 | OF | R | 高飛犧牲 | 6 | 80 | 62 | 76 | 62 | `sac_fly_no_out` | 三壘有人時 SF 權重 +45；擊出 SF 時不計出局數！ |
| A13 | 安打製造機 | 機槍連打 | OF | L | 機槍快腿 | 7 | 95 | 68 | 48 | 90 | `hit_draw_steal` | 每次擊出安打自動抽 1 張戰術牌並免費嘗試盜壘 |
| A14 | 盜壘之王 | 紅色閃電 | OF | R | 機槍快腿 | 6 | 76 | 72 | 36 | 98 | `auto_steal_king` | 只要上壘，下個打席開始前有 85% 機率自動盜向下一壘 |
| A15 | 超級工具人「瑞士刀」 | 九宮格救火隊 | UT | S | 全能工具人 | 7 | 80 | 74 | 72 | 78 | `super_utility_swiss` | 萬能切換：站 IF 守備全隊壓制 +20 且雙殺率 +15%；站 OF 進攻倍率 ×1.35；站 DH 上場回 1 能量並抽 1 牌 |

---

## 二、自由球員投手名單（6 人：3 先發 / 2 中繼 / 1 守護神）

| ID | 姓名 | 定位 | 投球手 | 標籤 | 身價 | STF | CTL | STA | 速球傾向% | passiveId | 專屬進階被動天賦 |
| :---: | :--- | :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| AP01 | 三振機器王牌 | SP | R | 頂級王牌 | 9 | 94 | 80 | 110 | 65 | `k_heal_gold` | 每三振 1 名對手，立即回復 10% 體力並獲得 1G |
| AP02 | 蝴蝶球魔術師 | SP | R | 魔球怪投 | 7 | 72 | 76 | 120 | 15 | `knuckleball_shield` | 體力消耗減半；敵方所有全壘打與二壘安打權重強制減半 |
| AP03 | 內野雙殺製造王 | SP | L | 伸卡滾地 | 7 | 74 | 90 | 105 | 45 | `dp_king` | 一壘有人時，所有場內出局有 75% 直接變成雙殺打 |
| AP04 | 零分拆彈員 | RP | R | 拆彈專家 | 6 | 84 | 82 | 55 | 50 | `risp_reliever` | 得點圈有人登板時，壓制倍率 ×1.7 並額外抽 1 張牌 |
| AP05 | 長中繼救火隊 | RP | L | 跨局鐵人 | 6 | 78 | 78 | 85 | 45 | `long_reliever` | 體力充沛可長投多局，且每次登板首打席保送率歸零 |
| AP06 | 砂時計終結者 | CP | R | 傳奇守護神 | 9 | 98 | 88 | 50 | 70 | `sandman_closer` | 最後一局登板壓制倍率 ×1.8，每抓下 1 出局再 +0.3x |

---

## 三、引擎已實作的 `passiveId`（自動掃描 `gameEngine.ts`）

`always_platoon`、`always_reveal_pitch`、`auto_steal_king`、`balanced_boost`、`bargain_lefty_killer`、`bases_loaded_god`、`bunt_hit_boost`、`bunt_master`、`cards_played_mult`、`cp_breaking_ace`、`cp_final_inning`、`cp_lefty_specialist`、`dh_or_pinch_power`、`dp_king`、`drain_enemy_sta`、`empty_eye`、`gambler_guess`、`hit_draw_steal`、`hr_team_buff`、`k_heal_gold`、`k_powers_batter`、`knuckleball_shield`、`leadoff_energy`、`long_reliever`、`ninja_bunt`、`onbase_boost_next`、`pitcher_vs_left`、`pitcher_vs_right`、`revenge_k`、`risp_reliever`、`rp_runners_boost`、`runners_power`、`sac_fly_no_out`、`sac_fly_specialist`、`sandman_closer`、`sf_or_2b_gold`、`sp_fastball_king`、`sp_groundball`、`super_utility_swiss`、`team_def_aura`、`team_extra_draw`、`team_match_gold`、`team_stamina_save`、`two_out_bomb`、`two_way_legend`、`utility_bench_spark`、`utility_slot_adapt`、`vs_lefty`、`vs_righty`、`walk_boost_energy`、`walk_gold`

---

## 四、JSON 結構（與 `src/data/free_agents.json` 同步）

```json
{
  "ADVANCED_BATTERS": [
    {"id":"A01","name":"鷹眼老教頭","nickname":"透視捕手","position":"C","bats":"R","tag":"選球保送","cost":6,"con":70,"eye":90,"pwr":50,"spd":45,"passiveId":"always_reveal_pitch","passiveDesc":"打席開始前直接免費揭露敵方 100% 確定球路","isAdvanced":true},
    {"id":"A02","name":"滿壘清道夫","nickname":"強打捕手","position":"C","bats":"L","tag":"盲砲重擊","cost":7,"con":58,"eye":50,"pwr":90,"spd":35,"passiveId":"bases_loaded_god","passiveDesc":"滿壘上場時進攻倍率 ×2.2，且 K 機率歸零","isAdvanced":true},
    {"id":"A03","name":"暗號總司令","nickname":"戰術大腦","position":"C","bats":"R","tag":"戰術輔助","cost":5,"con":68,"eye":72,"pwr":48,"spd":65,"passiveId":"team_extra_draw","passiveDesc":"團隊被動：每半局抽牌數從 4 張提升為 5 張","isAdvanced":true},
    {"id":"A04","name":"無死角魔術師","nickname":"兩打宗師","position":"IF","bats":"S","tag":"左右開弓","cost":7,"con":84,"eye":78,"pwr":68,"spd":72,"passiveId":"always_platoon","passiveDesc":"永遠視為慣用手克制投手，自動獲得 ×1.2 倍率","isAdvanced":true},
    {"id":"A05","name":"神獸「大谷型二刀流」","nickname":"二刀流傳說","position":"DH","bats":"L","tag":"二刀流奇才","cost":10,"con":86,"eye":80,"pwr":96,"spd":85,"passiveId":"two_way_legend","passiveDesc":"雙棲天賦：守備局全隊壓制力永久 +25 且投手體力消耗 -10%","isAdvanced":true},
    {"id":"A06","name":"魔球短打忍者","nickname":"強迫取分王","position":"IF","bats":"L","tag":"觸擊強迫","cost":6,"con":86,"eye":70,"pwr":35,"spd":95,"passiveId":"ninja_bunt","passiveDesc":"戰術短打突襲內安 +30%；強迫取分時額外多送回二壘跑者","isAdvanced":true},
    {"id":"A07","name":"上壘機器人","nickname":"OBP 核彈","position":"IF","bats":"L","tag":"選球保送","cost":7,"con":68,"eye":96,"pwr":45,"spd":62,"passiveId":"walk_boost_energy","passiveDesc":"每次保送使下一棒獲得 ×1.45 倍率並回復 1 點能量","isAdvanced":true},
    {"id":"A08","name":"百轟重砲手","nickname":"核爆四棒","position":"IF","bats":"R","tag":"盲砲重擊","cost":8,"con":48,"eye":55,"pwr":98,"spd":35,"passiveId":"hr_team_buff","passiveDesc":"擊出全壘打時，全隊本場剩餘打席威力永久 +15","isAdvanced":true},
    {"id":"A09","name":"被釋出的老球皮","nickname":"2G 魔球神偷","position":"IF","bats":"R","tag":"底薪撿漏","cost":2,"con":66,"eye":76,"pwr":42,"spd":55,"passiveId":"bargain_lefty_killer","passiveDesc":"身價僅 2G（完美吃滿低價模型），面對左投倍率 ×1.6","isAdvanced":true},
    {"id":"A10","name":"左右重砲手","nickname":"戰術連段砲","position":"OF","bats":"S","tag":"左右開弓","cost":8,"con":66,"eye":64,"pwr":88,"spd":58,"passiveId":"cards_played_mult","passiveDesc":"本打席每打出 1 張戰術牌，進攻倍率額外 +0.25x","isAdvanced":true},
    {"id":"A11","name":"草根二刀流菜鳥","nickname":"三振蓄能","position":"OF","bats":"R","tag":"二刀流奇才","cost":5,"con":64,"eye":60,"pwr":74,"spd":70,"passiveId":"k_powers_batter","passiveDesc":"每次我方守備 K，本場自身威力永久 +20（3 局制下改為 +30）","isAdvanced":true},
    {"id":"A12","name":"清壘高飛之王","nickname":"免死高飛球","position":"OF","bats":"R","tag":"高飛犧牲","cost":6,"con":80,"eye":62,"pwr":76,"spd":62,"passiveId":"sac_fly_no_out","passiveDesc":"三壘有人時 SF 權重 +45；擊出 SF 時不計出局數！","isAdvanced":true},
    {"id":"A13","name":"安打製造機","nickname":"機槍連打","position":"OF","bats":"L","tag":"機槍快腿","cost":7,"con":95,"eye":68,"pwr":48,"spd":90,"passiveId":"hit_draw_steal","passiveDesc":"每次擊出安打自動抽 1 張戰術牌並免費嘗試盜壘","isAdvanced":true},
    {"id":"A14","name":"盜壘之王","nickname":"紅色閃電","position":"OF","bats":"R","tag":"機槍快腿","cost":6,"con":76,"eye":72,"pwr":36,"spd":98,"passiveId":"auto_steal_king","passiveDesc":"只要上壘，下個打席開始前有 85% 機率自動盜向下一壘","isAdvanced":true},
    {"id":"A15","name":"超級工具人「瑞士刀」","nickname":"九宮格救火隊","position":"UT","bats":"S","tag":"全能工具人","cost":7,"con":80,"eye":74,"pwr":72,"spd":78,"passiveId":"super_utility_swiss","passiveDesc":"萬能切換：站 IF 守備全隊壓制 +20 且雙殺率 +15%；站 OF 進攻倍率 ×1.35；站 DH 上場回 1 能量並抽 1 牌","isAdvanced":true}
  ],
  "ADVANCED_PITCHERS": [
    {"id":"AP01","name":"三振機器王牌","role":"SP","throws":"R","tag":"頂級王牌","cost":9,"stf":94,"ctl":80,"sta":110,"fastballRate":65,"passiveId":"k_heal_gold","passiveDesc":"每三振 1 名對手，立即回復 10% 體力並獲得 1G","isAdvanced":true},
    {"id":"AP02","name":"蝴蝶球魔術師","role":"SP","throws":"R","tag":"魔球怪投","cost":7,"stf":72,"ctl":76,"sta":120,"fastballRate":15,"passiveId":"knuckleball_shield","passiveDesc":"體力消耗減半；敵方所有全壘打與二壘安打權重強制減半","isAdvanced":true},
    {"id":"AP03","name":"內野雙殺製造王","role":"SP","throws":"L","tag":"伸卡滾地","cost":7,"stf":74,"ctl":90,"sta":105,"fastballRate":45,"passiveId":"dp_king","passiveDesc":"一壘有人時，所有場內出局有 75% 直接變成雙殺打","isAdvanced":true},
    {"id":"AP04","name":"零分拆彈員","role":"RP","throws":"R","tag":"拆彈專家","cost":6,"stf":84,"ctl":82,"sta":55,"fastballRate":50,"passiveId":"risp_reliever","passiveDesc":"得點圈有人登板時，壓制倍率 ×1.7 並額外抽 1 張牌","isAdvanced":true},
    {"id":"AP05","name":"長中繼救火隊","role":"RP","throws":"L","tag":"跨局鐵人","cost":6,"stf":78,"ctl":78,"sta":85,"fastballRate":45,"passiveId":"long_reliever","passiveDesc":"體力充沛可長投多局，且每次登板首打席保送率歸零","isAdvanced":true},
    {"id":"AP06","name":"砂時計終結者","role":"CP","throws":"R","tag":"傳奇守護神","cost":9,"stf":98,"ctl":88,"sta":50,"fastballRate":70,"passiveId":"sandman_closer","passiveDesc":"最後一局登板壓制倍率 ×1.8，每抓下 1 出局再 +0.3x","isAdvanced":true}
  ]
}
```
