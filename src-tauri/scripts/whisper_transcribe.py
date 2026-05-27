#!/usr/bin/env python3
"""
whisper_transcribe.py
用法: python whisper_transcribe.py <model_size> <audio_file> [language]
输出: 转写文本到 stdout
"""
import sys
import os

def main():
    if len(sys.argv) < 3:
        print("用法: python whisper_transcribe.py <model_size> <audio_file> [language]", file=sys.stderr)
        sys.exit(1)

    model_size = sys.argv[1]   # e.g. "base", "small", "medium"
    audio_file = sys.argv[2]
    language   = sys.argv[3] if len(sys.argv) > 3 else None

    if not os.path.exists(audio_file):
        print(f"错误：音频文件不存在: {audio_file}", file=sys.stderr)
        sys.exit(1)

    try:
        from faster_whisper import WhisperModel
    except ImportError:
        print("错误：未安装 faster-whisper，请运行: pip install faster-whisper", file=sys.stderr)
        sys.exit(2)

    try:
        # 使用 CPU 推理，int8 量化（节省内存）
        model = WhisperModel(model_size, device="cpu", compute_type="int8")

        kwargs = {}
        if language:
            # 处理 zh-cn -> zh 等格式
            lang = language.lower().split("-")[0]
            if lang in ("zh", "en", "ja", "ko", "fr", "de", "es", "ru"):
                kwargs["language"] = lang

        segments, info = model.transcribe(audio_file, beam_size=5, **kwargs)
        text = "".join(segment.text for segment in segments).strip()
        print(text)

    except Exception as e:
        print(f"转写错误: {e}", file=sys.stderr)
        sys.exit(3)

if __name__ == "__main__":
    main()
