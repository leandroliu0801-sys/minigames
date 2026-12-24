/**
 * gizmos_core card pool — official Gizmos (CMON, Phil Walker-Harding) card set.
 *
 * 112 official invention cards: 4 identical-effect Starting Gizmos (represented by the single
 * STARTING_CARD) + 36 Level 1 + 36 Level 2 + 36 Level 3 cards. Card data mirrors the official
 * card faces (type / energy type / cost / victory points / trigger / effect) as implemented by
 * the official Board Game Arena adaptation (Fletcheese/gizmos material.inc.php); card ids use
 * the same numbering (101..136, 201..236, 301..336 → `c101`..`c336`).
 *
 * The rule core is language-agnostic: card ids / numeric values only, no player-facing text.
 * Display names and effect sentences live in themes/<themeId>/packs/gizmos_core.json
 * (vocabulary.cardNames + vocabulary.templates.effect / trigger).
 */

export type GemColor = 'red' | 'yellow' | 'blue' | 'black';
/** `any` = Generic Gizmo: its cost may be paid with any combination of Energy. */
export type CostColor = GemColor | 'any';
export type CardType = 'upgrade' | 'converter' | 'file' | 'pick' | 'build' | 'research';
export type CardLevel = 1 | 2 | 3;

export type TriggerAction = 'pick' | 'build' | 'file' | 'research' | 'onBuild';

export type TriggerCondition =
  | { kind: 'color'; color: GemColor }
  | { kind: 'anyOf'; colors: GemColor[] }
  | { kind: 'level'; level: CardLevel }
  | { kind: 'fromArchive' };

export interface Trigger {
  action: TriggerAction;
  condition?: TriggerCondition;
}

export const GEM_COLORS: GemColor[] = ['red', 'yellow', 'blue', 'black'];

export type UpgradeStat = 'storage' | 'research' | 'gemLimit';

export type Effect =
  /** Draw n random Energy from the top of the Dispenser (stops at the Storage Limit). */
  | { kind: 'randomGem'; amount: number }
  /** Gain n Victory Points (tokens). */
  | { kind: 'points'; amount: number }
  /** Permanent upgrades: energy capacity / archive limit / research amount. */
  | { kind: 'upgrades'; list: Array<{ stat: UpgradeStat; amount: number }> }
  | { kind: 'discount'; scope: 'level2' | 'archive' | 'research'; amount: number }
  | { kind: 'forbid'; action: 'file' | 'research' }
  /** Perform extra Pick / File / Research actions (pick: player chooses from the row, may stop). */
  | { kind: 'extraAction'; action: 'pick' | 'file' | 'research'; times: number }
  /** Build a Level 1 Gizmo for free (from the display or your archive, player chooses). */
  | { kind: 'freeBuild' }
  /**
   * Converter: when building a Gizmo, treat `consume` (always 1) Energy of `from` as `produce`
   * Energy of `to`: `to: 'any'` = any chosen type, `to: 'same'` = same type as `from`.
   * `maxUses` = how many times this converter may be applied to a single Build payment
   * (2 for the "convert up to 2" converters, 1 otherwise); a converter can still only be used
   * once per turn.
   */
  | { kind: 'convert'; from: GemColor | GemColor[] | 'any'; to: 'any' | 'same'; consume: number; produce: number; maxUses: number }
  /** End-game scoring: 1 point per remaining Energy. */
  | { kind: 'scorePerGem' }
  /** End-game scoring: 1 point per Victory Point token. */
  | { kind: 'scorePerToken' };

export interface Card {
  id: string;
  level: CardLevel;
  type: CardType;
  cost: { color: CostColor; amount: number };
  points: number;
  trigger: Trigger;
  effect: Effect;
}

const RED: GemColor = 'red';
const YELLOW: GemColor = 'yellow';
const BLUE: GemColor = 'blue';
const BLACK: GemColor = 'black';
const R: GemColor = 'red';
const Y: GemColor = 'yellow';
const B: GemColor = 'blue';
const K: GemColor = 'black';

function g(
  num: number,
  level: CardLevel,
  type: CardType,
  costColor: CostColor,
  costAmount: number,
  points: number,
  trigger: Trigger,
  effect: Effect,
): Card {
  return {
    id: `c${num}`,
    level,
    type,
    cost: { color: costColor, amount: costAmount },
    points,
    trigger,
    effect,
  };
}

/* ---------------------------------------------------------------- level 1 (36) */

const LEVEL1: Card[] = [
  g(101, 1, 'converter', BLACK, 1, 1, { action: 'onBuild' }, { kind: 'convert', from: YELLOW, to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(102, 1, 'converter', BLUE, 1, 1, { action: 'onBuild' }, { kind: 'convert', from: RED, to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(103, 1, 'converter', RED, 1, 1, { action: 'onBuild' }, { kind: 'convert', from: BLACK, to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(104, 1, 'converter', YELLOW, 1, 1, { action: 'onBuild' }, { kind: 'convert', from: BLUE, to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(105, 1, 'converter', BLACK, 1, 1, { action: 'onBuild' }, { kind: 'convert', from: RED, to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(106, 1, 'converter', BLUE, 1, 1, { action: 'onBuild' }, { kind: 'convert', from: YELLOW, to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(107, 1, 'converter', RED, 1, 1, { action: 'onBuild' }, { kind: 'convert', from: BLUE, to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(108, 1, 'converter', YELLOW, 1, 1, { action: 'onBuild' }, { kind: 'convert', from: BLACK, to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(109, 1, 'pick', BLACK, 1, 1, { action: 'pick', condition: { kind: 'color', color: BLUE } }, { kind: 'randomGem', amount: 1 }),
  g(110, 1, 'pick', BLUE, 1, 1, { action: 'pick', condition: { kind: 'color', color: RED } }, { kind: 'randomGem', amount: 1 }),
  g(111, 1, 'pick', RED, 1, 1, { action: 'pick', condition: { kind: 'color', color: YELLOW } }, { kind: 'randomGem', amount: 1 }),
  g(112, 1, 'pick', YELLOW, 1, 1, { action: 'pick', condition: { kind: 'color', color: BLACK } }, { kind: 'randomGem', amount: 1 }),
  g(113, 1, 'pick', BLACK, 1, 1, { action: 'pick', condition: { kind: 'color', color: YELLOW } }, { kind: 'randomGem', amount: 1 }),
  g(114, 1, 'pick', BLUE, 1, 1, { action: 'pick', condition: { kind: 'color', color: BLACK } }, { kind: 'randomGem', amount: 1 }),
  g(115, 1, 'pick', RED, 1, 1, { action: 'pick', condition: { kind: 'color', color: BLUE } }, { kind: 'randomGem', amount: 1 }),
  g(116, 1, 'pick', YELLOW, 1, 1, { action: 'pick', condition: { kind: 'color', color: RED } }, { kind: 'randomGem', amount: 1 }),
  g(117, 1, 'file', BLACK, 1, 1, { action: 'file' }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(118, 1, 'file', BLUE, 1, 1, { action: 'file' }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(119, 1, 'file', RED, 1, 1, { action: 'file' }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(120, 1, 'file', YELLOW, 1, 1, { action: 'file' }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(121, 1, 'upgrade', BLACK, 1, 1, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 1 }, { stat: 'research', amount: 1 }] }),
  g(122, 1, 'upgrade', BLUE, 1, 1, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 1 }, { stat: 'research', amount: 1 }] }),
  g(123, 1, 'upgrade', RED, 1, 1, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 1 }, { stat: 'research', amount: 1 }] }),
  g(124, 1, 'upgrade', YELLOW, 1, 1, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 1 }, { stat: 'research', amount: 1 }] }),
  g(125, 1, 'upgrade', BLACK, 1, 1, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 1 }, { stat: 'storage', amount: 1 }] }),
  g(126, 1, 'upgrade', BLUE, 1, 1, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 1 }, { stat: 'storage', amount: 1 }] }),
  g(127, 1, 'upgrade', RED, 1, 1, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 1 }, { stat: 'storage', amount: 1 }] }),
  g(128, 1, 'upgrade', YELLOW, 1, 1, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 1 }, { stat: 'storage', amount: 1 }] }),
  g(129, 1, 'build', BLACK, 1, 1, { action: 'build', condition: { kind: 'color', color: BLUE } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(130, 1, 'build', BLUE, 1, 1, { action: 'build', condition: { kind: 'color', color: YELLOW } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(131, 1, 'build', RED, 1, 1, { action: 'build', condition: { kind: 'color', color: BLACK } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(132, 1, 'build', YELLOW, 1, 1, { action: 'build', condition: { kind: 'color', color: RED } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(133, 1, 'build', BLACK, 1, 1, { action: 'build', condition: { kind: 'color', color: RED } }, { kind: 'points', amount: 1 }),
  g(134, 1, 'build', BLUE, 1, 1, { action: 'build', condition: { kind: 'color', color: BLACK } }, { kind: 'points', amount: 1 }),
  g(135, 1, 'build', RED, 1, 1, { action: 'build', condition: { kind: 'color', color: YELLOW } }, { kind: 'points', amount: 1 }),
  g(136, 1, 'build', YELLOW, 1, 1, { action: 'build', condition: { kind: 'color', color: BLUE } }, { kind: 'points', amount: 1 }),
];

/* ---------------------------------------------------------------- level 2 (36) */

const LEVEL2: Card[] = [
  g(201, 2, 'upgrade', BLACK, 3, 3, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 2 }, { stat: 'storage', amount: 1 }, { stat: 'research', amount: 2 }] }),
  g(202, 2, 'upgrade', BLUE, 3, 3, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 2 }, { stat: 'storage', amount: 1 }, { stat: 'research', amount: 2 }] }),
  g(203, 2, 'upgrade', RED, 3, 3, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 2 }, { stat: 'storage', amount: 1 }, { stat: 'research', amount: 2 }] }),
  g(204, 2, 'upgrade', YELLOW, 3, 3, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 2 }, { stat: 'storage', amount: 1 }, { stat: 'research', amount: 2 }] }),
  g(205, 2, 'build', BLACK, 3, 3, { action: 'build', condition: { kind: 'fromArchive' } }, { kind: 'extraAction', action: 'pick', times: 2 }),
  g(206, 2, 'build', BLUE, 3, 3, { action: 'build', condition: { kind: 'fromArchive' } }, { kind: 'extraAction', action: 'pick', times: 2 }),
  g(207, 2, 'build', RED, 3, 3, { action: 'build', condition: { kind: 'fromArchive' } }, { kind: 'extraAction', action: 'pick', times: 2 }),
  g(208, 2, 'build', YELLOW, 3, 3, { action: 'build', condition: { kind: 'fromArchive' } }, { kind: 'extraAction', action: 'pick', times: 2 }),
  g(209, 2, 'pick', BLACK, 2, 2, { action: 'pick', condition: { kind: 'anyOf', colors: [YELLOW, RED] } }, { kind: 'randomGem', amount: 1 }),
  g(210, 2, 'pick', BLUE, 2, 2, { action: 'pick', condition: { kind: 'anyOf', colors: [YELLOW, BLACK] } }, { kind: 'randomGem', amount: 1 }),
  g(211, 2, 'pick', RED, 2, 2, { action: 'pick', condition: { kind: 'anyOf', colors: [BLUE, BLACK] } }, { kind: 'randomGem', amount: 1 }),
  g(212, 2, 'pick', YELLOW, 2, 2, { action: 'pick', condition: { kind: 'anyOf', colors: [RED, BLUE] } }, { kind: 'randomGem', amount: 1 }),
  g(213, 2, 'converter', BLACK, 2, 2, { action: 'onBuild' }, { kind: 'convert', from: BLUE, to: 'any', consume: 1, produce: 1, maxUses: 2 }),
  g(214, 2, 'converter', BLUE, 2, 2, { action: 'onBuild' }, { kind: 'convert', from: BLACK, to: 'any', consume: 1, produce: 1, maxUses: 2 }),
  g(215, 2, 'converter', RED, 2, 2, { action: 'onBuild' }, { kind: 'convert', from: YELLOW, to: 'any', consume: 1, produce: 1, maxUses: 2 }),
  g(216, 2, 'converter', YELLOW, 2, 2, { action: 'onBuild' }, { kind: 'convert', from: RED, to: 'any', consume: 1, produce: 1, maxUses: 2 }),
  g(217, 2, 'converter', BLACK, 3, 3, { action: 'onBuild' }, { kind: 'convert', from: YELLOW, to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(218, 2, 'converter', BLUE, 3, 3, { action: 'onBuild' }, { kind: 'convert', from: RED, to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(219, 2, 'converter', RED, 3, 3, { action: 'onBuild' }, { kind: 'convert', from: BLUE, to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(220, 2, 'converter', YELLOW, 3, 3, { action: 'onBuild' }, { kind: 'convert', from: BLACK, to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(221, 2, 'converter', BLACK, 3, 3, { action: 'onBuild' }, { kind: 'convert', from: RED, to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(222, 2, 'converter', BLUE, 3, 3, { action: 'onBuild' }, { kind: 'convert', from: YELLOW, to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(223, 2, 'converter', RED, 3, 3, { action: 'onBuild' }, { kind: 'convert', from: BLACK, to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(224, 2, 'converter', YELLOW, 3, 3, { action: 'onBuild' }, { kind: 'convert', from: BLUE, to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(225, 2, 'build', BLACK, 2, 2, { action: 'build', condition: { kind: 'anyOf', colors: [RED, BLUE] } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(226, 2, 'build', BLUE, 2, 2, { action: 'build', condition: { kind: 'anyOf', colors: [YELLOW, BLACK] } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(227, 2, 'build', RED, 2, 2, { action: 'build', condition: { kind: 'anyOf', colors: [BLUE, YELLOW] } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(228, 2, 'build', YELLOW, 2, 2, { action: 'build', condition: { kind: 'anyOf', colors: [BLACK, RED] } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(229, 2, 'build', BLACK, 2, 2, { action: 'build', condition: { kind: 'anyOf', colors: [YELLOW, RED] } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(230, 2, 'build', BLUE, 2, 2, { action: 'build', condition: { kind: 'anyOf', colors: [YELLOW, RED] } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(231, 2, 'build', RED, 2, 2, { action: 'build', condition: { kind: 'anyOf', colors: [BLUE, BLACK] } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(232, 2, 'build', YELLOW, 2, 2, { action: 'build', condition: { kind: 'anyOf', colors: [BLUE, BLACK] } }, { kind: 'extraAction', action: 'pick', times: 1 }),
  g(233, 2, 'build', BLACK, 3, 3, { action: 'build', condition: { kind: 'anyOf', colors: [BLUE, YELLOW] } }, { kind: 'points', amount: 1 }),
  g(234, 2, 'build', BLUE, 3, 3, { action: 'build', condition: { kind: 'anyOf', colors: [BLACK, RED] } }, { kind: 'points', amount: 1 }),
  g(235, 2, 'build', RED, 3, 3, { action: 'build', condition: { kind: 'anyOf', colors: [YELLOW, BLACK] } }, { kind: 'points', amount: 1 }),
  g(236, 2, 'build', YELLOW, 3, 3, { action: 'build', condition: { kind: 'anyOf', colors: [RED, BLUE] } }, { kind: 'points', amount: 1 }),
];

/* ---------------------------------------------------------------- level 3 (36) */

const LEVEL3: Card[] = [
  g(301, 3, 'upgrade', BLACK, 4, 4, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 4 }] }),
  g(302, 3, 'upgrade', BLUE, 4, 4, { action: 'onBuild' }, { kind: 'upgrades', list: [{ stat: 'gemLimit', amount: 4 }] }),
  g(303, 3, 'converter', RED, 4, 4, { action: 'onBuild' }, { kind: 'convert', from: 'any', to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(304, 3, 'converter', YELLOW, 4, 4, { action: 'onBuild' }, { kind: 'convert', from: 'any', to: 'any', consume: 1, produce: 1, maxUses: 1 }),
  g(305, 3, 'converter', BLACK, 5, 5, { action: 'onBuild' }, { kind: 'convert', from: [BLUE, YELLOW], to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(306, 3, 'converter', BLUE, 5, 5, { action: 'onBuild' }, { kind: 'convert', from: [BLACK, RED], to: 'same', consume: 1, produce: 2, maxUses: 1 }),
  g(307, 3, 'build', RED, 5, 5, { action: 'build', condition: { kind: 'fromArchive' } }, { kind: 'points', amount: 2 }),
  g(308, 3, 'build', YELLOW, 5, 5, { action: 'build', condition: { kind: 'fromArchive' } }, { kind: 'points', amount: 2 }),
  g(309, 3, 'file', BLACK, 4, 4, { action: 'file' }, { kind: 'points', amount: 1 }),
  g(310, 3, 'file', RED, 4, 4, { action: 'file' }, { kind: 'points', amount: 1 }),
  g(311, 3, 'file', BLUE, 4, 4, { action: 'file' }, { kind: 'randomGem', amount: 3 }),
  g(312, 3, 'file', YELLOW, 4, 4, { action: 'file' }, { kind: 'randomGem', amount: 3 }),
  g(313, 3, 'build', BLACK, 6, 6, { action: 'build', condition: { kind: 'level', level: 2 } }, { kind: 'extraAction', action: 'pick', times: 2 }),
  g(314, 3, 'build', RED, 6, 6, { action: 'build', condition: { kind: 'level', level: 2 } }, { kind: 'extraAction', action: 'pick', times: 2 }),
  g(315, 3, 'upgrade', BLUE, 5, 5, { action: 'onBuild' }, { kind: 'discount', scope: 'level2', amount: 1 }),
  g(316, 3, 'upgrade', YELLOW, 5, 5, { action: 'onBuild' }, { kind: 'discount', scope: 'level2', amount: 1 }),
  g(317, 3, 'build', BLACK, 5, 5, { action: 'build', condition: { kind: 'anyOf', colors: [RED, BLUE] } }, { kind: 'points', amount: 2 }),
  g(318, 3, 'build', RED, 5, 5, { action: 'build', condition: { kind: 'anyOf', colors: [YELLOW, BLACK] } }, { kind: 'points', amount: 2 }),
  g(319, 3, 'build', BLUE, 6, 6, { action: 'build', condition: { kind: 'anyOf', colors: [YELLOW, RED] } }, { kind: 'freeBuild' }),
  g(320, 3, 'build', YELLOW, 6, 6, { action: 'build', condition: { kind: 'anyOf', colors: [BLUE, BLACK] } }, { kind: 'freeBuild' }),
  g(321, 3, 'upgrade', BLACK, 4, 8, { action: 'onBuild' }, { kind: 'forbid', action: 'research' }),
  g(322, 3, 'upgrade', YELLOW, 4, 8, { action: 'onBuild' }, { kind: 'forbid', action: 'research' }),
  g(323, 3, 'upgrade', BLUE, 4, 7, { action: 'onBuild' }, { kind: 'forbid', action: 'file' }),
  g(324, 3, 'upgrade', RED, 4, 7, { action: 'onBuild' }, { kind: 'forbid', action: 'file' }),
  g(325, 3, 'build', BLACK, 5, 5, { action: 'build', condition: { kind: 'anyOf', colors: [BLUE, YELLOW] } }, { kind: 'extraAction', action: 'file', times: 1 }),
  g(326, 3, 'build', YELLOW, 5, 5, { action: 'build', condition: { kind: 'anyOf', colors: [BLACK, RED] } }, { kind: 'extraAction', action: 'file', times: 1 }),
  g(327, 3, 'upgrade', BLUE, 5, 5, { action: 'onBuild' }, { kind: 'discount', scope: 'archive', amount: 1 }),
  g(328, 3, 'upgrade', RED, 5, 5, { action: 'onBuild' }, { kind: 'discount', scope: 'archive', amount: 1 }),
  g(329, 3, 'upgrade', BLACK, 6, 6, { action: 'onBuild' }, { kind: 'discount', scope: 'research', amount: 1 }),
  g(330, 3, 'upgrade', YELLOW, 6, 6, { action: 'onBuild' }, { kind: 'discount', scope: 'research', amount: 1 }),
  g(331, 3, 'build', BLUE, 7, 7, { action: 'build', condition: { kind: 'anyOf', colors: [YELLOW, RED] } }, { kind: 'extraAction', action: 'research', times: 1 }),
  g(332, 3, 'build', RED, 7, 7, { action: 'build', condition: { kind: 'anyOf', colors: [BLUE, BLACK] } }, { kind: 'extraAction', action: 'research', times: 1 }),
  g(333, 3, 'upgrade', 'any', 7, 0, { action: 'onBuild' }, { kind: 'scorePerGem' }),
  g(334, 3, 'upgrade', 'any', 7, 0, { action: 'onBuild' }, { kind: 'scorePerGem' }),
  g(335, 3, 'upgrade', 'any', 7, 0, { action: 'onBuild' }, { kind: 'scorePerToken' }),
  g(336, 3, 'upgrade', 'any', 7, 0, { action: 'onBuild' }, { kind: 'scorePerToken' }),
];
export const CARD_POOL: Record<CardLevel, Card[]> = {
  1: LEVEL1,
  2: LEVEL2,
  3: LEVEL3,
};

/** Official rule: only a random 16 of the 36 Level 3 cards are used in each game. */
export const LEVEL3_KEEP = 16;

/** Starting Gizmo (all 4 starting cards share this effect: When you File a Gizmo: draw). */
export const STARTING_CARD: Card = {
  id: 'start',
  level: 1,
  type: 'file',
  cost: { color: 'any', amount: 0 },
  points: 0,
  trigger: { action: 'file' },
  effect: { kind: 'randomGem', amount: 1 },
};

export function cardById(id: string): Card | undefined {
  for (const level of [1, 2, 3] as CardLevel[]) {
    const found = CARD_POOL[level].find((x) => x.id === id);
    if (found) return found;
  }
  return id === 'start' ? STARTING_CARD : undefined;
}

export const ALL_CARD_IDS: string[] = [...LEVEL1, ...LEVEL2, ...LEVEL3].map((x) => x.id);
