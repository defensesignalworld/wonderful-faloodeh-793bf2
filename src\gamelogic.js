import {
  BASES,
  CELL_TYPES,
  COMMANDS_BY_TYPE,
  COMMAND_DEFINITIONS,
  DEFAULT_DIFFICULTY_ID,
  DEPLOYABLE_TERRAINS,
  DIFFICULTY_LEVELS,
  ENEMY_BLUEPRINTS,
  ENEMY_SPAWN_POINTS,
  FRIENDLY_UNITS,
  MAP_SIZE,
  MAP_TEMPLATE,
  MAX_TURNS,
  SKILL_BY_TYPE,
  SKILL_DEFINITIONS,
  SUPPLY_AMOUNT,
  SUPPLY_INTERVAL,
  TERRAIN_FROM_SYMBOL,
} from "./gameData.js";

// Manhattan distance keeps range rules simple and easy to read.
export function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Converts the text map into cells used by both logic and rendering.
export function createMap() {
  return MAP_TEMPLATE.map((row, y) =>
    [...row].map((symbol, x) => ({
      x,
      y,
      terrain: TERRAIN_FROM_SYMBOL[symbol],
    })),
  );
}

// Finds a difficulty config, falling back to standard.
export function getDifficulty(difficultyId) {
  return (
    DIFFICULTY_LEVELS.find((difficulty) => difficulty.id === difficultyId) ??
    DIFFICULTY_LEVELS.find((difficulty) => difficulty.id === DEFAULT_DIFFICULTY_ID)
  );
}

// Returns true when every friendly unit is on the board.
export function areAllFriendliesPlaced(state) {
  return state.friendlies.every((unit) => Number.isInteger(unit.x) && Number.isInteger(unit.y));
}

// Creates a fresh game, beginning in the deployment phase.
export function createInitialState(difficultyId = DEFAULT_DIFFICULTY_ID) {
  const difficulty = getDifficulty(difficultyId);
  const friendlies = FRIENDLY_UNITS.map((unit) => ({ ...unit, x: null, y: null }));

  return {
    turn: 0,
    status: "deployment",
    difficultyId: difficulty.id,
    map: createMap(),
    bases: BASES.map((base) => ({
      ...base,
      maxHp: Math.round(base.maxHp * difficulty.baseHpMultiplier),
      hp: Math.round(base.maxHp * difficulty.baseHpMultiplier),
    })),
    friendlies,
    commands: Object.fromEntries(friendlies.map((unit) => [unit.id, "standard"])),
    actions: Object.fromEntries(friendlies.map((unit) => [unit.id, { moved: false }])),
    enemies: [],
    nextEnemyId: 1,
    effects: [],
    logs: [
      {
        turn: 0,
        text: `配置フェーズです。難易度「${difficulty.label}」で、ユニットを島や拠点のマスへ配置してください。`,
        tone: "info",
      },
    ],
  };
}

// Adds a log entry and keeps the list short.
function addLog(logs, turn, text, tone = "info") {
  return [{ turn, text, tone }, ...logs].slice(0, 14);
}

// Changes difficulty during deployment and clears current placement.
export function changeDifficulty(state, difficultyId) {
  if (state.status !== "deployment") {
    return state;
  }

  const nextState = createInitialState(difficultyId);
  return {
    ...nextState,
    logs: addLog(nextState.logs, 0, "難易度を変更したため、配置をリセットしました。", "info"),
  };
}

// Reads a unit command safely, falling back to standard.
function getUnitCommand(state, unit) {
  return state.commands?.[unit.id] ?? "standard";
}

// Some commands temporarily change a unit's range.
function getEffectiveRange(state, unit) {
  const command = getUnitCommand(state, unit);

  if (unit.type === "radar" && command === "wideScan") {
    return unit.range + 1;
  }

  if (unit.type === "coastalDefense" && command === "seaWatch") {
    return unit.range + 1;
  }

  return unit.range;
}

// Some commands temporarily change success rates.
function getEffectiveSuccessRate(state, unit) {
  const command = getUnitCommand(state, unit);
  const baseRate = unit.successRate ?? 0;

  if (unit.type === "airDefense" && command === "focusIntercept") {
    return Math.min(0.9, baseRate + 0.15);
  }

  if (unit.type === "airDefense" && command === "conserveAmmo") {
    return Math.max(0.1, baseRate - 0.05);
  }

  if (unit.type === "coastalDefense" && command === "seaWatch") {
    return Math.min(0.9, baseRate + 0.15);
  }

  return baseRate;
}

// Air defense can be ordered to save ammo by ignoring aircraft.
function canAirDefenseEngage(state, battery, enemy) {
  const command = getUnitCommand(state, battery);

  if (command === "conserveAmmo") {
    return enemy.type === "missile";
  }

  return enemy.type === "missile" || enemy.type === "aircraft";
}

// Builds a fresh action state for a new player planning window.
function resetActions(friendlies) {
  return Object.fromEntries(friendlies.map((unit) => [unit.id, { moved: false, skillUsed: false }]));
}

// Returns true when a unit has been placed on the board.
function isUnitPlaced(unit) {
  return Number.isInteger(unit.x) && Number.isInteger(unit.y);
}

// Finds the terrain cell at a coordinate.
export function getCell(state, x, y) {
  if (x < 0 || y < 0 || x >= MAP_SIZE || y >= MAP_SIZE) {
    return undefined;
  }

  return state.map[y][x];
}

// Returns true when a friendly unit can move to a tile during the defense phase.
export function canMoveFriendlyUnitTo(state, unitId, x, y) {
  if (state.status !== "playing") {
    return false;
  }

  const unit = state.friendlies.find((friendly) => friendly.id === unitId);
  const cell = getCell(state, x, y);

  if (!unit || !isUnitPlaced(unit) || !cell || !DEPLOYABLE_TERRAINS.includes(cell.terrain)) {
    return false;
  }

  if (unit.x === x && unit.y === y) {
    return false;
  }

  if (state.actions?.[unitId]?.moved) {
    return false;
  }

  if (distance(unit, { x, y }) > (unit.move ?? 1)) {
    return false;
  }

  const occupiedByOtherFriendly = state.friendlies.some(
    (friendly) => friendly.id !== unitId && friendly.x === x && friendly.y === y,
  );
  const occupiedByEnemy = state.enemies.some((enemy) => enemy.x === x && enemy.y === y);

  return !occupiedByOtherFriendly && !occupiedByEnemy;
}

// Sets a one-turn command for a friendly unit.
export function setUnitCommand(state, unitId, commandId) {
  if (state.status !== "playing") {
    return state;
  }

  const unit = state.friendlies.find((friendly) => friendly.id === unitId);
  const allowedCommands = unit ? (COMMANDS_BY_TYPE[unit.type] ?? ["standard"]) : [];

  if (!unit || !allowedCommands.includes(commandId)) {
    return state;
  }

  const command = COMMAND_DEFINITIONS[commandId] ?? COMMAND_DEFINITIONS.standard;

  return {
    ...state,
    commands: {
      ...state.commands,
      [unitId]: commandId,
    },
    logs: addLog(state.logs, state.turn, `${unit.shortName}に「${command.label}」を指示しました。`, "info"),
  };
}

// Moves a friendly unit once during the defense phase.
export function moveFriendlyDuringBattle(state, unitId, x, y) {
  const unit = state.friendlies.find((friendly) => friendly.id === unitId);

  if (!unit) {
    return state;
  }

  if (!canMoveFriendlyUnitTo(state, unitId, x, y)) {
    return {
      ...state,
      logs: addLog(state.logs, state.turn, `${unit.shortName}はそのマスへ移動できません。`, "warning"),
    };
  }

  return {
    ...state,
    friendlies: state.friendlies.map((friendly) =>
      friendly.id === unitId ? { ...friendly, x, y } : friendly,
    ),
    actions: {
      ...state.actions,
      [unitId]: {
        ...(state.actions?.[unitId] ?? {}),
        moved: true,
      },
    },
    logs: addLog(state.logs, state.turn, `${unit.shortName}が移動しました。`, "success"),
  };
}

// Marks a unit skill as used for the current planning window.
function markSkillUsed(state, unitId) {
  return {
    ...state,
    actions: {
      ...state.actions,
      [unitId]: {
        ...(state.actions?.[unitId] ?? {}),
        skillUsed: true,
      },
    },
  };
}

// Finds the best air target for a manual intercept.
function findAirDefenseTarget(state, battery) {
  return state.enemies
    .filter((enemy) => enemy.detected && canAirDefenseEngage(state, battery, enemy))
    .filter((enemy) => distance(battery, enemy) <= getEffectiveRange(state, battery))
    .sort((a, b) => {
      const priorityA = a.type === "missile" ? 0 : 1;
      const priorityB = b.type === "missile" ? 0 : 1;
      return priorityA - priorityB || distance(battery, a) - distance(battery, b);
    })[0];
}

// Uses the selected unit's immediate skill.
export function useUnitSkill(state, unitId, random = Math.random) {
  if (state.status !== "playing") {
    return state;
  }

  const unit = state.friendlies.find((friendly) => friendly.id === unitId);
  const skillId = unit ? SKILL_BY_TYPE[unit.type] : undefined;
  const skill = skillId ? SKILL_DEFINITIONS[skillId] : undefined;

  if (!unit || !skill || state.actions?.[unitId]?.skillUsed) {
    return state;
  }

  if (skillId === "focusedScan") {
    const target = state.enemies
      .filter((enemy) => !enemy.detected)
      .filter((enemy) => distance(unit, enemy) <= getEffectiveRange(state, unit) + 2)
      .sort((a, b) => distance(unit, a) - distance(unit, b))[0];

    if (!target) {
      return {
        ...state,
        logs: addLog(state.logs, state.turn, `${unit.shortName}の集中スキャン範囲に未確認敵はいません。`, "info"),
      };
    }

    const nextState = {
      ...state,
      enemies: state.enemies.map((enemy) => (enemy.id === target.id ? { ...enemy, detected: true } : enemy)),
      logs: addLog(state.logs, state.turn, `${unit.shortName}が${target.label}を集中スキャンで探知しました。`, "success"),
    };
    return markSkillUsed(nextState, unitId);
  }

  if (skillId === "manualIntercept") {
    if (unit.ammo <= 0) {
      return {
        ...state,
        logs: addLog(state.logs, state.turn, `${unit.shortName}は残弾なし。手動迎撃できません。`, "danger"),
      };
    }

    const target = findAirDefenseTarget(state, unit);
    if (!target) {
      return {
        ...state,
        logs: addLog(state.logs, state.turn, `${unit.shortName}の射程内に手動迎撃できる敵はいません。`, "info"),
      };
    }

    const friendlies = state.friendlies.map((friendly) =>
      friendly.id === unitId ? { ...friendly, ammo: friendly.ammo - 1 } : friendly,
    );
    const hit = random() <= getEffectiveSuccessRate(state, unit);
    const nextState = {
      ...state,
      friendlies,
      enemies: hit ? state.enemies.filter((enemy) => enemy.id !== target.id) : state.enemies,
      logs: addLog(
        state.logs,
        state.turn,
        hit ? `${unit.shortName}が${target.label}を手動迎撃しました。` : `${unit.shortName}の手動迎撃は失敗しました。`,
        hit ? "success" : "danger",
      ),
    };
    return markSkillUsed(nextState, unitId);
  }

  if (skillId === "navalStrike") {
    const target = state.enemies
      .filter((enemy) => enemy.detected && enemy.type === "ship")
      .filter((enemy) => distance(unit, enemy) <= getEffectiveRange(state, unit))
      .sort((a, b) => distance(unit, a) - distance(unit, b))[0];

    if (!target) {
      return {
        ...state,
        logs: addLog(state.logs, state.turn, `${unit.shortName}の射程内に探知済み艦艇はいません。`, "info"),
      };
    }

    const hit = random() <= getEffectiveSuccessRate(state, unit);
    const nextState = {
      ...state,
      enemies: hit ? state.enemies.filter((enemy) => enemy.id !== target.id) : state.enemies,
      logs: addLog(
        state.logs,
        state.turn,
        hit ? `${unit.shortName}が${target.label}へ対艦射撃を命中させました。` : `${unit.shortName}の対艦射撃は外れました。`,
        hit ? "success" : "danger",
      ),
    };
    return markSkillUsed(nextState, unitId);
  }

  if (skillId === "fieldResupply") {
    const target = state.friendlies
      .filter((friendly) => friendly.type === "airDefense" && friendly.ammo < friendly.maxAmmo)
      .sort((a, b) => a.ammo / a.maxAmmo - b.ammo / b.maxAmmo)[0];

    if (!target) {
      return {
        ...state,
        logs: addLog(state.logs, state.turn, `${unit.shortName}の即時補給先はありません。`, "info"),
      };
    }

    const before = target.ammo;
    const nextState = {
      ...state,
      friendlies: state.friendlies.map((friendly) =>
        friendly.id === target.id ? { ...friendly, ammo: Math.min(friendly.maxAmmo, friendly.ammo + 1) } : friendly,
      ),
      logs: addLog(state.logs, state.turn, `${unit.shortName}が${target.shortName}へ即時補給。迎撃弾 ${before} -> ${before + 1}。`, "success"),
    };
    return markSkillUsed(nextState, unitId);
  }

  return state;
}

// Returns true when a friendly unit can be placed on this cell.
export function canDeployUnitTo(state, unitId, x, y) {
  if (state.status !== "deployment") {
    return false;
  }

  const unit = state.friendlies.find((friendly) => friendly.id === unitId);
  const cell = getCell(state, x, y);

  if (!unit || !cell || !DEPLOYABLE_TERRAINS.includes(cell.terrain)) {
    return false;
  }

  const occupiedByOtherFriendly = state.friendlies.some(
    (friendly) => friendly.id !== unitId && friendly.x === x && friendly.y === y,
  );

  return !occupiedByOtherFriendly;
}

// Moves a friendly unit during deployment, if the destination is valid.
export function moveFriendlyUnit(state, unitId, x, y) {
  const unit = state.friendlies.find((friendly) => friendly.id === unitId);

  if (!unit) {
    return state;
  }

  if (!canDeployUnitTo(state, unitId, x, y)) {
    return {
      ...state,
      logs: addLog(state.logs, state.turn, `${unit.shortName}はそのマスへ配置できません。`, "warning"),
    };
  }

  return {
    ...state,
    friendlies: state.friendlies.map((friendly) =>
      friendly.id === unitId ? { ...friendly, x, y } : friendly,
    ),
    logs: addLog(state.logs, state.turn, `${unit.shortName}を配置しました。`, "success"),
  };
}

// Ends deployment and begins the turn-based defense.
export function startDefense(state) {
  if (state.status !== "deployment") {
    return state;
  }

  if (!areAllFriendliesPlaced(state)) {
    return {
      ...state,
      logs: addLog(state.logs, state.turn, "すべてのユニットを配置するまで防衛開始できません。", "warning"),
    };
  }

  return {
    ...state,
    status: "playing",
    actions: resetActions(state.friendlies),
    logs: addLog(state.logs, state.turn, "防衛開始。20ターンの間、重要拠点を守ります。", "info"),
  };
}

// Picks one item from a list.
function pickRandom(items, random) {
  return items[Math.floor(random() * items.length)];
}

// Finds the closest surviving base.
function findNearestBase(from, bases) {
  return [...bases]
    .filter((base) => base.hp > 0)
    .sort((a, b) => distance(from, a) - distance(from, b))[0];
}

// Creates one abstract fictional enemy unit.
function createEnemy(type, state, random, originOverride) {
  const origin = originOverride ?? pickRandom(ENEMY_SPAWN_POINTS, random);
  const targetBase = findNearestBase(origin, state.bases);
  const blueprint = ENEMY_BLUEPRINTS[type];
  const difficulty = getDifficulty(state.difficultyId);

  return {
    id: `red-${state.nextEnemyId}`,
    ...blueprint,
    damage: blueprint.damage ? Math.round(blueprint.damage * difficulty.damageMultiplier) : undefined,
    x: origin.x,
    y: origin.y,
    targetBaseId: targetBase.id,
    detected: false,
    turnsToLaunch: blueprint.launchCooldown ?? 0,
  };
}

// Applies command effects that happen before enemies move and fight.
function resolveCommandPreparations(state) {
  let logs = state.logs;
  const friendlies = state.friendlies.map((unit) => ({ ...unit }));

  state.friendlies
    .filter((unit) => unit.type === "supply" && getUnitCommand(state, unit) === "emergencySupply")
    .forEach((unit) => {
      const target = friendlies
        .filter((friendly) => friendly.type === "airDefense" && friendly.ammo < friendly.maxAmmo)
        .sort((a, b) => a.ammo / a.maxAmmo - b.ammo / b.maxAmmo)[0];

      if (!target) {
        logs = addLog(logs, state.turn, `${unit.shortName}の緊急補給先はありませんでした。`, "info");
        return;
      }

      const before = target.ammo;
      target.ammo = Math.min(target.maxAmmo, target.ammo + 1);
      logs = addLog(logs, state.turn, `${unit.shortName}が${target.shortName}へ緊急補給。迎撃弾 ${before} -> ${target.ammo}。`, "success");
    });

  state.friendlies
    .filter((unit) => unit.type === "radar" && getUnitCommand(state, unit) === "wideScan")
    .forEach((unit) => {
      logs = addLog(logs, state.turn, `${unit.shortName}が広域捜索を開始。探知範囲 +1。`, "info");
    });

  return { ...state, friendlies, logs };
}

// Commands are one-turn choices, so they reset after the turn resolves.
function clearCommands(state) {
  return {
    ...state,
    commands: Object.fromEntries(state.friendlies.map((unit) => [unit.id, "standard"])),
  };
}

// Restores movement rights after the turn is resolved.
function refreshActions(state) {
  return {
    ...state,
    actions: resetActions(state.friendlies),
  };
}

// Decides which enemies appear this turn.
function spawnEnemies(state, random) {
  let enemies = [...state.enemies];
  let logs = state.logs;
  let nextEnemyId = state.nextEnemyId;
  const workingState = { ...state, enemies, logs, nextEnemyId };
  const difficulty = getDifficulty(state.difficultyId);
  const chance = (baseChance) => Math.min(0.92, baseChance * difficulty.spawnMultiplier);

  const spawn = (type, reason) => {
    const enemy = createEnemy(type, workingState, random);
    enemies = [...enemies, enemy];
    workingState.enemies = enemies;
    workingState.nextEnemyId += 1;
    nextEnemyId = workingState.nextEnemyId;
    logs = addLog(logs, state.turn, `${enemy.label}が外洋に出現しました。${reason}`, "warning");
  };

  if (state.turn === 1 || state.turn % 3 === 0 || random() < chance(0.28 + state.turn * 0.01)) {
    spawn("missile", "拠点へ向かっています。");
  }

  if (state.turn >= 2 && (state.turn % 4 === 0 || random() < chance(0.22))) {
    spawn("aircraft", "低空で接近中です。");
  }

  if (state.turn >= 4 && (state.turn % 5 === 0 || random() < chance(0.16))) {
    spawn("ship", "海上補給線に圧力をかけています。");
  }

  if (state.turn >= 6 && difficulty.level >= 4 && random() < chance(0.12)) {
    spawn(random() < 0.5 ? "missile" : "aircraft", "高難度の追加攻勢です。");
  }

  return {
    ...state,
    enemies,
    logs,
    nextEnemyId,
  };
}

// Moves a unit one tile toward its target.
function stepToward(unit, target) {
  const next = { ...unit };
  const dx = target.x - unit.x;
  const dy = target.y - unit.y;

  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) {
    next.x += Math.sign(dx);
  } else if (dy !== 0) {
    next.y += Math.sign(dy);
  }

  next.x = Math.max(0, Math.min(MAP_SIZE - 1, next.x));
  next.y = Math.max(0, Math.min(MAP_SIZE - 1, next.y));
  return next;
}

// Moves enemies. Ships stay on sea tiles.
function moveEnemies(state) {
  const enemies = state.enemies.map((enemy) => {
    const target = state.bases.find((base) => base.id === enemy.targetBaseId) ?? findNearestBase(enemy, state.bases);
    const next = stepToward(enemy, target);

    if (enemy.type === "ship" && state.map[next.y][next.x].terrain !== CELL_TYPES.SEA) {
      return enemy;
    }

    return next;
  });

  return { ...state, enemies };
}

// Lets ships periodically launch missiles.
function launchShipMissiles(state, random) {
  let logs = state.logs;
  let nextEnemyId = state.nextEnemyId;
  const launchedMissiles = [];
  const enemies = state.enemies.map((enemy) => {
    if (enemy.type !== "ship") {
      return enemy;
    }

    const turnsToLaunch = enemy.turnsToLaunch - 1;
    if (turnsToLaunch > 0) {
      return { ...enemy, turnsToLaunch };
    }

    const missile = createEnemy("missile", { ...state, nextEnemyId }, random, { x: enemy.x, y: enemy.y });
    const targetBase = state.bases.find((base) => base.id === missile.targetBaseId);
    launchedMissiles.push(missile);
    nextEnemyId += 1;
    logs = addLog(logs, state.turn, `${enemy.label}が${targetBase?.name ?? "拠点"}へミサイルを発射しました。`, "warning");
    return { ...enemy, turnsToLaunch: ENEMY_BLUEPRINTS.ship.launchCooldown };
  });

  return {
    ...state,
    enemies: [...enemies, ...launchedMissiles],
    logs,
    nextEnemyId,
  };
}

// Marks enemies detected by radar coverage.
function detectEnemies(state) {
  let logs = state.logs;
  const radars = state.friendlies.filter((unit) => unit.type === "radar");
  const enemies = state.enemies.map((enemy) => {
    const wasDetected = enemy.detected;
    const isDetected = radars.some((radar) => distance(radar, enemy) <= getEffectiveRange(state, radar));

    if (!wasDetected && isDetected) {
      logs = addLog(logs, state.turn, `レーダーが${enemy.label}を探知しました。`, "info");
    }

    return {
      ...enemy,
      detected: isDetected,
    };
  });

  return { ...state, enemies, logs };
}

// Air defense batteries intercept detected missiles and aircraft.
function resolveAirDefense(state, random) {
  let logs = state.logs;
  let enemies = [...state.enemies];
  const friendlies = state.friendlies.map((unit) => ({ ...unit }));

  friendlies
    .filter((unit) => unit.type === "airDefense")
    .forEach((battery) => {
      const target = enemies
        .filter((enemy) => enemy.detected && canAirDefenseEngage(state, battery, enemy))
        .filter((enemy) => distance(battery, enemy) <= getEffectiveRange(state, battery))
        .sort((a, b) => {
          const priorityA = a.type === "missile" ? 0 : 1;
          const priorityB = b.type === "missile" ? 0 : 1;
          return priorityA - priorityB || distance(battery, a) - distance(battery, b);
        })[0];

      if (!target) {
        return;
      }

      if (battery.ammo <= 0) {
        logs = addLog(logs, state.turn, `${battery.name}は残弾なし。${target.label}を迎撃できません。`, "danger");
        return;
      }

      battery.ammo -= 1;
      if (random() <= getEffectiveSuccessRate(state, battery)) {
        enemies = enemies.filter((enemy) => enemy.id !== target.id);
        logs = addLog(logs, state.turn, `${battery.name}が${target.label}を迎撃しました。`, "success");
      } else {
        logs = addLog(logs, state.turn, `${battery.name}の迎撃は失敗しました。`, "danger");
      }
    });

  return { ...state, friendlies, enemies, logs };
}

// Coastal batteries attack detected ships.
function resolveCoastalDefense(state, random) {
  let logs = state.logs;
  let enemies = [...state.enemies];

  state.friendlies
    .filter((unit) => unit.type === "coastalDefense")
    .forEach((battery) => {
      const target = enemies
        .filter((enemy) => enemy.detected && enemy.type === "ship")
        .filter((enemy) => distance(battery, enemy) <= getEffectiveRange(state, battery))
        .sort((a, b) => distance(battery, a) - distance(battery, b))[0];

      if (!target) {
        return;
      }

      if (random() <= getEffectiveSuccessRate(state, battery)) {
        enemies = enemies.filter((enemy) => enemy.id !== target.id);
        logs = addLog(logs, state.turn, `${battery.name}が${target.label}を撃退しました。`, "success");
      } else {
        logs = addLog(logs, state.turn, `${battery.name}は${target.label}を止められませんでした。`, "danger");
      }
    });

  return { ...state, enemies, logs };
}

// Applies damage when enemies reach a base.
function resolveBaseDamage(state) {
  let logs = state.logs;
  let bases = state.bases.map((base) => ({ ...base }));
  let effects = state.effects ?? [];
  const remainingEnemies = [];

  state.enemies.forEach((enemy) => {
    const targetIndex = bases.findIndex((base) => base.id === enemy.targetBaseId);
    const target = bases[targetIndex];

    if (target && enemy.x === target.x && enemy.y === target.y && enemy.damage) {
      const nextHp = Math.max(0, target.hp - enemy.damage);
      bases[targetIndex] = { ...target, hp: nextHp };
      effects = [
        ...effects,
        {
          id: `damage-${state.turn}-${enemy.id}`,
          type: "damage",
          x: target.x,
          y: target.y,
          amount: enemy.damage,
          text: `-${enemy.damage}`,
        },
      ];
      logs = addLog(logs, state.turn, `${enemy.label}が${target.name}に到達。耐久値 -${enemy.damage}。`, "danger");
    } else {
      remainingEnemies.push(enemy);
    }
  });

  return { ...state, bases, enemies: remainingEnemies, logs, effects };
}

// Resupplies air defense ammo every few turns.
function resolveSupply(state) {
  if (state.turn % SUPPLY_INTERVAL !== 0) {
    return state;
  }

  let logs = state.logs;
  const friendlies = state.friendlies.map((unit) => {
    if (unit.type !== "airDefense") {
      return unit;
    }

    const before = unit.ammo;
    const ammo = Math.min(unit.maxAmmo, unit.ammo + SUPPLY_AMOUNT);
    if (ammo > before) {
      logs = addLog(logs, state.turn, `${unit.name}へ補給完了。迎撃弾 ${before} -> ${ammo}。`, "success");
    }
    return { ...unit, ammo };
  });

  return { ...state, friendlies, logs };
}

// Checks win and loss conditions.
function resolveVictory(state) {
  if (state.bases.some((base) => base.hp <= 0)) {
    return {
      ...state,
      status: "lost",
      logs: addLog(state.logs, state.turn, "重要拠点が失われました。防衛失敗です。", "danger"),
    };
  }

  if (state.turn >= MAX_TURNS) {
    return {
      ...state,
      status: "won",
      logs: addLog(state.logs, state.turn, "20ターンを守り切りました。防衛成功です。", "success"),
    };
  }

  return state;
}

// Main turn flow called by the Next Turn button.
export function advanceTurn(currentState, random = Math.random) {
  if (currentState.status !== "playing") {
    return currentState;
  }

  let state = {
    ...currentState,
    turn: currentState.turn + 1,
    effects: [],
    logs: addLog(currentState.logs, currentState.turn + 1, `ターン${currentState.turn + 1}開始。`, "info"),
  };

  state = resolveCommandPreparations(state);
  state = spawnEnemies(state, random);
  state = moveEnemies(state);
  state = launchShipMissiles(state, random);
  state = detectEnemies(state);
  state = resolveAirDefense(state, random);
  state = resolveCoastalDefense(state, random);
  state = resolveBaseDamage(state);
  state = resolveSupply(state);
  state = resolveVictory(state);
  state = clearCommands(state);
  state = refreshActions(state);

  return state;
}
