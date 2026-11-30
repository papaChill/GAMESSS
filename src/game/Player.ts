import Phaser from 'phaser';
import {
  BATTLE_CENTER_X,
  BATTLE_CENTER_Y,
  COLORS,
  DODGE_MOVE_SPEED,
  DODGE_PLAYER_SCALE,
  INVULNERABILITY_MS,
  PLAYER_RETURN_MS,
  PLAYER_SIZE,
  SHIELD_FLASH_MS,
  SHIELD_GAP,
  SHIELD_HALF_ARC,
  SHIELD_THICKNESS,
  SHIELD_TURN_MS,
} from './config';

export type ShieldDirection = 'right' | 'down' | 'left' | 'up';

export interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const DIRECTION_ANGLES: Record<ShieldDirection, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
};

const INVULNERABLE_ALPHA = 0.3;
const BLINK_MS = 90;

export class Player {
  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly box: Phaser.GameObjects.Rectangle;
  private readonly shield: Phaser.GameObjects.Rectangle;
  /** Логический угол щита: меняется мгновенно, как у Андайн. */
  private shieldAngle = DIRECTION_ANGLES.right;
  private turnTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.box = scene.add.rectangle(0, 0, PLAYER_SIZE, PLAYER_SIZE, COLORS.player);
    this.shield = scene.add.rectangle(
      PLAYER_SIZE / 2 + SHIELD_GAP,
      0,
      SHIELD_THICKNESS,
      PLAYER_SIZE + SHIELD_GAP * 2,
      COLORS.shield,
    );
    this.container = scene.add.container(BATTLE_CENTER_X, BATTLE_CENTER_Y, [
      this.box,
      this.shield,
    ]);
  }

  get x(): number {
    return this.container.x;
  }

  get y(): number {
    return this.container.y;
  }

  setDirection(direction: ShieldDirection): void {
    this.shieldAngle = DIRECTION_ANGLES[direction];

    // Визуально доворачиваем по кратчайшему пути — проверка блока уже использует новый угол.
    const current = this.container.rotation;
    const diff = Phaser.Math.Angle.Wrap(this.shieldAngle - current);
    this.turnTween?.stop();
    this.turnTween = this.scene.tweens.add({
      targets: this.container,
      rotation: current + diff,
      duration: SHIELD_TURN_MS,
    });
  }

  isShieldFacing(targetX: number, targetY: number): boolean {
    const angleToTarget = Phaser.Math.Angle.Between(this.x, this.y, targetX, targetY);
    const angleDifference = Phaser.Math.Angle.Wrap(this.shieldAngle - angleToTarget);
    return Math.abs(angleDifference) < SHIELD_HALF_ARC;
  }

  /** Фаза уклонения: щит пропадает, кубик уменьшается и может двигаться. */
  enterDodgeMode(): void {
    this.turnTween?.stop();
    this.shield.setVisible(false);
    this.scene.tweens.add({
      targets: this.container,
      scale: DODGE_PLAYER_SCALE,
      rotation: 0,
      duration: PLAYER_RETURN_MS,
    });
  }

  /** Возврат к щиту: кубик плавно возвращается в центр. */
  exitDodgeMode(): void {
    this.shield.setVisible(true);
    this.shieldAngle = DIRECTION_ANGLES.right;
    this.scene.tweens.add({
      targets: this.container,
      x: BATTLE_CENTER_X,
      y: BATTLE_CENTER_Y,
      scale: 1,
      rotation: 0,
      duration: PLAYER_RETURN_MS,
    });
  }

  move(dx: number, dy: number, deltaSeconds: number, bounds: Bounds): void {
    if (dx === 0 && dy === 0) return;
    // Диагональ не должна быть быстрее прямого движения.
    const length = Math.hypot(dx, dy);
    const step = (DODGE_MOVE_SPEED * deltaSeconds) / length;
    const half = (PLAYER_SIZE * DODGE_PLAYER_SCALE) / 2;
    this.container.x = Phaser.Math.Clamp(
      this.container.x + dx * step,
      bounds.left + half,
      bounds.right - half,
    );
    this.container.y = Phaser.Math.Clamp(
      this.container.y + dy * step,
      bounds.top + half,
      bounds.bottom - half,
    );
  }

  flashShield(): void {
    this.shield.setFillStyle(COLORS.shieldFlash);
    this.scene.time.delayedCall(SHIELD_FLASH_MS, () => this.shield.setFillStyle(COLORS.shield));
  }

  startInvulnerability(): void {
    this.scene.tweens.add({
      targets: this.box,
      alpha: INVULNERABLE_ALPHA,
      duration: BLINK_MS,
      yoyo: true,
      repeat: Math.floor(INVULNERABILITY_MS / (BLINK_MS * 2)) - 1,
      onComplete: () => this.box.setAlpha(1),
    });
  }

  markHit(): void {
    this.box.setFillStyle(COLORS.playerHit);
  }
}
