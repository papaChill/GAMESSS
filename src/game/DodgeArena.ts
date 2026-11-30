import Phaser from 'phaser';
import {
  ARENA_BORDER,
  ARENA_DESPAWN_DISTANCE,
  ARENA_FADE_MS,
  ARENA_TARGET_INSET,
  BATTLE_CENTER_X,
  BATTLE_CENTER_Y,
  COLORS,
  DODGE_HITBOX_SIZE,
  ENCIRCLE_RADIUS,
  SPEAR_APPEAR_MS,
  SPEAR_LENGTH,
  SPEAR_WIDTH,
  SPIN_ALPHA,
  SPIN_SPAWN_MAX_MARGIN,
  SPIN_SPAWN_MIN_MARGIN,
  SPIN_SPEED,
} from './config';
import type { DodgePhaseConfig } from './config';
import type { Effects } from './Effects';
import type { Bounds, Player } from './Player';
import { SPEAR_TEXTURE } from './SpearTexture';

const ARENA_POP_SCALE = 1.15;
const SPAWN_RING_RADIUS = 16;
const FIRE_SPARK_COUNT = 3;
const FIRE_SPARK_DISTANCE = 12;

/** spin — копьё появилось и крутится на месте (безопасно); fly — выстрелило. */
type ArenaSpearState = 'spin' | 'fly';

interface ArenaSpear {
  rect: Phaser.GameObjects.Image;
  state: ArenaSpearState;
  spinLeftMs: number;
  spinDirection: 1 | -1;
  /** Точка прицела: выбирается заранее, чтобы от выстрела можно было убежать. */
  targetX: number;
  targetY: number;
  speed: number;
  vx: number;
  vy: number;
}

/**
 * Атаки уклонения в духе «красной души» у Андайн: в центре рамка,
 * игрок двигается внутри неё. Копья появляются, крутятся вокруг себя
 * и стреляют по прямой.
 */
export class DodgeArena {
  readonly bounds: Bounds = { left: 0, right: 0, top: 0, bottom: 0 };
  private frame?: Phaser.GameObjects.Rectangle;
  private readonly spears: ArenaSpear[] = [];
  private spawnTimerMs = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly effects: Effects,
  ) {}

  enter(size: number): void {
    const half = size / 2;
    this.bounds.left = BATTLE_CENTER_X - half;
    this.bounds.right = BATTLE_CENTER_X + half;
    this.bounds.top = BATTLE_CENTER_Y - half;
    this.bounds.bottom = BATTLE_CENTER_Y + half;
    // Первое копьё — не сразу, чтобы игрок успел осмотреться.
    this.spawnTimerMs = 0;

    this.frame?.destroy();
    this.frame = this.scene.add
      .rectangle(BATTLE_CENTER_X, BATTLE_CENTER_Y, size, size)
      .setStrokeStyle(ARENA_BORDER, COLORS.arena)
      .setAlpha(0)
      .setScale(ARENA_POP_SCALE);
    this.scene.tweens.add({
      targets: this.frame,
      alpha: 1,
      scale: 1,
      duration: ARENA_FADE_MS,
      ease: 'Back.easeOut',
    });
  }

  exit(): void {
    for (const spear of this.spears) spear.rect.destroy();
    this.spears.length = 0;
    const frame = this.frame;
    this.frame = undefined;
    if (!frame) return;
    this.scene.tweens.add({
      targets: frame,
      alpha: 0,
      duration: ARENA_FADE_MS,
      onComplete: () => frame.destroy(),
    });
  }

  /** Возвращает true, если попадание закончило игру. */
  update(
    deltaMs: number,
    phase: DodgePhaseConfig,
    difficulty: number,
    player: Player,
    allowSpawn: boolean,
    onDodged: () => void,
    onPlayerHit: () => boolean,
  ): boolean {
    if (allowSpawn) {
      this.spawnTimerMs += deltaMs;
      const gapMs = phase.spawnGapMs / difficulty;
      if (this.spawnTimerMs >= gapMs) {
        this.spawnTimerMs = 0;
        if (phase.pattern === 'encircle') this.spawnRing(phase, difficulty, player);
        else this.spawnRandomSpear(phase, difficulty);
      }
    }

    const deltaSeconds = deltaMs / 1000;
    for (let index = this.spears.length - 1; index >= 0; index--) {
      const spear = this.spears[index];
      if (spear.state === 'spin') {
        this.updateSpin(spear, deltaMs, deltaSeconds);
        continue;
      }

      spear.rect.x += spear.vx * deltaSeconds;
      spear.rect.y += spear.vy * deltaSeconds;

      if (this.hitsPlayer(spear, player)) {
        this.removeSpear(index);
        if (onPlayerHit()) return true;
        continue;
      }
      const distanceFromCenter = Phaser.Math.Distance.Between(
        spear.rect.x,
        spear.rect.y,
        BATTLE_CENTER_X,
        BATTLE_CENTER_Y,
      );
      if (distanceFromCenter > ARENA_DESPAWN_DISTANCE) {
        this.removeSpear(index);
        onDodged();
      }
    }
    return false;
  }

  /** «Вихрь»: копьё появляется за рамкой и стреляет в случайную точку внутри неё. */
  private spawnRandomSpear(phase: DodgePhaseConfig, difficulty: number): void {
    const angle = Phaser.Math.FloatBetween(-Math.PI, Math.PI);
    const half = (this.bounds.right - this.bounds.left) / 2;
    // Расстояние до края квадрата по этому направлению + запас, чтобы копьё было снаружи.
    const toEdge = half / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)));
    const distance =
      toEdge + Phaser.Math.FloatBetween(SPIN_SPAWN_MIN_MARGIN, SPIN_SPAWN_MAX_MARGIN);
    const x = BATTLE_CENTER_X + Math.cos(angle) * distance;
    const y = BATTLE_CENTER_Y + Math.sin(angle) * distance;

    const targetX = Phaser.Math.FloatBetween(
      this.bounds.left + ARENA_TARGET_INSET,
      this.bounds.right - ARENA_TARGET_INSET,
    );
    const targetY = Phaser.Math.FloatBetween(
      this.bounds.top + ARENA_TARGET_INSET,
      this.bounds.bottom - ARENA_TARGET_INSET,
    );
    this.addSpear(x, y, targetX, targetY, phase.spinMs, phase.spearSpeed * difficulty);
  }

  /** «Окружение»: кольцо копий вокруг игрока, все целятся в точку, где он стоял. */
  private spawnRing(phase: DodgePhaseConfig, difficulty: number, player: Player): void {
    const targetX = player.x;
    const targetY = player.y;
    const offset = Phaser.Math.FloatBetween(0, Math.PI * 2);
    for (let i = 0; i < phase.ringCount; i++) {
      const angle = offset + (i / phase.ringCount) * Math.PI * 2;
      this.addSpear(
        targetX + Math.cos(angle) * ENCIRCLE_RADIUS,
        targetY + Math.sin(angle) * ENCIRCLE_RADIUS,
        targetX,
        targetY,
        phase.spinMs,
        phase.spearSpeed * difficulty,
      );
    }
  }

  private addSpear(
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    spinMs: number,
    speed: number,
  ): void {
    const rect = this.scene.add
      .image(x, y, SPEAR_TEXTURE)
      .setAlpha(SPIN_ALPHA)
      .setScale(0);
    rect.rotation = Phaser.Math.FloatBetween(0, Math.PI);
    this.scene.tweens.add({ targets: rect, scale: 1, duration: SPEAR_APPEAR_MS });
    this.effects.ring(x, y, COLORS.projectile, SPAWN_RING_RADIUS, 1);
    this.spears.push({
      rect,
      state: 'spin',
      spinLeftMs: spinMs,
      spinDirection: Math.random() < 0.5 ? 1 : -1,
      targetX,
      targetY,
      speed,
      vx: 0,
      vy: 0,
    });
  }

  private updateSpin(spear: ArenaSpear, deltaMs: number, deltaSeconds: number): void {
    spear.spinLeftMs -= deltaMs;
    spear.rect.rotation += SPIN_SPEED * spear.spinDirection * deltaSeconds;
    if (spear.spinLeftMs > 0) return;

    // Выстрел: копьё замирает остриём к цели и летит по прямой.
    const angle = Phaser.Math.Angle.Between(spear.rect.x, spear.rect.y, spear.targetX, spear.targetY);
    spear.state = 'fly';
    spear.rect.rotation = angle;
    spear.rect.setAlpha(1);
    this.effects.sparks(spear.rect.x, spear.rect.y, COLORS.projectile, FIRE_SPARK_COUNT, FIRE_SPARK_DISTANCE);
    spear.vx = Math.cos(angle) * spear.speed;
    spear.vy = Math.sin(angle) * spear.speed;
  }

  /** Копьё — отрезок; попадание, если центр игрока ближе к нему, чем полхитбокса + полтолщины. */
  private hitsPlayer(spear: ArenaSpear, player: Player): boolean {
    const halfLength = SPEAR_LENGTH / 2;
    const dirX = Math.cos(spear.rect.rotation);
    const dirY = Math.sin(spear.rect.rotation);
    // Проекция игрока на ось копья, обрезанная до его длины, — ближайшая точка отрезка.
    const along = Phaser.Math.Clamp(
      (player.x - spear.rect.x) * dirX + (player.y - spear.rect.y) * dirY,
      -halfLength,
      halfLength,
    );
    const distance = Phaser.Math.Distance.Between(
      player.x,
      player.y,
      spear.rect.x + dirX * along,
      spear.rect.y + dirY * along,
    );
    return distance < DODGE_HITBOX_SIZE / 2 + SPEAR_WIDTH / 2;
  }

  private removeSpear(index: number): void {
    this.spears[index].rect.destroy();
    this.spears.splice(index, 1);
  }
}
