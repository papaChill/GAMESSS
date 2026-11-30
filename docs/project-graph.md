# Контекст проекта для AI-агентов

Этот файл — краткая карта репозитория для быстрого входа в задачу. Он описывает
текущую реализацию, а не желаемую будущую архитектуру. Если описание расходится
с исходниками, исходники являются источником истины.

## Проект за минуту

- Небольшая браузерная пошаговая битва с боссом в духе боя с Андайн (Undertale).
  Ход игрока — полоса удара (ПРОБЕЛ), ход босса — случайная атака: щитом
  отбивать копья или уворачиваться в рамке. Цель — снять боссу 1500 HP
  (примерно 5 минут боя).
- Стек: TypeScript (strict), Phaser 4, Vite. Backend, база данных и сеть игре
  не требуются.
- Точка входа: `index.html` → `src/main.ts` → `src/game/config.ts` →
  Phaser-сцена `GameScene`.
- Основная координация ходов и событий: `src/game/GameScene.ts`.
- Пул атак, баланс, палитра и раскладка экрана: `src/game/config.ts`.
- **Весь текст игры** (реплики босса, названия атак, HUD, концовки): `src/game/texts.ts`.
- Документация по управлению AI-агента: `AGENTS.md`; дополнительные правила
  Copilot при наличии находятся в `.github/copilot-instructions.md`.

## Граф файлов и зависимостей

Стрелка `A --> B` означает, что `A` импортирует или запускает `B`.

```mermaid
flowchart TD
    HTML[index.html] --> Main[src/main.ts]
    Main --> CSS[src/style.css]
    Main --> Config[src/game/config.ts]
    Config --> Scene[src/game/GameScene.ts]
    Scene --> Config

    Scene --> GameState[src/game/GameState.ts]
    Scene --> StateMachine[src/game/GameStateMachine.ts]
    StateMachine --> GameState
    Scene --> Boss[src/game/Boss.ts]
    Scene --> FightBar[src/game/FightBar.ts]
    Scene --> Player[src/game/Player.ts]
    Scene --> Projectiles[src/game/ProjectileSystem.ts]
    Scene --> Arena[src/game/DodgeArena.ts]
    Scene --> Spears[src/game/SpearTexture.ts]
    Scene --> Effects[src/game/Effects.ts]
    Scene --> Picker[src/game/AttackPicker.ts]
    Scene --> Texts[src/game/texts.ts]
    Config --> Texts
    Boss --> Sprite[src/game/BossSprite.ts]
    Arena --> Effects
    Projectiles --> Player
    Projectiles --> Spears
    Arena --> Player
    Arena --> Spears
    Scene --> HUD[src/game/GameHud.ts]

    Config -. игровые настройки .-> Player
    Config -. игровые настройки .-> Projectiles
    Config -. игровые настройки .-> Arena
    Config -. игровые настройки .-> Boss
    Config -. игровые настройки .-> FightBar
    Config -. игровые настройки .-> HUD

    Workflow[.github/workflows/deploy.yml] --> Build[npm run build]
    Build --> Dist[dist/]
    Dist --> Pages[GitHub Pages]
```

### Важная особенность импортов

Сейчас есть циклическая зависимость: `config.ts` импортирует `GameScene`, чтобы
зарегистрировать сцену в Phaser, а `GameScene.ts` (и другие модули) импортируют
игровые константы из `config.ts`. Это работает, потому что константы читаются
только во время игры, а не при загрузке модулей. Не используй константы
`config.ts` на верхнем уровне модулей; если устраняешь цикл, проверь `npm run build`.

## Карта исходников

| Файл | Ответственность | Что обычно менять |
| --- | --- | --- |
| `index.html` | HTML-контейнер `#game`, подключение Vite entrypoint | Разметку страницы |
| `src/main.ts` | Подключает CSS и создаёт игру через `createGame('game')` | Только точку входа |
| `src/style.css` | Стили страницы вокруг Phaser canvas | Оформление страницы |
| `src/game/config.ts` | Phaser config, пул атак `PHASES`, баланс, раскладка, цвета | Атаки, сложность, размеры |
| `src/game/GameScene.ts` | Цикл ходов, выбор атаки, ввод, урон, концовки | Правила боя |
| `src/game/GameState.ts` | Режимы и изменяемые данные одного боя | Новые игровые данные/режимы |
| `src/game/GameStateMachine.ts` | Разрешённые переходы, пауза и возврат из паузы | Правила переходов режимов |
| `src/game/AttackPicker.ts` | Порядок атак «колодой»: новые сразу, без повторов и без 3 атак одного типа подряд | Порядок атак |
| `src/game/texts.ts` | Все строки игры; случайный выбор фраз `pickRandom` | Любой текст |
| `src/game/Boss.ts` | Спрайт босса, HP, облачко реплик с печатью по буквам, анимации урона и поражения | Поведение и HP босса |
| `src/game/BossSprite.ts` | Пиксельный рисунок босса строками символов + палитра | Внешний вид босса |
| `src/game/Effects.ts` | Искры, кольца, оттенок экрана, пыль на фоне | Визуальные эффекты |
| `src/game/FightBar.ts` | Полоса удара: курсор, точность нажатия | Механику удара |
| `src/game/Player.ts` | Кубик со щитом: поворот в 4 стороны, движение в рамке, неуязвимость | Поведение игрока |
| `src/game/ProjectileSystem.ts` | Щитовые атаки: волны копий, облёт жёлтых копий, блок щитом | Поведение копий у щита |
| `src/game/DodgeArena.ts` | Атаки уклонения: рамка, крутящиеся копья, «вихрь» и «окружение» | Атаки уклонения |
| `src/game/SpearTexture.ts` | Рисует текстуры копий-стрел один раз при старте сцены | Вид копий |
| `src/game/GameHud.ts` | Счёт, HP, прогресс атаки, подсказки, пауза, итоговый экран | Игровой интерфейс |

## Цикл боя

1. **Ход игрока** (`playerTurn`): по `FightBar` бежит курсор, ПРОБЕЛ — удар.
   Урон: от `FIGHT_MIN_DAMAGE` до `FIGHT_MAX_DAMAGE`, растёт с квадратом
   точности; точность ≥ `FIGHT_PERFECT_ACCURACY` — максимальный урон.
   Не нажал — промах. В начале каждого хода (кроме первого) +`HEAL_PER_TURN` HP.
2. Если у босса 0 HP — `victory`. Иначе `AttackPicker` выбирает атаку:
   первая всегда `PHASES[0]`; атака выпадает сразу в тот ход, когда
   открывается (`unlockTurn`); дальше — перетасованная колода открытых атак
   (без обучающей), без повтора подряд и не больше 2 атак одного типа подряд.
3. **Реплика** (`warning`): босс говорит `line` в облачке, игрок уже может двигаться
   или поворачивать щит, копья ещё не появляются.
4. **Атака** (`playing`) длится `durationMs`. Тип `shield` — `ProjectileSystem`,
   тип `dodge` — `DodgeArena`. Скорость умножается на сложность хода
   (`DIFFICULTY_PER_TURN`, максимум `MAX_DIFFICULTY`).
5. Атака закончилась — копья убираются, снова ход игрока.

## Состояния

| Текущее состояние | Событие | Следующее состояние |
| --- | --- | --- |
| `playerTurn` | удар показан, босс жив | `warning` |
| `playerTurn` | удар показан, у босса 0 HP | `victory` |
| `warning` | закончился таймер реплики | `playing` |
| `playing` | закончилось время атаки | `playerTurn` |
| `playerTurn`, `warning` или `playing` | P / Esc | `paused` |
| `paused` | P / Esc | сохранённое до паузы состояние |
| `warning` или `playing` | HP игрока опустилось до 0 | `gameOver` |
| `gameOver` или `victory` | пробел | сцена перезапускается с новым состоянием |

`gameOver` и `victory` — терминальные состояния FSM до перезапуска сцены.

## Управление и правила игры

- ПРОБЕЛ в свой ход — удар по боссу.
- Щитовые атаки: стрелки или `WASD` мгновенно поворачивают щит в эту сторону.
  Копья волнами (`WavePattern`) планируются по времени прилёта, поэтому копья
  с разных сторон никогда не прилетают одновременно. Копья-обманки
  (фиолетовые, `reverseChance`) облетают игрока по полукругу и бьют с другой стороны.
- Атаки уклонения: щита нет, стрелки/`WASD` двигают кубик в рамке.
  Копья появляются, крутятся `spinMs` (в это время безопасны и полупрозрачны)
  и стреляют: `spinRandom` — в случайную точку рамки, `encircle` — кольцом
  в точку, где стоял игрок в момент появления кольца.
- Очко даётся за каждое отбитое щитом или пролетевшее мимо копьё.
- У игрока `MAX_HP` здоровья; попадание отнимает 1 HP и даёт
  `INVULNERABILITY_MS` неуязвимости.
- `P` или `Esc`: пауза / продолжение.
- Своя картинка босса: PNG с прозрачным фоном в `public/`, затем в `config.ts`
  `BOSS_IMAGE = { file: 'boss.png', scale: 0.5 }`. Иначе рисуется `BossSprite.ts`.
- Параметры баланса находятся в `src/game/config.ts`; не дублируй их магическими
  числами в логике.

## Команды и публикация

Из корня репозитория:

```bash
npm run dev       # локальный сервер разработки, обычно http://localhost:5173
npm run typecheck # проверка TypeScript
npm run build     # typecheck + production build в dist/
npm run preview   # локальный просмотр production build
```

`.github/workflows/deploy.yml` запускает `npm run build` и публикует `dist/` на
GitHub Pages при push в `main` или `master`.

## Правила работы AI

1. Сначала прочитай этот файл и корневой `AGENTS.md`, затем открой исходник,
   который относится к задаче.
2. Сохраняй небольшой учебный браузерный проект и текущий TypeScript strict.
3. Делай минимальное изменение по задаче; не добавляй backend, зависимости или
   новые архитектурные уровни без явной необходимости.
4. Если добавляешь игровой режим, обнови `GameMode`, переходы FSM, эту карту и
   схему `architecture.svg`.
5. После изменения игровой логики запусти `npm run typecheck` и, если возможно,
   `npm run build`.
6. Синхронно обновляй эту карту, `README.md` и `architecture.svg`, когда
   действительно меняются архитектура, управление или ключевые потоки.
