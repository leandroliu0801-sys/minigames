/**
 * BoardGame Hub 小游戏版 · 主题运行时（S2）
 *
 * 职责：
 *  1) tokens → 绘制样式：把构建期生成的 THEME_META（themes/<id>/manifest.json + packs）
 *     合并默认主题兜底，产出 ThemeRuntime（背景渐变/主色/文字色/圆角/阴影/描边/字体/封面）；
 *  2) t(key, params)：按当前主题 + 当前玩法的词汇表取词，支持 {name} 参数插值；
 *     当前主题缺 key → 回退默认主题（cat_patisserie）→ 基础文案 → 告警并返回 key 本身；
 *  3) asset(key)：资源解析（当前主题封面 / 某玩法品牌封面），未声明时回退默认主题封面并告警；
 *  4) setTheme / setCurrentGame / listThemes：主题与玩法切换（缺 key 或未知主题一律回退默认主题并打印告警，不白屏）。
 */
import { THEME_META } from '../generated/theme-meta.ts';
import type {
  BorderSpec,
  GradientStop,
  LobbyGame,
  ShadowLayer,
  ThemeMetaFile,
  ThemeRuntime,
} from './types.ts';

export type { BorderSpec, GradientStop, LobbyGame, ShadowLayer, ThemeRuntime } from './types.ts';

/** 玩法注册表顺序（平台主包不写游戏分支，只认注册表顺序；各玩法差异全部来自 pack） */
export const GAME_ORDER = ['gems_core', 'grid_core', 'habitat_core', 'island_core', 'gizmos_core'] as const;

/** 尚未生成 pack 的玩法（S8 接入 gizmos-core）按主题的占位标题/文案 */
const PLACEHOLDER_GAME_TITLES: Record<string, Record<string, string>> = {
  gizmos_core: { cat_patisserie: '爆珠糖屋', classic_grid: '爆珠发明' },
};
const PLACEHOLDER_GAME_META: Record<string, string> = {
  gizmos_core: '2-4 人 · 约 45 分钟 · 连锁构筑',
};
/** 占位玩法专属 tagline（避免借用主题 tagline，例如经典主题的主题 tagline 是《电力公司》的） */
const PLACEHOLDER_GAME_TAGLINES: Record<string, Record<string, string>> = {
  gizmos_core: { cat_patisserie: '连锁爆珠，甜蜜加倍', classic_grid: '连锁爆珠，点亮工坊' },
};

/** pack 的 lobby.meta 不足 3 段时补的类型标签（与 S1 大厅静态还原一致） */
const GAME_GENRE_HINTS: Record<string, string> = {
  habitat_core: '生态拼图',
  island_core: '经营贸易',
};

/** 大厅基础文案（平台层，不随主题变；pack 的同名 key 优先）——原 S1 的 LOBBY_TEXT */
const BASE_TEXT: Record<string, string> = {
  'lobby.themes': '主题',
  'lobby.joinPlaceholder': '输入 6 位房号',
  'lobby.join': '加入',
  'lobby.section': '今天想开哪一局？',
  'lobby.chooseGame': '选择玩法',
  'lobby.freeBadge': '免费',
  'lobby.create': '开一局',
  'lobby.rules': '玩法速览',
  'lobby.more': '更多玩法与主题正在准备中…',
  'lobby.currentTheme': '当前主题',
  'lobby.me': '我的',
  'lobby.editNick': '改昵称',
  'lobby.demo': '主题演示',
  'lobby.back': '返回大厅',
  'lobby.backWide': '回到大厅 · 看整页换肤',
  'lobby.switchTheme': '切换主题',
  'lobby.sampleCardTitle': 'Surface 卡片 · 样例',
  'lobby.sampleCardBody': '背景渐变、主色按钮、文字色、圆角、封面与文案均来自当前主题运行时。',
  'lobby.tokensLabel': 'tokens',
  // S4：大厅交互（房号校验 / 占位提示）
  // S23 返工：不再显示积分，顶部胶囊改为显示奶油星 / 银蛇币余额
  'lobby.coins': '{coins} {currency}',
  'lobby.playCoinToast': '和好友玩完一局，获得 +1 {currency}',
  'lobby.invalidCode': '请输入 6 位数字房号',
  'lobby.joinSoon': '房间功能即将开放',
  'lobby.createSoon': '房间功能即将开放，敬请期待',
  'lobby.rulesSoon': '玩法速览即将开放，敬请期待',
  // S24：统一规则手册（大厅玩法速览 + 局内规则入口）
  'rules.btn': '规则',
  'rules.close': '知道啦',
  'rules.quickTitle': '玩法速览',
  'rules.quickSub': '30 秒看懂五款桌游，开局不迷路',
  'rules.quickSwitch': '切换桌游',
  'rules.quickFoot': '牌桌上点「规则」可看完整手册',
  'rules.quickTag': '30 秒看懂',
  'rules.dragHint': '上下滑动查看更多',
  // S7：大厅云房间（建房 / 加入 / 恢复）
  'lobby.creating': '正在创建房间…',
  'lobby.joining': '正在加入房间…',
  'lobby.joinNetwork': '连接不上云端，检查网络后再试一次吧',
  'lobby.joinErr.notFound': '没找到这个房间，检查一下房号吧',
  'lobby.joinErr.full': '房间已经满员啦',
  'lobby.joinErr.started': '这个房间已经开局啦',
  'lobby.joinErr.ended': '这个房间已经结束啦',
  'lobby.joinErr.badCode': '房号格式不对，请输入 6 位数字',
  'lobby.joinErr.unknownGame': '这个房间的玩法还没开放',
  'lobby.createFallback': '云端房间暂不可用，先单机开一局吧',
  // S4：昵称编辑
  'nick.title': '起个昵称',
  'nick.placeholder': '输入昵称（最多 12 个字）',
  'nick.random': '随机一个',
  'nick.saved': '昵称已更新',
  'nick.empty': '昵称不能为空',
  // S4：我的 / 资料面板
  'me.title': '我的',
  'me.subtitle': '改昵称 · 换头像 · 选主题 · 资料自动保存',
  'me.theme': '外观主题',
  'me.theme.tip': '跟着账号走，下次登录还是它',
  'me.avatar': '头像',
  'me.avatar.tip': '其余头像可在{market}兑换',
  'me.avatar.locked': '还没兑换，去{market}换一个吧',
  'me.avatar.default': '首字',
  'me.avatar.saved': '头像已更新',
  'me.saved': '资料已保存',
  'me.save': '保存',
  'me.saving': '保存中…',
  'me.cancel': '取消',
  'me.nickname': '昵称',
  'me.wallet': '{coins} {currency}',
  'me.cloudOn': '微信账号已静默识别 · 资料自动同步',
  'me.cloudOff': '本机模式 · 资料保存在本机',
  'me.saveFailed': '保存失败，请重试',
  // S4：主题面板
  'themes.title': '选择主题',
  'themes.lead': '一个主题覆盖多款桌游：主题下的全部玩法共用同一套外观',
  'themes.note': '切换后立即生效，所有支持的游戏一起换装；对局中也不会影响其他玩家。',
  'themes.current': '当前主题',
  'themes.supported': '支持玩法',
  'themes.close': '关闭',
  'themes.demo': '主题演示',
  'themes.equippedToast': '已切换主题',
  'themes.alreadyToast': '当前已是该主题',
  // 头像名（编辑面板里做无障碍语义，当前不直接绘制）
  'avatar.fox': '狐狸',
  'avatar.cat': '小猫',
  'avatar.panda': '熊猫',
  'avatar.frog': '青蛙',
  'avatar.tiger': '老虎',
  'avatar.rabbit': '兔子',
  'avatar.koala': '考拉',
  'avatar.penguin': '企鹅',
  'avatar.octopus': '章鱼',
  'avatar.unicorn': '独角兽',
  'avatar.whale': '鲸鱼',
  'avatar.lion': '狮子',
  // S23：每日签到（奶油星 / 银蛇币）
  'lobby.checkin': '签到',
  'checkin.title': '每日签到',
  'checkin.subtitle': '每天点一下，{currency}越攒越多',
  'checkin.tab': '每日签到',
  'checkin.streak': '已连签 {days} 天',
  'checkin.streakNone': '今天还没签到',
  'checkin.balance': '{coins} {currency}',
  'checkin.monthTitle': '{y} 年 {m} 月',
  'checkin.monthCount': '本月已签 {n} 天',
  'checkin.weekdays': '日 一 二 三 四 五 六',
  'checkin.btn': '签到领 {n} {currency}',
  'checkin.btnDone': '今日已签到 · 明天再来',
  'checkin.okToast': '签到成功 +{n} {currency}',
  'checkin.doneToast': '今天已经签过啦',
  'checkin.cycleHint': '连签 7 天一轮，第 7 天奖励 {n} {currency}',
  'checkin.playHint': '和好友联机打完一局 +1 {currency} · 今日 {n}/{cap}',
  // S23：集市（喵喵集市 / 宝物商城）
  'market.subtitle': '用{currency}兑换头像框、桌布和各类头像',
  'market.ownedCount': '已拥有 {n} 件',
  'market.cat.frame': '头像框',
  'market.cat.table': '专属桌布',
  'market.cat.preset': '普通头像',
  'market.cat.avatar': '限定头像',
  'market.cat.shard': '主题碎片',
  'market.hint.frame': '点头像框就能佩戴，大厅和「我的」里的头像都会换上',
  'market.hint.table': '使用后大厅背景会铺上这块桌布，再点一次可卸下',
  'market.hint.preset': '狐狸、小猫、熊猫免费，其余头像在这里兑换，换上后各处头像同步',
  'market.hint.avatar': '使用后头像会换成它，「我的」里还能换回普通头像',
  'market.hint.shard': '累计碎片解锁四档星愿奖励，点亮进度条上的星星就能直接佩戴',
  'market.use': '使用',
  'market.wear': '换上',
  'market.buy': '兑换',
  'market.inUse': '使用中',
  'market.inUseToast': '当前正在用这个头像',
  'market.useFailed': '暂时用不了，稍后再试',
  'market.owned': '已拥有',
  'market.unlockOnly': '集碎片解锁',
  'market.unlockOnlyToast': '攒够主题碎片就会自动解锁啦',
  'market.maxed': '已解锁',
  'market.noCoins': '{currency}不够，去签到或和好友玩一局攒一攒吧',
  'market.alreadyToast': '已经拥有啦',
  'market.maxedToast': '星愿奖励已经全部解锁啦',
  'market.buyToast': '兑换成功：{name}',
  'market.equipToast': '已使用：{name}',
  'market.unequipToast': '已卸下：{name}',
  'market.avatarToast': '已换上头像：{name}',
  'market.shardToast': '主题碎片 +1 · 星愿进度 {n}/{max}',
  'market.unlockToast': '达成星愿进度，解锁「{name}」！',
  // S23：主题碎片「星愿进度」进度条与多档奖励
  'shard.progressTitle': '星愿收集进度',
  'shard.progressCount': '已集 {n}/{max} 枚',
  'shard.nextHint': '再攒 {left} 枚解锁「{name}」',
  'shard.allDone': '全部星愿奖励已解锁',
  'shard.needLeft': '还差 {n} 枚',
  'shard.lockedToast': '还差 {n} 枚主题碎片，继续加油',
  'shard.buySub': '累计碎片自动解锁星愿奖励',
  'shard.maxedBtn': '已集齐',
  'shard.tier': '第 {n} 档',
  // S23：集市商品
  // 普通头像（9 个要兑换的；狐狸 / 小猫 / 熊猫免费）
  'item.frog.name': '青蛙',
  'item.frog.desc': '普通头像 · 圆眼睛绿青蛙',
  'item.rabbit.name': '兔子',
  'item.rabbit.desc': '普通头像 · 长耳朵粉粉小兔',
  'item.koala.name': '考拉',
  'item.koala.desc': '普通头像 · 抱着桉树的灰考拉',
  'item.penguin.name': '企鹅',
  'item.penguin.desc': '普通头像 · 围着围巾的小企鹅',
  'item.octopus.name': '章鱼',
  'item.octopus.desc': '普通头像 · 圆圆脑袋的粉章鱼',
  'item.tiger.name': '老虎',
  'item.tiger.desc': '普通头像 · 额头带王字的小脑虎',
  'item.lion.name': '狮子',
  'item.lion.desc': '普通头像 · 一圈鬃毛的小狮子',
  'item.whale.name': '鲸鱼',
  'item.whale.desc': '普通头像 · 会喷水的小鲸鱼',
  'item.unicorn.name': '独角兽',
  'item.unicorn.desc': '普通头像 · 彩虹鬃毛的独角兽',
  'item.frame_cream.name': '奶油花边',
  'item.frame_cream.desc': '一圈软乎乎的奶油挤花，围着头像更甜了',
  'item.frame_berry.name': '草莓甜环',
  'item.frame_berry.desc': '粉粉果冻环上点缀小草莓和叶子',
  'item.frame_star.name': '星盘金环',
  'item.frame_star.desc': '黄铜刻度与星芒，复古工坊的金边',
  'item.frame_wish.name': '星愿环',
  'item.frame_wish.desc': '第 1 档 · 集满 3 枚碎片解锁的限定头像框',
  'item.lim_wish_cat.name': '星愿环·猫猫',
  'item.lim_wish_cat.desc': '第 2 档 · 戴着星愿环许愿的限定头像',
  'item.frame_wish_plus.name': '星愿环·流光',
  'item.frame_wish_plus.desc': '第 3 档 · 星轨双环 + 星冠，更炫酷的升级头像框',
  'item.table_wish.name': '星愿环桌布',
  'item.table_wish.desc': '第 4 档 · 极光粉彩 + 星愿环铺满大厅',
  'item.table_gingham.name': '草莓格纹桌布',
  'item.table_gingham.desc': '粉白格纹配小草莓，铺满整个大厅',
  'item.table_starry.name': '星盘绒布桌布',
  'item.table_starry.desc': '深青绒布上撒满金色星图与刻度边',
  'item.lim_cream_chef.name': '奶油猫厨师',
  'item.lim_cream_chef.desc': '限定头像 · 戴着厨师帽的橘猫大厨',
  'item.lim_berry_bunny.name': '草莓兔',
  'item.lim_berry_bunny.desc': '限定头像 · 抱着一颗大草莓的小兔',
  'item.lim_silver_snake.name': '银蛇守卫',
  'item.lim_silver_snake.desc': '限定头像 · 星盘边守护你的小银蛇',
  'item.lim_star_owl.name': '星盘猫头鹰',
  'item.lim_star_owl.desc': '限定头像 · 戴着圆眼镜的星盘猫头鹰',
  'item.shard_pack.name': '主题碎片',
  'item.shard_pack.desc': '随机一枚主题碎片，累计解锁四档星愿奖励',
};

/** 连默认主题都缺 key 时的硬兜底（与 S1 静态值一致，保证不白屏） */
const HARD_TOKENS = {
  bgStops: [
    { at: 0, color: '#FFF7EC' },
    { at: 0.55, color: '#FFE6EE' },
    { at: 1, color: '#FFE9D6' },
  ] as GradientStop[],
  bgGradient: 'linear-gradient(160deg, #FFF7EC 0%, #FFE6EE 55%, #FFE9D6 100%)',
  bgAngle: 160,
  color: {
    bg: '#FFF4E8',
    surface: '#FFFDF9',
    surfaceAlt: '#FFF1E3',
    text: '#5B4636',
    textMuted: '#9C8878',
    primary: '#FF8FA3',
    onPrimary: '#FFFFFF',
    accent: '#FFC857',
    success: '#7BC47F',
    warning: '#F6B26B',
    danger: '#F28B82',
  } as Record<string, string>,
  font: {
    display: '"YouYuan", "Yuanti SC", "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", sans-serif',
    body: '"PingFang SC", "HarmonyOS Sans SC", "MiSans", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif',
  },
  radius: { sm: 12, md: 18, lg: 26, pill: 999 },
  shadow: {
    card: [{ inset: false, x: 0, y: 2, blur: 0, spread: 0, color: 'rgba(155, 120, 90, 0.18)' }] as ShadowLayer[],
    float: [{ inset: false, x: 0, y: 8, blur: 24, spread: 0, color: 'rgba(255, 143, 163, 0.25)' }] as ShadowLayer[],
    pop: [{ inset: false, x: 0, y: 12, blur: 32, spread: 0, color: 'rgba(91, 70, 54, 0.18)' }] as ShadowLayer[],
  },
  border: {
    card: { width: 2, style: 'solid', color: '#EAD6C4' } as BorderSpec,
    cardAffordable: { width: 2.5, style: 'solid', color: '#7BC47F' } as BorderSpec,
    cardGold: { width: 2.5, style: 'dashed', color: '#F2B544' } as BorderSpec,
  },
  motion: { fast: '120ms ease-out', normal: '220ms cubic-bezier(.34,1.56,.64,1)' },
};

const REQUIRED_COLORS = ['bg', 'surface', 'surfaceAlt', 'text', 'textMuted', 'primary', 'onPrimary', 'accent', 'success', 'warning', 'danger'] as const;

const metaFile = THEME_META as unknown as ThemeMetaFile;

/** 运行时告警记录（构建/验收时可在控制台看到；同时 console.warn） */
export const themeWarnLog: string[] = [];

function warn(msg: string): void {
  themeWarnLog.push(msg);
  console.warn(msg);
}

function warnOnce(msg: string): void {
  if (themeWarnLog.indexOf(msg) >= 0) return;
  warn(msg);
}

/** 把 pack 的 lobby.meta（"2-4 位甜点师 · 约 25 分钟 · 软萌轻策略"）拆成卡片上的胶囊数组 */
function resolveMetaChips(gameId: string, rawMeta: string): string[] {
  const chips = String(rawMeta || '')
    .split(' · ')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.replace(/\{n\}/g, '2-4'));
  const hint = GAME_GENRE_HINTS[gameId];
  if (hint && chips.length > 0 && chips.length < 3 && chips.indexOf(hint) < 0) chips.push(hint);
  return chips;
}

function buildGames(themeId: string, rawPacks: Record<string, any>, defaultThemeId: string, defaultRaw: any, themeTagline: string, themeCover: string, themeCoverKey: string, fallbacks: string[]): LobbyGame[] {
  const out: LobbyGame[] = [];
  for (const gameId of GAME_ORDER) {
    let rawPack = rawPacks ? rawPacks[gameId] : undefined;
    let hasPack = !!rawPack;
    if (!rawPack && defaultRaw && defaultRaw.packs && defaultRaw.packs[gameId]) {
      // 当前主题缺该玩法的 pack → 回退默认主题的同名 pack 并告警
      warn(`[theme] ${themeId} 缺少玩法 ${gameId} 的 pack，已回退默认主题 ${defaultThemeId} 的 pack`);
      rawPack = defaultRaw.packs[gameId];
      hasPack = true;
      fallbacks.push(`packs.${gameId}`);
    }
    if (!rawPack) {
      // 计划内尚未接入 pack 的玩法（gizmos_core）：使用占位标题/文案（不算错误，构建期已提示）
      const title = (PLACEHOLDER_GAME_TITLES[gameId] && (PLACEHOLDER_GAME_TITLES[gameId][themeId] || PLACEHOLDER_GAME_TITLES[gameId][defaultThemeId])) || gameId;
      const placeholderTagline = (PLACEHOLDER_GAME_TAGLINES[gameId] && (PLACEHOLDER_GAME_TAGLINES[gameId][themeId] || PLACEHOLDER_GAME_TAGLINES[gameId][defaultThemeId])) || themeTagline;
      out.push({
        gameId,
        title,
        sub: placeholderTagline,
        meta: resolveMetaChips(gameId, PLACEHOLDER_GAME_META[gameId] || ''),
        section: BASE_TEXT['lobby.section'],
        cover: themeCover,
        coverKey: themeCoverKey,
        hasPack: false,
        vocab: { gameTitle: title, tagline: placeholderTagline, 'lobby.section': BASE_TEXT['lobby.section'] },
      });
      continue;
    }
    const vocab: Record<string, string> = { ...(rawPack.vocab || {}) };
    let title = rawPack.gameTitle || vocab.gameTitle || '';
    if (!title) {
      warn(`[theme] ${themeId}/${gameId} 缺少 vocabulary.gameTitle，已回退默认主题/占位标题`);
      title = (defaultRaw && defaultRaw.packs && defaultRaw.packs[gameId] && defaultRaw.packs[gameId].gameTitle) || (PLACEHOLDER_GAME_TITLES[gameId] && PLACEHOLDER_GAME_TITLES[gameId][themeId]) || gameId;
      fallbacks.push(`packs.${gameId}.gameTitle`);
    }
    let metaRaw = vocab['lobby.meta'] || rawPack.meta || '';
    if (!metaRaw) {
      warn(`[theme] ${themeId}/${gameId} 缺少词汇 lobby.meta，尝试回退默认主题`);
      metaRaw = (defaultRaw && defaultRaw.packs && defaultRaw.packs[gameId] && (defaultRaw.packs[gameId].meta || (defaultRaw.packs[gameId].vocab && defaultRaw.packs[gameId].vocab['lobby.meta']))) || '';
      fallbacks.push(`packs.${gameId}.lobby.meta`);
    }
    const tagline = rawPack.tagline || vocab.tagline || themeTagline;
    const section = rawPack.section || vocab['lobby.section'] || BASE_TEXT['lobby.section'];
    const coverKey = rawPack.coverKey || themeCoverKey;
    const cover = rawPack.cover || themeCover;
    out.push({
      gameId,
      title,
      sub: tagline,
      meta: resolveMetaChips(gameId, metaRaw),
      section,
      coverKey,
      cover,
      hasPack,
      vocab: { ...vocab, gameTitle: title, tagline },
    });
  }
  return out;
}

/**
 * 构造一个主题的运行时对象（tokens 缺失 → 默认主题 → 硬兜底，并告警）。
 * 纯函数：只依赖入参 raw meta 与 default meta。
 */
export function buildThemeRuntime(themeId: string, fallbacks: string[] = []): ThemeRuntime {
  const raw = metaFile.themes[themeId];
  if (!raw) {
    warn(`[theme] 主题 ${themeId} 未在 theme-meta 中声明，已回退默认主题 ${metaFile.defaultThemeId}`);
    return buildThemeRuntime(metaFile.defaultThemeId, [`theme:${themeId}`]);
  }
  const defaultId = metaFile.defaultThemeId;
  const def = metaFile.themes[defaultId];
  const rawT = raw.tokens || ({} as any);
  const defT = def && def !== raw ? def.tokens : undefined;

  // ---- 颜色 ----
  const rawColor = rawT.color || {};
  const colors: Record<string, string> = { ...(defT?.color || {}), ...rawColor };
  for (const k of REQUIRED_COLORS) {
    if (!rawColor[k]) {
      if (defT && defT.color && defT.color[k]) {
        if (def !== raw) warn(`[theme] ${themeId} 缺少 color.${k}，已回退默认主题 ${defaultId}`);
        colors[k] = defT.color[k];
      } else {
        warn(`[theme] ${themeId} 缺少 color.${k}，已回退内置兜底`);
        colors[k] = HARD_TOKENS.color[k];
      }
      fallbacks.push(`color.${k}`);
    }
  }

  // ---- 背景渐变 ----
  let gradient = rawT.bgGradient;
  if (!gradient || !Array.isArray(gradient.stops) || !gradient.stops.length) {
    if (defT && defT.bgGradient && defT.bgGradient.stops && defT.bgGradient.stops.length) {
      if (def !== raw) warn(`[theme] ${themeId} 缺少 color.bgGradient，已回退默认主题 ${defaultId}`);
      gradient = defT.bgGradient;
    } else {
      warn(`[theme] ${themeId} 缺少 color.bgGradient，已回退内置兜底`);
      gradient = { raw: HARD_TOKENS.bgGradient, angle: HARD_TOKENS.bgAngle, stops: HARD_TOKENS.bgStops };
    }
    fallbacks.push('color.bgGradient');
  }

  // ---- 字体 ----
  const rawFont = rawT.font || {};
  const font = {
    display: rawFont.display || (defT && defT.font && defT.font.display) || HARD_TOKENS.font.display,
    body: rawFont.body || (defT && defT.font && defT.font.body) || HARD_TOKENS.font.body,
  };
  if (!rawFont.display) {
    warn(`[theme] ${themeId} 缺少 font.display，已回退${defT && defT.font && defT.font.display ? `默认主题 ${defaultId}` : '内置兜底'}`);
    fallbacks.push('font.display');
  }
  if (!rawFont.body) {
    warn(`[theme] ${themeId} 缺少 font.body，已回退${defT && defT.font && defT.font.body ? `默认主题 ${defaultId}` : '内置兜底'}`);
    fallbacks.push('font.body');
  }

  // ---- 圆角 ----
  const rawRadius = rawT.radius || {};
  const defRadius = defT ? defT.radius || {} : HARD_TOKENS.radius;
  const radius = {
    sm: typeof rawRadius.sm === 'number' ? rawRadius.sm : (defRadius.sm ?? HARD_TOKENS.radius.sm),
    md: typeof rawRadius.md === 'number' ? rawRadius.md : (defRadius.md ?? HARD_TOKENS.radius.md),
    lg: typeof rawRadius.lg === 'number' ? rawRadius.lg : (defRadius.lg ?? HARD_TOKENS.radius.lg),
    pill: typeof rawRadius.pill === 'number' ? rawRadius.pill : (defRadius.pill ?? HARD_TOKENS.radius.pill),
  };
  for (const k of ['sm', 'md', 'lg', 'pill'] as const) {
    if (typeof rawRadius[k] !== 'number') fallbacks.push(`radius.${k}`);
  }

  // ---- 阴影 / 描边 / 动效 ----
  const rawShadow = rawT.shadow || {};
  const defShadow = defT ? defT.shadow || {} : HARD_TOKENS.shadow;
  const shadow = {
    card: Array.isArray(rawShadow.card) && rawShadow.card.length ? rawShadow.card : (defShadow.card ?? HARD_TOKENS.shadow.card),
    float: Array.isArray(rawShadow.float) && rawShadow.float.length ? rawShadow.float : (defShadow.float ?? HARD_TOKENS.shadow.float),
    pop: Array.isArray(rawShadow.pop) && rawShadow.pop.length ? rawShadow.pop : (defShadow.pop ?? HARD_TOKENS.shadow.pop),
  };
  for (const k of ['card', 'float', 'pop'] as const) {
    if (!Array.isArray(rawShadow[k]) || !rawShadow[k].length) {
      if (def !== raw) warn(`[theme] ${themeId} 缺少 shadow.${k}，已回退默认主题 ${defaultId}`);
      fallbacks.push(`shadow.${k}`);
    }
  }
  const rawBorder = rawT.border || {};
  const defBorder = defT ? defT.border || {} : HARD_TOKENS.border;
  const border = {
    card: rawBorder.card || defBorder.card || HARD_TOKENS.border.card,
    cardAffordable: rawBorder.cardAffordable || defBorder.cardAffordable || HARD_TOKENS.border.cardAffordable,
    cardGold: rawBorder.cardGold || defBorder.cardGold || HARD_TOKENS.border.cardGold,
  };
  for (const k of ['card', 'cardAffordable', 'cardGold'] as const) {
    if (!rawBorder[k]) fallbacks.push(`border.${k}`);
  }
  const rawMotion = rawT.motion || {};
  const defMotion = defT ? defT.motion || {} : HARD_TOKENS.motion;
  const motion = {
    fast: rawMotion.fast || defMotion.fast || HARD_TOKENS.motion.fast,
    normal: rawMotion.normal || defMotion.normal || HARD_TOKENS.motion.normal,
  };

  // ---- 封面与玩法 ----
  const cover = raw.cover || `images/cover_${themeId}.jpg`;
  const coverKey = raw.coverKey || `cover_${themeId}`;
  const games = buildGames(themeId, raw.packs || {}, defaultId, def, raw.tagline || '', cover, coverKey, fallbacks);

  const runtime: ThemeRuntime = {
    themeId: raw.themeId || themeId,
    name: raw.name || themeId,
    tagline: raw.tagline || '',
    styleTag: raw.styleTag || 'soft-cute',
    styleLabel: raw.styleLabel || raw.styleTag || '',
    isDefault: !!raw.isDefault,
    rarity: raw.rarity || 'standard',
    cover,
    coverKey,
    bgGradient: gradient.raw,
    bgAngle: gradient.angle,
    bgStops: gradient.stops,
    colors,
    bg: colors.bg,
    surface: colors.surface,
    surfaceAlt: colors.surfaceAlt,
    text: colors.text,
    textMuted: colors.textMuted,
    primary: colors.primary,
    onPrimary: colors.onPrimary,
    accent: colors.accent,
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
    radius,
    radiusSm: radius.sm,
    radiusMd: radius.md,
    radiusLg: radius.lg,
    shadow,
    border,
    motion,
    font,
    fontDisplay: font.display,
    fontBody: font.body,
    games,
    fallbacks: [...(raw.fallbacks || []), ...fallbacks],
  };
  return runtime;
}

/* ========================================================================== *
 * 运行时状态：当前主题 / 当前玩法
 * ========================================================================== */

const defaultThemeId: string = metaFile.themes[metaFile.defaultThemeId] ? metaFile.defaultThemeId : metaFile.themeOrder[0];
const runtimeCache: Record<string, ThemeRuntime> = {};

/** 取某主题运行时（未知主题 → 告警并回退默认主题）；对象缓存，切换主题不用重建 */
export function getThemeRuntime(themeId?: string): ThemeRuntime {
  const id = themeId || currentThemeId;
  if (!metaFile.themes[id]) {
    warnOnce(`[theme] 请求的主题 "${id}" 不存在，已回退默认主题 ${defaultThemeId}`);
    return getThemeRuntime(defaultThemeId);
  }
  if (!runtimeCache[id]) runtimeCache[id] = buildThemeRuntime(id);
  return runtimeCache[id];
}

const themeOrder: string[] = metaFile.themeOrder.filter((id) => !!metaFile.themes[id]);
let currentThemeId: string = defaultThemeId;
let currentGameId: string = GAME_ORDER[0];

/* ---------- 主题偏好本机缓存（与昵称/头像一致：用户选过的主题下次进入保持） ---------- */
const THEME_STORAGE_KEY = 'bgh.theme.v1';

/** 读取本机保存的主题 id；无 wx 存储能力 / 内容非法 / 主题已不存在时返回空串（走默认主题） */
export function loadStoredThemeId(): string {
  try {
    if (typeof wx === 'undefined' || typeof wx.getStorageSync !== 'function') return '';
    const raw = wx.getStorageSync(THEME_STORAGE_KEY);
    const id = typeof raw === 'string' ? raw.trim() : '';
    return id && metaFile.themes[id] ? id : '';
  } catch (e) {
    return '';
  }
}

/** 保存主题偏好到本机（失败静默，不影响当前主题） */
export function saveStoredThemeId(themeId: string): void {
  try {
    if (typeof wx === 'undefined' || typeof wx.setStorageSync !== 'function') return;
    if (!metaFile.themes[themeId]) return;
    wx.setStorageSync(THEME_STORAGE_KEY, themeId);
  } catch (e) {
    console.warn('[theme] 主题偏好写入失败', e);
  }
}

// 启动时恢复上次选择的主题（必须在任何 currentTheme() 调用之前完成）
{
  const saved = loadStoredThemeId();
  if (saved) currentThemeId = saved;
}

// 启动时先把默认主题建出来（让缺 key 告警在进入大厅前就打出来）
getThemeRuntime(defaultThemeId);

/** 当前主题运行时 */
export function currentTheme(): ThemeRuntime {
  return getThemeRuntime(currentThemeId);
}

export function getCurrentThemeId(): string {
  return currentThemeId;
}

export function listThemes(): ThemeRuntime[] {
  return themeOrder.map((id) => getThemeRuntime(id));
}

/** 下一个主题 id（循环；用于演示页「切换主题」） */
export function nextThemeId(id?: string): string {
  const cur = id || currentThemeId;
  const idx = themeOrder.indexOf(cur);
  if (idx < 0) return defaultThemeId;
  return themeOrder[(idx + 1) % themeOrder.length];
}

/** 切换当前主题；未知主题 → 告警并回退默认主题。返回生效后的运行时 */
export function setTheme(themeId: string): ThemeRuntime {
  if (!metaFile.themes[themeId]) {
    warn(`[theme] setTheme("${themeId}") 主题不存在，已回退默认主题 ${defaultThemeId}`);
    currentThemeId = defaultThemeId;
  } else {
    currentThemeId = themeId;
    // 记住用户选择的主题：退出重进仍保持（未知主题回退默认主题时不覆盖已保存偏好）
    saveStoredThemeId(themeId);
  }
  const rt = getThemeRuntime(currentThemeId);
  if (!rt.games.some((g) => g.gameId === currentGameId)) {
    currentGameId = rt.games[0] ? rt.games[0].gameId : GAME_ORDER[0];
  }
  return rt;
}

export function setCurrentGame(gameId: string): void {
  currentGameId = gameId;
}

export function getCurrentGameId(): string {
  return currentGameId;
}

/** 当前主题下当前玩法（缺省为第一个玩法） */
export function currentGame(): LobbyGame {
  const rt = currentTheme();
  const found = rt.games.find((g) => g.gameId === currentGameId);
  if (found) return found;
  if (rt.games[0]) return rt.games[0];
  return buildGames(rt.themeId, {}, defaultThemeId, null, rt.tagline, rt.cover, rt.coverKey, []).slice(0, 1)[0];
}

/* ========================================================================== *
 * t(key, params)：取词 + 参数插值 + 缺省回退
 * ========================================================================== */

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (params[name] !== undefined && params[name] !== null ? String(params[name]) : whole));
}

/**
 * 取词：按以下顺序查找，任何一步缺失都不返回空串：
 *   1) 主题级固定 key：theme.name / theme.tagline / theme.styleLabel
 *   2) 当前主题 + 当前玩法的 pack 词汇（gameTitle / tagline / lobby.meta / lobby.section …）
 *   3) 默认主题（cat_patisserie）同名玩法的 pack 词汇（回退 + 告警一次）
 *   4) 平台基础文案 BASE_TEXT（lobby.*）
 *   5) 仍找不到 → 告警并返回 key 本身（绝不白屏）
 */
export function t(key: string, params?: Record<string, string | number>): string {
  const theme = currentTheme();
  const game = currentGame();

  let raw: string | undefined;
  let fromDefault = false;

  if (key === 'theme.name') raw = theme.name;
  else if (key === 'theme.tagline') raw = theme.tagline;
  else if (key === 'theme.styleLabel') raw = theme.styleLabel;
  else if (key === 'game.title') raw = game.title;
  else if (key === 'game.tagline' || key === 'game.sub') raw = game.sub;
  else if (game.vocab && typeof game.vocab[key] === 'string') raw = game.vocab[key];
  else {
    // 当前主题缺 key → 回退默认主题同名玩法 pack
    const defRt = getThemeRuntime(defaultThemeId);
    const defGame = defRt.games.find((g) => g.gameId === game.gameId);
    if (defGame && defGame.vocab && typeof defGame.vocab[key] === 'string') {
      raw = defGame.vocab[key];
      fromDefault = true;
      warnOnce(`[theme] t("${key}") 在 ${theme.themeId}/${game.gameId} 缺失，已回退默认主题 ${defaultThemeId} 的 pack`);
    } else if (typeof BASE_TEXT[key] === 'string') {
      raw = BASE_TEXT[key];
    }
  }

  if (raw === undefined) {
    warnOnce(`[theme] t("${key}") 在 ${theme.themeId} 与默认主题 ${defaultThemeId} 均缺失，返回 key 本身`);
    return key;
  }
  if (fromDefault) {
    // 已经告警，直接插值返回
  }
  return interpolate(raw, params);
}

/* ========================================================================== *
 * asset(key)：资源解析（相对小游戏包根的路径，供 wx.createImage / images[src] 使用）
 * ========================================================================== */

/**
 * 资源解析：
 *   asset('cover')                    → 当前主题封面（images/cover_<themeId>.png）
 *   asset('cover', { gameId })        → 该玩法在当前主题下的封面（有品牌封面用品牌封面，否则主题封面）
 *   asset('boot')                     → 加载页插画（包内固定资源 images/boot_art.jpg）
 * 未声明的 key → 回退当前主题封面并告警一次
 */
export function asset(key: string, opts?: { gameId?: string }): string {
  const theme = currentTheme();
  if (key === 'cover') {
    if (opts && opts.gameId) {
      const g = theme.games.find((x) => x.gameId === opts.gameId);
      if (g && g.cover) return g.cover;
      warnOnce(`[theme] asset("cover", ${opts.gameId}) 在 ${theme.themeId} 未声明，已回退主题封面`);
    }
    return theme.cover;
  }
  if (key === 'boot') return 'images/boot_art.jpg';
  warnOnce(`[theme] asset("${key}") 未声明，已回退主题封面`);
  return theme.cover;
}
