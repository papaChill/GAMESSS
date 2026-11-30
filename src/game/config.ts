import Phaser from 'phaser';
import { GameScene } from './GameScene';
import { TEXTS } from './texts';

export type SpearKind = 'normal' | 'reverse';

/**
 * Паттерны волн в щитовых атаках:
 * - stream: все копья с одной стороны;
 * - alternate: копья чередуются с противоположных сторон;
 * - random: случайные стороны;
 * - speedMix: медленные и быстрые копья вперемешку — порядок появления
 *   не совпадает с порядком прилёта.
 */
export type WavePattern = 'stream' | 'alternate' | 'random' | 'speedMix';

/**
 * Атаки уклонения:
 * - spinRandom: копья появляются вокруг рамки, крутятся и стреляют в случайную точку рамки;
 * - encircle: копья кольцом окружают игрока, крутятся и стреляют туда, где он стоял.
 */
export type DodgePattern = 'spinRandom' | 'encircle';

interface AttackBase {
  /** Название атаки (в HUD) и реплика босса перед ней — текст в texts.ts. */
  readonly name: string;
  readonly line: string;
  /** С какого хода атака может выпасть (0 — сразу). */
  readonly unlockTurn: number;
  readonly durationMs: number;
}

/** «Зелёная душа»: игрок стоит в центре и отбивает копья щитом. */
export interface ShieldPhaseConfig extends AttackBase {
  readonly type: 'shield';
  readonly speedMult: number;
  /** Интервал между прилётами копий внутри волны. */
  readonly arrivalGapMs: number;
  /** Пауза между волнами. */
  readonly wavePauseMs: number;
  readonly waveSize: number;
  readonly sides: number;
  /** Шанс, что копьё окажется «обманкой» (фиолетовым) и облетит игрока. */
  readonly reverseChance: number;
  readonly patterns: readonly WavePattern[];
}

/** «Красная душа»: щита нет, игрок двигается в рамке и уворачивается. */
export interface DodgePhaseConfig extends AttackBase {
  readonly type: 'dodge';
  readonly pattern: DodgePattern;
  readonly arenaSize: number;
  /** Как часто появляется новое копьё (spinRandom) или новое кольцо (encircle). */
  readonly spawnGapMs: number;
  /** Сколько копьё крутится на месте перед выстрелом. */
  readonly spinMs: number;
  readonly spearSpeed: number;
  /** Сколько копий в кольце (только для encircle). */
  readonly ringCount: number;
}

export type PhaseConfig = ShieldPhaseConfig | DodgePhaseConfig;

/**
 * Пул атак босса. Порядок выбора — в AttackPicker.ts:
 * первая атака всегда PHASES[0] (обучение щиту), каждая новая атака выпадает
 * в тот ход, когда открывается (unlockTurn), дальше — перетасованной колодой.
 */
export const PHASES: readonly PhaseConfig[] = [
  {
    type: 'shield',
    ...TEXTS.attacks.spearLine,
    unlockTurn: 0,
    durationMs: 14000,
    speedMult: 1,
    arrivalGapMs: 560,
    wavePauseMs: 1000,
    waveSize: 4,
    sides: 2,
    reverseChance: 0,
    patterns: ['stream', 'alternate', 'random'],
  },
  {
    type: 'shield',
    ...TEXTS.attacks.allSides,
    unlockTurn: 2,
    durationMs: 16000,
    speedMult: 1.05,
    arrivalGapMs: 480,
    wavePauseMs: 900,
    waveSize: 5,
    sides: 4,
    reverseChance: 0,
    patterns: ['stream', 'alternate', 'random', 'speedMix'],
  },
  {
    type: 'dodge',
    ...TEXTS.attacks.whirl,
    unlockTurn: 1,
    durationMs: 15000,
    pattern: 'spinRandom',
    arenaSize: 240,
    spawnGapMs: 420,
    spinMs: 800,
    spearSpeed: 300,
    ringCount: 0,
  },
  {
    type: 'shield',
    ...TEXTS.attacks.tricksters,
    unlockTurn: 3,
    durationMs: 16000,
    speedMult: 1.05,
    arrivalGapMs: 520,
    wavePauseMs: 950,
    waveSize: 5,
    sides: 4,
    reverseChance: 0.45,
    patterns: ['stream', 'alternate', 'random'],
  },
  {
    type: 'dodge',
    ...TEXTS.attacks.encircle,
    unlockTurn: 4,
    durationMs: 15000,
    pattern: 'encircle',
    arenaSize: 270,
    spawnGapMs: 1700,
    spinMs: 900,
    spearSpeed: 340,
    ringCount: 6,
  },
  {
    type: 'shield',
    ...TEXTS.attacks.storm,
    unlockTurn: 5,
    durationMs: 17000,
    speedMult: 1.15,
    arrivalGapMs: 440,
    wavePauseMs: 800,
    waveSize: 6,
    sides: 4,
    reverseChance: 0.3,
    patterns: ['stream', 'alternate', 'random', 'speedMix'],
  },
];

/** Каждый ход босс становится чуть быстрее. */
export const DIFFICULTY_PER_TURN = 0.035;
export const MAX_DIFFICULTY = 1.4;

/** Центр поля боя: ниже середины экрана, чтобы сверху стоял босс. */
export const BATTLE_CENTER_X = 480;
export const BATTLE_CENTER_Y = 385;

export const WARNING_MS = 2000;
export const SHAKE_MS = 400;
export const SHAKE_POWER = 0.006;

export const MAX_HP = 6;
/** Сколько HP восстанавливается в начале каждого хода игрока. */
export const HEAL_PER_TURN = 1;
/** Неуязвимость после попадания, чтобы два копья подряд не убивали сразу. */
export const INVULNERABILITY_MS = 900;
export const HIT_SHAKE_MS = 150;
export const HIT_SHAKE_POWER = 0.004;

/** Время визуального доворота щита; логически щит поворачивается мгновенно. */
export const SHIELD_TURN_MS = 60;
export const SHIELD_FLASH_MS = 80;
export const HIT_RADIUS = 22;
export const SHIELD_HALF_ARC = Math.PI / 4;
export const PLAYER_SIZE = 28;
export const SHIELD_THICKNESS = 6;
/** Насколько щит отодвинут от края кубика. */
export const SHIELD_GAP = 4;

export const BASE_SPEED = 220;
export const SPEAR_LENGTH = 30;
export const SPEAR_WIDTH = 6;
export const SLOW_SPEAR_MULT = 0.7;
export const FAST_SPEAR_MULT = 1.4;
/** Радиус, на котором копьё-обманка облетает игрока. */
export const REVERSE_DISTANCE = 150;
/** Сколько длится облёт копья-обманки на половину круга. */
export const REVERSE_ORBIT_MS = 450;
export const PROJECTILE_SPAWN_OFFSET = 20;

/** Рамка атак уклонения. */
export const ARENA_BORDER = 4;
export const ARENA_FADE_MS = 300;
export const DODGE_MOVE_SPEED = 180;
export const DODGE_PLAYER_SCALE = 0.6;
/** Хитбокс в уклонении чуть меньше видимого кубика — так честнее. */
export const DODGE_HITBOX_SIZE = 12;
/** Скорость вращения копья до выстрела (рад/с). */
export const SPIN_SPEED = 14;
/** Прозрачность крутящегося копья: пока оно не выстрелило, оно безопасно. */
export const SPIN_ALPHA = 0.55;
export const SPEAR_APPEAR_MS = 150;
/** На каком расстоянии за рамкой появляются копья «вихря». */
export const SPIN_SPAWN_MIN_MARGIN = 30;
export const SPIN_SPAWN_MAX_MARGIN = 90;
/** Отступ точки прицела от края рамки. */
export const ARENA_TARGET_INSET = 20;
export const ENCIRCLE_RADIUS = 105;
/** Копьё, улетевшее так далеко от центра рамки, считается увернутым. */
export const ARENA_DESPAWN_DISTANCE = 420;
export const PLAYER_RETURN_MS = 250;

/** Босс. */
/** Размер пикселя спрайта босса на экране. */
export const BOSS_PIXEL_SCALE = 3;
/**
 * Своя картинка босса вместо пиксельного спрайта: положи PNG с прозрачным фоном
 * в папку public/ и укажи имя файла и масштаб, например { file: 'boss.png', scale: 0.5 }.
 * null — используется пиксельный спрайт из BossSprite.ts.
 */
export const BOSS_IMAGE: { readonly file: string; readonly scale: number } | null = null;
export const BOSS_MAX_HP = 1500;
export const BOSS_X = 480;
export const BOSS_Y = 112;
export const BOSS_BOB_PX = 6;
export const BOSS_BOB_MS = 1400;
/** Пульсация красного свечения глаза. */
export const BOSS_EYE_PULSE_MS = 600;
export const BOSS_HURT_MS = 400;
export const BOSS_HP_BAR_WIDTH = 220;

/** Полоса удара (ход игрока). */
export const FIGHT_BAR_WIDTH = 520;
export const FIGHT_BAR_HEIGHT = 56;
/** За сколько курсор проходит полосу целиком; не успел нажать — промах. */
export const FIGHT_CURSOR_MS = 1300;
export const FIGHT_MIN_DAMAGE = 20;
export const FIGHT_MAX_DAMAGE = 160;
/** Точность выше этой — идеальный удар с максимальным уроном. */
export const FIGHT_PERFECT_ACCURACY = 0.95;
/** Пауза после удара, чтобы рассмотреть урон. */
export const FIGHT_RESULT_MS = 1300;

/** Эффекты. */
export const SPARK_COUNT_BLOCK = 6;
export const SPARK_COUNT_HIT = 12;
export const SPARK_COUNT_BOSS = 16;
export const SPARK_SIZE = 3;
export const SPARK_DISTANCE = 34;
export const SPARK_MS = 320;
export const RING_MS = 380;
export const AMBIENT_DUST_COUNT = 40;
export const PLAYER_HIT_FLASH_MS = 160;

export const BAR_WIDTH = 200;
export const HUD_X = 24;
export const SCORE_Y = 24;
export const PHASE_PROGRESS_Y = 56;
export const PROGRESS_BAR_Y = 86;
export const HP_Y = 104;
export const HP_BAR_Y = 134;
/** Полоса удара — внизу экрана. */
export const FIGHT_BAR_Y = 572;
export const CONTROLS_HINT_Y_OFFSET = 20;

/** Палитра: тёмный фон, белый, красный и фиолетовый — без жёлтого. */
export const COLORS = {
  background: '#0f172a',
  player: 0x38bdf8,
  shield: 0x22c55e,
  projectile: 0xef4444,
  reverseSpear: 0xc084fc,
  shieldFlash: 0xffffff,
  arena: 0xffffff,
  hp: 0x22c55e,
  hpLow: 0xef4444,
  playerHit: 0x991b1b,
  progressBackground: 0x334155,
  progress: 0xe2e8f0,
  bossHp: 0xef4444,
  fightBarOuter: 0x1e293b,
  fightBarMiddle: 0x7f1d1d,
  fightBarInner: 0xdc2626,
  fightBarCenter: 0xffffff,
  spark: 0xffffff,
  dust: 0x94a3b8,
  textMain: '#f4f4f8',
  textMuted: '#94a3b8',
  textAccent: '#ef4444',
} as const;

export function createGame(parent: string): Phaser.Game {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent,
    width: 960,
    height: 640,
    backgroundColor: COLORS.background,
    scene: [GameScene],
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  };

  return new Phaser.Game(config);
}
