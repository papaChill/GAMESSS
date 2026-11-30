import Phaser from 'phaser';
import { Boss, BOSS_IMAGE_TEXTURE } from './Boss';
import { DodgeArena } from './DodgeArena';
import { Effects } from './Effects';
import { FightBar, type FightResult } from './FightBar';
import { GameHud } from './GameHud';
import { createInitialGameState, type GameState } from './GameState';
import { GameStateMachine } from './GameStateMachine';
import {
  BATTLE_CENTER_X,
  BATTLE_CENTER_Y,
  BOSS_IMAGE,
  COLORS,
  DIFFICULTY_PER_TURN,
  FIGHT_MAX_DAMAGE,
  FIGHT_MIN_DAMAGE,
  FIGHT_PERFECT_ACCURACY,
  FIGHT_RESULT_MS,
  HEAL_PER_TURN,
  HIT_SHAKE_MS,
  HIT_SHAKE_POWER,
  INVULNERABILITY_MS,
  MAX_DIFFICULTY,
  MAX_HP,
  PHASES,
  PLAYER_HIT_FLASH_MS,
  SHAKE_MS,
  SHAKE_POWER,
  SPARK_COUNT_BLOCK,
  SPARK_COUNT_BOSS,
  SPARK_COUNT_HIT,
  WARNING_MS,
} from './config';
import type { PhaseConfig } from './config';
import { Player, type ShieldDirection } from './Player';
import { ProjectileSystem } from './ProjectileSystem';
import { createSpearTextures } from './SpearTexture';
import { pickRandom, TEXTS } from './texts';

type DirectionKeys = Record<ShieldDirection, Phaser.Input.Keyboard.Key[]>;

const BOSS_HIT_SPARK_DISTANCE = 90;
const BOSS_HIT_SHAKE_MS = 120;
const BOSS_HIT_SHAKE_POWER = 0.005;
const PERFECT_FLASH_MS = 160;
const ATTACK_START_FLASH_MS = 300;
const ATTACK_START_TINT_ALPHA = 0.12;
const PLAYER_HIT_TINT_ALPHA = 0.25;
const PERFECT_TINT_ALPHA = 0.35;
const BLOCK_RING_RADIUS = 18;
const DEATH_SPARK_DISTANCE = 70;

export class GameScene extends Phaser.Scene {
  private gameState!: GameState;
  private stateMachine!: GameStateMachine;
  private boss!: Boss;
  private player!: Player;
  private projectileSystem!: ProjectileSystem;
  private dodgeArena!: DodgeArena;
  private fightBar!: FightBar;
  private hud!: GameHud;
  private effects!: Effects;
  private lastShownSeconds = -1;

  private directionKeys!: DirectionKeys;
  private pauseKeys!: Phaser.Input.Keyboard.Key[];
  private attackKey!: Phaser.Input.Keyboard.Key;

  constructor() {
    super('GameScene');
  }

  preload(): void {
    // Своя картинка босса, если задана в config.ts (файл лежит в папке public/).
    if (BOSS_IMAGE) this.load.image(BOSS_IMAGE_TEXTURE, BOSS_IMAGE.file);
  }

  create(): void {
    const { width, height } = this.scale;
    this.gameState = createInitialGameState();
    this.stateMachine = new GameStateMachine(this.gameState);
    createSpearTextures(this);
    this.effects = new Effects(this);
    this.effects.createAmbientDust();
    this.boss = new Boss(this);
    this.dodgeArena = new DodgeArena(this, this.effects);
    this.player = new Player(this);
    this.projectileSystem = new ProjectileSystem(this);
    this.fightBar = new FightBar(this);
    this.hud = new GameHud(this, width, height);
    this.lastShownSeconds = -1;

    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error('No keyboard');
    const { KeyCodes } = Phaser.Input.Keyboard;
    this.directionKeys = {
      left: [keyboard.addKey(KeyCodes.LEFT), keyboard.addKey(KeyCodes.A)],
      right: [keyboard.addKey(KeyCodes.RIGHT), keyboard.addKey(KeyCodes.D)],
      up: [keyboard.addKey(KeyCodes.UP), keyboard.addKey(KeyCodes.W)],
      down: [keyboard.addKey(KeyCodes.DOWN), keyboard.addKey(KeyCodes.S)],
    };
    this.pauseKeys = [keyboard.addKey(KeyCodes.P), keyboard.addKey(KeyCodes.ESC)];
    this.attackKey = keyboard.addKey(KeyCodes.SPACE);

    // Бой начинается с хода игрока: сразу учим главной кнопке.
    this.showPlayerTurn();
  }

  update(_time: number, delta: number): void {
    const mode = this.stateMachine.mode;
    if (mode === 'gameOver' || mode === 'victory') return;

    if (this.pauseKeys.some((key) => Phaser.Input.Keyboard.JustDown(key))) {
      this.togglePause();
    }
    if (this.stateMachine.mode === 'paused') return;

    this.gameState.totalMs += delta;
    this.gameState.invulnerableMs = Math.max(0, this.gameState.invulnerableMs - delta);

    if (this.stateMachine.mode === 'playerTurn') {
      this.updatePlayerTurn(delta);
      return;
    }

    if (this.stateMachine.mode === 'warning') {
      this.gameState.warningTimerMs -= delta;
      if (this.gameState.warningTimerMs <= 0) {
        this.gameState.warningTimerMs = 0;
        this.stateMachine.finishWarning();
        this.boss.hideSpeech();
      }
    }

    const isPlaying = this.stateMachine.mode === 'playing';
    if (isPlaying) this.gameState.attackElapsedMs += delta;
    if (this.updateAttack(delta, isPlaying)) return;

    const attack = this.currentAttack();
    if (isPlaying && this.gameState.attackElapsedMs >= attack.durationMs) {
      this.startPlayerTurn();
      return;
    }
    if (isPlaying) this.refreshAttackProgress();
  }

  private togglePause(): void {
    if (this.stateMachine.mode === 'paused') {
      this.stateMachine.resume();
      this.tweens.resumeAll();
      this.time.paused = false;
    } else {
      this.stateMachine.pause();
      this.tweens.pauseAll();
      this.time.paused = true;
    }
    this.hud.setPaused(this.stateMachine.mode === 'paused');
  }

  private currentAttack(): PhaseConfig {
    return PHASES[this.gameState.phaseIndex];
  }

  /** С каждым ходом атаки босса чуть быстрее. */
  private difficulty(): number {
    return Math.min(MAX_DIFFICULTY, 1 + this.gameState.turn * DIFFICULTY_PER_TURN);
  }

  // ---------- Ход игрока ----------

  private updatePlayerTurn(delta: number): void {
    if (this.gameState.turnResultMs > 0) {
      this.gameState.turnResultMs -= delta;
      if (this.gameState.turnResultMs > 0) return;
      if (this.boss.isDefeated) this.winGame();
      else this.startAttack();
      return;
    }

    const attackPressed = Phaser.Input.Keyboard.JustDown(this.attackKey);
    const result = this.fightBar.update(delta, attackPressed);
    if (result) this.resolveFight(result);
  }

  private resolveFight(result: FightResult): void {
    if (result.kind === 'miss') {
      this.boss.say(pickRandom(TEXTS.missTaunts), FIGHT_RESULT_MS);
    } else {
      const isPerfect = result.accuracy >= FIGHT_PERFECT_ACCURACY;
      const damage = isPerfect
        ? FIGHT_MAX_DAMAGE
        : Math.round(
            FIGHT_MIN_DAMAGE + (FIGHT_MAX_DAMAGE - FIGHT_MIN_DAMAGE) * result.accuracy ** 2,
          );
      this.boss.takeDamage(damage, isPerfect);
      this.effects.sparks(this.boss.x, this.boss.y, COLORS.spark, SPARK_COUNT_BOSS, BOSS_HIT_SPARK_DISTANCE);
      this.cameras.main.shake(BOSS_HIT_SHAKE_MS, BOSS_HIT_SHAKE_POWER);
      if (isPerfect) this.effects.screenTint(0xffffff, PERFECT_TINT_ALPHA, PERFECT_FLASH_MS);
    }
    this.gameState.turnResultMs = FIGHT_RESULT_MS;
  }

  /** Атака босса закончилась: убираем копья, лечим игрока и даём ему ударить. */
  private startPlayerTurn(): void {
    this.projectileSystem.clear();
    if (this.currentAttack().type === 'dodge') {
      this.dodgeArena.exit();
      this.player.exitDodgeMode();
    }
    this.gameState.hp = Math.min(MAX_HP, this.gameState.hp + HEAL_PER_TURN);
    this.hud.setHp(this.gameState.hp);
    this.stateMachine.beginPlayerTurn();
    this.showPlayerTurn();
  }

  private showPlayerTurn(): void {
    this.gameState.turnResultMs = 0;
    this.fightBar.start();
    this.hud.setControlsHint(TEXTS.hints.fight);
    this.hud.setPhaseProgress(TEXTS.hud.playerTurn, 1);
  }

  // ---------- Атака босса ----------

  private startAttack(): void {
    this.fightBar.hide();
    this.gameState.phaseIndex = this.pickAttackIndex();
    this.gameState.turn += 1;
    this.gameState.attackElapsedMs = 0;
    this.lastShownSeconds = -1;

    const attack = this.currentAttack();
    if (attack.type === 'dodge') {
      this.dodgeArena.enter(attack.arenaSize);
      this.player.enterDodgeMode();
      this.hud.setControlsHint(TEXTS.hints.dodge);
    } else {
      this.hud.setControlsHint(TEXTS.hints.shield);
    }

    this.gameState.warningTimerMs = WARNING_MS;
    this.stateMachine.beginWarning();
    this.boss.say(attack.line, WARNING_MS);
    this.hud.setPhaseProgress(attack.name, 1);
    this.boss.lunge();
    this.effects.screenTint(COLORS.projectile, ATTACK_START_TINT_ALPHA, ATTACK_START_FLASH_MS);
    this.effects.ring(BATTLE_CENTER_X, BATTLE_CENTER_Y, COLORS.projectile, attack.type === 'dodge' ? attack.arenaSize : 120);
  }

  /** Первая атака — обучение щиту, дальше случайная из открытых, без повтора подряд. */
  private pickAttackIndex(): number {
    if (this.gameState.turn === 0) return 0;
    const available = PHASES.map((attack, index) => ({ attack, index })).filter(
      ({ attack, index }) =>
        attack.unlockTurn <= this.gameState.turn && index !== this.gameState.phaseIndex,
    );
    return available[Phaser.Math.Between(0, available.length - 1)].index;
  }

  /** Возвращает true, если попадание закончило игру. */
  private updateAttack(delta: number, isPlaying: boolean): boolean {
    const attack = this.currentAttack();
    if (attack.type === 'shield') {
      this.handleShieldInput();
      return this.projectileSystem.update(
        delta,
        attack,
        this.difficulty(),
        this.player,
        isPlaying,
        (x, y) => this.handleShieldBlock(x, y),
        () => this.handlePlayerHit(),
      );
    }
    this.handleDodgeInput(delta / 1000);
    return this.dodgeArena.update(
      delta,
      attack,
      this.difficulty(),
      this.player,
      isPlaying,
      () => this.addScore(),
      () => this.handlePlayerHit(),
    );
  }

  private refreshAttackProgress(): void {
    const attack = this.currentAttack();
    const leftMs = Math.max(0, attack.durationMs - this.gameState.attackElapsedMs);
    const seconds = Math.ceil(leftMs / 1000);
    if (seconds === this.lastShownSeconds) return;
    this.lastShownSeconds = seconds;
    this.hud.setPhaseProgress(
      `${attack.name} · ${seconds} ${TEXTS.hud.secondsSuffix}`,
      leftMs / attack.durationMs,
    );
  }

  /** Как у Андайн: нажатие стрелки сразу ставит щит в эту сторону. */
  private handleShieldInput(): void {
    for (const [direction, keys] of Object.entries(this.directionKeys)) {
      if (keys.some((key) => Phaser.Input.Keyboard.JustDown(key))) {
        this.player.setDirection(direction as ShieldDirection);
      }
    }
  }

  private handleDodgeInput(deltaSeconds: number): void {
    const isDown = (direction: ShieldDirection): number =>
      this.directionKeys[direction].some((key) => key.isDown) ? 1 : 0;
    const dx = isDown('right') - isDown('left');
    const dy = isDown('down') - isDown('up');
    this.player.move(dx, dy, deltaSeconds, this.dodgeArena.bounds);
  }

  private handleShieldBlock(x: number, y: number): void {
    this.player.flashShield();
    this.effects.sparks(x, y, COLORS.spark, SPARK_COUNT_BLOCK);
    this.effects.ring(x, y, COLORS.shield, BLOCK_RING_RADIUS);
    this.addScore();
  }

  private addScore(): void {
    this.gameState.score += 1;
    this.hud.setScore(this.gameState.score);
  }

  /** Возвращает true, если попадание закончило игру. */
  private handlePlayerHit(): boolean {
    if (this.gameState.invulnerableMs > 0) return false;

    this.gameState.hp -= 1;
    this.hud.setHp(this.gameState.hp);
    this.effects.sparks(this.player.x, this.player.y, COLORS.projectile, SPARK_COUNT_HIT);
    this.effects.screenTint(COLORS.projectile, PLAYER_HIT_TINT_ALPHA, PLAYER_HIT_FLASH_MS);
    if (this.gameState.hp <= 0) {
      this.endGame();
      return true;
    }

    this.gameState.invulnerableMs = INVULNERABILITY_MS;
    this.player.startInvulnerability();
    this.cameras.main.shake(HIT_SHAKE_MS, HIT_SHAKE_POWER);
    return false;
  }

  // ---------- Концовки ----------

  private winGame(): void {
    this.stateMachine.win();
    this.fightBar.hide();
    this.boss.defeat();
    this.hud.showVictory(this.gameState.score, this.gameState.totalMs);
    this.waitForRestart();
  }

  private endGame(): void {
    this.stateMachine.endGame();
    this.player.markHit();
    this.effects.sparks(this.player.x, this.player.y, COLORS.projectile, SPARK_COUNT_HIT * 2, DEATH_SPARK_DISTANCE);
    this.hud.showGameOver(this.gameState.score, this.gameState.totalMs);
    this.cameras.main.shake(SHAKE_MS, SHAKE_POWER);
    this.waitForRestart();
  }

  private waitForRestart(): void {
    this.input.keyboard?.once('keydown-SPACE', () => {
      this.scene.restart();
    });
  }
}
