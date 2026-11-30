import Phaser from 'phaser';

/**
 * Пиксельный спрайт босса «Страж Копий» — рисунок прямо в коде.
 * Каждая строка — ряд пикселей, каждый символ — цвет из BOSS_PALETTE.
 * '.' — прозрачный пиксель. Можно править символы прямо здесь.
 */
export const BOSS_PALETTE: Readonly<Record<string, number>> = {
  W: 0xf4f4f8, // светлая броня
  L: 0xb9b9c9, // броня
  G: 0x6e6e86, // тень брони
  D: 0x35354a, // плащ
  K: 0x0a0a12, // контур и визор
  R: 0xff2a3d, // глаз, ядро, шарф
  r: 0x8f1424, // тень шарфа
};

export const BOSS_ROWS: readonly string[] = [
  '....K....KWK.....................................KWK....K....',
  '...KWK....KWK...................................KWK....KWK...',
  '..KWWWK...KWWK.................................KWWK...KWWWK..',
  '..KWWWWK...KWWK...............................KWWK...KWWWWK..',
  '.KWWWWWWK..KLWWKK...........................KKWWLK..KWWWWWWK.',
  'KWWWWWWK....KLWWWKK.........KKKKK.........KKWWWLK....KWWWWWWK',
  '.KWWWWLLK....KLWWWWKK.....KKWWWLLKK.....KKWWWWLK....KLLWWWWK.',
  '..KWWWLLLK....KLWWWWWK...KWWWWWLLLLK...KWWWWWLK....KLLLWWWK..',
  '...KWKKLLLK....KLWWWWWKKKWWWWWWLLLLLKKKWWWWWLK....KLLLKKWK...',
  '....K..KLLLK....KLWWWWWWWWWWWWWLLLLLLWWWWWWLK....KLLLK..K....',
  '........KLLK.....KLLWWWWWWWWWWWLLLLLLWWWWLLK....KLLLK........',
  '........KLLLK.....KWLWWWWWWWWWWLLLLLLLWWLWK.....KLLK.........',
  '.........KLLLK.....KWLWWWWWWWWWLLLLLLLWLWK.....KLLLK.........',
  '..........KLLLK.....KWWWWWWWWWWLLLLLLLWLK.....KLLLK..........',
  '...........KLLLK....KWWKKKKKKKKKKKKKKKLLK....KLLLK...........',
  '...........KWLLLK...KWWKKKKKKRWRKKKKKKLLK...KLLLWK...........',
  '............KWLLLK..KWWKKKKKKRRRKKKKKKLLK..KLLLWK............',
  '............KWWLLLK.KLLKKKKKKKKKKKKKKKLLK.KLLLWWK............',
  '.............KWKLLLKKLLLLLLLLKKKLLLLLLLLKKLLLKWK.............',
  '.............KWWKLLLKLLLLLLLLKKKLLLLLLLLKLLLKWWK.............',
  '............KKWWWWWLLKLLLLLLLKKKLLLLLLLKLLWWWWWKK............',
  '...........KWWWWWWWWWLLLLLLLLKKKLLLLLLLLWWWWWWWWWK...........',
  '..........KWWWWWWWWWWWLLLLLLLKKKLLLLLLLWWWWWWWWWWWK..........',
  '.........KWWWWWWWWWWWWRRRRRRRRRRRRRRRRRWWWWWWWWWWWWK.........',
  '.........KWWWWWWWWWWWWRRRGGGGGGGGGGGRRRWWWWWWWWWWWWK.........',
  '.........KLLLLLLLLLLLLrrrrrrrrrrrrrrRRRLLLLLLLLLLLLK.........',
  '.........KLGGGGGGGGGGGLGGGGGLLLLLLLLLRRRRGGGGGGGGGLK.........',
  '..........KLLLLLLLLLLLGGGGGGGGDLLLLLLRRRRRRLLLLLLLK..........',
  '...........KLLLLLLLLLGGGGGGGGGDLLLLLLLRrRRRRRRRRRRK..........',
  '............KDLLLLLDGGGDDDGGGGDLLLLWWWLLrrRRRRRRRRRKK........',
  '............KDDDDDDDGGGGGGDDDGDLWWWLLLLLLRrrRRRRRRRRRK.......',
  '............KDDDDDDDGGGGGGGGGGDLLLLLLLLLLDRRrrRRRRRRRRKK.....',
  '...........KDDDDDDDDGGGGGGGGGGDLLLLLLLLLLDDDRRrrRRRRRRRRK....',
  '...........KDDDDDDDDGGGDDDGGGGDLLLLWWWLLLDDDDRRRrrRRKKKK.....',
  '...........KDDDDDDDDGGGGGGDDDGRLWWWLLLLLLDDDDDDRRRrRRK.......',
  '..........KDDDDDDDDDKGGGGGGGGRRRLLLLLLLLKDDDDDDDDRRRRK.......',
  '..........KDDDDDDDDDKGGGGGGGRRRRRLLLLLLLKDDDDDDDDDKKRRK......',
  '..........KDDDDDDDDDKGGGGGGGGRRRLLLLLLLLKDDDDDDDDDK.KKRK.....',
  '..........KDDDDDDDDDKGGGGGGGGRRRLLLLLLLLKDDDDDDDDDK...K......',
  '.........KDDDDDDDDDDKDDGGGGGGGRLLLLLLLDDKDDDDDDDDDDK.........',
  '.........KDDDDDDDDDDKDDDDGGGGGDLLLLLDDDDKDDDDDDDDDDK.........',
  '.........KDDDDDDDDDDKDDDDDGGGGDLLLLDDDDDKDDDDDDDDDDK.........',
  '.........KDDDDDDDDDDKDDDDDKDGGDLLDKDDDDDKDDDDDDDDDDK.........',
  '.........KDDDDDDDDDKDDDDDKDDDDGDDDDKDDDDDKDDDDDDDDDK.........',
  '.........KDDDDDDDDDKDDDDDKDDDDDDDDDKDDDDDKDDDDDDDDDK.........',
  '........KDDDDDDDDDDKDDDDDKDDDDDDDDDKDDDDDKDDDDDDDDDDK........',
  '........KDDDDDDDDDDKDDDDDKDDDDDDDDDKDDDDDKDDDDDDDDDDK........',
  '........KDDDDDDDDDDKDDDDDKDDDDDDDDDKDDDDDKDDDDDDDDDDK........',
  '........KDDDDDDDDDDKDDDDDKDDDDDDDDDKDDDDDKDDDDDDDDDDK........',
  '........KDDDDDDDDDDKDDDDDKDDDDDDDDDKDDDDDKDDDDDDDDDDK........',
  '........KDDDDDDDDDDKDDDDDKDDDDDDDDDKDDDDDKDDDDDDDDDDK........',
  '........KDDDDDDDDDDKDDDDDKDDDDDDDDDKDDDDDKDDDDDDDDDDK........',
  '........KDDDDDDDDDDKDDDDDKDDDDDDDDDKDDDDDKDDDDDDDDDDK........',
  '.......KDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDK.......',
  '.......KDDDLKDDDDDDKDDDDDDDDDDDDDDDDDDDDDKDDDDDDKLDDDK.......',
  '.......KDDLKKDDDDDDKDDDDDDDDDDDDDDDDDDDDDKDDDDDDKKLDDK.......',
  '......KLDLK..KDDDDK.KDDDDDDKDDDDDKDDDDDDK.KDDDDK..KLDLK......',
  '.....KLLLK...KDDDDK.KDDDDDKKDDDDDKKDDDDDK.KDDDDK...KLLLK.....',
  '....KLLLK....KDDDK...KDDDDK.KDDDK.KDDDDK...KDDDK....KLK......',
  '.....KLK......KDDK...KDDDK..KDDDK..KDDDK...KDDK......K.......',
  '......K.......KDK.....KDDK..KDDDK..KDDK.....KDK..............',
  '...............K......KDK....KDK....KDK......K...............',
  '.......................K.....KDK.....K.......................',
  '..............................K..............................',
];

/** Центр глаза в пикселях спрайта — там рисуется пульсирующее свечение. */
export const BOSS_EYE_PIXEL = { x: 30.5, y: 16.0 };

/** Превращает пиксельную разметку в текстуру Phaser (один раз за запуск). */
export function createPixelTexture(
  scene: Phaser.Scene,
  key: string,
  rows: readonly string[],
  palette: Readonly<Record<string, number>>,
  pixelSize: number,
): void {
  if (scene.textures.exists(key)) return;
  const width = Math.max(...rows.map((row) => row.length));
  const g = scene.make.graphics({}, false);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (color === undefined) continue;
      g.fillStyle(color, 1);
      g.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
    }
  });
  g.generateTexture(key, width * pixelSize, rows.length * pixelSize);
  g.destroy();
}
