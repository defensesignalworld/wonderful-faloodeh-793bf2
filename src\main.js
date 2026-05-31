import {
  advanceTurn,
  changeDifficulty,
  createInitialState,
  moveFriendlyDuringBattle,
  moveFriendlyUnit,
  setUnitCommand,
  startDefense,
  useUnitSkill,
} from "./gameLogic.js";
import { renderApp } from "./render.js";

const app = document.querySelector("#app");
const TUTORIAL_STEP_COUNT = 5;
const AUTO_TURN_DELAY_MS = 450;
let autoRunId = 0;

let gameState = createInitialState();
let uiState = {
  selectedUnitId: gameState.friendlies[0]?.id,
  mode: "select",
  tutorialOpen: true,
  tutorialStep: 0,
  autoRunning: false,
};

// Waits briefly so automatic turn progress remains visible.
function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

// Closes the tutorial for the current play session.
function closeTutorial() {
  uiState = {
    ...uiState,
    tutorialOpen: false,
  };
  render();
}

// Stops any active automatic turn sequence.
function stopAutoRun() {
  autoRunId += 1;
  uiState = {
    ...uiState,
    autoRunning: false,
  };
}

// Advances turns until victory or defeat, updating the screen between turns.
async function runAutoComplete() {
  if (uiState.autoRunning) {
    return;
  }

  if (gameState.status === "deployment") {
    gameState = startDefense(gameState);
  }

  if (gameState.status !== "playing") {
    render();
    return;
  }

  const runId = autoRunId + 1;
  autoRunId = runId;
  uiState = {
    ...uiState,
    autoRunning: true,
    mode: "select",
    tutorialOpen: false,
  };
  render();

  while (runId === autoRunId && gameState.status === "playing") {
    await wait(AUTO_TURN_DELAY_MS);

    if (runId !== autoRunId || gameState.status !== "playing") {
      break;
    }

    gameState = advanceTurn(gameState);
    uiState = {
      ...uiState,
      mode: "select",
    };
    render();
  }

  if (runId === autoRunId) {
    uiState = {
      ...uiState,
      autoRunning: false,
      mode: "select",
    };
    render();
  }
}

// Renders the current game and reconnects all click handlers.
function render() {
  app.innerHTML = renderApp(gameState, uiState);

  document.querySelector("#start-defense").addEventListener("click", () => {
    gameState = startDefense(gameState);
    uiState = {
      ...uiState,
      mode: "select",
    };
    render();
  });

  document.querySelector("#next-turn").addEventListener("click", () => {
    if (uiState.autoRunning) {
      return;
    }

    gameState = advanceTurn(gameState);
    uiState = {
      ...uiState,
      mode: "select",
    };
    render();
  });

  document.querySelector("#auto-complete").addEventListener("click", () => {
    runAutoComplete();
  });

  document.querySelector("#reset-game").addEventListener("click", () => {
    stopAutoRun();
    gameState = createInitialState(gameState.difficultyId);
    uiState = {
      ...uiState,
      selectedUnitId: gameState.friendlies[0]?.id,
      mode: "select",
    };
    render();
  });

  document.querySelector("#open-tutorial").addEventListener("click", () => {
    uiState = {
      ...uiState,
      tutorialOpen: true,
      tutorialStep: 0,
    };
    render();
  });

  document.querySelectorAll("[data-tutorial-action]").forEach((element) => {
    element.addEventListener("click", () => {
      const action = element.dataset.tutorialAction;

      if (action === "skip" || action === "finish") {
        closeTutorial();
        return;
      }

      if (action === "next") {
        uiState = {
          ...uiState,
          tutorialStep: Math.min(TUTORIAL_STEP_COUNT - 1, uiState.tutorialStep + 1),
        };
        render();
        return;
      }

      if (action === "back") {
        uiState = {
          ...uiState,
          tutorialStep: Math.max(0, uiState.tutorialStep - 1),
        };
        render();
      }
    });
  });

  document.querySelectorAll("[data-unit-id]").forEach((element) => {
    element.addEventListener("click", (event) => {
      event.stopPropagation();
      uiState = {
        ...uiState,
        selectedUnitId: element.dataset.unitId,
        mode: "select",
      };
      render();
    });
  });

  document.querySelector("#toggle-move-mode").addEventListener("click", () => {
    uiState = {
      ...uiState,
      mode: uiState.mode === "move" ? "select" : "move",
    };
    render();
  });

  document.querySelectorAll("[data-difficulty-id]").forEach((element) => {
    element.addEventListener("click", () => {
      gameState = changeDifficulty(gameState, element.dataset.difficultyId);
      uiState = {
        ...uiState,
        selectedUnitId: gameState.friendlies[0]?.id,
        mode: "select",
      };
      render();
    });
  });

  document.querySelector("#use-skill").addEventListener("click", () => {
    if (!uiState.selectedUnitId) {
      return;
    }

    gameState = useUnitSkill(gameState, uiState.selectedUnitId);
    uiState = {
      ...uiState,
      mode: "select",
    };
    render();
  });

  document.querySelectorAll("[data-command-id]").forEach((element) => {
    element.addEventListener("click", () => {
      if (!uiState.selectedUnitId) {
        return;
      }

      gameState = setUnitCommand(gameState, uiState.selectedUnitId, element.dataset.commandId);
      render();
    });
  });

  document.querySelectorAll("[data-cell-x][data-cell-y]").forEach((cell) => {
    cell.addEventListener("click", () => {
      if (gameState.status !== "deployment" || !uiState.selectedUnitId) {
        if (gameState.status === "playing" && uiState.mode === "move" && uiState.selectedUnitId) {
          const x = Number(cell.dataset.cellX);
          const y = Number(cell.dataset.cellY);
          gameState = moveFriendlyDuringBattle(gameState, uiState.selectedUnitId, x, y);
          uiState = {
            ...uiState,
            mode: "select",
          };
          render();
        }
        return;
      }

      const x = Number(cell.dataset.cellX);
      const y = Number(cell.dataset.cellY);
      gameState = moveFriendlyUnit(gameState, uiState.selectedUnitId, x, y);
      render();
    });
  });
}

render();
