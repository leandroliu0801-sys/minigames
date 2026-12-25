# 项目复现与验收

## 项目

- 项目 ID：`habitat-ui`
- 当前可交付版本：v4（2026-12-25，新增局内聊天抽屉两主题 2 张稿；主屏布局优化：明卡「可领 + 分值」置顶一行不再遮挡动物、待客栏 4 张等宽铺满、采集篮三枚地形徽章放大到 34×37 摆满、顶栏加带未读角标的聊天圆钮；合计 20 张定稿稿）
- 动物卡详情版式来源：`antigravity_workspace/projects/boardgame-hub/apps/web/src/games/habitat-core/ui/dialogs.tsx` 的 `CardSheet` 与 `habitat.css` 的 `.sheet / .hab-box / .sr / .primary.wide`

## 输入

- 策划方案：`gdd.md`（approved）
- 产品需求：`prd.md`（approved）
- 交互逻辑：`interaction.md`（approved）
- 风格契约：`contracts/style-contract.yaml`
- 屏幕契约：`contracts/screen-contract.yaml`
- 组件契约：`contracts/component-contract.yaml`
- 资源清单：`contracts/asset-manifest.yaml`
- 喵喵林间插画素材：`exports/mock/art/`（复制自 `antigravity_workspace/projects/boardgame-hub/themes/cat_patisserie/assets/habitat_core/bitmaps`：animals / terrain / badges / paws / decor / brand）；其中 `art/animals/*.png` 8 张已加工为 512×512 透明底模切贴纸（角色居中、白色模切边 + 轻投影，取代旧版 155×168 圆角方框水彩图），模板用 `object-fit:contain` 呈现
- 林语秘境插画素材：`exports/mock/art/classic/animals/*.jpg`（图像生成的博物图鉴风动物插画，12 个物种；卡面图版 / 明卡 / 图鉴 / 头像共用）与 `exports/mock/art/classic/terrain/terr_*.jpg`（同风格 6 张地形插画：岩峰 / 河流 / 树干 / 树冠 / 草甸 / 屋舍；棋盘 / 采集篮 / 卡面图案 / 图鉴共用）

## 一次性交付说明

用户 2026-12-25 明确要求「用 game-ui-design-workflow 把自然和弦两套主题的 UI 重新设计，包括几种区域和动物卡片，给出完整游戏 UI 并给我看」，随后追加「先出几张动物卡（含栖息地），版式直接参考 antigravity_workspace 的 UI（动物卡和按钮位置）」。本次按一次性交付执行完整链路（策划 → 契约 → 页面视觉 → 校验），策划三文档与样式契约标记 approved 视为用户委托下的预批准；用户评审 20 张稿后如提修改意见，则按变更控制更新契约并把受影响页面标 stale 重出。

## 复现命令

```bash
# 1. 校验工程（在 D:/minigames 下，需要 PyYAML）
python tools/game-ui-design-workflow/scripts/validate_project.py specs/habitat-ui --strict

# 1.5 重做猫主题动物贴纸（可选；仅 macOS，旧 155×168 方框图 → 512×512 透明贴纸）
swiftc -O exports/match_cutout.swift -o /tmp/match_cutout   # 编译 Vision 抠图工具
MATCH_CUTOUT=/tmp/match_cutout python exports/stickerize_animals.py --in <旧动物图目录> --out exports/mock/art/animals

# 2. 用可交互设计稿重出定稿图与总览（在 specs/habitat-ui 下；需要 Pillow + 本机 Edge/Chrome）
#    若本机 Chrome 无头启动即崩（SIGTRAP），可包一层脚本追加 --no-sandbox，并用 HABITAT_BROWSER 指向它
python exports/build_screens.py                   # 无头渲染 template.html：4 个单画面屏（table/chat/atlas/result）×2 主题 + 6 张动物卡×2 主题 = 20 张 → assets/pages/*.png，并重建总览
python exports/build_screens.py --screen card --theme cat --preview   # 只出 6 张卡的单主题预览到 exports/build/
python exports/build_screens.py --screen card --card card_07 --theme classic --preview  # 只出单张卡单主题预览
python exports/build_screens.py --showcase-only   # 只重建 exports/habitat-ui-showcase.html
python exports/build_screens.py --clean           # 清空 exports/build/ 下的过程文件

# 3. 直接查看
#    - 可交互设计稿：exports/mock/template.html（浏览器打开，顶部可切屏、切主题；卡详情屏另有 6 张示例卡切换）
#    - 总览：exports/habitat-ui-showcase.html（两主题：4 屏 + 6 张动物卡示例）
#    - 定稿图：assets/pages/*.png（750×1624；卡详情为 habitat-card-{01,07,10,16,26,32}-{cat,classic}.png）
```

## 验收清单

- [x] 20 张定稿稿存在（table / chat / atlas / result 各 2 张 + card 6 张示例 × 2 主题）
- [x] 尺寸 750×1624、无透明通道
- [x] 两主题 8 段区域坐标一致
- [x] 主屏 8 段、卡面图案/分值/爪印数取真实 `data.ts`
- [x] 卡详情版式与 antigravity `CardSheet` 一致：底部抽屉 / 居中卡面 / 名称签 / 栖息地面板（左图案右要点）/ 三行数据 / 单枚通栏主按钮
- [x] 6 张卡的 `px`/`anchor`/`habitat`/`points`/`cubes` 与 `data.ts` 逐项一致
- [x] 猫主题动物为 512×512 透明底模切贴纸（白边 + 轻投影、主体居中，无方框底板）
- [x] 主屏明卡「可领 + 分值」置顶一行、插图完整展示动物；待客栏 4 张等宽铺满；采集篮 3 枚地形徽章 34×37 品字摆满
- [x] 局内聊天两主题定稿：底部抽屉压暗主屏、气泡（他人左/自己右/系统居中）、6 枚快捷语单行不溢出、输入框 + 发送钮
- [x] `validate_project.py --strict` 0 error 0 warning
