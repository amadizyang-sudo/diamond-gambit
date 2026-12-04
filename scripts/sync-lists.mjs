#!/usr/bin/env node
/**
 * 《DIAMOND GAMBIT：魔球牌局》資料防呆驗證與 Markdown 名單同步腳本
 *
 * 使用方式：
 *   npm run sync-lists          # 驗證 src/data/*.json 並自動重新生成 docs/lists/*.md
 *   npm run sync-lists -- --check  # 僅驗證 JSON 與引擎對應，不寫入檔案
 *
 * 本腳本零外部依賴，執行 0 Token，專為「Gemini 改 JSON → 直接覆蓋 → 本機驗證」流程設計。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const DATA_DIR = path.join(ROOT, 'src', 'data');
const DOCS_LISTS_DIR = path.join(ROOT, 'docs', 'lists');
const ENGINE_FILE = path.join(ROOT, 'src', 'engine', 'gameEngine.ts');

const CHECK_ONLY = process.argv.includes('--check');

const VALID_POSITIONS = new Set(['C', 'IF', 'OF', 'UT', 'DH']);
const VALID_BATS = new Set(['L', 'R', 'S']);
const VALID_ROLES = new Set(['SP', 'RP', 'CP']);
const VALID_THROWS = new Set(['L', 'R']);
const VALID_CATEGORIES = new Set(['mult', 'rule', 'economy', 'pitching']);
const VALID_RARITIES = new Set(['common', 'uncommon', 'rare', 'legendary']);

const errors = [];
const warnings = [];

function readJsonStrict(relPath) {
  const fullPath = path.join(ROOT, relPath);
  try {
    const raw = fs.readFileSync(fullPath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    errors.push(`[JSON 語法錯誤] ${relPath}: ${err.message}`);
    return null;
  }
}

function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isFiniteNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function escMd(v) {
  return String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function extractImplementedIds() {
  const passiveIds = new Set();
  const modelIds = new Set();
  if (!fs.existsSync(ENGINE_FILE)) return { passiveIds, modelIds };

  const code = fs.readFileSync(ENGINE_FILE, 'utf8');
  for (const m of code.matchAll(/passiveId\s*===\s*['"]([a-zA-Z0-9_]+)['"]/g)) {
    passiveIds.add(m[1]);
  }
  for (const m of code.matchAll(/(?:case\s+['"]|m\.id\s*===\s*['"])(M\d+)['"]/g)) {
    modelIds.add(m[1]);
  }
  return { passiveIds, modelIds };
}

function validateBatters(list, label, seenIds, implementedPassives, unimplementedItems) {
  if (!Array.isArray(list)) {
    errors.push(`[結構錯誤] ${label} 必須是陣列`);
    return;
  }
  list.forEach((b, idx) => {
    const tag = `${label}[${idx}] (${b?.id ?? '無ID'})`;
    if (!b || typeof b !== 'object') {
      errors.push(`[型別錯誤] ${tag} 必須是物件`);
      return;
    }
    for (const k of ['id', 'name', 'nickname', 'tag', 'passiveId', 'passiveDesc']) {
      if (!isNonEmptyString(b[k])) errors.push(`[缺少欄位] ${tag} 的 "${k}" 必須為非空字串`);
    }
    if (isNonEmptyString(b.id)) {
      if (seenIds.has(b.id)) errors.push(`[重複 ID] 打者 ID "${b.id}" 重複出現`);
      seenIds.add(b.id);
    }
    if (!VALID_POSITIONS.has(b.position)) {
      errors.push(`[守位錯誤] ${tag} 的 position="${b.position}" 無效（僅允許 C / IF / OF / UT / DH）`);
    }
    if (!VALID_BATS.has(b.bats)) {
      errors.push(`[慣用手錯誤] ${tag} 的 bats="${b.bats}" 無效（僅允許 L / R / S）`);
    }
    for (const k of ['cost', 'con', 'eye', 'pwr', 'spd']) {
      if (!isFiniteNum(b[k]) || b[k] < 0) {
        errors.push(`[數值錯誤] ${tag} 的 "${k}" 必須為 >= 0 的數字（目前：${b[k]}）`);
      }
    }
    if (isNonEmptyString(b.passiveId) && !implementedPassives.has(b.passiveId)) {
      unimplementedItems.push({
        kind: '打者被動',
        id: b.id,
        name: b.name,
        key: b.passiveId,
        spec: b.engineSpec || b.passiveDesc,
      });
    }
  });
}

function validatePitchers(list, label, seenIds, implementedPassives, unimplementedItems) {
  if (!Array.isArray(list)) {
    errors.push(`[結構錯誤] ${label} 必須是陣列`);
    return;
  }
  list.forEach((p, idx) => {
    const tag = `${label}[${idx}] (${p?.id ?? '無ID'})`;
    if (!p || typeof p !== 'object') {
      errors.push(`[型別錯誤] ${tag} 必須是物件`);
      return;
    }
    for (const k of ['id', 'name', 'tag', 'passiveId', 'passiveDesc']) {
      if (!isNonEmptyString(p[k])) errors.push(`[缺少欄位] ${tag} 的 "${k}" 必須為非空字串`);
    }
    if (isNonEmptyString(p.id)) {
      if (seenIds.has(p.id)) errors.push(`[重複 ID] 投手 ID "${p.id}" 重複出現`);
      seenIds.add(p.id);
    }
    if (!VALID_ROLES.has(p.role)) {
      errors.push(`[定位錯誤] ${tag} 的 role="${p.role}" 無效（僅允許 SP / RP / CP）`);
    }
    if (!VALID_THROWS.has(p.throws)) {
      errors.push(`[投球手錯誤] ${tag} 的 throws="${p.throws}" 無效（僅允許 L / R）`);
    }
    for (const k of ['cost', 'stf', 'ctl', 'sta', 'fastballRate']) {
      if (!isFiniteNum(p[k]) || p[k] < 0) {
        errors.push(`[數值錯誤] ${tag} 的 "${k}" 必須為 >= 0 的數字（目前：${p[k]}）`);
      }
    }
    if (isFiniteNum(p.fastballRate) && p.fastballRate > 100) {
      errors.push(`[數值錯誤] ${tag} 的 fastballRate 不可大於 100（目前：${p.fastballRate}）`);
    }
    if (isNonEmptyString(p.passiveId) && !implementedPassives.has(p.passiveId)) {
      unimplementedItems.push({
        kind: '投手被動',
        id: p.id,
        name: p.name,
        key: p.passiveId,
        spec: p.engineSpec || p.passiveDesc,
      });
    }
  });
}

function validateModels(list, implementedModels, unimplementedItems) {
  if (!Array.isArray(list)) {
    errors.push('[結構錯誤] src/data/sabermetric_models.json 根層級必須是陣列');
    return;
  }
  const seenIds = new Set();
  list.forEach((m, idx) => {
    const tag = `SABERMETRIC_MODELS[${idx}] (${m?.id ?? '無ID'})`;
    if (!m || typeof m !== 'object') {
      errors.push(`[型別錯誤] ${tag} 必須是物件`);
      return;
    }
    for (const k of ['id', 'name', 'enName', 'desc']) {
      if (!isNonEmptyString(m[k])) errors.push(`[缺少欄位] ${tag} 的 "${k}" 必須為非空字串`);
    }
    if (isNonEmptyString(m.id)) {
      if (seenIds.has(m.id)) errors.push(`[重複 ID] 模型 ID "${m.id}" 重複出現`);
      seenIds.add(m.id);
    }
    if (!VALID_CATEGORIES.has(m.category)) {
      errors.push(`[分類錯誤] ${tag} 的 category="${m.category}" 無效（僅允許 mult / rule / economy / pitching）`);
    }
    if (!VALID_RARITIES.has(m.rarity)) {
      errors.push(`[稀有度錯誤] ${tag} 的 rarity="${m.rarity}" 無效（僅允許 common / uncommon / rare / legendary）`);
    }
    if (!isFiniteNum(m.price) || m.price < 0) {
      errors.push(`[數值錯誤] ${tag} 的 price 必須為 >= 0 的數字（目前：${m.price}）`);
    }
    if (isNonEmptyString(m.id) && !implementedModels.has(m.id)) {
      unimplementedItems.push({
        kind: '數據模型',
        id: m.id,
        name: m.name,
        key: m.id,
        spec: m.engineSpec || m.desc,
      });
    }
  });

  if (!list.some((m) => m?.rarity === 'common')) {
    warnings.push('數據模型中沒有 rarity="common" 的項目，開局將不會贈送起始模型。');
  }
}

function countBy(arr, fn) {
  const map = {};
  for (const item of arr) {
    const k = fn(item);
    map[k] = (map[k] ?? 0) + 1;
  }
  return map;
}

function renderBatterTable(batters, descColTitle) {
  const lines = [
    `| ID | 姓名 | 外號 | 守位 | 慣用手 | 標籤 | 身價 | CON | EYE | PWR | SPD | passiveId | ${descColTitle} |`,
    '| :---: | :--- | :--- | :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |',
  ];
  for (const b of batters) {
    lines.push(
      `| ${escMd(b.id)} | ${escMd(b.name)} | ${escMd(b.nickname)} | ${escMd(b.position)} | ${escMd(b.bats)} | ${escMd(b.tag)} | ${b.cost} | ${b.con} | ${b.eye} | ${b.pwr} | ${b.spd} | \`${escMd(b.passiveId)}\` | ${escMd(b.passiveDesc)} |`
    );
  }
  return lines.join('\n');
}

function renderPitcherTable(pitchers, descColTitle) {
  const lines = [
    `| ID | 姓名 | 定位 | 投球手 | 標籤 | 身價 | STF | CTL | STA | 速球傾向% | passiveId | ${descColTitle} |`,
    '| :---: | :--- | :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |',
  ];
  for (const p of pitchers) {
    lines.push(
      `| ${escMd(p.id)} | ${escMd(p.name)} | ${escMd(p.role)} | ${escMd(p.throws)} | ${escMd(p.tag)} | ${p.cost} | ${p.stf} | ${p.ctl} | ${p.sta} | ${p.fastballRate} | \`${escMd(p.passiveId)}\` | ${escMd(p.passiveDesc)} |`
    );
  }
  return lines.join('\n');
}

function formatCompactJsonList(obj) {
  const sections = Object.entries(obj).map(([key, arr]) => {
    const items = arr.map((item) => `    ${JSON.stringify(item)}`).join(',\n');
    return `  "${key}": [\n${items}\n  ]`;
  });
  return `{\n${sections.join(',\n')}\n}`;
}

function formatCompactJsonArray(arr) {
  const items = arr.map((item) => `  ${JSON.stringify(item)}`).join(',\n');
  return `[\n${items}\n]`;
}

function buildBasicPlayersMd(data, implementedPassives) {
  const batters = data.BASIC_BATTERS;
  const pitchers = data.BASIC_PITCHERS;
  const total = batters.length + pitchers.length;
  const bPos = countBy(batters, (b) => b.position);
  const pRole = countBy(pitchers, (p) => p.role);
  const passivesStr = [...implementedPassives].sort().map((id) => `\`${id}\``).join('、');

  return `# 《DIAMOND GAMBIT：魔球牌局》基本球員名單（${total} 人基礎隨機庫）

> **唯一資料來源**：\`src/data/basic_players.json\`（由 \`src/data/players.ts\` 直接匯入）  
> **自動同步指令**：覆蓋 JSON 後執行 \`npm run sync-lists\` 即可驗證格式並自動更新本文件（0 Token）  
> **開局抽籤規則**：從本名單隨機分配 \`1 捕手(C) + 4 內野手(IF) + 3 外野手(OF) + 1 指定打擊(DH)\` 共 9 打者，與 \`1 先發(SP) + 2 牛棚(RP/CP)\` 共 3 投手。  
> **防卡死保底**：開局陣容必定至少包含 \`EYE >= 72\`、\`PWR >= 72\`、\`SPD >= 75\` 各 1 名打者。

---

## 給 Gemini 的修改／擴充 Prompt 範本（直接整段複製）

\`\`\`text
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
\`\`\`

---

## 一、基本打者名單（${batters.length} 人：${bPos.C ?? 0} 捕手 / ${bPos.IF ?? 0} 內野手 / ${bPos.OF ?? 0} 外野手${bPos.UT ? ` / ${bPos.UT} 工具人` : ''}${bPos.DH ? ` / ${bPos.DH} 指定打擊` : ''}）

${renderBatterTable(batters, '被動天賦說明')}

---

## 二、基本投手名單（${pitchers.length} 人：${pRole.SP ?? 0} 先發 / ${pRole.RP ?? 0} 中繼 / ${pRole.CP ?? 0} 守護神）

${renderPitcherTable(pitchers, '被動天賦說明')}

---

## 三、引擎已實作的 \`passiveId\`（自動掃描 \`gameEngine.ts\`）

${passivesStr}

---

## 四、JSON 結構（與 \`src/data/basic_players.json\` 同步）

\`\`\`json
${formatCompactJsonList(data)}
\`\`\`
`;
}

function buildFreeAgentsMd(data, implementedPassives) {
  const batters = data.ADVANCED_BATTERS;
  const pitchers = data.ADVANCED_PITCHERS;
  const total = batters.length + pitchers.length;
  const bPos = countBy(batters, (b) => b.position);
  const pRole = countBy(pitchers, (p) => p.role);
  const passivesStr = [...implementedPassives].sort().map((id) => `\`${id}\``).join('、');

  return `# 《DIAMOND GAMBIT：魔球牌局》自由球員名單（${total} 人進階自由球員池）

> **唯一資料來源**：\`src/data/free_agents.json\`（由 \`src/data/players.ts\` 直接匯入）  
> **自動同步指令**：覆蓋 JSON 後執行 \`npm run sync-lists\` 即可驗證格式並自動更新本文件（0 Token）  
> **商店出現規則**：每次進入「球團辦公室 → 自由球員市場」出現 **3 名打者（涵蓋不同守位）+ 1 名投手**。買入 \`C / IF / OF\` 可替換同守備位置或 \`DH\`；\`UT\` 可替換 \`IF / OF / DH\`；\`DH\` 僅可替換 \`DH\` 格位。

---

## 給 Gemini 的修改／擴充 Prompt 範本（直接整段複製）

\`\`\`text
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
\`\`\`

---

## 一、自由球員打者名單（${batters.length} 人：${bPos.C ?? 0} 捕手 / ${bPos.IF ?? 0} 內野手 / ${bPos.OF ?? 0} 外野手${bPos.UT ? ` / ${bPos.UT} 工具人` : ''}${bPos.DH ? ` / ${bPos.DH} 指定打擊` : ''}）

${renderBatterTable(batters, '專屬進階被動天賦')}

---

## 二、自由球員投手名單（${pitchers.length} 人：${pRole.SP ?? 0} 先發 / ${pRole.RP ?? 0} 中繼 / ${pRole.CP ?? 0} 守護神）

${renderPitcherTable(pitchers, '專屬進階被動天賦')}

---

## 三、引擎已實作的 \`passiveId\`（自動掃描 \`gameEngine.ts\`）

${passivesStr}

---

## 四、JSON 結構（與 \`src/data/free_agents.json\` 同步）

\`\`\`json
${formatCompactJsonList(data)}
\`\`\`
`;
}

function buildModelsMd(models, implementedModels) {
  const rows = [
    '| ID | 模型名稱 | 英文名稱 | 分類 | 稀有度 | 價格 | 效果說明 | 引擎狀態 |',
    '| :---: | :--- | :--- | :---: | :---: | :---: | :--- | :---: |',
  ];
  for (const m of models) {
    const status = implementedModels.has(m.id) ? '已實作' : '待補引擎';
    rows.push(
      `| ${escMd(m.id)} | ${escMd(m.name)} | ${escMd(m.enName)} | \`${escMd(m.category)}\` | ${escMd(m.rarity)} | ${m.price}G | ${escMd(m.desc)} | ${status} |`
    );
  }

  return `# 《DIAMOND GAMBIT：魔球牌局》數據分析模型名單（${models.length} 個小丑牌模型）

> **唯一資料來源**：\`src/data/sabermetric_models.json\`（由 \`src/data/models.ts\` 直接匯入）  
> **自動同步指令**：覆蓋 JSON 後執行 \`npm run sync-lists\` 即可驗證格式並自動更新本文件（0 Token）  
> **槽位規則**：玩家最多同時裝備 **5 個數據分析模型**，結算時依頂欄由左至右順序觸發（可自由調換排序）。開局隨機贈送 1 個 \`common\` 模型。

---

## 給 Gemini 的修改／擴充 Prompt 範本（直接整段複製）

\`\`\`text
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
\`\`\`

---

## 一、完整 ${models.length} 個數據分析模型總表

${rows.join('\n')}

---

## 二、JSON 結構（與 \`src/data/sabermetric_models.json\` 同步）

\`\`\`json
${formatCompactJsonArray(models)}
\`\`\`
`;
}

// === 主流程 ===
const basicData = readJsonStrict('src/data/basic_players.json');
const freeData = readJsonStrict('src/data/free_agents.json');
const modelsData = readJsonStrict('src/data/sabermetric_models.json');

const { passiveIds: implementedPassives, modelIds: implementedModels } = extractImplementedIds();
const unimplementedItems = [];

const seenBatterIds = new Set();
const seenPitcherIds = new Set();

if (basicData) {
  validateBatters(basicData.BASIC_BATTERS, 'BASIC_BATTERS', seenBatterIds, implementedPassives, unimplementedItems);
  validatePitchers(basicData.BASIC_PITCHERS, 'BASIC_PITCHERS', seenPitcherIds, implementedPassives, unimplementedItems);

  if (Array.isArray(basicData.BASIC_BATTERS)) {
    const posCount = countBy(basicData.BASIC_BATTERS, (b) => b?.position);
    const ifCap = (posCount.IF ?? 0) + (posCount.UT ?? 0);
    const ofCap = (posCount.OF ?? 0) + (posCount.UT ?? 0);
    const fieldCap = (posCount.IF ?? 0) + (posCount.OF ?? 0) + (posCount.UT ?? 0);
    if ((posCount.C ?? 0) < 1) errors.push('[開局抽籤檢查] BASIC_BATTERS 至少需要 1 名捕手 (C)');
    if (ifCap < 4) errors.push('[開局抽籤檢查] BASIC_BATTERS 至少需要 4 名可守內野打者 (IF + UT)');
    if (ofCap < 3) errors.push('[開局抽籤檢查] BASIC_BATTERS 至少需要 3 名可守外野打者 (OF + UT)');
    if (fieldCap < 7) errors.push('[開局抽籤檢查] BASIC_BATTERS 至少需要 7 名內外野／工具人打者 (IF + OF + UT)');
    if (basicData.BASIC_BATTERS.length < 9) errors.push('[開局抽籤檢查] BASIC_BATTERS 總人數至少需要 9 人（含 DH）');
    if (!basicData.BASIC_BATTERS.some((b) => b.eye >= 72)) warnings.push('BASIC_BATTERS 目前沒有 EYE >= 72 的打者（開局選球保底將無法達成）。');
    if (!basicData.BASIC_BATTERS.some((b) => b.pwr >= 72)) warnings.push('BASIC_BATTERS 目前沒有 PWR >= 72 的打者（開局長打保底將無法達成）。');
    if (!basicData.BASIC_BATTERS.some((b) => b.spd >= 75)) warnings.push('BASIC_BATTERS 目前沒有 SPD >= 75 的打者（開局速度保底將無法達成）。');
  }
  if (Array.isArray(basicData.BASIC_PITCHERS)) {
    const spCount = basicData.BASIC_PITCHERS.filter((p) => p?.role === 'SP').length;
    const rpCount = basicData.BASIC_PITCHERS.filter((p) => p?.role === 'RP' || p?.role === 'CP').length;
    if (spCount < 1) errors.push('[開局抽籤檢查] BASIC_PITCHERS 至少需要 1 名先發投手 (SP)');
    if (rpCount < 2) errors.push('[開局抽籤檢查] BASIC_PITCHERS 至少需要 2 名牛棚投手 (RP/CP)');
  }
}

if (freeData) {
  validateBatters(freeData.ADVANCED_BATTERS, 'ADVANCED_BATTERS', seenBatterIds, implementedPassives, unimplementedItems);
  validatePitchers(freeData.ADVANCED_PITCHERS, 'ADVANCED_PITCHERS', seenPitcherIds, implementedPassives, unimplementedItems);
}

if (modelsData) {
  validateModels(modelsData, implementedModels, unimplementedItems);
}

if (errors.length > 0) {
  console.error('\n❌ 資料驗證失敗，請修正以下錯誤後再試：\n');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

if (!CHECK_ONLY) {
  fs.mkdirSync(DOCS_LISTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(DOCS_LISTS_DIR, 'basic_players.md'), buildBasicPlayersMd(basicData, implementedPassives), 'utf8');
  fs.writeFileSync(path.join(DOCS_LISTS_DIR, 'free_agents.md'), buildFreeAgentsMd(freeData, implementedPassives), 'utf8');
  fs.writeFileSync(path.join(DOCS_LISTS_DIR, 'sabermetric_models.md'), buildModelsMd(modelsData, implementedModels), 'utf8');

  // 清除過去版本留下的重複 JSON，確保 src/data/*.json 為唯一資料來源
  for (const dup of ['basic_players.json', 'free_agents.json', 'sabermetric_models.json']) {
    const dupPath = path.join(DOCS_LISTS_DIR, dup);
    if (fs.existsSync(dupPath)) fs.unlinkSync(dupPath);
  }
}

console.log('\n✅ 資料格式與防呆驗證全部通過！');
console.log(
  `   基本球員：${basicData.BASIC_BATTERS.length} 打者 + ${basicData.BASIC_PITCHERS.length} 投手`
);
console.log(
  `   自由球員：${freeData.ADVANCED_BATTERS.length} 打者 + ${freeData.ADVANCED_PITCHERS.length} 投手`
);
console.log(`   數據模型：${modelsData.length} 個`);

if (!CHECK_ONLY) {
  console.log('   已同步更新：docs/lists/basic_players.md、free_agents.md、sabermetric_models.md');
}

if (warnings.length > 0) {
  console.warn('\n⚠️ 提醒事項：');
  for (const w of warnings) console.warn(`  - ${w}`);
}

if (unimplementedItems.length > 0) {
  console.warn('\n🛠️ 以下新技能／模型尚未在 src/engine/gameEngine.ts 實作（只需把這幾條貼給 Antigravity 補邏輯即可）：');
  for (const item of unimplementedItems) {
    console.warn(`  - [${item.kind}] ${item.id} ${item.name} (${item.key})：${item.spec}`);
  }
} else {
  console.log('\n🎉 所有技能與模型皆已對應引擎邏輯！若僅修改名稱、數值或既有技能，無須呼叫 Antigravity，直接啟動或 push 即可生效。');
}
