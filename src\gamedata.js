export const MAP_SIZE = 10;
export const MAX_TURNS = 20;
export const SUPPLY_INTERVAL = 3;
export const SUPPLY_AMOUNT = 2;

export const CELL_TYPES = {
  SEA: "sea",
  ISLAND: "island",
  BASE: "base",
};

export const DEPLOYABLE_TERRAINS = [CELL_TYPES.ISLAND, CELL_TYPES.BASE];
export const DEFAULT_DIFFICULTY_ID = "standard";

export const DIFFICULTY_LEVELS = [
  {
    id: "training",
    level: 1,
    label: "入門",
    description: "初めて遊ぶ方向け。拠点が硬く、敵の圧力は低めです。",
    baseHpMultiplier: 1.25,
    spawnMultiplier: 0.75,
    damageMultiplier: 0.8,
  },
  {
    id: "standard",
    level: 2,
    label: "標準",
    description: "基本バランス。まずはここからがおすすめです。",
    baseHpMultiplier: 1,
    spawnMultiplier: 1,
    damageMultiplier: 1,
  },
  {
    id: "veteran",
    level: 3,
    label: "熟練",
    description: "敵の数と被害が少し増え、配置判断が重要になります。",
    baseHpMultiplier: 0.9,
    spawnMultiplier: 1.18,
    damageMultiplier: 1.1,
  },
  {
    id: "elite",
    level: 4,
    label: "精鋭",
    description: "迎撃弾と補給の管理がかなり厳しくなります。",
    baseHpMultiplier: 0.8,
    spawnMultiplier: 1.35,
    damageMultiplier: 1.2,
  },
  {
    id: "legend",
    level: 5,
    label: "極限",
    description: "難関。移動、スキル、指令を全部使う前提です。",
    baseHpMultiplier: 0.7,
    spawnMultiplier: 1.55,
    damageMultiplier: 1.35,
  },
];

// Fixed 10x10 tactical map. "~" is sea, "I" is island, "B" is a critical base.
export const MAP_TEMPLATE = [
  "~~~~~~~~~~",
  "~~III~~~~~",
  "~~IBI~~I~~",
  "~~IIIIII~~",
  "~~~~II~~~~",
  "~II~~IBI~~",
  "~IBIIII~~~",
  "~~III~~~~~",
  "~~~~~~~I~~",
  "~~~~~~~~~~",
];

export const TERRAIN_FROM_SYMBOL = {
  "~": CELL_TYPES.SEA,
  "I": CELL_TYPES.ISLAND,
  "B": CELL_TYPES.BASE,
};

export const BASES = [
  {
    id: "base-aster",
    name: "アスター司令拠点",
    x: 3,
    y: 2,
    maxHp: 70,
  },
  {
    id: "base-beacon",
    name: "ビーコン港湾拠点",
    x: 6,
    y: 5,
    maxHp: 70,
  },
  {
    id: "base-coral",
    name: "コーラル通信拠点",
    x: 2,
    y: 6,
    maxHp: 70,
  },
];

export const UNIT_TYPE_LABELS = {
  radar: "レーダー",
  airDefense: "防空",
  coastalDefense: "沿岸",
  supply: "補給",
  missile: "ミサイル",
  aircraft: "航空機",
  ship: "艦艇",
  unknown: "未確認",
  base: "拠点",
};

export const UNIT_MARKERS = {
  radar: "R",
  airDefense: "A",
  coastalDefense: "C",
  supply: "S",
  missile: "M",
  aircraft: "F",
  ship: "V",
  unknown: "?",
  base: "B",
};

export const UNIT_IMAGES = {
  radar: "./assets/units/radar.png",
  airDefense: "./assets/units/air-defense.png",
  coastalDefense: "./assets/units/coastal-defense.png",
  supply: "./assets/units/supply.png",
  missile: "./assets/units/missile.png",
  aircraft: "./assets/units/aircraft.png",
  ship: "./assets/units/ship.png",
  unknown: "./assets/units/unknown.png",
  base: "./assets/units/base.png",
};

export const COMMAND_DEFINITIONS = {
  standard: {
    id: "standard",
    label: "通常",
    shortLabel: "通常",
    description: "基本行動。大きな補正はありません。",
  },
  wideScan: {
    id: "wideScan",
    label: "広域捜索",
    shortLabel: "捜索+",
    description: "このターンだけレーダーの探知範囲が1広がります。",
  },
  focusIntercept: {
    id: "focusIntercept",
    label: "重点防空",
    shortLabel: "命中+",
    description: "このターンだけ迎撃成功率が上がります。",
  },
  conserveAmmo: {
    id: "conserveAmmo",
    label: "弾薬温存",
    shortLabel: "温存",
    description: "航空機は見送り、ミサイルだけを迎撃します。",
  },
  seaWatch: {
    id: "seaWatch",
    label: "対艦警戒",
    shortLabel: "対艦+",
    description: "このターンだけ艦艇への射程と命中率が上がります。",
  },
  emergencySupply: {
    id: "emergencySupply",
    label: "緊急補給",
    shortLabel: "補給+",
    description: "次のターン処理で、防空隊1つへ迎撃弾を1発補給します。",
  },
};

export const COMMANDS_BY_TYPE = {
  radar: ["standard", "wideScan"],
  airDefense: ["standard", "focusIntercept", "conserveAmmo"],
  coastalDefense: ["standard", "seaWatch"],
  supply: ["standard", "emergencySupply"],
};

export const SKILL_DEFINITIONS = {
  focusedScan: {
    id: "focusedScan",
    label: "集中スキャン",
    shortLabel: "スキャン",
    description: "近くの未確認敵を1体、ただちに探知します。",
  },
  manualIntercept: {
    id: "manualIntercept",
    label: "手動迎撃",
    shortLabel: "迎撃",
    description: "探知済みのミサイルか航空機を、ただちに1回迎撃します。",
  },
  navalStrike: {
    id: "navalStrike",
    label: "対艦射撃",
    shortLabel: "対艦",
    description: "探知済みの艦艇を、ただちに1回攻撃します。",
  },
  fieldResupply: {
    id: "fieldResupply",
    label: "即時補給",
    shortLabel: "補給",
    description: "残弾が少ない防空隊へ、ただちに迎撃弾を1発補給します。",
  },
};

export const SKILL_BY_TYPE = {
  radar: "focusedScan",
  airDefense: "manualIntercept",
  coastalDefense: "navalStrike",
  supply: "fieldResupply",
};

export const FRIENDLY_UNITS = [
  {
    id: "radar-north",
    type: "radar",
    name: "ノースウォッチ・レーダー",
    shortName: "北部レーダー",
    x: 2,
    y: 2,
    move: 2,
    range: 4,
    role: "敵を探知する。迎撃の目になる重要ユニット。",
  },
  {
    id: "radar-south",
    type: "radar",
    name: "サウスウォッチ・レーダー",
    shortName: "南部レーダー",
    x: 5,
    y: 6,
    move: 2,
    range: 4,
    role: "南側の海域を見張る探知ユニット。",
  },
  {
    id: "air-aster",
    type: "airDefense",
    name: "アスター防空隊",
    shortName: "防空隊A",
    x: 4,
    y: 3,
    move: 1,
    range: 3,
    ammo: 5,
    maxAmmo: 5,
    successRate: 0.7,
    role: "ミサイルと航空機を迎撃する。残弾管理が大切。",
  },
  {
    id: "air-coral",
    type: "airDefense",
    name: "コーラル防空隊",
    shortName: "防空隊B",
    x: 4,
    y: 6,
    move: 1,
    range: 3,
    ammo: 4,
    maxAmmo: 4,
    successRate: 0.7,
    role: "南部の拠点を守る迎撃ユニット。",
  },
  {
    id: "coast-beacon",
    type: "coastalDefense",
    name: "ビーコン沿岸砲隊",
    shortName: "沿岸砲隊",
    x: 7,
    y: 5,
    move: 1,
    range: 4,
    successRate: 0.65,
    role: "敵艦艇を攻撃する。海に近い位置ほど働きやすい。",
  },
  {
    id: "supply-coral",
    type: "supply",
    name: "コーラル補給所",
    shortName: "補給所",
    x: 2,
    y: 6,
    move: 1,
    range: 0,
    role: "3ターンごとに防空隊の迎撃弾を補充する。",
  },
];

export const ENEMY_BLUEPRINTS = {
  missile: {
    type: "missile",
    label: "敵ミサイル",
    speed: 1,
    damage: 14,
  },
  aircraft: {
    type: "aircraft",
    label: "敵航空機",
    speed: 1,
    damage: 10,
  },
  ship: {
    type: "ship",
    label: "敵艦艇",
    speed: 1,
    launchCooldown: 3,
  },
};

export const ENEMY_SPAWN_POINTS = [
  { x: 0, y: 0 },
  { x: 9, y: 0 },
  { x: 0, y: 9 },
  { x: 9, y: 9 },
  { x: 9, y: 4 },
  { x: 0, y: 5 },
];
