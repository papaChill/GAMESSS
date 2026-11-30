import Phaser from 'phaser';
import {
  BASE_SPEED,
  BATTLE_CENTER_X,
  BATTLE_CENTER_Y,
  FAST_SPEAR_MULT,
  HIT_RADIUS,
  PROJECTILE_SPAWN_OFFSET,
  REVERSE_DISTANCE,
  REVERSE_ORBIT_MS,
  SLOW_SPEAR_MULT,
} from './config';
import type { ShieldPhaseConfig, SpearKind } from './config';
import type { Player } from './Player';
import { REVERSE_SPEAR_TEXTURE, SPEAR_TEXTURE } from './SpearTexture';

/** Стороны: 0 — слева, 1 — справа, 2 — сверху, 3 — снизу. side ^ 1 — противоположная. */
type Side = 0 | 1 | 2 | 3;

/**
 * approach — летит к игроку; orbit — копьё-обманка облетает игрока по полукругу;
 * final — после облёта летит к игроку с противоположной стороны.
 */
type SpearState = 'approach' | 'orbit' | 'final';

const GHOST_INTERVAL_MS = 35;
const GHOST_ALPHA = 0.45;
const GHOST_FADE_MS = 220;

interface Projectile {
  rect: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  speed: number;
  kind: SpearKind;
  state: SpearState;
  orbitStartAngle: number;
  orbitRadius: number;
  orbitDirection: 1 | -1;
  orbitElapsedMs: number;
  /** Когда оставлен последний «призрак» следа при облёте. */
  lastGhostMs: number;
}

interface SpawnEvent {
  spawnAtMs: number;
  side: Side;
  speed: number;
  kind: SpearKind;
}

export class ProjectileSystem {
  private readonly projectiles: Projectile[] = [];
  private queue: SpawnEvent[] = [];
  /** Время атаки; идёт только пока разрешён спавн. */
  private clockMs = 0;
  /** Когда прилетит последнее запланированное копьё. */
  private lastArrivalMs = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  update(
    deltaMs: number,
    phase: ShieldPhaseConfig,
    /** Множитель сложности хода: растёт с каждым ходом босса. */
    difficulty: number,
    player: Player,
    allowSpawn: boolean,
    onShieldBlock: (x: number, y: number) => void,
    onPlayerHit: () => boolean,
  ): boolean {
    if (allowSpawn) {
      this.clockMs += deltaMs;
      if (this.queue.length === 0) this.planWave(phase, difficulty);
      while (this.queue.length > 0 && this.clockMs >= this.queue[0].spawnAtMs) {
        const event = this.queue.shift();
        if (event) this.spawnSpear(event);
      }
    }

    const deltaSeconds = deltaMs / 1000;
    for (let index = this.projectiles.length - 1; index >= 0; index--) {
      const projectile = this.projectiles[index];
      if (projectile.state === 'orbit') {
        this.updateOrbit(projectile, player, deltaMs);
        continue;
      }
      projectile.rect.x += projectile.vx * deltaSeconds;
      projectile.rect.y += projectile.vy * deltaSeconds;

      const distance = Phaser.Math.Distance.Between(
        projectile.rect.x,
        projectile.rect.y,
        player.x,
        player.y,
      );

      if (
        projectile.kind === 'reverse' &&
        projectile.state === 'approach' &&
        distance <= REVERSE_DISTANCE
      ) {
        this.startOrbit(projectile, player, distance);
        continue;
      }
      if (distance > HIT_RADIUS) continue;

      const { x, y } = projectile.rect;
      const blockedByShield = player.isShieldFacing(x, y);
      projectile.rect.destroy();
      this.projectiles.splice(index, 1);
      if (blockedByShield) {
        onShieldBlock(x, y);
      } else if (onPlayerHit()) {
        return true;
      }
    }

    return false;
  }

  /**
   * Планирует волну по времени ПРИЛЁТА: копья прилетают строго через arrivalGapMs,
   * а момент появления каждого считается от его скорости и расстояния.
   * Поэтому быстрые копья могут появиться позже медленных, но прилетят по порядку.
   */
  private planWave(phase: ShieldPhaseConfig, difficulty: number): void {
    const pattern = phase.patterns[Phaser.Math.Between(0, phase.patterns.length - 1)];
    const firstSide = this.randomSide(phase);
    const baseSpeed = BASE_SPEED * phase.speedMult * difficulty;

    const spears: { side: Side; speed: number; kind: SpearKind; travelMs: number }[] = [];
    for (let i = 0; i < phase.waveSize; i++) {
      let side = firstSide;
      let speedMult = 1;
      switch (pattern) {
        case 'stream':
          break;
        case 'alternate':
          side = (i % 2 === 0 ? firstSide : firstSide ^ 1) as Side;
          break;
        case 'speedMix':
          side = this.randomSide(phase);
          speedMult = i % 2 === 0 ? SLOW_SPEAR_MULT : FAST_SPEAR_MULT;
          break;
        default:
          side = this.randomSide(phase);
          break;
      }
      const speed = baseSpeed * speedMult;
      const kind: SpearKind = Math.random() < phase.reverseChance ? 'reverse' : 'normal';
      // Облёт добавляет время в пути, иначе копья-обманки нарушат порядок прилёта.
      const orbitMs = kind === 'reverse' ? REVERSE_ORBIT_MS : 0;
      const travelMs = ((this.spawnDistance(side) - HIT_RADIUS) / speed) * 1000 + orbitMs;
      spears.push({ side, speed, kind, travelMs });
    }

    // Первое копьё прилетает — не раньше паузы после прошлой волны и не раньше, чем копья успеют долететь.
    const neededLead = Math.max(...spears.map((s, i) => s.travelMs - i * phase.arrivalGapMs));
    const firstArrival = Math.max(
      this.lastArrivalMs + phase.wavePauseMs,
      this.clockMs + neededLead,
    );

    this.queue = spears
      .map((s, i) => ({
        spawnAtMs: firstArrival + i * phase.arrivalGapMs - s.travelMs,
        side: s.side,
        speed: s.speed,
        kind: s.kind,
      }))
      .sort((a, b) => a.spawnAtMs - b.spawnAtMs);
    this.lastArrivalMs = firstArrival + (phase.waveSize - 1) * phase.arrivalGapMs;
  }

  private randomSide(phase: ShieldPhaseConfig): Side {
    return Phaser.Math.Between(0, phase.sides - 1) as Side;
  }

  private spawnDistance(side: Side): number {
    const { width, height } = this.scene.scale;
    const toEdge = [BATTLE_CENTER_X, width - BATTLE_CENTER_X, BATTLE_CENTER_Y, height - BATTLE_CENTER_Y];
    return toEdge[side] + PROJECTILE_SPAWN_OFFSET;
  }

  private spawnSpear(event: SpawnEvent): void {
    const centerX = BATTLE_CENTER_X;
    const centerY = BATTLE_CENTER_Y;
    const distance = this.spawnDistance(event.side);
    // Направление ОТ центра к точке появления.
    const dirX = event.side === 0 ? -1 : event.side === 1 ? 1 : 0;
    const dirY = event.side === 2 ? -1 : event.side === 3 ? 1 : 0;

    const texture = event.kind === 'reverse' ? REVERSE_SPEAR_TEXTURE : SPEAR_TEXTURE;
    const rect = this.scene.add.image(centerX + dirX * distance, centerY + dirY * distance, texture);
    const vx = -dirX * event.speed;
    const vy = -dirY * event.speed;
    rect.rotation = Math.atan2(vy, vx);
    this.projectiles.push({
      rect,
      vx,
      vy,
      speed: event.speed,
      kind: event.kind,
      state: 'approach',
      orbitStartAngle: 0,
      orbitRadius: 0,
      orbitDirection: 1,
      orbitElapsedMs: 0,
      lastGhostMs: 0,
    });
  }

  /** Удаляет все копья и запланированные волны (при смене типа фазы). */
  clear(): void {
    for (const projectile of this.projectiles) projectile.rect.destroy();
    this.projectiles.length = 0;
    this.queue = [];
    this.lastArrivalMs = this.clockMs;
  }

  private startOrbit(projectile: Projectile, player: Player, distance: number): void {
    projectile.state = 'orbit';
    projectile.orbitRadius = distance;
    projectile.orbitStartAngle = Phaser.Math.Angle.Between(
      player.x,
      player.y,
      projectile.rect.x,
      projectile.rect.y,
    );
    projectile.orbitDirection = Math.random() < 0.5 ? 1 : -1;
    projectile.orbitElapsedMs = 0;
  }

  /** Копьё-обманка облетает игрока по полукругу, всё время глядя на него остриём. */
  private updateOrbit(projectile: Projectile, player: Player, deltaMs: number): void {
    projectile.orbitElapsedMs += deltaMs;
    const t = Math.min(1, projectile.orbitElapsedMs / REVERSE_ORBIT_MS);
    // Плавный разгон и торможение облёта.
    const eased = (1 - Math.cos(Math.PI * t)) / 2;
    const angle = projectile.orbitStartAngle + projectile.orbitDirection * Math.PI * eased;

    projectile.rect.x = player.x + Math.cos(angle) * projectile.orbitRadius;
    projectile.rect.y = player.y + Math.sin(angle) * projectile.orbitRadius;
    projectile.rect.rotation = angle + Math.PI;
    this.leaveGhost(projectile);

    if (t < 1) return;
    projectile.state = 'final';
    projectile.vx = Math.cos(angle + Math.PI) * projectile.speed;
    projectile.vy = Math.sin(angle + Math.PI) * projectile.speed;
  }

  /** След из тающих копий за облетающим копьём — видно траекторию. */
  private leaveGhost(projectile: Projectile): void {
    if (projectile.orbitElapsedMs - projectile.lastGhostMs < GHOST_INTERVAL_MS) return;
    projectile.lastGhostMs = projectile.orbitElapsedMs;
    const ghost = this.scene.add
      .image(projectile.rect.x, projectile.rect.y, REVERSE_SPEAR_TEXTURE)
      .setRotation(projectile.rect.rotation)
      .setAlpha(GHOST_ALPHA);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: GHOST_FADE_MS,
      onComplete: () => ghost.destroy(),
    });
  }
}
