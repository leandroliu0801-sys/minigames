# 主题皮肤规范：<主题名>（`<themeId>`）

> gameId：`<id>`；主题目录：`themes/<themeId>/`；本玩法内容包：`themes/<themeId>/packs/<id>.json`（资产前缀 `assets/<id>/`）
> 定位：<一句话风格定位；默认主题 / 其它可选主题>；是否为该玩法默认主题（pack `isDefault`）

## 1. 定位与情绪板

- 关键词：<...>
- 参考情绪：<材质、光线、手作感 / 扁平 / 像素 ……>
- 不做什么：<不出现原版 IP 名称与标志、不用 emoji、不用位图>

## 2. vocabulary 术语词典

### 2.1 通用

| key | 文案 | 说明 |
| --- | --- | --- |
| `gameTitle` |  | 玩法展示名 |
| `scoreUnit` |  | 分数单位 |

### 2.2 terms

| key | 文案 |
| --- | --- |
|  |  |

### 2.3 玩法词表（按需：resources / fuels / regions / cities / cardNames ……）

| ID | label | short |
| --- | --- | --- |
|  |  |  |

### 2.4 ui 文案 key

| key | 文案 | 使用位置 |
| --- | --- | --- |
| `game.xxx` |  |  |

## 3. logTemplates

| 事件 type | 模板 | 占位符 |
| --- | --- | --- |
| `ROUND_START` |  | `{round}` |

## 4. 设计 Token

### 4.1 颜色

| Token | 值 | 用途 |
| --- | --- | --- |
| `bg` |  | 页面背景 |
| `surface` / `surfaceAlt` |  | 卡片 / 次级面板 |
| `text` / `textMuted` |  | 正文 / 次要文字 |
| `primary` / `onPrimary` |  | 主按钮 |
| `accent` / `accentAlt` |  | 强调 |
| `success` / `warning` / `danger` |  | 状态 |
| `frame` |  | 边框强调 |
| 玩法扩展色 |  | 如 `fuel`、`region`、`player` |

### 4.2 其他

| 类别 | 值 |
| --- | --- |
| `font.display` / `font.body` |  |
| `radius.sm/md/lg/pill` |  |
| `shadow.card/float/pop` |  |
| `border.card/cardAffordable/cardGold` |  |
| `motion.fast/normal` |  |

## 5. SVG 资产清单

| assets key | 文件 | 尺寸 / viewBox | 说明 |
| --- | --- | --- | --- |
| `logo` |  |  | 必需 |
| `background` |  |  |  |
| 玩法资产 |  |  |  |

## 6. ThemePack 版本扩展槽（只加可选字段）

| 字段 | 位置 | 类型 | 旧皮肤不填时行为 |
| --- | --- | --- | --- |
|  | `ThemeVocabulary` / `ThemeTokens.color` / `ThemeAssets` |  | 不变 |

## 7. 第二套皮肤规划

- 其它主题（可选）：`<themeId2>`（新建 `themes/<themeId2>/packs/<id>.json`，同组 key、不同风格，只换 pack 数据、零代码验证）；若加入已有主题（如 `cat_patisserie`），在其 `packs/` 下新增本玩法 pack。

## 8. 定稿项（阶段 D 回填）

- 最终色板与设计稿偏差：<无 / 说明>
- 资产生成脚本：`tools/gen-<kebab>-assets.mjs`
- `theme:check` 结果：<通过日期>
