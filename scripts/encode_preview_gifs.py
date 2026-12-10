"""Generate animated GIF previews from the playing assets (dsh-pet/assets/webm -> dsh-pet/assets/preview).

素材处理链的附属步骤：把插件实际播放的透明 WebM（dsh-pet/assets/webm/）转成 GIF 预览
（dsh-pet/assets/preview/），供 GitHub README 等 Markdown 页面展示。

为什么需要这一步：
- GitHub 的 Markdown 渲染器只为「网页端上传的附件」生成内联视频播放器；
  仓库内通过 <video> 引用的 webm 不会播放（raw 返回 audio/webm MIME）。
- 仓库内图片（含 GIF）用 Markdown 图片语法可以正常内联显示。
- 故 README 预览区用 GIF 演示，完整透明视频仍以 webm 形式保留在 assets/webm/。

透明处理：GIF 支持 1bit 透明。源 webm 是透明背景，直接转 GIF 会把透明区域
转成黑色；本脚本用 palettegen/paletteuse 保留 alpha，透明部分在页面上显示为底色。

输出命名：按仓库约定输出拼音文件名（README 效果预览的
<img src="dsh-pet/assets/preview/<拼音>.gif"> 与 PINYIN 表一一对应）；
表中没有的动画名回退用动画名本身。

用法：
  python scripts/encode_preview_gifs.py          # 全部（按名称排序）
  python scripts/encode_preview_gifs.py work-happy-dance  # 指定一个/多个
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "dsh-pet" / "assets" / "webm"
OUT = ROOT / "dsh-pet" / "assets" / "preview"
# 统一使用工作区自带的 ffmpeg（素材处理链零第三方依赖）
FFMPEG = str(ROOT / ".tools" / "ffmpeg-9.0.1-essentials_build" / "bin" / "ffmpeg.exe")

# GIF 参数（GIF 体积大，预览用低帧率 + 中等尺寸即可）
WIDTH = 220    # 预览宽度（保持宽高比）
FPS = 12       # 预览帧率（webm 24fps → 12fps，体积减半且足够流畅）

# 动画名 → 拼音输出文件名（与 README 效果预览的 img src 一致）
PINYIN = {
    "idle-breathing": "daiji-huxi-xiuxian",
    "look-around": "dongzhangxiwang",
    "crab-walk": "pangxie-zoulu",
    "floating-steps": "yuandi-piaofu-tabu",
    "turn-and-dash": "yuandi-zuozhuan-benpao",
    "humming-along": "youxian-hengga",
    "big-stretch": "chaoda-shenlanyao",
    "drumming-on-the-desk": "yuandi-qiaoji-zhuomian-hudong",
    "squat-squish": "yuandi-zhongli-xiadun-yasuo",
    "endless-yawns": "haqian-liantian",
    "little-nap": "yuandi-xiaoqi-chenmian",
    "maid-curtsy": "nvpu-quxi-liyi",
    "startled": "beixiayitiao-zhamao",
    "little-twirl": "xiaofudu-yuandi-360du-xuanzhuan-zhanshi",
    "caught-snacking": "touchi-lingshi-bei-zhuazhu",
    "whale-tail-slap": "yong-jingyu-weiba-paidadi",
    "jolted-awake": "da-keshui-bei-jingxing",
    "mirror-check": "zhao-jingzi",
    "outfit-color-swap": "zhengti-huanzhuang-shise",
    "quick-notes": "qingkuai-jilu",
    "writing-code": "xie-daima",
    "fanning-herself": "yaoshan-naliang",
    "morning-toothbrushing": "chenjian-shuaya",
    "solving-rubiks-cube": "yuandi-zhuanxin-wan-mofang",
    "toy-car-play": "yuandi-dunxia-wan-wanju-qiche",
    "whale-bubbles": "jingyu-tu-paopao-texiao",
    "jump-and-grab": "yuandi-tiaoyue-zhuasui-touding-wupin",
    "rage-gaming": "wan-youxi-qijibaituai",
    "water-gun": "wan-shuiqiang",
    "violin-solo": "xiaotiqin-yanzou",
    "blue-whale-appears": "lanjing-xianshi",
    "elegant-maid-dance": "youya-nvpuwu",
    "bouncy-sway-dance": "qingkuai-yaobaiwu",
    "cute-otaku-dance": "keai-zhaiwu",
    "blowing-balloon": "chui-qiqiu",
    "animal-friends": "dongwu-huanrao",
    "flying-kite": "fang-fengzheng",
    "opening-present": "chai-liwu",
    "dove-trick": "bian-gezi",
    "card-magic": "puke-moshu",
    "spinning-top": "chou-tuoluo",
    "playing-flute": "chui-dizi",
    "butterflies-and-blossoms": "hudie-mifeng-huanrao-touding-kaihua",
    "petting-cat": "lu-mao",
    "flowers-from-thin-air": "pingkong-shenghua",
    "rocking-horse": "qi-muma",
    "juggling-three-balls": "sanqiu-paojie",
    "shuttlecock-kicks": "ti-jianzi",
    "playing-gomoku": "xiawuziqi",
    "on-the-swing": "dangqiuqian",
    "free-rice": "chi-baifan",
    "snack-munching": "dakou-chi-lingshi",
    "eating-tokens": "chi-token",
    "breakfast": "chi-zaocan",
    "lunch": "chi-wucan",
    "dinner": "chi-wancan",
    "melting-ice-cream": "chi-bingqilin-ronghua",
    "hairy-crab-feast": "chi-dazhaxie",
    "candied-hawthorns": "chi-tanghulu",
    "longevity-noodles": "chi-changshoumian",
    "watermelon": "chi-xigua",
    "hot-pot": "shuan-huoguo",
    "buried-in-leaves": "beiluoye-yanmo",
    "mooncakes-under-the-moon": "zhongqiu-shangyue-chi-yuebing",
    "building-snowman": "duixueren",
    "fireworks": "fang-yanhua",
    "zongzi": "chi-zongzi",
    "new-year-rice-cake": "chi-niangao",
    "green-rice-balls": "chi-qingtuan",
    "laba-porridge": "chi-labazhou",
    "double-ninth-cake": "chi-chongyanggao",
    "red-envelope": "shou-hongbao",
    "writing-fu": "xie-fuzi",
    "qixi-needle-threading": "chuanzhenqiqiao",
    "lion-dance": "wu-shitou",
    "trick-or-treat": "taotang-nanguadeng",
    "dogwood-and-chrysanthemums": "cha-zhuyu-shangju",
    "river-lanterns": "fanghedeng",
    "cute-little-ghost": "menghua-xiaoyouling",
    "decorating-the-tree": "zhuangdian-shengdanshu",
    "sky-lanterns": "fang-kongmingdeng",
    "tangyuan": "chitangyuan",
    "dumplings": "chijiaozi",
    "yeah-what-to-eat": "shia-chishenme",
    "deep-thinking-whisper": "shendu-sikao-suisuinian",
    "click-happy-hop": "dianji-huiying-kaixin-yuedong",
    "click-shy-surprise": "dianji-huiying-haixiu-jingya",
    "click-tsundere-pout": "dianji-huiying-aojiao-shengqi-ceshen-zhanshi",
    "click-ticklish-giggle": "dianji-huiying-naoyang-gegexiao",
    "click-cheerful-wave": "dianji-huiying-yuanqi-huishou",
    "dangling-while-dragged": "beishubiao-tuozhuai-xuankong-fankui",
    "balance-overflowing-purse": "qian-dai-man-yi",
    "balance-jingling-purse": "jin-dai-ding-dang",
    "balance-purse-as-usual": "qian-dai-ru-chang",
    "balance-frowning-at-coins": "shu-jin-zhou-mei",
    "balance-empty-purse": "dai-kong-ru-xi",
    "balance-not-a-penny-left": "fen-wen-bu-sheng",
    "whisper-wiping-the-desk": "suisuinian-cazhuo-suisuinian",
    "whisper-spacing-out": "suisuinian-fadai-suisuinian",
    "whisper-to-the-screen": "suisuinian-duiping-suisuinian",
    "work-thinking-bubbles": "gongzuozhuangtai-sikao-maopao",
    "work-busy-tapping": "gongzuozhuangtai-manglu-dianan",
    "work-sorting-and-filing": "gongzuozhuangtai-qingdian-guidang",
    "work-pacing-and-peeking": "gongzuozhuangtai-yuandi-duobu-zhangwang",
    "work-happy-dance": "gongzuozhuangtai-queyue-qingzhu",
    "work-sighing-and-sweating": "gongzuozhuangtai-chuitou-tanqi-maohan",
    "sleep-start": "shuijiao-kaishi",
    "sleep-loop": "shuijiao-xunhuan",
    "sleep-wake-up": "shuijiao-qilai",
    "bump-dizzy-facepalm": "pengzhuang-huiying-xuanyun-fue",
}


def convert_gif(name: str) -> Path:
    src = SRC / f"{name}.webm"
    if not src.exists():
        raise FileNotFoundError(f"{src} 不存在")
    out_name = PINYIN.get(name, name)
    dst = OUT / f"{out_name}.gif"
    # 调色板两遍法：先生成全局调色板，再按调色板转 GIF，保留 alpha
    cmd = [
        FFMPEG,
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-c:v",
        "libvpx-vp9",  # 与 encode_thumbs.py 一致：libvpx 解码保留 VP9 alpha
        "-i",
        str(src),
        "-vf",
        (
            f"fps={FPS},scale={WIDTH}:-1:flags=lanczos,"
            "split[s0][s1];"
            "[s0]palettegen=stats_mode=diff[p];"
            "[s1][p]paletteuse=dither=bayer:diff_mode=rectangle"
        ),
        "-loop",
        "0",
        str(dst),
    ]
    result = subprocess.run(cmd, check=False, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip())
    return dst


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[1:] or sorted(p.stem for p in SRC.glob("*.webm"))
    total = 0
    for i, name in enumerate(names, start=1):
        try:
            dst = convert_gif(name)
            size = dst.stat().st_size
            total += size
            print(f"[{i}/{len(names)}] {PINYIN.get(name, name)}.gif  {size / 1e6:.1f}MB", flush=True)
        except Exception as exc:  # noqa: BLE001
            print(f"[{i}/{len(names)}] {name}  FAIL: {exc}", flush=True)
            return 1
    print(f"\n=== summary ===")
    print(f"gifs: {len(names)}")
    print(f"preview total: {total / 1e6:.1f}MB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

