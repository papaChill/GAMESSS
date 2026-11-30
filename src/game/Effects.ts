import Phaser from 'phaser';
import {
  AMBIENT_DUST_COUNT,
  COLORS,
  RING_MS,
  SPARK_DISTANCE,
  SPARK_MS,
  SPARK_SIZE,
} from './config';

const DUST_MIN_MS = 6000;
const DUST_MAX_MS = 14000;
const DUST_MAX_ALPHA = 0.35;
const DUST_DRIFT_X = 30;
const SCREEN_TINT_DEPTH = 100;

/**
 * Небольшие визуальные эффекты без картинок: искры, расходящиеся кольца
 * и плавающая пыль на фоне. Всё на твинах — пауза останавливает их сама.
 */
export class Effects {
  constructor(private readonly scene: Phaser.Scene) {}

  /** Искры разлетаются из точки во все стороны. */
  sparks(x: number, y: number, color: number, count: number, distance = SPARK_DISTANCE): void {
    for (let i = 0; i < count; i++) {
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const reach = distance * Phaser.Math.FloatBetween(0.5, 1);
      const spark = this.scene.add.rectangle(x, y, SPARK_SIZE, SPARK_SIZE, color);
      this.scene.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * reach,
        y: y + Math.sin(angle) * reach,
        alpha: 0,
        scale: 0.3,
        duration: SPARK_MS * Phaser.Math.FloatBetween(0.7, 1.2),
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  /** Кольцо расходится из точки и тает. */
  ring(x: number, y: number, color: number, radius: number, lineWidth = 2): void {
    const ring = this.scene.add.circle(x, y, radius).setStrokeStyle(lineWidth, color).setScale(0.2);
    this.scene.tweens.add({
      targets: ring,
      scale: 1,
      alpha: 0,
      duration: RING_MS,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  /** Полупрозрачный цветной оттенок на весь экран, быстро тает (вспышка без ослепления). */
  screenTint(color: number, alpha: number, durationMs: number): void {
    const { width, height } = this.scene.scale;
    const overlay = this.scene.add
      .rectangle(0, 0, width, height, color, alpha)
      .setOrigin(0, 0)
      .setDepth(SCREEN_TINT_DEPTH);
    this.scene.tweens.add({
      targets: overlay,
      alpha: 0,
      duration: durationMs,
      onComplete: () => overlay.destroy(),
    });
  }

  /** Медленно всплывающая пыль на фоне — чтобы сцена не казалась пустой. */
  createAmbientDust(): void {
    const { width, height } = this.scene.scale;
    for (let i = 0; i < AMBIENT_DUST_COUNT; i++) {
      const size = Phaser.Math.Between(1, 2);
      const dust = this.scene.add
        .rectangle(
          Phaser.Math.Between(0, width),
          Phaser.Math.Between(0, height),
          size,
          size,
          COLORS.dust,
        )
        .setAlpha(0)
        .setDepth(-1);
      this.scene.tweens.add({
        targets: dust,
        y: `-=${Phaser.Math.Between(60, 160)}`,
        x: `+=${Phaser.Math.Between(-DUST_DRIFT_X, DUST_DRIFT_X)}`,
        alpha: { from: 0, to: DUST_MAX_ALPHA * Phaser.Math.FloatBetween(0.4, 1) },
        duration: Phaser.Math.Between(DUST_MIN_MS, DUST_MAX_MS),
        delay: Phaser.Math.Between(0, DUST_MAX_MS),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }
}
