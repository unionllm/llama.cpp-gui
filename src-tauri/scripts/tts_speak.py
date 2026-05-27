#!/usr/bin/env python3
"""
tts_speak.py
用法: python tts_speak.py <voice_name> <text> <output_file> [speed_rate]
  voice_name  : edge-tts 声音名称，如 zh-CN-XiaoxiaoNeural
  text        : 要朗读的文本
  output_file : 输出音频文件路径（.mp3 或 .wav）
  speed_rate  : 语速倍率，默认 1.0（范围 0.5~2.0，转换为 ±% 格式）
输出: 成功则退出码 0，失败则退出码非0
"""
import sys
import asyncio
import os


def speed_to_rate(speed: float) -> str:
    """
    将倍率转换为 edge-tts 的 rate 字符串
    1.0 -> "+0%"
    1.5 -> "+50%"
    0.75 -> "-25%"
    """
    percent = int((speed - 1.0) * 100)
    if percent >= 0:
        return f"+{percent}%"
    else:
        return f"{percent}%"


async def main():
    if len(sys.argv) < 4:
        print("用法: python tts_speak.py <voice_name> <text> <output_file> [speed_rate]", file=sys.stderr)
        sys.exit(1)

    voice       = sys.argv[1]
    text        = sys.argv[2]
    output_file = sys.argv[3]
    speed       = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0

    # 限制速率范围
    speed = max(0.5, min(2.0, speed))

    try:
        import edge_tts
    except ImportError:
        print("错误：未安装 edge-tts，请运行: pip install edge-tts", file=sys.stderr)
        sys.exit(2)

    try:
        rate = speed_to_rate(speed)
        communicate = edge_tts.Communicate(text, voice, rate=rate)
        await communicate.save(output_file)

        if not os.path.exists(output_file) or os.path.getsize(output_file) == 0:
            print("错误：TTS 生成文件为空", file=sys.stderr)
            sys.exit(3)

    except Exception as e:
        print(f"TTS 错误: {e}", file=sys.stderr)
        sys.exit(4)


if __name__ == "__main__":
    asyncio.run(main())
