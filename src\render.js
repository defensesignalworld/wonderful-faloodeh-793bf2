import {
  CELL_TYPES,
  COMMANDS_BY_TYPE,
  COMMAND_DEFINITIONS,
  DIFFICULTY_LEVELS,
  MAX_TURNS,
  SKILL_BY_TYPE,
  SKILL_DEFINITIONS,
  UNIT_IMAGES,
  UNIT_MARKERS,
  UNIT_TYPE_LABELS,
} from "./gameData.js";
import { areAllFriendliesPlaced, canDeployUnitTo, canMoveFriendlyUnitTo, distance } from "./gameLogic.js";

// Escapes text before inserting it into HTML.
function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// Draws a compact durability or ammo bar.
function meter(current, max, tone = "good") {
  const percent = Math.max(0, Math.min(100, Math.round((current / max) * 100)));
  return `
    <div class="meter" aria-hidden="true">
      <span class="meter__fill meter__fill--${tone}" style="width: ${percent}%"></span>
    </div>
  `;
}

const UNIT_GUIDES = {
  radar: {
    label: "レーダーサイト",
    short: "敵を見つける役。探知できると迎撃しやすくなります。",
    role: "見えない敵を探知する支援ユニットです。防空部隊や沿岸防衛部隊は、探知済みの敵を優先して攻撃します。",
    placement: "守りたい拠点の近く、かつ海側を広く見られる島に置くと働きます。",
    caution: "攻撃力はありません。単独で置くより、防空部隊の近くに置くと強くなります。",
  },
  airDefense: {
    label: "防空部隊",
    short: "ミサイルと航空機を迎撃する主力。弾切れに注意。",
    role: "拠点へ向かうミサイルや航空機を迎撃します。残弾がある限り、範囲内の探知済み目標へ自動で反応します。",
    placement: "重要拠点の1から3マス以内に置くと、到達前の敵を止めやすくなります。",
    caution: "迎撃弾は有限です。補給基地や弾薬節約の指令で長期戦に備えましょう。",
  },
  coastalDefense: {
    label: "沿岸防衛部隊",
    short: "敵艦艇を止める役。海に近いほど強みが出ます。",
    role: "海上から近づく敵艦艇を攻撃します。敵艦艇は放置するとミサイルを発射します。",
    placement: "海に面した島や、敵艦艇の通り道に近い場所へ置くと有効です。",
    caution: "ミサイルや航空機は迎撃できません。防空部隊とは役割が違います。",
  },
  supply: {
    label: "補給基地",
    short: "防空部隊の弾を回復する後方支援。",
    role: "一定ターンごとに防空部隊の迎撃弾を補充します。手動スキルでも弾が少ない部隊をすぐ支援できます。",
    placement: "防空部隊から離しすぎず、でも敵の到達点になりやすい拠点の真上は避けると扱いやすいです。",
    caution: "直接攻撃はできません。守りの継戦能力を伸ばすユニットです。",
  },
};

const THREAT_GUIDES = [
  {
    label: "敵ミサイル",
    body: "拠点へ一直線に進み、到達すると耐久値を削ります。防空部隊で迎撃します。",
  },
  {
    label: "敵航空機",
    body: "レーダーで見つけると防空部隊が対応できます。放置すると拠点へ被害が出ます。",
  },
  {
    label: "敵艦艇",
    body: "海から接近し、数ターン後にミサイルを撃ちます。沿岸防衛部隊で早めに止めます。",
  },
];

const TUTORIAL_STEPS = [
  {
    title: "ようこそ、司令官",
    subtitle: "このゲームの目的",
    body: "Blue Islands Tactics は、20ターンのあいだ重要拠点を守るターン制の防衛ゲームです。拠点の耐久値が0になると敗北です。",
    focus: "まずは「守る場所」と「各ユニットの役割」を覚えれば大丈夫です。",
    bullets: ["20ターン守れば勝利", "重要拠点の耐久値が0で敗北", "現実の作戦ではなく架空の戦略ゲーム"],
  },
  {
    title: "最初は配置から",
    subtitle: "ユニットを選んで島に置く",
    body: "右側のユニットカードを選び、黄色く光る島や拠点マスをクリックして配置します。全ユニットを置くと「防衛開始」が押せます。",
    focus: "防空部隊は拠点の近く、レーダーは広く見える場所、沿岸防衛は海沿いが基本です。",
    bullets: ["黄色い枠は配置できるマス", "選択中ユニットの説明はマップ上に表示", "配置は勝敗に大きく影響"],
  },
  {
    title: "探知してから迎撃",
    subtitle: "レーダーと防空はセットで考える",
    body: "敵は最初から完全には見えません。レーダーが敵を探知すると、防空部隊や沿岸防衛部隊が対応しやすくなります。",
    focus: "レーダーだけでは敵を止められません。防空部隊の範囲と重なるように置くのがコツです。",
    bullets: ["レーダー: 敵を見つける", "防空部隊: ミサイルと航空機を迎撃", "沿岸防衛: 敵艦艇を攻撃"],
  },
  {
    title: "弾切れに注意",
    subtitle: "強い防空も、残弾がないと止められない",
    body: "防空部隊の迎撃弾は有限です。敵が増えると弾切れしやすくなります。補給基地や指令で長期戦に備えましょう。",
    focus: "補給基地は直接攻撃できませんが、20ターン守るための生命線です。",
    bullets: ["防空部隊には残弾数がある", "補給基地は一定ターンごとに弾を補充", "弾薬節約の指令も有効"],
  },
  {
    title: "ターンを進めよう",
    subtitle: "準備が終わったら「次のターン」",
    body: "防衛開始後は、必要に応じて移動・スキル・指令を選びます。最後に「次のターン」を押すと敵出現、移動、探知、迎撃、被害がまとめて進みます。",
    focus: "ログとダメージ数字を見ると、何が起きたか分かります。最初はLv.1かLv.2で配置の感覚をつかみましょう。",
    bullets: ["スキルは1ターン1回", "移動も1ターン1回", "ログで戦況を確認"],
  },
];

// Returns beginner-facing guidance for the current phase.
function getPhaseGuide(state) {
  if (state.status === "deployment") {
    return {
      title: "今やること: 初期配置",
      body: "右のユニットを選び、黄色く光る島や拠点マスをクリックして全ユニットを配置します。置き終わると防衛開始できます。",
    };
  }

  if (state.status === "playing") {
    return {
      title: "今やること: ターン前の判断",
      body: "必要ならユニットを選んでスキル、移動、指令を使い、最後に「次のターン」を押します。敵の移動と迎撃は自動で処理されます。",
    };
  }

  if (state.status === "won") {
    return {
      title: "防衛成功",
      body: "20ターン守り切りました。次は難易度を上げるか、初期配置を変えてより少ない被害を目指せます。",
    };
  }

  return {
    title: "防衛失敗",
    body: "重要拠点の耐久値が0になりました。レーダーと防空部隊を近づけ、補給基地で弾切れを防ぐ配置を試しましょう。",
  };
}

// Reads a plain Japanese guide for a unit type.
function getUnitGuide(unit) {
  return UNIT_GUIDES[unit?.type] ?? {
    label: "ユニット",
    short: "役割を確認してください。",
    role: "選択中のユニットです。",
    placement: "有効範囲を見ながら配置します。",
    caution: "状況に応じて使い分けます。",
  };
}

// Renders one visual unit token. The small text label remains for accessibility and fallback.
function renderToken(kind, label, title = "", unitId = "") {
  const image = UNIT_IMAGES[kind];
  const unitData = unitId ? ` data-unit-id="${escapeHtml(unitId)}"` : "";
  const titleText = title ? ` title="${escapeHtml(title)}"` : "";

  return `
    <span class="token token--${escapeHtml(kind)}"${titleText}${unitData}>
      ${image ? `<img src="${escapeHtml(image)}" alt="" loading="lazy" />` : ""}
      <span class="token__label">${escapeHtml(label)}</span>
    </span>
  `;
}

// Returns the selected friendly unit, if any.
function getSelectedUnit(state, uiState) {
  return state.friendlies.find((unit) => unit.id === uiState.selectedUnitId);
}

// Returns true when a unit is on the tactical board.
function isUnitPlaced(unit) {
  return Number.isInteger(unit?.x) && Number.isInteger(unit?.y);
}

// Shows command-adjusted range for the selected unit preview.
function getPreviewRange(state, unit) {
  const command = state.commands?.[unit.id] ?? "standard";

  if (unit.type === "radar" && command === "wideScan") {
    return unit.range + 1;
  }

  if (unit.type === "coastalDefense" && command === "seaWatch") {
    return unit.range + 1;
  }

  return unit.range;
}

// Reads whether a unit has already moved in this planning window.
function hasMoved(state, unit) {
  return Boolean(state.actions?.[unit.id]?.moved);
}

// Reads whether a unit has already used its skill in this planning window.
function hasUsedSkill(state, unit) {
  return Boolean(state.actions?.[unit.id]?.skillUsed);
}

// Builds the visible tokens that sit on one map tile.
function getCellMarkers(state, x, y) {
  const markers = [];

  state.bases
    .filter((base) => base.x === x && base.y === y)
    .forEach((base) => {
      markers.push({
        kind: "base",
        label: UNIT_MARKERS.base,
        title: `${base.name}: ${base.hp}/${base.maxHp}`,
      });
    });

  state.friendlies
    .filter((unit) => unit.x === x && unit.y === y)
    .forEach((unit) => {
      markers.push({
        kind: unit.type,
        label: UNIT_MARKERS[unit.type],
        title: unit.name,
        unitId: unit.id,
      });
    });

  state.enemies
    .filter((enemy) => enemy.x === x && enemy.y === y)
    .forEach((enemy) => {
      const kind = enemy.detected ? enemy.type : "unknown";
      markers.push({
        kind,
        label: UNIT_MARKERS[kind],
        title: enemy.detected ? enemy.label : "未確認の反応",
      });
    });

  return markers;
}

// Builds short visual effects, such as damage numbers, for one map tile.
function getCellEffects(state, x, y) {
  return (state.effects ?? []).filter((effect) => effect.x === x && effect.y === y);
}

// Renders the 10x10 tactical board.
function renderMap(state, uiState) {
  const selectedUnit = getSelectedUnit(state, uiState);
  const selectedGuide = getUnitGuide(selectedUnit);
  const coachText =
    state.status === "deployment"
      ? "黄色の枠は配置できるマスです。ユニットを選ぶと、置ける場所が光ります。"
      : "青い範囲は選択中ユニットの有効範囲です。敵を探知すると迎撃や攻撃が働きます。";
  const cells = state.map
    .flat()
    .map((cell) => {
      const markers = getCellMarkers(state, cell.x, cell.y);
      const selectedPlaced = isUnitPlaced(selectedUnit);
      const isSelectedCell = selectedPlaced && selectedUnit.x === cell.x && selectedUnit.y === cell.y;
      const isDeployable = selectedUnit ? canDeployUnitTo(state, selectedUnit.id, cell.x, cell.y) : false;
      const isMovable = selectedUnit && uiState.mode === "move" ? canMoveFriendlyUnitTo(state, selectedUnit.id, cell.x, cell.y) : false;
      const previewRange = selectedUnit ? getPreviewRange(state, selectedUnit) : 0;
      const inRange = selectedPlaced && uiState.mode !== "move" && previewRange > 0 && distance(selectedUnit, cell) <= previewRange;
      const classes = [
        "grid-cell",
        `grid-cell--${cell.terrain}`,
        isDeployable ? "grid-cell--deployable" : "",
        isMovable ? "grid-cell--movable" : "",
        inRange ? "grid-cell--range" : "",
        isSelectedCell ? "grid-cell--selected" : "",
      ]
        .filter(Boolean)
        .join(" ");

      const markerHtml = markers
        .map((marker) => {
          return renderToken(marker.kind, marker.label, marker.title, marker.unitId);
        })
        .join("");
      const effectHtml = getCellEffects(state, cell.x, cell.y)
        .map((effect) => {
          const text = effect.text ?? `-${effect.amount}`;
          return `<span class="damage-popup" aria-label="damage ${escapeHtml(effect.amount)}">${escapeHtml(text)}</span>`;
        })
        .join("");

      return `
        <button class="${classes}" data-cell-x="${cell.x}" data-cell-y="${cell.y}" aria-label="x${cell.x + 1} y${cell.y + 1} ${cell.terrain}">
          <span class="tile-top"></span>
          ${cell.terrain === CELL_TYPES.SEA ? '<span class="sea-line"></span>' : ""}
          ${markerHtml}
          ${effectHtml}
        </button>
      `;
    })
    .join("");

  return `
    <section class="map-panel" aria-label="戦術マップ">
      <div class="map-coach">
        <div class="speech-bubble speech-bubble--primary">
          <strong>${escapeHtml(selectedGuide.label)}</strong>
          <span>${escapeHtml(selectedGuide.short)}</span>
        </div>
        <div class="speech-bubble">
          <strong>マップの見方</strong>
          <span>${escapeHtml(coachText)}</span>
        </div>
      </div>
      <div class="map-frame">
        <div class="map-grid">${cells}</div>
      </div>
    </section>
  `;
}

// Renders the operation banner with generated key art.
function renderHero(state) {
  const phaseLabel =
    state.status === "deployment"
      ? "配置フェーズ"
      : state.status === "playing"
        ? "防衛中"
        : state.status === "won"
          ? "防衛成功"
          : "防衛失敗";

  return `
    <header class="hero">
      <div class="hero__content">
        <p class="eyebrow">Fictional Tactical Island Defense</p>
        <h1>Blue Islands Tactics</h1>
        <div class="hero__badges">
          <span>${phaseLabel}</span>
          <span>20ターン防衛</span>
          <span>実在設定なし</span>
        </div>
      </div>
      <div class="turn-card">
        <span>ターン</span>
        <strong>${state.turn} / ${MAX_TURNS}</strong>
      </div>
    </header>
  `;
}

// Renders the always-visible beginner rule summary.
function renderRuleGuide(state) {
  const guide = getPhaseGuide(state);

  return `
    <section class="panel guide-panel">
      <div class="guide-panel__intro">
        <span class="guide-kicker">迷ったらここ</span>
        <div>
          <h2>基本ルール</h2>
          <p>目的は「20ターン、重要拠点を守る」ことです。拠点の耐久値が0になると敗北です。</p>
        </div>
      </div>
      <div class="phase-callout">
        <strong>${escapeHtml(guide.title)}</strong>
        <span>${escapeHtml(guide.body)}</span>
      </div>
      <div class="rule-flow" aria-label="基本的な流れ">
        <div class="rule-step">
          <b>1</b>
          <strong>配置</strong>
          <span>レーダーで見つけ、防空で守り、沿岸で艦艇を止め、補給で弾を保ちます。</span>
        </div>
        <div class="rule-step">
          <b>2</b>
          <strong>準備</strong>
          <span>各ターンの前に、移動・手動スキル・指令を選べます。迷ったら何もせず次へ進めても大丈夫です。</span>
        </div>
        <div class="rule-step">
          <b>3</b>
          <strong>自動処理</strong>
          <span>「次のターン」で敵出現、移動、探知、迎撃、被害、補給がまとめて進みます。</span>
        </div>
        <div class="rule-step">
          <b>4</b>
          <strong>勝敗</strong>
          <span>20ターン守れば勝利。重要拠点の耐久値が0になると敗北です。</span>
        </div>
      </div>
    </section>
  `;
}

// Renders the main command buttons.
function renderCommandStrip(state, uiState = {}) {
  const detectedCount = state.enemies.filter((enemy) => enemy.detected).length;
  const totalEnemyCount = state.enemies.length;
  const placedCount = state.friendlies.filter(isUnitPlaced).length;
  const autoRunning = Boolean(uiState.autoRunning);
  const autoCanStartFromDeployment = state.status === "deployment" && areAllFriendliesPlaced(state);
  const startDisabled = state.status !== "deployment" || !areAllFriendliesPlaced(state) || autoRunning;
  const nextDisabled = state.status !== "playing" || autoRunning;
  const autoDisabled = autoRunning || (state.status !== "playing" && !autoCanStartFromDeployment);
  const autoLabel = autoRunning
    ? "自動進行中..."
    : state.status === "deployment"
      ? "防衛開始して自動進行"
      : "最後まで自動進行";

  return `
    <section class="command-strip">
      <button id="start-defense" class="primary-button" ${startDisabled ? "disabled" : ""}>防衛開始</button>
      <button id="next-turn" class="primary-button primary-button--turn" ${nextDisabled ? "disabled" : ""}>次のターン</button>
      <button id="reset-game" class="secondary-button">リセット</button>
      <button id="open-tutorial" class="secondary-button secondary-button--tutorial">チュートリアル</button>
      <button id="auto-complete" class="primary-button primary-button--auto" ${autoDisabled ? "disabled" : ""}>${autoLabel}</button>
      <div class="intel-card">
        <span>配置済み</span>
        <strong>${placedCount} / ${state.friendlies.length}</strong>
      </div>
      <div class="intel-card">
        <span>敵ユニット</span>
        <strong>${totalEnemyCount}</strong>
      </div>
      <div class="intel-card">
        <span>探知済み</span>
        <strong>${detectedCount}</strong>
      </div>
    </section>
  `;
}

// Shows the selected unit and its tactical meaning.
function renderSelectedUnit(state, uiState) {
  const selectedUnit = getSelectedUnit(state, uiState) ?? state.friendlies[0];
  const guide = getUnitGuide(selectedUnit);
  const command = COMMAND_DEFINITIONS[state.commands?.[selectedUnit.id] ?? "standard"];
  const skill = SKILL_DEFINITIONS[SKILL_BY_TYPE[selectedUnit.type]];
  const previewRange = getPreviewRange(state, selectedUnit);
  const moved = hasMoved(state, selectedUnit);
  const skillUsed = hasUsedSkill(state, selectedUnit);
  const placed = isUnitPlaced(selectedUnit);
  const ammoLine =
    selectedUnit.type === "airDefense"
      ? `<span>残弾 ${selectedUnit.ammo} / ${selectedUnit.maxAmmo}</span>`
      : "";

  return `
    <section class="panel selected-panel">
      <h2>選択中のユニット</h2>
      <div class="selected-unit">
        ${renderToken(selectedUnit.type, UNIT_MARKERS[selectedUnit.type], selectedUnit.name)}
        <div>
          <strong>${escapeHtml(selectedUnit.name)}</strong>
          <p>${escapeHtml(guide.role)}</p>
          <div class="selected-unit__stats">
            <span>${escapeHtml(UNIT_TYPE_LABELS[selectedUnit.type])}</span>
            <span>射程 ${previewRange}</span>
            <span>移動 ${selectedUnit.move ?? 1}</span>
            <span>${placed ? "配置済み" : "未配置"}</span>
            <span>${moved ? "移動済み" : "移動可"}</span>
            <span>${skillUsed ? "スキル済み" : "スキル可"}</span>
            <span>指令 ${escapeHtml(command.shortLabel)}</span>
            <span>技 ${escapeHtml(skill.shortLabel)}</span>
            ${ammoLine}
          </div>
        </div>
      </div>
      <div class="selected-advice">
        <div>
          <strong>配置のコツ</strong>
          <span>${escapeHtml(guide.placement)}</span>
        </div>
        <div>
          <strong>注意点</strong>
          <span>${escapeHtml(guide.caution)}</span>
        </div>
      </div>
    </section>
  `;
}

// Shows clear role explanations for friendly and enemy pieces.
function renderRoleGuide() {
  const friendlyTypes = ["radar", "airDefense", "coastalDefense", "supply"];

  return `
    <section class="panel role-guide-panel">
      <h2>ユニットの役割</h2>
      <p class="panel-note">4種類の味方は、全員が別の仕事をします。防空だけを固めると弾切れし、レーダーだけでは敵を止められません。</p>
      <div class="role-guide-list">
        ${friendlyTypes
          .map((type) => {
            const guide = UNIT_GUIDES[type];
            return `
              <div class="role-guide-row">
                ${renderToken(type, UNIT_MARKERS[type], guide.label)}
                <div>
                  <strong>${escapeHtml(guide.label)}</strong>
                  <span>${escapeHtml(guide.short)}</span>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
      <div class="threat-guide">
        <strong>敵の見方</strong>
        ${THREAT_GUIDES.map(
          (threat) => `
            <span><b>${escapeHtml(threat.label)}</b>${escapeHtml(threat.body)}</span>
          `,
        ).join("")}
      </div>
    </section>
  `;
}

// Renders difficulty selection during deployment.
function renderDifficultyPanel(state) {
  const current = DIFFICULTY_LEVELS.find((difficulty) => difficulty.id === state.difficultyId) ?? DIFFICULTY_LEVELS[1];
  const disabled = state.status !== "deployment";

  return `
    <section class="panel difficulty-panel">
      <h2>難易度</h2>
      <p class="panel-note">配置フェーズ中だけ変更できます。変更すると配置はリセットされます。</p>
      <div class="difficulty-list">
        ${DIFFICULTY_LEVELS.map(
          (difficulty) => `
            <button class="difficulty-card ${difficulty.id === state.difficultyId ? "difficulty-card--active" : ""}" data-difficulty-id="${difficulty.id}" ${disabled ? "disabled" : ""}>
              <strong>Lv.${difficulty.level} ${escapeHtml(difficulty.label)}</strong>
              <span>${escapeHtml(difficulty.description)}</span>
            </button>
          `,
        ).join("")}
      </div>
      <div class="difficulty-summary">
        現在: Lv.${current.level} ${escapeHtml(current.label)}
      </div>
    </section>
  `;
}

// Renders the selected unit's immediate skill button.
function renderSkillPanel(state, uiState) {
  const selectedUnit = getSelectedUnit(state, uiState) ?? state.friendlies[0];
  const skill = SKILL_DEFINITIONS[SKILL_BY_TYPE[selectedUnit.type]];
  const used = hasUsedSkill(state, selectedUnit);
  const disabled = state.status !== "playing" || used;

  return `
    <section class="panel skill-panel">
      <h2>手動スキル</h2>
      <p class="panel-note">${state.status === "deployment" ? "防衛開始後に、ユニットごとの手動スキルを使えます。" : "スキルはユニットごとに1ターン1回だけ使えます。"}</p>
      <button id="use-skill" class="skill-button ${used ? "skill-button--used" : ""}" ${disabled ? "disabled" : ""}>
        <strong>${escapeHtml(skill.label)}</strong>
        <span>${used ? "使用済み" : escapeHtml(skill.description)}</span>
      </button>
    </section>
  `;
}

// Renders movement controls for the selected unit.
function renderMovePanel(state, uiState) {
  const selectedUnit = getSelectedUnit(state, uiState) ?? state.friendlies[0];
  const disabled = state.status !== "playing" || hasMoved(state, selectedUnit);
  const active = uiState.mode === "move";

  return `
    <section class="panel move-panel">
      <h2>移動</h2>
      <p class="panel-note">${state.status === "deployment" ? "配置フェーズでは、盤面クリックで初期配置できます。" : "防衛中は、ユニットごとに1ターン1回だけ移動できます。"}</p>
      <button id="toggle-move-mode" class="move-button ${active ? "move-button--active" : ""}" ${disabled ? "disabled" : ""}>
        ${active ? "移動先を選択中" : "移動モード"}
      </button>
    </section>
  `;
}

// Renders the one-turn command choices for the selected unit.
function renderCommandPanel(state, uiState) {
  const selectedUnit = getSelectedUnit(state, uiState) ?? state.friendlies[0];
  const commandIds = COMMANDS_BY_TYPE[selectedUnit.type] ?? ["standard"];
  const activeCommand = state.commands?.[selectedUnit.id] ?? "standard";
  const disabled = state.status !== "playing";

  return `
    <section class="panel command-panel">
      <h2>ユニット指令</h2>
      <p class="panel-note">${disabled ? "防衛開始後に、このターンの行動方針を選べます。" : "次のターン処理に反映されます。指令は1ターンで通常に戻ります。"}</p>
      <div class="command-list">
        ${commandIds
          .map((commandId) => {
            const command = COMMAND_DEFINITIONS[commandId] ?? COMMAND_DEFINITIONS.standard;
            const active = commandId === activeCommand;
            return `
              <button class="command-card ${active ? "command-card--active" : ""}" data-command-id="${command.id}" ${disabled ? "disabled" : ""}>
                <strong>${escapeHtml(command.label)}</strong>
                <span>${escapeHtml(command.description)}</span>
              </button>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
}

// Renders friendly unit cards that can be selected.
function renderFriendlyUnits(state, uiState) {
  return `
    <section class="panel">
      <h2>配置ユニット</h2>
      <div class="unit-card-list">
        ${state.friendlies
          .map((unit) => {
            const selected = unit.id === uiState.selectedUnitId;
            const guide = getUnitGuide(unit);
            const ammo = unit.type === "airDefense" ? `<small>弾 ${unit.ammo}/${unit.maxAmmo}</small>` : "";
            const command = COMMAND_DEFINITIONS[state.commands?.[unit.id] ?? "standard"];
            const skillState = hasUsedSkill(state, unit) ? "スキル済み" : "スキル可";
            const placeState = isUnitPlaced(unit) ? "配置済み" : "未配置";
            return `
              <button class="unit-card ${selected ? "unit-card--selected" : ""}" data-unit-id="${unit.id}">
                ${renderToken(unit.type, UNIT_MARKERS[unit.type], unit.name)}
                <span>
                  <strong>${escapeHtml(unit.shortName)}</strong>
                  <em>${escapeHtml(UNIT_TYPE_LABELS[unit.type])} / 射程 ${unit.range}</em>
                  <small>${placeState}</small>
                  <small class="unit-card__hint">${escapeHtml(guide.short)}</small>
                  <small>指令 ${escapeHtml(command.shortLabel)}</small>
                  <small>${skillState}</small>
                  ${ammo}
                </span>
              </button>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
}

// Renders base durability.
function renderBases(state) {
  return `
    <section class="panel">
      <h2>重要拠点</h2>
      <div class="stack">
        ${state.bases
          .map(
            (base) => `
              <article class="status-row">
                <div>
                  <strong>${escapeHtml(base.name)}</strong>
                  <span>${base.hp} / ${base.maxHp}</span>
                </div>
                ${meter(base.hp, base.maxHp, base.hp <= 25 ? "danger" : "good")}
              </article>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

// Renders air defense ammo.
function renderAmmo(state) {
  const batteries = state.friendlies.filter((unit) => unit.type === "airDefense");
  return `
    <section class="panel">
      <h2>防空残弾</h2>
      <div class="stack">
        ${batteries
          .map(
            (unit) => `
              <article class="status-row">
                <div>
                  <strong>${escapeHtml(unit.name)}</strong>
                  <span>${unit.ammo} / ${unit.maxAmmo}</span>
                </div>
                ${meter(unit.ammo, unit.maxAmmo, unit.ammo === 0 ? "danger" : "ammo")}
              </article>
            `,
          )
          .join("")}
      </div>
    </section>
  `;
}

// Renders a compact legend for the board tokens.
function renderLegend() {
  return `
    <section class="panel legend-panel">
      <h2>駒の見方</h2>
      <div class="legend-grid">
        <span>${renderToken("radar", "R", "レーダー")} レーダー</span>
        <span>${renderToken("airDefense", "A", "防空")} 防空</span>
        <span>${renderToken("coastalDefense", "C", "沿岸")} 沿岸</span>
        <span>${renderToken("supply", "S", "補給")} 補給</span>
        <span>${renderToken("base", "B", "拠点")} 拠点</span>
        <span>${renderToken("unknown", "?", "未確認")} 未確認</span>
      </div>
    </section>
  `;
}

// Renders the battle log.
function renderLog(state) {
  return `
    <section class="panel log-panel">
      <h2>戦況ログ</h2>
      <ol class="log-list">
        ${state.logs
          .map(
            (log) => `
              <li class="log-item log-item--${escapeHtml(log.tone)}">
                <span>T${log.turn}</span>
                <p>${escapeHtml(log.text)}</p>
              </li>
            `,
          )
          .join("")}
      </ol>
    </section>
  `;
}

// Renders a skippable first-time tutorial overlay.
function renderTutorialOverlay(uiState = {}) {
  if (!uiState.tutorialOpen) {
    return "";
  }

  const stepIndex = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, uiState.tutorialStep ?? 0));
  const step = TUTORIAL_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;

  return `
    <div class="tutorial-overlay" role="dialog" aria-modal="true" aria-label="チュートリアル">
      <section class="tutorial-card">
        <div class="tutorial-card__media" aria-hidden="true">
          <div class="tutorial-mini-map">
            <span class="tutorial-mini-map__sea"></span>
            <span class="tutorial-mini-map__island"></span>
            <span class="tutorial-mini-map__base">B</span>
            <span class="tutorial-mini-map__radar">R</span>
            <span class="tutorial-mini-map__air">A</span>
            <span class="tutorial-mini-map__enemy">!</span>
          </div>
        </div>
        <div class="tutorial-card__content">
          <div class="tutorial-card__topline">
            <span>チュートリアル ${stepIndex + 1} / ${TUTORIAL_STEPS.length}</span>
            <button class="tutorial-skip" data-tutorial-action="skip">スキップ</button>
          </div>
          <h2>${escapeHtml(step.title)}</h2>
          <p class="tutorial-subtitle">${escapeHtml(step.subtitle)}</p>
          <p class="tutorial-body">${escapeHtml(step.body)}</p>
          <div class="tutorial-focus">
            <strong>ポイント</strong>
            <span>${escapeHtml(step.focus)}</span>
          </div>
          <ul class="tutorial-bullets">
            ${step.bullets.map((bullet) => `<li>${escapeHtml(bullet)}</li>`).join("")}
          </ul>
          <div class="tutorial-progress" aria-hidden="true">
            ${TUTORIAL_STEPS.map(
              (_, index) => `<span class="${index === stepIndex ? "tutorial-progress__dot--active" : ""}"></span>`,
            ).join("")}
          </div>
          <div class="tutorial-actions">
            <button class="secondary-button" data-tutorial-action="back" ${isFirst ? "disabled" : ""}>戻る</button>
            <button class="primary-button" data-tutorial-action="${isLast ? "finish" : "next"}">
              ${isLast ? "ゲームを始める" : "次へ"}
            </button>
          </div>
        </div>
      </section>
    </div>
  `;
}

// Shows the final result after victory or defeat.
function renderOutcome(state) {
  if (state.status === "deployment" || state.status === "playing") {
    return "";
  }

  const message =
    state.status === "won"
      ? "20ターンの防衛に成功しました。"
      : "重要拠点が失われ、防衛作戦は終了しました。";

  return `<div class="outcome outcome--${state.status}">${message}</div>`;
}

// Converts the whole game state into the browser UI.
export function renderApp(state, uiState = {}) {
  return `
    <main class="app-shell">
      ${renderHero(state)}
      ${renderOutcome(state)}
      ${renderCommandStrip(state, uiState)}
      ${renderRuleGuide(state)}

      <section class="game-layout">
        <div class="left-column">
          ${renderMap(state, uiState)}
          ${renderLegend()}
        </div>
        <aside class="side-panel">
          ${renderDifficultyPanel(state)}
          ${renderSelectedUnit(state, uiState)}
          ${renderRoleGuide()}
          ${renderSkillPanel(state, uiState)}
          ${renderMovePanel(state, uiState)}
          ${renderCommandPanel(state, uiState)}
          ${renderFriendlyUnits(state, uiState)}
          ${renderBases(state)}
          ${renderAmmo(state)}
          ${renderLog(state)}
        </aside>
      </section>
      ${renderTutorialOverlay(uiState)}
    </main>
  `;
}
