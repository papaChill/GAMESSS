import Phaser from 'phaser';
import {
  COLORS,
  FIGHT_BAR_Y,
  FIGHT_BAR_HEIGHT,
  FIGHT_BAR_WIDTH,
  FIGHT_CURSOR_MS,
} from './config';

/** Результат удара: точность 0..1 (1 — точно в центр) или промах. */
export type FightResult = { kind: 'hit'; accuracy: number } | { kind: 'miss' };

const CURSOR_WIDTH = 8;
const CURSOR_EXTRA_HEIGHT = 14;
const CURSOR_BLINK_MS = 80;
/** Доли ширины цветных зон: чем ближе к центру, тем больше урон. */
const MIDDLE_ZONE = 0.5;
const INNER_ZONE = 0.2;
const CENTER_LINE_WIDTH = 4;

/**
 * Полоса удара, как в оригинале: курсор бежит слева направо,
 * игрок жмёт ПРОБЕЛ — чем ближе к центру, тем сильнее удар.
 */
export class FightBar {
  private readonly container: Phaser.GameObjects.Container;
  private readonly cursor: Phaser.GameObjects.Rectangle;
  private active = false;
  private elapsedMs = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const centerX = scene.scale.width / 2;
    const outer = scene.add
      .rectangle(0, 0, FIGHT_BAR_WIDTH, FIGHT_BAR_HEIGHT, COLORS.fightBarOuter)
      .setStrokeStyle(3, 0xffffff);
    const middle = scene.add.rectangle(
      0,
      0,
      FIGHT_BAR_WIDTH * MIDDLE_ZONE,
      FIGHT_BAR_HEIGHT - 6,
      COLORS.fightBarMiddle,
    );
    const inner = scene.add.rectangle(
      0,
      0,
      FIGHT_BAR_WIDTH * INNER_ZONE,
      FIGHT_BAR_HEIGHT - 6,
      COLORS.fightBarInner,
    );
    const centerLine = scene.add.rectangle(
      0,
      0,
      CENTER_LINE_WIDTH,
      FIGHT_BAR_HEIGHT - 6,
      COLORS.fightBarCenter,
    );
    this.cursor = scene.add
      .rectangle(0, 0, CURSOR_WIDTH, FIGHT_BAR_HEIGHT + CURSOR_EXTRA_HEIGHT, 0xffffff)
      .setStrokeStyle(2, 0x000000);

    this.container = scene.add
      .container(centerX, FIGHT_BAR_Y, [outer, middle, inner, centerLine, this.cursor])
      .setVisible(false);
  }

  start(): void {
    this.active = true;
    this.elapsedMs = 0;
    this.cursor.setX(-FIGHT_BAR_WIDTH / 2).setAlpha(1);
    this.container.setVisible(true);
  }

  hide(): void {
    this.active = false;
    this.scene.tweens.killTweensOf(this.cursor);
    this.container.setVisible(false);
  }

  /** Возвращает результат в кадр удара (или промаха), иначе null. */
  update(deltaMs: number, attackPressed: boolean): FightResult | null {
    if (!this.active) return null;

    if (attackPressed) {
      this.active = false;
      this.scene.tweens.add({
        targets: this.cursor,
        alpha: 0.2,
        duration: CURSOR_BLINK_MS,
        yoyo: true,
        repeat: -1,
      });
      const distanceFromCenter = Math.abs(this.cursor.x) / (FIGHT_BAR_WIDTH / 2);
      return { kind: 'hit', accuracy: 1 - distanceFromCenter };
    }

    this.elapsedMs += deltaMs;
    const progress = this.elapsedMs / FIGHT_CURSOR_MS;
    if (progress >= 1) {
      this.active = false;
      return { kind: 'miss' };
    }
    this.cursor.setX(-FIGHT_BAR_WIDTH / 2 + FIGHT_BAR_WIDTH * progress);
    return null;
  }
}
