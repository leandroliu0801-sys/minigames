# 结算页

## 页面定位

- 屏幕 ID：`habitat-result`；375×812 整页（产出 750×1624 @2x）
- 目的：展示名次、总分、六项明细，引导再来一局或返回大厅
- 示例局：3 人局 · 6 轮；我 38 绒球/见闻（树 6 山 5 田 5 屋 5 水 8 动物 9）；奶糖猫/守林人 31；布丁犬/记录员 24

## 视觉约束

- 喵喵林间插画素材：直接复用 antigravity_workspace/projects/boardgame-hub/themes/cat_patisserie/assets/habitat_core/bitmaps 的水彩手绘位图（复制在 `exports/mock/art/`：animals 8、terrain 6、badges 6、paws 6、decor 6、brand 2），模板里以 `<img>` / SVG `<image>` 引用；不再画矢量动物脸或用生成式插画。
- 自然和弦插画素材：使用图像生成的复古博物图鉴插画 `exports/mock/art/classic/animals/{cat,rabbit,fox,squirrel,otter,mole,deer,bird,dove,goose,bear,sheep}.jpg`（铜版画排线 + 水彩淡彩 + 羊皮纸底，1024×1024），模板里 `animalSVG()` 在经典主题下以 `<img class="aimg cimg">` 引用；不再使用手写矢量动物脸。地形六边形同样使用同风格生成的 `exports/mock/art/classic/terrain/{terr_grey,terr_blue,terr_brown,terr_green,terr_yellow,terr_red}.jpg`（岩峰/河流/树干/树冠/草甸/屋舍），`terrainTile()` 以六边形 clip 裁切 + 墨线边 + 主色淡罩。
- 继承 `style-contract.yaml` 两主题 tokens；第一名徽章：喵喵=皇冠猫爪，林语=火漆印章
- 我方行主色描边高亮；六项明细用小图标 + 数字

## 布局与组件

- 顶部：徽章 + 标题「打烊啦！」/「考察结束」+ 副标题「喵喵林间 · 3 人局 · 6 轮」
- 名次列表 3 行：名次徽章、头像、昵称（我方标「我」）、总分大数字
- 六项明细卡：树 / 山 / 田 / 屋 / 水 / 动物 + 合计
- 底部：主按钮「再来一局」+ 幽灵按钮「返回大厅」

## 状态

`default` / `tie` / `single-player`

## 图像生成提示词

```
竖屏移动端桌游结算页，375×812，标题「打烊啦！」/「考察结束」，副标题「喵喵林间 · 3 人局 · 6 轮」：
顶部一枚称号徽章（猫爪皇冠 / 火漆印），下方三行名次卡（第 1 名「我」38 绒球，第 2 名 31，第 3 名 24），每行含头像、昵称、大号分数；
中部六项明细卡：树 6、山 5、田 5、屋 5、水 8、动物 9，配小图标；
底部主按钮「再来一局」与幽灵按钮「返回大厅」；
喵喵版：奶油舞台 + 糖果彩带 + 贴纸卡；林语版：羊皮纸证书 + 铜版花纹边框 + 火漆印章。
```

## 反向限制

- 不得缺失六项任一项或名次行；不得让主次按钮同权重；不得出现乱码/合同外装饰字

## 验收记录

- 2026-12-25：v1 截图 `assets/pages/habitat-result-{cat,classic}.png`；待用户评审
