/** 微信小游戏运行时全局对象（S1 只需最常用的，S4 起按需补充类型） */
declare const wx: any;
declare const GameGlobal: any;

/** 构建期由 tools/build.mjs 注入 */
declare const __APP_VERSION__: string;
declare const __BUILD_TAG__: string;
