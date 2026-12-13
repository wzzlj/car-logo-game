#!/usr/bin/env python3
"""
生成《小小车标大冒险》离线语音包（assets/audio/*.m4a）与映射清单（src/data/audioManifest.js）。
使用 macOS 内置婷婷中文音色离线合成；未来如需替换为真人配音，只需覆盖同名 .m4a 文件。
"""
import json
import os
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRANDS_JS = os.path.join(ROOT, 'src', 'data', 'brands.js')
OUT_DIR = os.path.join(ROOT, 'assets', 'audio')
MANIFEST_JS = os.path.join(ROOT, 'src', 'data', 'audioManifest.js')
SCRIPT_MD = os.path.join(OUT_DIR, 'VOICE_SCRIPT.md')

os.makedirs(OUT_DIR, exist_ok=True)

with open(BRANDS_JS, 'r', encoding='utf-8') as f:
    brands_text = f.read()

brand_pattern = re.compile(
    r"\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)'[\s\S]*?fact:\s*'([^']+)'",
    re.MULTILINE
)
brands = brand_pattern.findall(brands_text)
assert len(brands) == 88, f"Expected 88 brands, got {len(brands)}"

clips = []  # (key, text)

# 1. 88 品牌核心语音
for bid, name, fact in brands:
    clips.append((f"brand_{bid}", name))
    clips.append((f"fact_{bid}", f"这是{name}！{fact}"))
    clips.append((f"find_{bid}", f"请找出，{name}的车标在哪里？"))
    clips.append((f"match_{bid}", f"请帮{name}车标找到它自己的真车吧！"))
    clips.append((f"hint_{bid}", f"提示：这辆车是{name}哦！"))
    clips.append((f"is_{bid}", f"这就是{name}！"))

# 2. 固定赞美、鼓励、玩法引导与系统提示
fixed = {
    "praise_0": "太棒啦！你真聪明！",
    "praise_1": "答对啦！给你一颗大星星！",
    "praise_2": "哇塞，小车神就是你！",
    "praise_3": "好厉害呀，一眼就认出来啦！",
    "praise_4": "真棒！继续加油哦！",
    "enc_0": "没关系，再仔细看看哦！",
    "enc_1": "差点就对啦，再试一次吧！",
    "enc_2": "加油加油，你可以的！",
    "reveal_ans": "嘟嘟告诉你，正确答案在这里哦！",
    "key_full": "能量满格，获得一把金钥匙！",
    "car_zoom_q": "看看这辆真车，点一下车标的位置就能直接放大看清哦！",
    "hood_tip": "记住哦，平时在车头上一般只有图形，没有英文字母！",
    "mem_start": "翻牌记忆大挑战！找出两个一模一样的车标吧！",
    "mem_tap": "点一点卡片，把两个一模一样的车标配成一对吧！",
    "mem_next": "太棒啦，进入下一轮翻牌挑战！",
    "puz_pick": "先点下面的一块小碎片哦！",
    "puz_wrong": "这块不在这里哦，看看浅色影子再放！",
    "no_mistake": "太棒啦，现在没有错题哦，去玩新挑战吧！",
    "meal_start": "吃饭时间到啦！先乖乖吃几口饭，倒计时结束我们继续玩小汽车！",
    "meal_done": "休息结束啦！点绿色按钮继续玩吧！",
    "eye_daily": "今天玩游戏的时间到啦，让小眼睛好好休息一下，明天再来哦！",
    "eye_rest": "已经玩了一会儿啦，看看远处的大树和蓝天，让小眼睛休息一下吧！",
    "dudu_hi": "嘟嘟来啦！今天认识新车标吧！",
    "guide_1": "第一步，点车头上的车标可以放大看清哦！",
    "guide_2": "第二步，选出正确的车标就能点亮能量灯！",
    "guide_3": "第三步，亮满十格就会变成一把金钥匙去车库领新车！",
}
for k, t in fixed.items():
    clips.append((k, t))

# 3. 车库 9 种喷漆颜色
colors = [
    ("c_orange", "赛车橙"), ("c_red", "法拉利红"), ("c_yellow", "赛道黄"),
    ("c_mint", "薄荷绿"), ("c_blue", "海湾蓝"), ("c_purple", "电光紫"),
    ("c_pink", "甜心粉"), ("c_white", "珍珠白"), ("c_black", "枪灰黑")
]
for k, cname in colors:
    clips.append((k, f"哇！你的小汽车喷成了{cname}！"))


def synth_one(item):
    key, text = item
    m4a = os.path.join(OUT_DIR, f"{key}.m4a")
    aiff = os.path.join(OUT_DIR, f"{key}.aiff")
    if not os.path.exists(m4a):
        subprocess.run(["say", "-v", "Tingting", "-r", "168", "-o", aiff, text], check=True)
        subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "32000", aiff, m4a], check=True)
        if os.path.exists(aiff):
            os.remove(aiff)
    return key, text


with ThreadPoolExecutor(max_workers=6) as ex:
    results = list(ex.map(synth_one, clips))

text_to_file = {text: f"./assets/audio/{key}.m4a" for key, text in results}

with open(MANIFEST_JS, 'w', encoding='utf-8') as f:
    f.write("// 自动生成的离线语音文本 -> m4a 映射表（可无缝替换为真人录音）\n")
    f.write("export const AUDIO_TEXT_MAP = ")
    json.dump(text_to_file, f, ensure_ascii=False, indent=2)
    f.write(";\n")

with open(SCRIPT_MD, 'w', encoding='utf-8') as f:
    f.write("# 真人配音台词本（按文件名一一对应替换 assets/audio/*.m4a 即可）\n\n")
    for key, text in results:
        f.write(f"- `{key}.m4a`: {text}\n")

total_bytes = sum(os.path.getsize(os.path.join(OUT_DIR, f"{k}.m4a")) for k, _ in results)
print(f"Generated {len(results)} clips, total size: {total_bytes / 1024 / 1024:.2f} MB")
