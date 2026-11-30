import type { GameMode, GameState } from './GameState';

type ResumableMode = 'playerTurn' | 'warning' | 'playing';

const ALLOWED_TRANSITIONS: Record<GameMode, readonly GameMode[]> = {
  playerTurn: ['paused', 'warning', 'victory'],
  warning: ['paused', 'playing', 'gameOver'],
  playing: ['paused', 'playerTurn', 'gameOver'],
  paused: ['playerTurn', 'warning', 'playing', 'gameOver'],
  gameOver: [],
  victory: [],
};

function isResumable(mode: GameMode): mode is ResumableMode {
  return mode === 'playerTurn' || mode === 'warning' || mode === 'playing';
}

export class GameStateMachine {
  private resumeMode: ResumableMode | undefined;

  constructor(private readonly state: GameState) {}

  get mode(): GameMode {
    return this.state.mode;
  }

  pause(): void {
    const mode = this.mode;
    if (!isResumable(mode)) {
      throw new Error(`Cannot pause while the game is ${mode}`);
    }

    this.resumeMode = mode;
    this.transitionTo('paused');
  }

  resume(): void {
    if (this.mode !== 'paused' || this.resumeMode === undefined) {
      throw new Error('Cannot resume when the game is not paused');
    }

    const mode = this.resumeMode;
    this.transitionTo(mode);
    this.resumeMode = undefined;
  }

  /** Ход игрока закончился — босс произносит реплику перед атакой. */
  beginWarning(): void {
    this.transitionTo('warning');
  }

  finishWarning(): void {
    this.transitionTo('playing');
  }

  /** Атака босса закончилась — ход игрока. */
  beginPlayerTurn(): void {
    this.transitionTo('playerTurn');
  }

  win(): void {
    this.transitionTo('victory');
    this.resumeMode = undefined;
  }

  endGame(): void {
    this.transitionTo('gameOver');
    this.resumeMode = undefined;
  }

  private transitionTo(nextMode: GameMode): void {
    if (
      this.mode === 'paused' &&
      nextMode !== 'gameOver' &&
      nextMode !== this.resumeMode
    ) {
      throw new Error(`Cannot resume from paused to ${nextMode}`);
    }
    if (!ALLOWED_TRANSITIONS[this.mode].includes(nextMode)) {
      throw new Error(`Invalid game state transition: ${this.mode} -> ${nextMode}`);
    }

    this.state.mode = nextMode;
  }
}
