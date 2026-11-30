import Phaser from 'phaser';
import { BOSS_EYE_PIXEL, BOSS_PALETTE, BOSS_ROWS, createPixelTexture } from './BossSprite';
import {
  BOSS_BOB_MS,
  BOSS_BOB_PX,
  BOSS_EYE_PULSE_MS,
  BOSS_HP_BAR_WIDTH,
  BOSS_HURT_MS,
  BOSS_IMAGE,
  BOSS_MAX_HP,
  BOSS_PIXEL_SCALE,
  BOSS_X,
  BOSS_Y,
  COLORS,
  HUD_X,
  SCORE_Y,
} from './config';
import { TEXTS } from './texts';

export const BOSS_PIXEL_TEXTURE = 'boss-pixel';
/** Ключ своей картинки босса (если задана BOSS_IMAGE и загружена в preload). */
export const BOSS_IMAGE_TEXTURE = 'boss-image';

const EYE_GLOW_RADIUS = 7;
const DAMAGE_TEXT_RISE_PX = 50;
/** Цифра урона сбоку от босса, чтобы не закрывать его. */
const DAMAGE_TEXT_OFFSET_X = -120;
const DAMAGE_TEXT_MS = 900;
const SLASH_MS = 300;
const SHAKE_OFFSET_PX = 8;
const DEFEAT_MS = 1600;
const LUNGE_SCALE = 1.08;
const LUNGE_MS = 140;
/** Облачко реплики справа от босса, как в оригинале. */
const SPEECH_OFFSET_X = 105;
const SPEECH_OFFSET_Y = 20;
const SPEECH_PADDING = 10;
const SPEECH_TAIL = 10;
const SPEECH_MAX_WIDTH = 170;
const TYPEWRITER_MS = 35;

/**
 * Босс «Страж Копий»: пиксельный рыцарь (BossSprite.ts) или своя картинка (BOSS_IMAGE).
 * Парит, светит глазом, вздрагивает от ударов и рассыпается при поражении.
 */
export class Boss {
  private readonly container: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly hpBar: Phaser.GameObjects.Rectangle;
  private readonly hpText: Phaser.GameObjects.Text;
  private hp = BOSS_MAX_HP;
  private readonly baseScale: number;
  private speech?: Phaser.GameObjects.Container;
  private typewriter?: Phaser.Time.TimerEvent;

  constructor(private readonly scene: Phaser.Scene) {
    const useImage = BOSS_IMAGE !== null && scene.textures.exists(BOSS_IMAGE_TEXTURE);
    if (!useImage) {
      createPixelTexture(scene, BOSS_PIXEL_TEXTURE, BOSS_ROWS, BOSS_PALETTE, BOSS_PIXEL_SCALE);
    }
    this.sprite = scene.add.image(0, 0, useImage ? BOSS_IMAGE_TEXTURE : BOSS_PIXEL_TEXTURE);
    if (useImage && BOSS_IMAGE) this.sprite.setScale(BOSS_IMAGE.scale);
    this.baseScale = this.sprite.scale;

    const parts: Phaser.GameObjects.GameObject[] = [this.sprite];
    if (!useImage) parts.push(this.createEyeGlow());
    this.container = scene.add.container(BOSS_X, BOSS_Y, parts);

    scene.tweens.add({
      targets: this.container,
      y: BOSS_Y + BOSS_BOB_PX,
      duration: BOSS_BOB_MS,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const right = scene.scale.width - HUD_X;
    scene.add
      .text(right, SCORE_Y, TEXTS.bossName, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '22px',
        color: COLORS.textMain,
      })
      .setOrigin(1, 0);
    scene.add
      .rectangle(right - BOSS_HP_BAR_WIDTH, 58, BOSS_HP_BAR_WIDTH, 12, COLORS.progressBackground)
      .setOrigin(0, 0);
    this.hpBar = scene.add
      .rectangle(right - BOSS_HP_BAR_WIDTH, 58, BOSS_HP_BAR_WIDTH, 12, COLORS.bossHp)
      .setOrigin(0, 0);
    this.hpText = scene.add
      .text(right, 76, `${BOSS_MAX_HP} / ${BOSS_MAX_HP}`, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '16px',
        color: COLORS.textMuted,
      })
      .setOrigin(1, 0);
  }

  get x(): number {
    return this.container.x;
  }

  get y(): number {
    return this.container.y;
  }

  get isDefeated(): boolean {
    return this.hp <= 0;
  }

  /** Доля оставшегося здоровья, 0..1. */
  get hpRatio(): number {
    return this.hp / BOSS_MAX_HP;
  }

  takeDamage(amount: number, isPerfect: boolean): void {
    this.hp = Math.max(0, this.hp - amount);
    this.hpText.setText(`${this.hp} / ${BOSS_MAX_HP}`);
    this.scene.tweens.add({
      targets: this.hpBar,
      width: BOSS_HP_BAR_WIDTH * this.hpRatio,
      duration: BOSS_HURT_MS,
    });

    this.playSlash();
    this.showFloatingText(`${amount}`, isPerfect ? COLORS.textMain : COLORS.textAccent, isPerfect);
    this.flashWhite();
    this.scene.tweens.add({
      targets: this.container,
      x: BOSS_X + SHAKE_OFFSET_PX,
      duration: BOSS_HURT_MS / 8,
      yoyo: true,
      repeat: 3,
      onComplete: () => this.container.setX(BOSS_X),
    });
  }

  /** Реплика в облачке; текст печатается по буквам. Пропадает сам через durationMs. */
  say(text: string, durationMs: number): void {
    this.hideSpeech();
    const label = this.scene.add.text(SPEECH_PADDING, 0, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '17px',
      color: '#000000',
      wordWrap: { width: SPEECH_MAX_WIDTH },
    });
    // Размер облачка считаем по полному тексту, чтобы оно не прыгало при печати.
    label.setText(text);
    const width = label.width + SPEECH_PADDING * 2;
    const height = label.height + SPEECH_PADDING * 2;
    label.setText('').setY(-height / 2 + SPEECH_PADDING);

    const bubble = this.scene.add.graphics();
    bubble.fillStyle(0xffffff, 1);
    bubble.fillRoundedRect(0, -height / 2, width, height, 6);
    bubble.fillTriangle(0, -SPEECH_TAIL / 2, 0, SPEECH_TAIL / 2, -SPEECH_TAIL, 0);

    this.speech = this.scene.add.container(BOSS_X + SPEECH_OFFSET_X, BOSS_Y + SPEECH_OFFSET_Y, [
      bubble,
      label,
    ]);
    let shown = 0;
    this.typewriter = this.scene.time.addEvent({
      delay: TYPEWRITER_MS,
      repeat: text.length - 1,
      callback: () => {
        shown += 1;
        label.setText(text.slice(0, shown));
      },
    });
    const speech = this.speech;
    this.scene.time.delayedCall(durationMs, () => {
      if (this.speech === speech) this.hideSpeech();
    });
  }

  hideSpeech(): void {
    this.typewriter?.remove();
    this.typewriter = undefined;
    this.speech?.destroy();
    this.speech = undefined;
  }

  /** Короткий рывок вперёд перед атакой. */
  lunge(): void {
    this.scene.tweens.add({
      targets: this.sprite,
      scale: { from: this.baseScale, to: this.baseScale * LUNGE_SCALE },
      duration: LUNGE_MS,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  defeat(): void {
    this.hideSpeech();
    this.scene.tweens.killTweensOf(this.container);
    this.flashWhite();
    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      y: BOSS_Y + 30,
      scaleY: 0.2,
      scaleX: 1.3,
      duration: DEFEAT_MS,
      ease: 'Cubic.easeIn',
    });
  }

  private createEyeGlow(): Phaser.GameObjects.Arc {
    const offsetX = (BOSS_EYE_PIXEL.x - this.sprite.width / BOSS_PIXEL_SCALE / 2) * BOSS_PIXEL_SCALE;
    const offsetY = (BOSS_EYE_PIXEL.y - this.sprite.height / BOSS_PIXEL_SCALE / 2) * BOSS_PIXEL_SCALE;
    const glow = this.scene.add
      .circle(offsetX, offsetY, EYE_GLOW_RADIUS, COLORS.projectile, 0.6)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: glow,
      alpha: 0.15,
      scale: 1.6,
      duration: BOSS_EYE_PULSE_MS,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    return glow;
  }

  /** Белая вспышка силуэта при ударе. */
  private flashWhite(): void {
    this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(BOSS_HURT_MS / 4, () => {
      this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    });
  }

  private showFloatingText(text: string, color: string, isBig: boolean): void {
    const label = this.scene.add
      .text(BOSS_X + DAMAGE_TEXT_OFFSET_X, BOSS_Y - 30, text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: isBig ? '44px' : '34px',
        fontStyle: 'bold',
        color,
        stroke: '#000000',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.scene.tweens.add({
      targets: label,
      y: label.y - DAMAGE_TEXT_RISE_PX,
      alpha: 0,
      duration: DAMAGE_TEXT_MS,
      onComplete: () => label.destroy(),
    });
  }

  private playSlash(): void {
    const slash = this.scene.add.graphics({ x: BOSS_X, y: BOSS_Y });
    slash.lineStyle(7, 0xffffff, 1);
    slash.lineBetween(-70, -80, 70, 70);
    slash.lineStyle(3, COLORS.projectile, 1);
    slash.lineBetween(-74, -76, 66, 74);
    slash.setScale(0.2);
    this.scene.tweens.add({
      targets: slash,
      scale: 1,
      alpha: 0,
      duration: SLASH_MS,
      onComplete: () => slash.destroy(),
    });
  }
}
