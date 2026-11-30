import { MAX_HP } from './config';

/**
 * playerTurn — ход игрока (полоса удара);
 * warning — реплика босса перед атакой;
 * playing — атака босса;
 * paused, gameOver, victory — пауза и концовки.
 */
export type GameMode = 'playerTurn' | 'warning' | 'playing' | 'paused' | 'gameOver' | 'victory';

export interface GameState {
  score: number;
  /** Сколько атак босса уже началось. */
  turn: number;
  /** Индекс текущей атаки в PHASES. */
  phaseIndex: number;
  /** Все сыгранные атаки по порядку — для выбора следующей. */
  attackHistory: number[];
  /** Колода оставшихся атак (см. AttackPicker.ts). */
  attackBag: number[];
  /** Сколько длится текущая атака (без пауз и реплик). */
  attackElapsedMs: number;
  warningTimerMs: number;
  /** Пауза после удара игрока, чтобы рассмотреть урон. */
  turnResultMs: number;
  hp: number;
  invulnerableMs: number;
  /** Общее время боя для итогового экрана. */
  totalMs: number;
  mode: GameMode;
}

export function createInitialGameState(): GameState {
  return {
    score: 0,
    turn: 0,
    phaseIndex: 0,
    attackHistory: [],
    attackBag: [],
    attackElapsedMs: 0,
    warningTimerMs: 0,
    turnResultMs: 0,
    hp: MAX_HP,
    invulnerableMs: 0,
    totalMs: 0,
    mode: 'playerTurn',
  };
}
