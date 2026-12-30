#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Zero-dependency media scanner for Kids Song Hub (儿歌听读台).

Scans a local / NAS-mounted / OpenList-mounted directory containing both English
and Chinese kids songs (audio, video, lyrics PDF/LRC/TXT).
- Matches English numbered tracks: 01..99 -> id 1..99
- Matches Chinese tracks: C01..C60 / CN01..CN60 / ZH01..ZH60 / 101..160 -> id 101..160
- Matches 01..60 inside a folder named 中文 / 国语 / chinese / cn / zh -> id 101..160
- Auto-indexes unnumbered / extra audio & video files as custom tracks (id 1001+)
  with auto-detected language ("zh" if CJK characters present, else "en").
- Safely URL-encodes paths (handling Chinese characters, spaces, '&', and '？').
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from urllib.parse import quote

AUDIO_EXTS = {".mp3", ".m4a", ".wav", ".ogg", ".aac", ".flac"}
VIDEO_EXTS = {".mp4", ".webm", ".mov", ".m4v"}
LYRICS_EXTS = {".pdf", ".lrc", ".txt"}

CN_PREFIX_RE = re.compile(r"^(?:c|cn|zh)[\s_-]*0*(\d{1,3})(?:[\s._\-—–]|$)", re.IGNORECASE)
LEADING_NUM_RE = re.compile(r"^(?:track[\s_-]*)?(\d{1,3})(?:[\s._\-—–]|$)", re.IGNORECASE)
BRACKET_CN_RE = re.compile(r"[\[(【](?:c|cn|zh)0*(\d{1,3})[\])】]", re.IGNORECASE)
BRACKET_NUM_RE = re.compile(r"[\[(【](\d{1,3})[\])】]")
CJK_RE = re.compile(r"[\u4e00-\u9fff]")


def encode_relative_path(rel_posix_path: str) -> str:
    """Safely encode each path segment while preserving forward slashes."""
    parts = [seg for seg in rel_posix_path.replace("\\", "/").split("/") if seg and seg != "."]
    return "/".join(quote(seg, safe="") for seg in parts)


def normalize_stem(stem: str) -> str:
    return re.sub(r"[\s\-_'\"’‘“”()（）\[\]【】!?！？,.，。&]", "", stem.lower())


def path_indicates_chinese(rel_path: str) -> bool:
    lower = rel_path.lower()
    return (
        "中文" in lower
        or "国语" in lower
        or "汉语" in lower
        or "chinese" in lower
        or bool(re.search(r"(?:^|/)(cn|zh)(?:/|$)", lower))
    )


def detect_lang(text: str, rel_path: str) -> str:
    if path_indicates_chinese(rel_path) or CJK_RE.search(text):
        return "zh"
    return "en"


def detect_track_id(file_name: str, rel_path: str) -> Optional[Tuple[int, str, str]]:
    stem = Path(file_name).stem.strip()
    is_zh_folder = path_indicates_chinese(rel_path)

    m_cn = CN_PREFIX_RE.match(stem)
    if m_cn:
        n = int(m_cn.group(1))
        if 1 <= n <= 99:
            return 100 + n, f"C{n:02d}", "zh"

    m_lead = LEADING_NUM_RE.match(stem)
    if m_lead:
        num = int(m_lead.group(1))
        if 101 <= num <= 199:
            return num, f"C{num - 100:02d}", "zh"
        if is_zh_folder and 1 <= num <= 99:
            return 100 + num, f"C{num:02d}", "zh"
        if 1 <= num <= 99:
            return num, f"{num:02d}", "en"

    m_bcn = BRACKET_CN_RE.search(rel_path)
    if m_bcn:
        n = int(m_bcn.group(1))
        if 1 <= n <= 99:
            return 100 + n, f"C{n:02d}", "zh"

    m_b = BRACKET_NUM_RE.search(rel_path)
    if m_b:
        num = int(m_b.group(1))
        if is_zh_folder and 1 <= num <= 99:
            return 100 + num, f"C{num:02d}", "zh"
        if 1 <= num <= 99:
            return num, f"{num:02d}", "en"

    return None


def classify_lyrics_slot(rel_path: str) -> Optional[str]:
    lower = rel_path.lower()
    if any(k in lower for k in ("纯英", "全英", "纯汉字", "english", "en-only", "_en", "-en")):
        return "lyricsEnglish"
    if any(k in lower for k in ("中英", "双语", "拼音", "bilingual", "_cn", "-cn", "_zh", "-zh")):
        return "lyricsBilingual"
    return None


def scan_folder(root: Path) -> Tuple[Dict[int, Dict[str, object]], Dict[str, object], List[str]]:
    tracks: Dict[int, Dict[str, object]] = {}
    custom_by_stem: Dict[str, int] = {}
    unmatched_lyrics: List[str] = []

    next_custom_id = 1001
    custom_count = 0
    audio_count = 0
    audio_bytes = 0
    video_count = 0
    video_bytes = 0
    lyrics_count = 0
    lyrics_bytes = 0

    all_files = sorted(
        (p for p in root.rglob("*") if p.is_file()),
        key=lambda p: p.relative_to(root).as_posix(),
    )

    for path in all_files:
        ext = path.suffix.lower()
        if ext not in AUDIO_EXTS and ext not in VIDEO_EXTS and ext not in LYRICS_EXTS:
            continue

        rel_posix = path.relative_to(root).as_posix()
        size = path.stat().st_size

        if ext in AUDIO_EXTS:
            audio_count += 1
            audio_bytes += size
        elif ext in VIDEO_EXTS:
            video_count += 1
            video_bytes += size
        else:
            lyrics_count += 1
            lyrics_bytes += size

        detected = detect_track_id(path.name, rel_posix)
        stem = path.stem.strip()

        if detected is not None:
            track_id, code, lang = detected
            entry = tracks.setdefault(
                track_id,
                {
                    "id": track_id,
                    "code": code,
                    "lang": lang,
                    "titleZh": stem if lang == "zh" else "",
                    "titleEn": stem if lang == "en" else "",
                },
            )
            if lang == "zh" and not entry.get("titleZh"):
                entry["titleZh"] = stem
            if lang == "en" and not entry.get("titleEn"):
                entry["titleEn"] = stem
        elif ext in AUDIO_EXTS or ext in VIDEO_EXTS:
            norm = normalize_stem(stem)
            if norm and norm in custom_by_stem:
                track_id = custom_by_stem[norm]
                entry = tracks[track_id]
            else:
                custom_count += 1
                track_id = next_custom_id
                next_custom_id += 1
                lang = detect_lang(stem, rel_posix)
                entry = {
                    "id": track_id,
                    "code": f"X{custom_count:02d}",
                    "lang": lang,
                    "titleZh": stem,
                    "titleEn": "Custom Chinese Track" if lang == "zh" else stem,
                }
                tracks[track_id] = entry
                if norm:
                    custom_by_stem[norm] = track_id
        else:
            unmatched_lyrics.append(rel_posix)
            continue

        encoded_rel = encode_relative_path(rel_posix)

        if ext in AUDIO_EXTS and "audio" not in entry:
            entry["audio"] = encoded_rel
        elif ext in VIDEO_EXTS and "video" not in entry:
            entry["video"] = encoded_rel
        elif ext in LYRICS_EXTS:
            slot = classify_lyrics_slot(rel_posix)
            if slot == "lyricsEnglish" and "lyricsEnglish" not in entry:
                entry["lyricsEnglish"] = encoded_rel
            elif slot == "lyricsBilingual" and "lyricsBilingual" not in entry:
                entry["lyricsBilingual"] = encoded_rel
            elif "lyricsBilingual" not in entry:
                entry["lyricsBilingual"] = encoded_rel
            elif "lyricsEnglish" not in entry:
                entry["lyricsEnglish"] = encoded_rel

    four_complete = sum(
        1
        for t in tracks.values()
        if all(k in t for k in ("audio", "video", "lyricsBilingual", "lyricsEnglish"))
    )
    en_matched = sum(1 for tid in tracks if 1 <= tid <= 99)
    zh_matched = sum(1 for tid in tracks if 101 <= tid <= 199)

    def to_mb(b: int) -> float:
        return round(b / (1024 * 1024), 1)

    audit = {
        "totalFiles": audio_count + video_count + lyrics_count,
        "audioCount": audio_count,
        "audioSizeMB": to_mb(audio_bytes),
        "videoCount": video_count,
        "videoSizeMB": to_mb(video_bytes),
        "lyricsCount": lyrics_count,
        "lyricsSizeMB": to_mb(lyrics_bytes),
        "matchedTracks": len(tracks),
        "enMatched": en_matched,
        "zhMatched": zh_matched,
        "customTracks": custom_count,
        "fourTypeComplete": four_complete,
        "unmatchedLyricsCount": len(unmatched_lyrics),
    }
    return tracks, audit, unmatched_lyrics


def write_m3u(output_path: Path, tracks: List[Dict[str, object]], base_url: str) -> None:
    lines = ["#EXTM3U"]
    clean_base = base_url.rstrip("/")
    for t in tracks:
        audio = t.get("audio")
        if not isinstance(audio, str) or not audio:
            continue
        code = t.get("code", "")
        title = t.get("titleZh") or t.get("titleEn") or code
        lines.append(f"#EXTINF:-1,{code} {title}")
        lines.append(f"{clean_base}/{audio}" if clean_base else audio)
    output_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="Scan Chinese & English kids song media folder and emit catalog.json")
    parser.add_argument("folder", help="Path to local or mounted NAS/OpenList media folder")
    parser.add_argument("--base-url", default="", help="Optional HTTPS base URL prefix for remote playback")
    parser.add_argument("--output", default="catalog.json", help="Output manifest JSON path (default: catalog.json)")
    parser.add_argument("--m3u", default="", help="Optional output .m3u playlist path")
    args = parser.parse_args()

    root = Path(args.folder).expanduser().resolve()
    if not root.exists() or not root.is_dir():
        print(f"Error: folder not found: {root}", file=sys.stderr)
        return 1

    tracks_map, audit, unmatched = scan_folder(root)
    sorted_tracks = [tracks_map[k] for k in sorted(tracks_map.keys())]

    manifest = {
        "version": 1,
        "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "baseUrl": args.base_url.strip().rstrip("/"),
        "totalTracks": len(sorted_tracks),
        "audit": audit,
        "tracks": sorted_tracks,
    }

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    if args.m3u:
        m3u_path = Path(args.m3u)
        m3u_path.parent.mkdir(parents=True, exist_ok=True)
        write_m3u(m3u_path, sorted_tracks, args.base_url.strip())

    print("=== 儿歌听读台 资源盘点报告（中英双语） ===")
    print(f"扫描目录: {root}")
    print(f"音频: {audit['audioCount']} 个 ({audit['audioSizeMB']} MB)")
    print(f"视频: {audit['videoCount']} 个 ({audit['videoSizeMB']} MB)")
    print(f"歌词: {audit['lyricsCount']} 个 ({audit['lyricsSizeMB']} MB)")
    print(
        f"已索引曲目: {audit['matchedTracks']} 首"
        f"（英文内置: {audit['enMatched']} / 中文内置: {audit['zhMatched']} / 自建新增: {audit['customTracks']}，"
        f"四类齐全: {audit['fourTypeComplete']}）"
    )
    print(f"清单已写入: {out_path.resolve()}")
    if args.m3u:
        print(f"播放列表已写入: {Path(args.m3u).resolve()}")
    if unmatched:
        print(f"未匹配歌词文件 ({len(unmatched)}):")
        for name in unmatched[:10]:
            print(f"  - {name}")
        if len(unmatched) > 10:
            print(f"  ... 以及另外 {len(unmatched) - 10} 个文件")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
