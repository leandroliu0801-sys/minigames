/**
 * S13 · 联机房间「围坐桌边」等待页回归测试
 *
 * 覆盖：
 *  1) 两主题 × 五玩法 pack 都登记了 roomScene（围坐场景图）与「房间设置」文案键；
 *  2) 主题类暴露 roomScenePath()，生成主题数据 assets.roomScene 指向物化后的场景图；
 *  3) 共用绘制模块 room-scene：10 组「玩法 × 主题」都有四席位锚点与背景带采样色；
 *  4) 构建产物：五个分包都含 drawOnlineRoomScene / online:config / online:sheetClose 等热区标记，
 *     且 10 张 room/scene.jpg 已物化进 dist。
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { roomAnchors, roomSceneTone } from '../../apps/minigame/src/online/room-scene.ts';
import { GEMS_THEME_DATA } from '../../apps/minigame/src/generated/gems-theme-data.ts';
import { GIZMOS_THEME_DATA } from '../../apps/minigame/src/generated/gizmos-theme-data.ts';
import { GRID_THEME_DATA } from '../../apps/minigame/src/generated/grid-theme-data.ts';
import { HABITAT_THEME_DATA } from '../../apps/minigame/src/generated/habitat-theme-data.ts';
import { ISLAND_THEME_DATA } from '../../apps/minigame/src/generated/island-theme-data.ts';

const ROOT = path.resolve(__dirname, '../..');
const THEMES = ['cat_patisserie', 'classic_grid'] as const;
const GAME_PACKS = ['gems_core', 'grid_core', 'habitat_core', 'gizmos_core', 'island_core'] as const;
const SUBPACKAGES = ['gems', 'grid', 'habitat', 'gizmos', 'island'] as const;
const THEME_DATA: Record<(typeof SUBPACKAGES)[number], Record<string, any>> = {
  gems: GEMS_THEME_DATA,
  grid: GRID_THEME_DATA,
  habitat: HABITAT_THEME_DATA,
  gizmos: GIZMOS_THEME_DATA,
  island: ISLAND_THEME_DATA,
};

describe('S13 联机房间围坐场景包与主题数据', () => {
  it('两主题五玩法 pack：assets.roomScene 指向各自场景图，ui 含 game.remote.settings', () => {
    for (const theme of THEMES) {
      for (const packId of GAME_PACKS) {
        const pack = JSON.parse(fs.readFileSync(path.join(ROOT, 'themes', theme, 'packs', `${packId}.json`), 'utf8'));
        const rel = pack.assets.roomScene;
        expect(typeof rel, `${theme}/${packId} 缺 assets.roomScene`).toBe('string');
        expect(rel).toBe(`assets/${packId}/room/scene.jpg`);
        expect(fs.existsSync(path.join(ROOT, 'themes', theme, rel)), `缺场景图源文件 themes/${theme}/${rel}`).toBe(true);
        expect(pack.vocabulary.ui['game.remote.settings'], `${theme}/${packId} 缺 game.remote.settings`).toBe('房间设置');
      }
    }
  });

  it('生成主题数据：五款游戏两主题的 assets.roomScene 均指向分包内 room/scene.jpg', () => {
    for (const game of SUBPACKAGES) {
      for (const theme of THEMES) {
        const data = THEME_DATA[game][theme];
        expect(data, `${game}/${theme} 主题数据缺失`).toBeTruthy();
        expect(data.assets.roomScene, `${game}/${theme} 缺 assets.roomScene`).toBe(`games/${game}/assets/${theme}/room/scene.jpg`);
        expect(data.ui['game.remote.settings']).toBe('房间设置');
        expect(fs.existsSync(path.join(ROOT, 'apps', 'minigame', 'src', 'games', game, 'assets', theme, 'room', 'scene.jpg'))).toBe(true);
      }
    }
  });

  it('共用绘制模块：10 组「玩法 × 主题」都有四席位锚点，背景带采样色区分两主题', () => {
    for (const game of SUBPACKAGES) {
      for (const theme of THEMES) {
        const a = roomAnchors(game, theme);
        for (const key of ['top', 'left', 'right', 'bottom'] as const) {
          expect(Array.isArray(a[key]), `${game}/${theme} 缺 ${key} 锚点`).toBe(true);
          expect(a[key][0]).toBeGreaterThan(0);
          expect(a[key][0]).toBeLessThan(800);
          expect(a[key][1]).toBeGreaterThan(0);
          expect(a[key][1]).toBeLessThan(1400);
        }
        const tone = roomSceneTone(theme);
        expect(tone[0]).toMatch(/^#[0-9A-Fa-f]{6}$/);
        expect(tone[1]).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
    // 不同玩法的锚点应各有区分（不是同一套占位）
    expect(JSON.stringify(roomAnchors('gems', 'cat_patisserie'))).not.toBe(JSON.stringify(roomAnchors('island', 'cat_patisserie')));
    expect(JSON.stringify(roomAnchors('gems', 'cat_patisserie'))).not.toBe(JSON.stringify(roomAnchors('gems', 'classic_grid')));
  });

  it('构建产物：五个分包含围坐房间页标记，dist 物化 10 张 room/scene.jpg', () => {
    const dist = path.join(ROOT, 'apps', 'minigame', 'dist');
    const probe = path.join(dist, 'games', 'gems', 'game.js');
    if (!fs.existsSync(probe)) return; // 未构建时跳过
    for (const game of SUBPACKAGES) {
      const js = fs.readFileSync(path.join(dist, 'games', game, 'game.js'), 'utf8');
      for (const marker of ['drawOnlineRoomScene', 'roomScenePath', 'online:config', 'online:sheetClose', 'online:sheetScrim', 'online:addBot', 'online:ready', 'online:copy', 'online:share', 'online:back', 'online:leaveGo', 'game.remote.settings']) {
        expect(js.includes(marker), `${game} 分包缺少围坐房间页标记 ${marker}`).toBe(true);
      }
      for (const theme of THEMES) {
        const scene = path.join(dist, 'games', game, 'assets', theme, 'room', 'scene.jpg');
        expect(fs.existsSync(scene), `构建产物缺 ${game}/${theme}/room/scene.jpg`).toBe(true);
        expect(fs.statSync(scene).size).toBeGreaterThan(20000);
      }
    }
  });
});
