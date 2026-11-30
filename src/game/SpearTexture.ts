import Phaser from 'phaser';
import { COLORS, SPEAR_LENGTH, SPEAR_WIDTH } from './config';

export const SPEAR_TEXTURE = 'spear';
export const REVERSE_SPEAR_TEXTURE = 'spear-reverse';

/** Наконечник занимает эту долю длины копья. */
const HEAD_SHARE = 0.35;
/** Наконечник шире древка. */
const HEAD_WIDTH_MULT = 2;

/**
 * Рисует копьё-стрелу один раз и сохраняет как текстуру.
 * Остриё смотрит вправо (угол 0), поэтому rotation копья = направление полёта.
 */
export function createSpearTextures(scene: Phaser.Scene): void {
  drawSpear(scene, SPEAR_TEXTURE, COLORS.projectile);
  drawSpear(scene, REVERSE_SPEAR_TEXTURE, COLORS.reverseSpear);
}

function drawSpear(scene: Phaser.Scene, key: string, color: number): void {
  if (scene.textures.exists(key)) return;

  const height = SPEAR_WIDTH * HEAD_WIDTH_MULT;
  const middle = height / 2;
  const headStart = SPEAR_LENGTH * (1 - HEAD_SHARE);
  const shaftWidth = SPEAR_WIDTH / 2;

  const g = scene.make.graphics({}, false);
  g.fillStyle(color, 1);
  g.fillRect(0, middle - shaftWidth / 2, headStart, shaftWidth);
  g.fillTriangle(headStart, 0, headStart, height, SPEAR_LENGTH, middle);
  // Светлая кромка наконечника, чтобы копьё читалось на тёмном фоне.
  g.lineStyle(1, 0xffffff, 0.6);
  g.lineBetween(headStart, 0, SPEAR_LENGTH, middle);
  g.generateTexture(key, SPEAR_LENGTH, height);
  g.destroy();
}
