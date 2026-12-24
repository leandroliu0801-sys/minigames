/**
 * 平台级通用文案（大厅 / 房间 / 聊天 / 错误码 / 皮肤商城）。
 * 不含任何具体玩法词汇；玩法相关文案一律来自主题包 vocabulary。
 */
import type { ChatMessage } from '@boardgame/shared';
import { fillTemplate } from '../theme/templates';

const DICT: Record<string, string> = {
  // 启动
  'boot.title': 'BoardGame Hub',
  'boot.loading': '正在准备桌面…',
  'boot.error': '连接服务器失败，请稍后重试',
  'boot.retry': '重试',

  // 大厅
  'lobby.points': '{points} 积分',
  'lobby.skins': '装扮',
  'lobby.themes': '主题',
  'lobby.joinPlaceholder': '输入 6 位房号',
  'lobby.join': '加入',
  'lobby.invalidCode': '请输入 6 位数字房号',
  'lobby.joining': '正在进入房间…',
  'lobby.create': '开一局',
  'lobby.creating': '创建中…',
  'lobby.rules': '玩法速览',
  'lobby.freeBadge': '免费',
  'lobby.more': '更多玩法与主题正在准备中…',
  'lobby.switchSkin': '换肤',
  'lobby.switchTheme': '换主题',
  'lobby.currentSkin': '当前皮肤',
  'lobby.chooseGame': '选择玩法',

  // 昵称
  'nick.edit': '改昵称',
  'nick.title': '起个昵称',
  'nick.desc': '让朋友一眼认出你（最多 12 个字）',
  'nick.placeholder': '输入昵称',
  'nick.random': '随机一个',
  'nick.save': '保存',
  'nick.cancel': '取消',
  'nick.saved': '昵称已更新',
  'nick.empty': '昵称不能为空',

  // 账号（绑定 / 登录）
  'account.bind': '绑定账号',
  'account.login': '登录',
  'account.switch': '切换账号',
  'account.cancel': '取消',
  'account.bindTitle': '绑定账号',
  'account.loginTitle': '账号登录',
  'account.bindDesc': '绑定后，换设备、换网址或清理缓存，都能用账号名和密码找回昵称、头像、积分与战绩',
  'account.loginDesc': '输入之前绑定的账号名和密码，找回你的昵称、头像、积分与战绩',
  'account.namePlaceholder': '账号名（3~16 位字母/数字/汉字）',
  'account.passPlaceholder': '密码（6~32 位）',
  'account.boundAs': '已绑定账号：{name}',
  'account.tip': '绑定账号，换设备也能找回进度',
  'account.unbound': '未绑定账号，换设备可能丢失进度',
  'account.boundToast': '绑定成功，以后用账号密码登录即可找回',
  'account.loginToast': '登录成功，已找回你的账号',
  'account.nameInvalid': '账号名需为 3~16 位字母、数字、下划线或汉字',
  'account.passInvalid': '密码需为 6~32 位',
  'account.bindBusy': '绑定中…',
  'account.loginBusy': '登录中…',

  // 我的（个人资产）
  'me.title': '我的',
  'me.editNick': '改昵称',
  'me.avatar': '头像',
  'me.avatar.default': '首字',
  'me.avatar.saved': '头像已更新',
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
  'me.stats.points': '积分',
  'me.stats.matches': '对局',
  'me.stats.wins': '胜场',
  'me.recent': '最近对局',
  'me.recent.empty': '还没有对局记录，去开一局吧',
  'me.recent.rank': '第 {rank} 名',
  'me.recent.delta': '{delta} 积分',
  'me.recent.players': '{n} 人局',
  'me.loading': '正在读取…',
  'me.skins': '主题装扮',

  // 房间
  'room.code': '房号',
  'room.share': '分享',
  'room.you': '你',
  'room.host': '房主',
  'room.bot': '机器人',
  'room.ready': '准备一下',
  'room.readyOn': '已准备',
  'room.readyOff': '未准备',
  'room.unready': '取消准备',
  'room.addBot': '添加机器人',
  'room.invite': '邀请好友',
  'room.removeBot': '移除',
  'room.start': '开始游戏',
  'room.needMore': '至少再来 1 位玩家',
  'room.waitAll': '等大家准备好就开局～',
  'room.waitingHost': '等待房主开始…',
  'room.target': '目标 {points} {unit}',
  'room.timeout': '每步限时 {time}',
  'room.configTarget': '目标分',
  'room.configTimeout': '限时',
  'room.seconds': '{sec} 秒',
  'room.minutes': '{min} 分钟',
  'room.chatPlaceholder': '说点什么…',
  'room.send': '发送',
  'room.chatTitle': '房间聊天',
  'room.leave': '离开房间',
  'room.offline': '离线',
  'room.auto': '托管中',
  'room.connecting': '连接中…',
  'room.reconnecting': '连接已断开，正在重连…',
  'room.reconnectingHint': '15 秒内重连可继续对局，超时将自动托管',
  'room.members': '{n}/{max} 位玩家',
  'room.youAreHost': '你是房主，添加机器人或等朋友加入后就能开局',
  'room.leaveConfirmTitle': '要离开房间吗？',
  'room.leaveConfirmBody': '离开后本局仍会继续，由系统帮你托管',
  'room.leaveConfirmStay': '继续玩',
  'room.leaveConfirmLeave': '离开',

  // 分享
  'share.title': '邀请好友加入',
  'share.desc': '把房号告诉朋友，或复制邀请链接',
  'share.copy': '复制链接',
  'share.copied': '已复制',
  'share.close': '关闭',

  // 皮肤 / 装扮
  'skins.title': '我的装扮',
  'themes.title': '选择主题',
  'themes.lead': '一个主题覆盖多款桌游：主题下的所有玩法共用同一套外观',
  'themes.note': '切换后立即生效，所有支持的游戏一起换装；对局中也不会影响其他玩家。',
  'themes.entry': '选择主题',
  'themes.current': '当前主题',
  'themes.supports': '支持玩法',
  'themes.notSupport': '暂不支持当前玩法',
  'themes.equippedToast': '已切换主题',
  'themes.unlockedToast': '解锁成功，已为你换上',
  'skins.lead': '个人视角皮肤：各看各的，互不影响',
  'skins.note': '更多风格与主题正在制作中；切换后立即生效，对局中也不会影响其他玩家。',
  'skins.free': '免费',
  'skins.pointsPrice': '{points} 积分',
  'skins.cashPrice': '¥{yuan}',
  'skins.use': '使用',
  'skins.inUse': '使用中',
  'skins.unlock': '解锁',
  'skins.unlocking': '解锁中…',
  'skins.owned': '已拥有',
  'skins.soon': '敬请期待',
  'skins.equippedToast': '已切换皮肤',
  'skins.unlockedToast': '解锁成功，已为你换上',
  'skins.rarity.standard': '标准',
  'skins.rarity.premium': '高级',
  'skins.rarity.limited': '限定',
  'skins.style.soft-cute': '软萌手绘',
  'skins.style.flat-cute': '扁平可爱',
  'skins.style.plush': '毛毡质感',
  'skins.style.pixel': '像素风',
  'skins.style.retro-fantasy': '复古奇幻',

  // 规则面板（玩法正文由主题 vocabulary.ui 提供）
  'rules.close': '知道啦',

  // 系统聊天
  'sys.roomCreated': '房间已创建，把房号分享给朋友吧～',
  'sys.memberJoined': '{nickname} 加入了房间',
  'sys.memberLeft': '{nickname} 离开了房间',
  'sys.botAdded': '{nickname} 加入了房间',
  'sys.gameStarted': '对局开始！',
  'sys.gameRestarted': '房主开了新的一局',
  'sys.gameEnded': '对局结束，正在结算…',

  // 错误码
  'err.BAD_REQUEST': '请求有误，请重试',
  'err.UNAUTHORIZED': '登录已失效，请刷新重试',
  'err.NOT_FOUND': '内容不存在',
  'err.FORBIDDEN': '没有权限进行该操作',
  'err.ROOM_NOT_FOUND': '房间不存在，请检查房号',
  'err.ROOM_FULL': '房间已满',
  'err.ROOM_ALREADY_STARTED': '对局已经开始了',
  'err.ROOM_NOT_STARTED': '对局还没开始',
  'err.ROOM_NOT_ENOUGH_PLAYERS': '人数不足，至少需要 2 人',
  'err.ROOM_NOT_ALL_READY': '还有玩家没准备好',
  'err.NOT_HOST': '只有房主可以操作',
  'err.GAME_ALREADY_ENDED': '对局已结束',
  'err.GAME_NOT_ACTIVE': '当前没有进行中的对局',
  'err.VERSION_CONFLICT': '状态已更新，请重试',
  'err.DUPLICATE_ACTION': '操作重复，请稍候',
  'err.NOT_YOUR_TURN': '还没轮到你',
  'err.INVALID_ACTION': '操作无效',
  'err.SKIN_NOT_FOUND': '皮肤不存在',
  'err.SKIN_NOT_OWNED': '尚未拥有该皮肤',
  'err.SKIN_NOT_PURCHASABLE': '该皮肤暂不支持解锁',
  'err.INSUFFICIENT_POINTS': '积分不足',
  'err.INVALID_CREDENTIALS': '账号或密码不正确',
  'err.LOGIN_NAME_TAKEN': '这个账号名已被占用，换一个试试',
  'err.ALREADY_BOUND': '当前账号已绑定，可直接登录或切换账号',
  'err.INTERNAL': '服务器开小差了，请稍后重试',
  'err.NETWORK': '网络异常，请检查连接',
};

export function pt(key: string, params?: Record<string, string | number>): string {
  const tpl = DICT[key];
  if (tpl === undefined) return key;
  return fillTemplate(tpl, params);
}

export function platformError(code: string): string {
  return pt(`err.${code}`);
}

/** 系统聊天消息：content 为短语 code，由客户端 i18n 渲染 */
export function formatSystemMessage(msg: ChatMessage): string {
  const key = `sys.${msg.content}`;
  const tpl = DICT[key];
  if (tpl === undefined) return msg.content;
  return fillTemplate(tpl, msg.params);
}
