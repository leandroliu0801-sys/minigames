#!/usr/bin/env python3
"""
BoardGame Hub 小游戏版 · 自定义字体子集化（S1 引入；S2 返工补齐大厅字形；S3 起纳入 src/platform 组件库文案）

背景：站酷快乐体（SIL OFL，specs/minigame/assets/fonts/ZCOOLKuaiLe-Regular.ttf 全量约数 MB）
不能整份塞进 4MB 主包，按「主包源码里会用到的字」子集化后放进 src/fonts/，运行时 wx.loadFont 加载。

产物：
- src/fonts/zcool_kuaile.ttf     站酷快乐体子集（ASCII 可见字符 + 主包字符串字面量里的中文/全角符号）
- src/fonts/baloo2_extra_bold.ttf  Baloo 2 ExtraBold（wght=800）子集，仅品牌胶囊用字；
                                   文件已存在时保持不变（除非加 --force-baloo）

用法（在 boardgame-hub 根目录）：python3 apps/minigame/tools/prepare_fonts.py
依赖：fonttools（离线用，pip install fonttools）
"""
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = Path(__file__).resolve().parent
APP_ROOT = HERE.parent
REPO_ROOT = APP_ROOT.parent.parent
SPEC_FONTS = REPO_ROOT / 'specs/minigame/assets/fonts'
OUT_DIR = APP_ROOT / 'src/fonts'

# 主包里所有会出现「站酷快乐体」渲染文本的来源文件
SOURCES = [
    APP_ROOT / 'src/main.ts',
    APP_ROOT / 'src/theme/index.ts',
    APP_ROOT / 'src/generated/theme-meta.ts',
    APP_ROOT / 'tools/build.mjs',
] + sorted((APP_ROOT / 'src/platform').glob('*.ts')) + sorted((APP_ROOT / 'src/user').glob('*.ts'))
# S6：对局分包（渲染在主包字体下的主题词表/播报模板/弹层文案）也由站酷快乐体渲染，
# 把两套主题的包文案 JSON 全部纳入子集，避免缺字回退成系统字体
SOURCES += sorted((REPO_ROOT / 'themes').glob('*/packs/*.json'))
SOURCES += sorted((APP_ROOT / 'src/generated').glob('gems-theme-data.ts'))

# 额外保底字符（头像首字、占位、标点、版本号等动态拼接文本）
EXTRA_TEXT = '玩我你他她0123456789 v.·…～!?？，。：:+-'

STR_LITERAL = re.compile(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`")


def collect_chars() -> str:
    chars = {chr(c) for c in range(0x20, 0x7F)}  # ASCII 可见字符
    chars.update(EXTRA_TEXT)
    for src in SOURCES:
        text = src.read_text(encoding='utf-8')
        for m in STR_LITERAL.finditer(text):
            literal = next(g for g in m.groups() if g is not None)
            for ch in literal:
                if ord(ch) > 0x7F:
                    chars.add(ch)
    # 去掉控制字符与代理区
    return ''.join(sorted(c for c in chars if c.isprintable()))


def subset_font(src: Path, out: Path, text: str, label: str) -> None:
    font = TTFont(str(src))
    opts = subset.Options()
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    opts.recalc_bounds = True
    opts.drop_tables += ['DSIG']
    sub = subset.Subsetter(options=opts)
    sub.populate(text=text)
    sub.subset(font)
    out.parent.mkdir(parents=True, exist_ok=True)
    font.save(str(out))
    cmap = TTFont(str(out)).getBestCmap()
    print(f'[fonts] {label}: {len(cmap)} glyphs -> {out.relative_to(REPO_ROOT)} '
          f'({out.stat().st_size / 1024:.1f} KB)')


def main() -> None:
    text = collect_chars()
    cjk = [c for c in text if ord(c) > 0x7F]
    print(f'[fonts] 字符集：ASCII {len(text) - len(cjk)} + 非 ASCII {len(cjk)}')
    subset_font(SPEC_FONTS / 'ZCOOLKuaiLe-Regular.ttf', OUT_DIR / 'zcool_kuaile.ttf', text, 'zcool_kuaile')

    baloo_out = OUT_DIR / 'baloo2_extra_bold.ttf'
    if '--force-baloo' in sys.argv or not baloo_out.exists():
        brand = 'BoardGame Hub'
        extra = 'Animal Board Games'
        keep = ''.join(sorted(set(chr(c) for c in range(0x20, 0x7F)) | set(brand) | set(extra)))
        font = TTFont(str(SPEC_FONTS / 'Baloo2.ttf'))
        if 'fvar' in font:
            font = instancer.instantiateVariableFont(font, {'wght': 800})
        tmp = OUT_DIR / '_baloo_tmp.ttf'
        font.save(str(tmp))
        subset_font(tmp, baloo_out, keep, 'baloo2_extra_bold')
        tmp.unlink()


if __name__ == '__main__':
    main()
