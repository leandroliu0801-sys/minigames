#!/usr/bin/env python3
"""从 data/official-cards.json 生成 packages/games/habitat-core/src/data.ts。

官方规则书：Harmonies (Libellud, 2024) 规则书 + 官方 FAQ。
动物卡机械数据（32 张基础动物卡：分值自底向上、六向轴坐标图案、每格叠放、爪印落点格）
为社区逐卡转录（BoardGameArena 卡表 / agentbga 数据），已与官方卡面逐项核对：
  - 分值自底向上：每张卡的方块格数 = 分值个数（例：card_12 为 [5,12] → 2 个方块）；
  - 图案坐标：轴向 (q, r)，pattern[0] 固定在 (0,0)，其余格为相对偏移；
  - stack 自底向上：["gray","gray","gray"] / ["brown","brown","green"] / ["base","red"]（base+red = 红片叠在红/棕/灰上任一底色上）。
  - 爪印落点格 = animal: true 的那一格。

生成到 data.ts 时：
  - points 自上而下（与 H5/小游戏旧口径一致）：[满分, ..., 0]，points[cubesLeft] 即当前得分；
  - pattern 转成「相对爪印格」的轴向偏移 (dq, dr)，便于 6 向旋转匹配；
  - px 为每格相对 pattern[0] 的像素偏移（与 BOARD 坐标同一基向量：行距 1.5R、列距 √3R），供 H5 小卡图案绘制。
"""
import json
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CELL_SIZE = 37.0
SQRT3 = math.sqrt(3.0)
ROW_H = 1.5 * CELL_SIZE          # 55.5
COL_W = SQRT3 * CELL_SIZE        # 64.0859…

COLOR_TO_TERR = {
    'gray': 'terr_grey',
    'blue': 'terr_blue',
    'brown': 'terr_brown',
    'green': 'terr_green',
    'yellow': 'terr_yellow',
    'red': 'terr_red',
}


def r4(x):
    v = round(x, 4)
    return f"{v:.4f}".rstrip('0').rstrip('.') if v != int(v) else f"{v:.1f}"


def cell_xy(q, r):
    """与 BOARD 坐标一致：q 为行（y 方向），r 沿行方向（x 方向）。"""
    return (COL_W * (r + q / 2.0), ROW_H * q)


def board(side):
    """返回该面的格子列表（官方个人版图：A 面 23 格 5-4-5-4-5 列；B 面 25 格 4-3-4-3-4-3-4 列）。"""
    if side == 'river':
        rows, base = 5, 5
    else:
        rows, base = 7, 4
    cells = []
    for q in range(rows):
        rmin = -(q // 2)
        count = base - (q % 2)
        for i in range(count):
            r = rmin + i
            cid = f"cell_{chr(65 + q)}{i + 1}"
            x, y = cell_xy(q, r)
            cells.append({'id': cid, 'q': q, 'r': r, 'x': x, 'y': y})
    return cells


def neighbors(cells):
    idx = {f"{c['q']},{c['r']}": c['id'] for c in cells}
    dirs = [(1, 0), (-1, 0), (0, 1), (0, -1), (1, -1), (-1, 1)]
    out = {}
    for c in cells:
        ns = []
        for dq, dr in dirs:
            nid = idx.get(f"{c['q'] + dq},{c['r'] + dr}")
            if nid:
                ns.append(nid)
        out[c['id']] = ns
    return out


def card_from(raw):
    no = raw['no']
    pts_bottom_up = raw['points']
    cubes = len(pts_bottom_up)
    pattern = raw['pattern']
    anchor = next(i for i, p in enumerate(pattern) if p['animal'])
    aq, ar = pattern[anchor]['q'], pattern[anchor]['r']
    habitat = []
    pat = []
    px = []
    for p in pattern:
        stack = p['stack']
        if stack == ['base', 'red']:
            habitat.append({'terr': 'red_top', 'h': 2})
            pat.append({'dq': p['q'] - aq, 'dr': p['r'] - ar, 'terr': 'terr_red', 'h': 2, 'building': True})
            color = 'terr_red'
        else:
            top = stack[-1]
            terr = COLOR_TO_TERR[top]
            habitat.append({'terr': terr, 'h': len(stack)})
            pat.append({'dq': p['q'] - aq, 'dr': p['r'] - ar, 'terr': terr, 'h': len(stack), 'building': False})
            color = terr
        x, y = cell_xy(p['q'], p['r'])
        px.append((x, y))
    # 爪印格顶端地形色（卡面条纹）
    target = pattern[anchor]['stack']
    color_hint = 'terr_red' if target == ['base', 'red'] else COLOR_TO_TERR[target[-1]]
    points_top_down = list(reversed(pts_bottom_up)) + [0]
    assert len(points_top_down) == cubes + 1
    return {
        'id': f'card_{no:02d}',
        'no': no,
        'cubes': cubes,
        'anchor': anchor,
        'points': points_top_down,
        'colorHint': color_hint,
        'habitat': habitat,
        'pattern': pat,
        'px': px,
    }


def js(v):
    return json.dumps(v, ensure_ascii=False)


def main():
    raw_cards = json.load(open(os.path.join(ROOT, 'data', 'official-cards.json'), encoding='utf-8'))
    cards = [card_from(c) for c in raw_cards]
    total_cubes = sum(c['cubes'] for c in cards)
    boards = {'river': board('river'), 'island': board('island')}
    nb = {k: neighbors(v) for k, v in boards.items()}

    lines = []
    w = lines.append
    w('/* eslint-disable */')
    w('/**')
    w(' * habitat-core 数据表（S10）：严格对齐官方规则 Harmonies (Libellud, 2024)')
    w(' *')
    w(' * 本文件由 tools/gen-data.py 从 data/official-cards.json 生成，请勿手改。')
    w(' *  ')
    w(' * 版图（官方个人版图双面）：')
    w(' *  - A 面 river（河流）：23 格，5 列 5-4-5-4-5（轴向 q=0..4，r 自 -(q>>1) 起 5-(q&1) 格）；')
    w(' *  - B 面 island（岛屿）：25 格，7 列 4-3-4-3-4-3-4（轴向 q=0..6，r 自 -(q>>1) 起 4-(q&1) 格）。')
    w(' *  坐标：尖顶六边形，行 = q（y = 1.5R·q），行内 x = √3R·(r + q/2)，R = CELL_SIZE = 37。')
    w(' *  邻接：轴向六方向 (1,0)(-1,0)(0,1)(0,-1)(1,-1)(-1,1)。')
    w(' *  ')
    w(' * 动物卡：官方 32 张（编号 01–32）；points 自上而下 [满分…0]，points[cubesLeft] = 当前分；')
    w(' * pattern 为相对爪印格（anchor）的轴向偏移，6 向旋转（不镜像）匹配；building 表示红片叠在红/棕/灰上。')
    w(' */')
    w("import type { BoardSide, HabitatConfig } from './types';")
    w('')
    w("export const GAME_ID = 'habitat_core';")
    w("export const DEFAULT_SKIN_ID = 'cat_patisserie';")
    w('export const MIN_PLAYERS = 2;')
    w('export const MAX_PLAYERS = 4;')
    w('')
    w("export type TerrId = 'terr_grey' | 'terr_blue' | 'terr_brown' | 'terr_green' | 'terr_yellow' | 'terr_red';")
    w("export const TERR_IDS: readonly TerrId[] = ['terr_grey','terr_blue','terr_brown','terr_green','terr_yellow','terr_red'];")
    w('/** 官方配件：23 灰 / 23 蓝 / 21 棕 / 19 绿 / 19 黄 / 15 红 = 120 枚地形片 */')
    w('export const TERR_COUNTS: Record<TerrId, number> = { terr_grey: 23, terr_blue: 23, terr_brown: 21, terr_green: 19, terr_yellow: 19, terr_red: 15 };')
    w('')
    w('export const CELL_SIZE = 37;')
    w('')
    w('export interface BoardCellDef { id: string; q: number; r: number; x: number; y: number }')
    w("export const BOARD_SIDES: readonly BoardSide[] = ['river', 'island'];")
    for side in ('river', 'island'):
        cells = boards[side]
        w(f"const {side.upper()}_CELLS: readonly BoardCellDef[] = [")
        for c in cells:
            w(f"  {{ id: '{c['id']}', q: {c['q']}, r: {c['r']}, x: {r4(c['x'])}, y: {r4(c['y'])} }},")
        w('];')
    w('')
    w('export const BOARD_CELLS: Record<BoardSide, readonly BoardCellDef[]> = { river: RIVER_CELLS, island: ISLAND_CELLS };')
    w('export const BOARD_CELL_IDS: Record<BoardSide, readonly string[]> = {')
    w("  river: RIVER_CELLS.map((c) => c.id),")
    w("  island: ISLAND_CELLS.map((c) => c.id),")
    w('};')
    w('const qrKey = (q: number, r: number): string => `${q},${r}`;')
    w('export const BOARD_CELL_BY_QR: Record<BoardSide, Record<string, BoardCellDef>> = {')
    for side in ('river', 'island'):
        w(f'  {side}: {{')
        for c in boards[side]:
            w(f"    '{c['q']},{c['r']}': {{ id: '{c['id']}', q: {c['q']}, r: {c['r']}, x: {r4(c['x'])}, y: {r4(c['y'])} }},")
        w('  },')
    w('};')
    w('export const BOARD_NEIGHBORS: Record<BoardSide, Record<string, readonly string[]>> = {')
    for side in ('river', 'island'):
        w(f"  {side}: {{")
        for cid, ns in nb[side].items():
            w(f"    {cid}: {js(ns)},")
        w('  },')
    w('};')
    w('/** 兼容旧引用：默认指向 A 面（river）；B 面请按 boardSide 取 BOARD_CELLS / BOARD_NEIGHBORS。 */')
    w('export const CELL_IDS: readonly string[] = BOARD_CELL_IDS.river;')
    w('export const CELL_COORDS: Record<string, { x: number; y: number; q: number; r: number }> = Object.fromEntries(')
    w("  RIVER_CELLS.map((c) => [c.id, { x: c.x, y: c.y, q: c.q, r: c.r }]),")
    w(');')
    w('export const CELL_NEIGHBORS: Record<string, readonly string[]> = BOARD_NEIGHBORS.river;')
    w('')
    w('/** 按轴向坐标取格（不存在返回 null） */')
    w('export function cellAt(side: BoardSide, q: number, r: number): BoardCellDef | null {')
    w('  return BOARD_CELL_BY_QR[side][qrKey(q, r)] || null;')
    w('}')
    w('export function cellsOf(side: BoardSide): readonly BoardCellDef[] {')
    w('  return BOARD_CELLS[side];')
    w('}')
    w('export function neighborsOf(side: BoardSide, cid: string): readonly string[] {')
    w('  return BOARD_NEIGHBORS[side][cid] || [];')
    w('}')
    w('')
    w('export interface CardPatternCell {')
    w('  /** 相对爪印格（anchor）的轴向偏移 */')
    w('  dq: number;')
    w('  dr: number;')
    w('  /** 该格顶端地形 */')
    w('  terr: TerrId;')
    w('  /** 该格叠放高度（1–3） */')
    w('  h: number;')
    w('  /** 建筑：恰好 2 层、红在顶、底为红/棕/灰（任意底） */')
    w('  building: boolean;')
    w('}')
    w('export interface AnimalCardDef {')
    w('  id: string;')
    w('  /** 官方卡号 1–32 */')
    w('  no: number;')
    w('  /** 卡上方块格数（= 该卡最多可放下的动物方块数） */')
    w('  cubes: number;')
    w('  /** 爪印落点格（居住格）在 pattern / habitat / px 中的下标 */')
    w('  anchor: number;')
    w('  /** 分值自上而下：[满分, …, 0]；points[cubesLeft] 为当前得分 */')
    w('  points: readonly number[];')
    w('  /** 卡面条纹色 = 爪印格的顶端地形色 */')
    w('  colorHint: string;')
    w('  /** 栖息地各格条件（与 pattern 同序；红顶建筑写作 red_top） */')
    w('  habitat: readonly { terr: string; h: number }[];')
    w('  /** 相对爪印格的轴向偏移（引擎匹配用） */')
    w('  pattern: readonly CardPatternCell[];')
    w('  /** 各格相对 pattern[0] 的像素偏移（与 BOARD 坐标同基向量；H5 小卡图案绘制用） */')
    w('  px: readonly (readonly [number, number])[];')
    w('}')
    w('export const ANIMAL_CARDS: readonly AnimalCardDef[] = [')
    for c in cards:
        w('  {')
        w(f"    id: '{c['id']}', no: {c['no']}, cubes: {c['cubes']}, anchor: {c['anchor']}, colorHint: '{c['colorHint']}',")
        w(f"    points: {js(c['points'])},")
        w('    habitat: [' + ', '.join(f"{{ terr: '{h['terr']}', h: {h['h']} }}" for h in c['habitat']) + '],')
        w('    pattern: [')
        for p in c['pattern']:
            w(f"      {{ dq: {p['dq']}, dr: {p['dr']}, terr: '{p['terr']}', h: {p['h']}, building: {'true' if p['building'] else 'false'} }},")
        w('    ],')
        w('    px: [' + ', '.join(f'[{r4(x)}, {r4(y)}]' for x, y in c['px']) + '],')
        w('  },')
    w('];')
    w('export const CARD_BY_ID: Record<string, AnimalCardDef> = Object.fromEntries(ANIMAL_CARDS.map((c) => [c.id, c]));')
    w('')
    w('/** 树（1 绿 + 0/1/2 棕）：高度 1/2/3 → 1/3/7；无绿 0 分 */')
    w('export const TREE_SCORES: Record<number, number> = { 1: 1, 2: 3, 3: 7 };')
    w('/** 山（1–3 灰）：高度 1/2/3 → 1/3/7；孤立（无相邻山）0 分 */')
    w('export const MOUNTAIN_SCORES: Record<number, number> = { 1: 1, 2: 3, 3: 7 };')
    w('/** 田野：≥2 枚相连黄色 → 每片 5 分（更大仍只 5 分；单黄 0 分） */')
    w('export const FIELD_SCORE = 5;')
    w('/** 建筑：2 层红顶（底红/棕/灰）+ 相邻格顶层颜色 ≥3 种 → 5 分 */')
    w('export const BUILDING_SCORE = 5;')
    w('export const BUILDING_MIN_COLORS = 3;')
    w('/** A 面河流：最短路径长度 2/3/4/5/6 → 2/5/8/11/15；超过 6 每多 1 枚 +4；单蓝/无蓝 0 分 */')
    w('export const RIVER_SCORES: Record<number, number> = { 2: 2, 3: 5, 4: 8, 5: 11, 6: 15 };')
    w('export const RIVER_EXTRA_PER_TOKEN = 4;')
    w('/** B 面岛屿：每座（被蓝片分隔出的每组非蓝格，含空格）5 分；至少 1 座 */')
    w('export const ISLAND_SCORE = 5;')
    w('')
    w('export const ZONE_IDS: readonly string[] = [\'zone_1\', \'zone_2\', \'zone_3\', \'zone_4\', \'zone_5\'];')
    w('/** 2–4 人：中央版图 5 区 × 3 枚；明卡 5 张 */')
    w('export const PLAYER_COUNT_RULES: Record<number, { zones: number; perZone: number; market: number }> = {')
    w('  2: { zones: 5, perZone: 3, market: 5 },')
    w('  3: { zones: 5, perZone: 3, market: 5 },')
    w('  4: { zones: 5, perZone: 3, market: 5 },')
    w('};')
    w('')
    w('export const TOTAL_TOKENS = 120;')
    w('/** 盒内琥珀色动物方块 66 颗；官方 FAQ：用完可用替代品，相当于不限量。 */')
    w('export const BOX_CUBES = 66;')
    w('/** 引擎按「32 张动物卡的全部方块格数」作为公共储备上限（= %d），避免因 66 颗实物上限拦截合法领卡。 */' % total_cubes)
    w(f'export const TOTAL_CUBES = {total_cubes};')
    w('export const TOTAL_CARDS = 32;')
    w('/** 每回合必做：从中央版图任一区取 3 枚并全部放到个人版图 */')
    w('export const TOKENS_PER_TURN = 3;')
    w('/** 个人版图上方未完成动物卡上限 4 张（完成卡移出版图旁，不占名额） */')
    w('export const HAND_LIMIT = 4;')
    w('/** 每回合最多拿 1 张动物卡；动物方块任意时机可放多次 */')
    w('export const CARD_TAKE_PER_TURN = 1;')
    w('export const MAX_STACK = 3;')
    w('/** 终局触发：任一玩家回合结束时个人版图空格 ≤ 2 */')
    w('export const ENDGAME_EMPTY_CELLS = 2;')
    w('')
    w("export const DEFAULT_CONFIG: HabitatConfig = { boardSide: 'river', turnTimeoutSeconds: 120 };")
    w('')
    open(os.path.join(ROOT, 'src', 'data.ts'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print('data.ts written: cells', {k: len(v) for k, v in boards.items()}, 'cards', len(cards), 'totalCubes', total_cubes)


if __name__ == '__main__':
    main()
