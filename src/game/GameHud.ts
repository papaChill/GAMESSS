import Phaser from 'phaser';
import {
  BAR_WIDTH,
  COLORS,
  CONTROLS_HINT_Y_OFFSET,
  HP_BAR_Y,
  HP_Y,
  HUD_X,
  MAX_HP,
  PHASE_PROGRESS_Y,
  PROGRESS_BAR_Y,
  SCORE_Y,
} from './config';
import { pickRandom, TEXTS } from './texts';

const FONT = 'system-ui, sans-serif';
/** Итоговый экран — между боссом и игроком, чтобы ничего не закрывать. */
const END_SCREEN_Y = 290;
const END_STATS_GAP = 44;
const END_FADE_MS = 900;

function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export class GameHud {
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly phaseText: Phaser.GameObjects.Text;
  private readonly progressBar: Phaser.GameObjects.Rectangle;
  private readonly pauseText: Phaser.GameObjects.Text;
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly hpBar: Phaser.GameObjects.Rectangle;
  private readonly controlsText: Phaser.GameObjects.Text;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, width: number, height: number) {
    this.scene = scene;
    this.scoreText = scene.add.text(HUD_X, SCORE_Y, `${TEXTS.hud.score}: 0`, {
      fontFamily: FONT,
      fontSize: '24px',
      color: COLORS.textMain,
    });
    this.phaseText = scene.add.text(HUD_X, PHASE_PROGRESS_Y, '', {
      fontFamily: FONT,
      fontSize: '18px',
      color: COLORS.textMain,
    });

    scene.add.rectangle(HUD_X, PROGRESS_BAR_Y, BAR_WIDTH, 8, COLORS.progressBackground)
      .setOrigin(0, 0);
    this.progressBar = scene.add.rectangle(HUD_X, PROGRESS_BAR_Y, 0, 8, COLORS.progress)
      .setOrigin(0, 0);

    this.hpText = scene.add.text(HUD_X, HP_Y, `${TEXTS.hud.hp} ${MAX_HP} / ${MAX_HP}`, {
      fontFamily: FONT,
      fontSize: '20px',
      color: COLORS.textMain,
    });
    scene.add.rectangle(HUD_X, HP_BAR_Y, BAR_WIDTH, 12, COLORS.progressBackground)
      .setOrigin(0, 0);
    this.hpBar = scene.add.rectangle(HUD_X, HP_BAR_Y, BAR_WIDTH, 12, COLORS.hp)
      .setOrigin(0, 0);

    this.controlsText = scene.add
      .text(width / 2, height - CONTROLS_HINT_Y_OFFSET, '', {
        fontFamily: FONT,
        fontSize: '15px',
        color: COLORS.textMuted,
      })
      .setOrigin(0.5);

    this.pauseText = scene.add
      .text(width / 2, height / 2, TEXTS.hud.pause, {
        fontFamily: FONT,
        fontSize: '28px',
        color: COLORS.textMain,
        align: 'center',
        backgroundColor: '#0f172a',
        padding: { x: 16, y: 10 },
      })
      .setOrigin(0.5)
      .setVisible(false);
  }

  setScore(score: number): void {
    this.scoreText.setText(`${TEXTS.hud.score}: ${score}`);
  }

  setPhaseProgress(label: string, ratio: number): void {
    this.phaseText.setText(label);
    this.progressBar.width = BAR_WIDTH * Phaser.Math.Clamp(ratio, 0, 1);
  }

  setControlsHint(text: string): void {
    this.controlsText.setText(text);
  }

  setHp(hp: number): void {
    this.hpText.setText(`${TEXTS.hud.hp} ${hp} / ${MAX_HP}`);
    this.hpBar.width = BAR_WIDTH * (hp / MAX_HP);
    this.hpBar.setFillStyle(hp <= 1 ? COLORS.hpLow : COLORS.hp);
  }

  setPaused(paused: boolean): void {
    this.pauseText.setVisible(paused);
  }

  showGameOver(score: number, totalMs: number): void {
    this.showEndScreen(pickRandom(TEXTS.defeatLines), COLORS.textAccent, score, totalMs);
  }

  showVictory(score: number, totalMs: number): void {
    this.showEndScreen(pickRandom(TEXTS.victoryLines), COLORS.textMain, score, totalMs);
  }

  /** Концовка: одна короткая фраза крупно и строка статистики мелко. */
  private showEndScreen(line: string, color: string, score: number, totalMs: number): void {
    this.controlsText.setText('');
    this.setPhaseProgress(TEXTS.hud.battleOver, 1);
    const { width } = this.scene.scale;
    const title = this.scene.add
      .text(width / 2, END_SCREEN_Y, line, {
        fontFamily: FONT,
        fontSize: '40px',
        color,
        align: 'center',
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setAlpha(0);
    const stats = this.scene.add
      .text(
        width / 2,
        END_SCREEN_Y + END_STATS_GAP,
        TEXTS.endStats.replace('{score}', `${score}`).replace('{time}', formatTime(totalMs)),
        { fontFamily: FONT, fontSize: '16px', color: COLORS.textMuted },
      )
      .setOrigin(0.5)
      .setAlpha(0);
    // Фраза проявляется медленно, как в оригинале.
    this.scene.tweens.add({ targets: title, alpha: 1, duration: END_FADE_MS });
    this.scene.tweens.add({ targets: stats, alpha: 1, duration: END_FADE_MS, delay: END_FADE_MS });
  }
}
