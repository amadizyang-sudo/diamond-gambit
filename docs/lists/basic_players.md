# 《DIAMOND GAMBIT：魔球牌局》基本球員名單（28 人基礎隨機庫）

> **唯一資料來源**：`src/data/basic_players.json`（由 `src/data/players.ts` 直接匯入）  
> **自動同步指令**：覆蓋 JSON 後執行 `npm run sync-lists` 即可驗證格式並自動更新本文件（0 Token）  
> **開局抽籤規則**：從本名單隨機分配 `1 捕手(C) + 4 內野手(IF) + 3 外野手(OF) + 1 指定打擊(DH)` 共 9 打者，與 `1 先發(SP) + 2 牛棚(RP/CP)` 共 3 投手。  
> **防卡死保底**：開局陣容必定至少包含 `EYE >= 72`、`PWR >= 72`、`SPD >= 75` 各 1 名打者。

---

## 給 Gemini 的修改／擴充 Prompt 範本（直接整段複製）

```text
請幫我修改或擴充《DIAMOND GAMBIT：魔球牌局》的「基本球員名單」，改完後我會直接覆蓋 src/data/basic_players.json。

【輸出規範】
1. 請嚴格維持下方 JSON 欄位結構與型別：
   - 打者 (BASIC_BATTERS)：id, name, nickname, position("C"|"IF"|"OF"|"UT"|"DH"), bats("L"|"R"|"S"), tag, cost(建議 2~4), con, eye, pwr, spd(建議 20~95), passiveId, passiveDesc
   - 投手 (BASIC_PITCHERS)：id, name, role("SP"|"RP"|"CP"), throws("L"|"R"), tag, cost(建議 3~4), stf, ctl, sta, fastballRate(0~100), passiveId, passiveDesc
2. 守位放置規則：C / IF / OF 可放同守位或 DH；UT（工具人）可放 IF / OF / DH；DH（指定打擊）僅可放 DH。
3. 基礎球員強調「低薪偏科特色」而非全能，守位最低門檻：捕手(C) >= 2、可守內野(IF+UT) >= 5、可守外野(OF+UT) >= 4、先發(SP) >= 2、牛棚(RP/CP) >= 2。
4. 被動技能處理方式：
   - 若沿用現有引擎效果，請使用下方「引擎已實作 passiveId」清單中的 ID（覆蓋 JSON 後免改程式碼即可生效）。
   - 若設計全新被動，請取新的英文 snake_case 作為 passiveId，並在該物件補上 "engineSpec": "觸發時機與精確數值公式"。
5. 請先用條列式提供「變更摘要」，再輸出完整合法的 JSON 區塊（不可有註解或尾逗號）。

【我的修改需求】
（在此填入你的需求）

【目前名單 JSON】
（直接上傳 src/data/basic_players.json 或貼上下方 JSON 區塊）
```

---

## 一、基本打者名單（20 人：3 捕手 / 8 內野手 / 6 外野手 / 2 工具人 / 1 指定打擊）

| ID | 姓名 | 外號 | 守位 | 慣用手 | 標籤 | 身價 | CON | EYE | PWR | SPD | passiveId | 被動天賦說明 |
| :---: | :--- | :--- | :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| B03 | 慢半拍等球叔 | 選球捕手 | C | R | 選球型 | 3 | 48 | 82 | 40 | 38 | `empty_eye` | 壘上無人時 EYE +15；自身獲得保送時，本半局敵方投手控球 CTL -10 |
| B16 | 鐵壁捕手老陳 | 配球老將 | C | R | 守備配球 | 3 | 48 | 60 | 46 | 28 | `team_stamina_save` | 團隊被動：我方投手每打席體力消耗減少 12% |
| B18 | 熱血纏鬥手 | 耗球專家 | C | L | 消耗戰型 | 3 | 66 | 66 | 44 | 56 | `drain_enemy_sta` | 本打席使敵方投手額外多扣 8% 體力 |
| B01 | 史考特「保送伯」 | 上壘狂人 | IF | L | 選球型 | 3 | 45 | 88 | 30 | 55 | `leadoff_energy` | 首打席上壘時，本局額外 +1 指揮能量 |
| B02 | 選球眼鏡仔 | 省錢選球 | IF | L | 選球型 | 2 | 42 | 78 | 32 | 48 | `walk_gold` | 每次獲得保送，獲得 1G 額外資金 |
| B06 | 點球小精靈 | 左右觸擊 | IF | S | 觸擊專家 | 3 | 70 | 58 | 22 | 80 | `bunt_master` | 戰術短打絕不雙殺，成功推進時抽 1 張戰術牌 |
| B07 | 傑克「二壘安打王」 | 清壘巧打 | IF | L | 巧打中程 | 4 | 76 | 62 | 60 | 60 | `runners_power` | 壘上有人時，進攻威力 +20 |
| B08 | 安打公務員 | 穩定輸出 | IF | R | 巧打型 | 3 | 78 | 56 | 42 | 58 | `revenge_k` | 若本場前次打席未上壘（OUT 或 K），本打席 CON +12 且威力 +25 |
| B10 | 巨漢「盲砲湯姆」 | 極端盲砲 | IF | R | 極端盲砲 | 4 | 35 | 40 | 92 | 25 | `two_out_bomb` | 兩出局時，PWR 額外 +25 且進攻倍率 ×1.25 |
| B15 | 游擊魔術師 | 守備光環 | IF | R | 守備光環 | 2 | 50 | 45 | 30 | 70 | `team_def_aura` | 團隊被動：我方守備局全隊壓制力永久 +10 |
| B17 | 更衣室開心果 | 票房擔當 | IF | R | 經濟輔助 | 2 | 52 | 55 | 42 | 55 | `team_match_gold` | 每場完賽額外提供 +2G 票房獎金 |
| B04 | 林快腿（觸擊狂） | 音速內安 | OF | R | 觸擊快腿 | 3 | 68 | 55 | 25 | 86 | `bunt_hit_boost` | 執行戰術短打時，突襲內安機率額外 +15% |
| B05 | 菜鳥九棒（神偷） | 轉折快腿 | OF | L | 快腿型 | 2 | 52 | 52 | 28 | 84 | `onbase_boost_next` | 若上壘，下一棒自動獲得進攻倍率 ×1.3 |
| B11 | 老將「拉打叔」 | 專打右投 | OF | L | 左打重砲 | 3 | 55 | 58 | 76 | 35 | `vs_righty` | 面對右投時，進攻倍率 ×1.25 |
| B13 | 阿哲「高飛犧牲男」 | 護送達人 | OF | R | 高飛犧牲 | 3 | 64 | 50 | 58 | 50 | `sac_fly_specialist` | 得點圈有人（二或三壘）時威力 +15；三壘有人 <2 出局 SF 權重 +45 |
| B14 | 外野深飛客 | 深遠飛球 | OF | L | 高飛犧牲 | 3 | 60 | 55 | 66 | 45 | `sf_or_2b_gold` | 擊出高飛犧牲打 (SF) 或二壘安打時，獲得 2G |
| B19 | 瘋狂賭徒打者 | 猜球豪賭 | OF | R | 猜拳特化 | 3 | 50 | 42 | 70 | 64 | `gambler_guess` | 猜中 ×1.85，猜錯 ×0.72（若持有模型 M15 球探暗號室，猜中升至 ×2.35、猜錯 ×0.82） |
| B20 | 好人卡工具人「阿豪」 | 隨叫隨到 | UT | S | 萬能工具人 | 3 | 62 | 64 | 42 | 68 | `utility_slot_adapt` | 站 IF 全隊壓制 +12；站 OF 壘上有人 ×1.25；站 DH 上壘 +1G |
| B21 | 老邁代打重砲 | 代打重砲 | DH | R | 指定重砲 | 3 | 46 | 66 | 80 | 20 | `dh_or_pinch_power` | 站 DH 與代打時進攻威力 +15；非 DH 守位時威力 -15 |
| B22 | 紅土多面手「阿明」 | 板凳奇兵 | UT | L | 萬能工具人 | 3 | 60 | 58 | 48 | 72 | `utility_bench_spark` | 站 IF 雙殺率 +8%；站 OF 速度視作 +12；作為板凳代打上場本打席 ×1.35 |

---

## 二、基本投手名單（8 人：3 先發 / 2 中繼 / 3 守護神）

| ID | 姓名 | 定位 | 投球手 | 標籤 | 身價 | STF | CTL | STA | 速球傾向% | passiveId | 被動天賦說明 |
| :---: | :--- | :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| P01 | 滾地老油條 | SP | R | 控球耐投 | 4 | 54 | 76 | 100 | 40 | `sp_groundball` | 體力消耗 -15%，滾地雙殺率 +15% |
| P02 | 野馬火球先發 | SP | R | 三振速球 | 4 | 78 | 48 | 85 | 75 | `sp_fastball_king` | 選「內角火球」壓制 +20，且本打席三振權重 wK +10 |
| P03 | 軟投左怪傑 | SP | L | 變化牽制 | 4 | 58 | 74 | 90 | 30 | `pitcher_vs_left` | 面對左打者壓制倍率 ×1.35 |
| P04 | 潛水艇怪咖 | RP | R | 側投右殺 | 3 | 66 | 62 | 55 | 25 | `pitcher_vs_right` | 面對右打者壓制倍率 ×1.45（致敬魔球側投） |
| P05 | 拆彈左腕（LOOGY） | RP | L | 危機左殺 | 3 | 70 | 64 | 45 | 35 | `rp_runners_boost` | 壘上有人登板時，前 2 打席壓制倍率 ×1.4 |
| P06 | 暴走火球守護神 | CP | L | 終結三振 | 4 | 88 | 44 | 45 | 80 | `cp_final_inning` | 最後一局登板壓制倍率 ×1.5，但保送權重略增 |
| P07 | 側投滑球終結者 | CP | R | 側投滑球 | 4 | 76 | 74 | 45 | 25 | `cp_breaking_ace` | 最後一局登板選「邊角引誘」時，壓制 ×1.45 且三振權重 wK +15 |
| P08 | 暗影左腕關門者 | CP | L | 左殺關門 | 4 | 80 | 64 | 45 | 55 | `cp_lefty_specialist` | 最後一局登板對左打壓制 ×1.6；若首打席抓下出局數，本半局全隊壓制 +15 |

---

## 三、引擎已實作的 `passiveId`（自動掃描 `gameEngine.ts`）

`always_platoon`、`always_reveal_pitch`、`auto_steal_king`、`balanced_boost`、`bargain_lefty_killer`、`bases_loaded_god`、`bunt_hit_boost`、`bunt_master`、`cards_played_mult`、`cp_breaking_ace`、`cp_final_inning`、`cp_lefty_specialist`、`dh_or_pinch_power`、`dp_king`、`drain_enemy_sta`、`empty_eye`、`gambler_guess`、`hit_draw_steal`、`hr_team_buff`、`k_heal_gold`、`k_powers_batter`、`knuckleball_shield`、`leadoff_energy`、`long_reliever`、`ninja_bunt`、`onbase_boost_next`、`pitcher_vs_left`、`pitcher_vs_right`、`revenge_k`、`risp_reliever`、`rp_runners_boost`、`runners_power`、`sac_fly_no_out`、`sac_fly_specialist`、`sandman_closer`、`sf_or_2b_gold`、`sp_fastball_king`、`sp_groundball`、`super_utility_swiss`、`team_def_aura`、`team_extra_draw`、`team_match_gold`、`team_stamina_save`、`two_out_bomb`、`two_way_legend`、`utility_bench_spark`、`utility_slot_adapt`、`vs_lefty`、`vs_righty`、`walk_boost_energy`、`walk_gold`

---

## 四、JSON 結構（與 `src/data/basic_players.json` 同步）

```json
{
  "BASIC_BATTERS": [
    {"id":"B03","name":"慢半拍等球叔","nickname":"選球捕手","position":"C","bats":"R","tag":"選球型","cost":3,"con":48,"eye":82,"pwr":40,"spd":38,"passiveId":"empty_eye","passiveDesc":"壘上無人時 EYE +15；自身獲得保送時，本半局敵方投手控球 CTL -10"},
    {"id":"B16","name":"鐵壁捕手老陳","nickname":"配球老將","position":"C","bats":"R","tag":"守備配球","cost":3,"con":48,"eye":60,"pwr":46,"spd":28,"passiveId":"team_stamina_save","passiveDesc":"團隊被動：我方投手每打席體力消耗減少 12%"},
    {"id":"B18","name":"熱血纏鬥手","nickname":"耗球專家","position":"C","bats":"L","tag":"消耗戰型","cost":3,"con":66,"eye":66,"pwr":44,"spd":56,"passiveId":"drain_enemy_sta","passiveDesc":"本打席使敵方投手額外多扣 8% 體力"},
    {"id":"B01","name":"史考特「保送伯」","nickname":"上壘狂人","position":"IF","bats":"L","tag":"選球型","cost":3,"con":45,"eye":88,"pwr":30,"spd":55,"passiveId":"leadoff_energy","passiveDesc":"首打席上壘時，本局額外 +1 指揮能量"},
    {"id":"B02","name":"選球眼鏡仔","nickname":"省錢選球","position":"IF","bats":"L","tag":"選球型","cost":2,"con":42,"eye":78,"pwr":32,"spd":48,"passiveId":"walk_gold","passiveDesc":"每次獲得保送，獲得 1G 額外資金"},
    {"id":"B06","name":"點球小精靈","nickname":"左右觸擊","position":"IF","bats":"S","tag":"觸擊專家","cost":3,"con":70,"eye":58,"pwr":22,"spd":80,"passiveId":"bunt_master","passiveDesc":"戰術短打絕不雙殺，成功推進時抽 1 張戰術牌"},
    {"id":"B07","name":"傑克「二壘安打王」","nickname":"清壘巧打","position":"IF","bats":"L","tag":"巧打中程","cost":4,"con":76,"eye":62,"pwr":60,"spd":60,"passiveId":"runners_power","passiveDesc":"壘上有人時，進攻威力 +20"},
    {"id":"B08","name":"安打公務員","nickname":"穩定輸出","position":"IF","bats":"R","tag":"巧打型","cost":3,"con":78,"eye":56,"pwr":42,"spd":58,"passiveId":"revenge_k","passiveDesc":"若本場前次打席未上壘（OUT 或 K），本打席 CON +12 且威力 +25"},
    {"id":"B10","name":"巨漢「盲砲湯姆」","nickname":"極端盲砲","position":"IF","bats":"R","tag":"極端盲砲","cost":4,"con":35,"eye":40,"pwr":92,"spd":25,"passiveId":"two_out_bomb","passiveDesc":"兩出局時，PWR 額外 +25 且進攻倍率 ×1.25"},
    {"id":"B15","name":"游擊魔術師","nickname":"守備光環","position":"IF","bats":"R","tag":"守備光環","cost":2,"con":50,"eye":45,"pwr":30,"spd":70,"passiveId":"team_def_aura","passiveDesc":"團隊被動：我方守備局全隊壓制力永久 +10"},
    {"id":"B17","name":"更衣室開心果","nickname":"票房擔當","position":"IF","bats":"R","tag":"經濟輔助","cost":2,"con":52,"eye":55,"pwr":42,"spd":55,"passiveId":"team_match_gold","passiveDesc":"每場完賽額外提供 +2G 票房獎金"},
    {"id":"B04","name":"林快腿（觸擊狂）","nickname":"音速內安","position":"OF","bats":"R","tag":"觸擊快腿","cost":3,"con":68,"eye":55,"pwr":25,"spd":86,"passiveId":"bunt_hit_boost","passiveDesc":"執行戰術短打時，突襲內安機率額外 +15%"},
    {"id":"B05","name":"菜鳥九棒（神偷）","nickname":"轉折快腿","position":"OF","bats":"L","tag":"快腿型","cost":2,"con":52,"eye":52,"pwr":28,"spd":84,"passiveId":"onbase_boost_next","passiveDesc":"若上壘，下一棒自動獲得進攻倍率 ×1.3"},
    {"id":"B11","name":"老將「拉打叔」","nickname":"專打右投","position":"OF","bats":"L","tag":"左打重砲","cost":3,"con":55,"eye":58,"pwr":76,"spd":35,"passiveId":"vs_righty","passiveDesc":"面對右投時，進攻倍率 ×1.25"},
    {"id":"B13","name":"阿哲「高飛犧牲男」","nickname":"護送達人","position":"OF","bats":"R","tag":"高飛犧牲","cost":3,"con":64,"eye":50,"pwr":58,"spd":50,"passiveId":"sac_fly_specialist","passiveDesc":"得點圈有人（二或三壘）時威力 +15；三壘有人 <2 出局 SF 權重 +45"},
    {"id":"B14","name":"外野深飛客","nickname":"深遠飛球","position":"OF","bats":"L","tag":"高飛犧牲","cost":3,"con":60,"eye":55,"pwr":66,"spd":45,"passiveId":"sf_or_2b_gold","passiveDesc":"擊出高飛犧牲打 (SF) 或二壘安打時，獲得 2G"},
    {"id":"B19","name":"瘋狂賭徒打者","nickname":"猜球豪賭","position":"OF","bats":"R","tag":"猜拳特化","cost":3,"con":50,"eye":42,"pwr":70,"spd":64,"passiveId":"gambler_guess","passiveDesc":"猜中 ×1.85，猜錯 ×0.72（若持有模型 M15 球探暗號室，猜中升至 ×2.35、猜錯 ×0.82）"},
    {"id":"B20","name":"好人卡工具人「阿豪」","nickname":"隨叫隨到","position":"UT","bats":"S","tag":"萬能工具人","cost":3,"con":62,"eye":64,"pwr":42,"spd":68,"passiveId":"utility_slot_adapt","passiveDesc":"站 IF 全隊壓制 +12；站 OF 壘上有人 ×1.25；站 DH 上壘 +1G"},
    {"id":"B21","name":"老邁代打重砲","nickname":"代打重砲","position":"DH","bats":"R","tag":"指定重砲","cost":3,"con":46,"eye":66,"pwr":80,"spd":20,"passiveId":"dh_or_pinch_power","passiveDesc":"站 DH 與代打時進攻威力 +15；非 DH 守位時威力 -15"},
    {"id":"B22","name":"紅土多面手「阿明」","nickname":"板凳奇兵","position":"UT","bats":"L","tag":"萬能工具人","cost":3,"con":60,"eye":58,"pwr":48,"spd":72,"passiveId":"utility_bench_spark","passiveDesc":"站 IF 雙殺率 +8%；站 OF 速度視作 +12；作為板凳代打上場本打席 ×1.35"}
  ],
  "BASIC_PITCHERS": [
    {"id":"P01","name":"滾地老油條","role":"SP","throws":"R","tag":"控球耐投","cost":4,"stf":54,"ctl":76,"sta":100,"fastballRate":40,"passiveId":"sp_groundball","passiveDesc":"體力消耗 -15%，滾地雙殺率 +15%"},
    {"id":"P02","name":"野馬火球先發","role":"SP","throws":"R","tag":"三振速球","cost":4,"stf":78,"ctl":48,"sta":85,"fastballRate":75,"passiveId":"sp_fastball_king","passiveDesc":"選「內角火球」壓制 +20，且本打席三振權重 wK +10"},
    {"id":"P03","name":"軟投左怪傑","role":"SP","throws":"L","tag":"變化牽制","cost":4,"stf":58,"ctl":74,"sta":90,"fastballRate":30,"passiveId":"pitcher_vs_left","passiveDesc":"面對左打者壓制倍率 ×1.35"},
    {"id":"P04","name":"潛水艇怪咖","role":"RP","throws":"R","tag":"側投右殺","cost":3,"stf":66,"ctl":62,"sta":55,"fastballRate":25,"passiveId":"pitcher_vs_right","passiveDesc":"面對右打者壓制倍率 ×1.45（致敬魔球側投）"},
    {"id":"P05","name":"拆彈左腕（LOOGY）","role":"RP","throws":"L","tag":"危機左殺","cost":3,"stf":70,"ctl":64,"sta":45,"fastballRate":35,"passiveId":"rp_runners_boost","passiveDesc":"壘上有人登板時，前 2 打席壓制倍率 ×1.4"},
    {"id":"P06","name":"暴走火球守護神","role":"CP","throws":"L","tag":"終結三振","cost":4,"stf":88,"ctl":44,"sta":45,"fastballRate":80,"passiveId":"cp_final_inning","passiveDesc":"最後一局登板壓制倍率 ×1.5，但保送權重略增"},
    {"id":"P07","name":"側投滑球終結者","role":"CP","throws":"R","tag":"側投滑球","cost":4,"stf":76,"ctl":74,"sta":45,"fastballRate":25,"passiveId":"cp_breaking_ace","passiveDesc":"最後一局登板選「邊角引誘」時，壓制 ×1.45 且三振權重 wK +15"},
    {"id":"P08","name":"暗影左腕關門者","role":"CP","throws":"L","tag":"左殺關門","cost":4,"stf":80,"ctl":64,"sta":45,"fastballRate":55,"passiveId":"cp_lefty_specialist","passiveDesc":"最後一局登板對左打壓制 ×1.6；若首打席抓下出局數，本半局全隊壓制 +15"}
  ]
}
```
