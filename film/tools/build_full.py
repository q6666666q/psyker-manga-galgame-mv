"""Render and mux the full film after the visual review."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess

PROJECT = Path(__file__).resolve().parents[2]
RENDER = PROJECT / "render"
MASTER = RENDER / "full_v7_1080p.mp4"
SHARE = RENDER / "full_v7_720p.mp4"
PICTURE = RENDER / "full_v7_picture.mp4"
MIX = PROJECT / "audio/full_mix.wav"
GRID = json.loads((PROJECT / "film/full/beats_full.json").read_text(encoding="utf-8"))
NO_WINDOW = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
NODE = ["node", "--require", "./film/tools/windows-hide.cjs", "--import", "./film/tools/serve_full.mjs"]


def binary(name):
    installed = shutil.which(name)
    if installed:
        return Path(installed)
    raise FileNotFoundError(f"{name} is required on PATH")


def run(command, *, env=None, capture=True):
    result = subprocess.run(
        [str(part) for part in command], cwd=PROJECT, env=env, stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE if capture else None, stderr=subprocess.PIPE if capture else None,
        encoding="utf-8", errors="replace", creationflags=NO_WINDOW,
    )
    if result.returncode:
        raise RuntimeError(f"{command[0]} exited {result.returncode}\n{result.stderr or ''}")
    return result.stdout or ""


def probe(file):
    with file.open("rb") as source:
        if not source.read(16):
            raise ValueError(f"Empty media: {file}")
    data = run([binary("ffprobe"), "-v", "error", "-show_streams", "-show_format", "-of", "json", file])
    return json.loads(data)


def check_mix(file):
    streams = [s for s in probe(file)["streams"] if s["codec_type"] == "audio"]
    if len(streams) != 1:
        raise ValueError(f"Expected one master audio stream in {file}")
    (stream,) = streams
    spec = (stream["codec_name"], stream["sample_rate"], stream["channels"],
            stream["time_base"], stream["duration_ts"])
    exact = ("pcm_s24le", str(GRID["sample_rate"]), 2, "1/48000", GRID["samples"])
    if spec != exact:
        raise ValueError(f"Master WAV format or sample count mismatch: {spec} vs {exact}")


def check_video(file, size, with_audio):
    streams = probe(file)["streams"]
    video = next(s for s in streams if s["codec_type"] == "video")
    fps = str(GRID["fps"]) + "/1"
    expected = (*size, GRID["frames"], fps, "h264")
    actual = (video["width"], video["height"], int(video["nb_frames"]), video["avg_frame_rate"],
              video["codec_name"])
    if actual != expected or video["pix_fmt"] not in {"yuv420p", "yuvj420p"} or abs(float(video["duration"]) - GRID["duration"]) > 1e-5:
        raise ValueError(f"Video stream mismatch in {file}: {actual} ({video['pix_fmt']}) vs {expected}")
    audio = [s for s in streams if s["codec_type"] == "audio"]
    if with_audio:
        (stream,) = audio
        if (stream["codec_name"], stream["sample_rate"], stream["channels"]) != ("aac", "48000", 2):
            raise ValueError(f"Invalid AAC track in {file}")
        if abs(float(stream["duration"]) - GRID["duration"]) > .022:
            raise ValueError(f"Muxed audio has drifted from picture duration in {file}")
    elif audio:
        raise ValueError(f"Picture intermediate has an unexpected audio track: {file}")
    return video


def build(workers, audio):
    check_mix(audio)
    ffmpeg = binary("ffmpeg")
    env = os.environ.copy()
    env["PATH"] = str(ffmpeg.parent) + os.pathsep + env.get("PATH", "")
    RENDER.mkdir(exist_ok=True)
    lock = RENDER / "full_v7_build.lock"
    with lock.open("x", encoding="ascii") as owner:
        owner.write(str(os.getpid()))
    staging = []
    try:
        if MASTER.exists() or SHARE.exists():
            raise FileExistsError("A full v7 delivery already exists. Preserve it before a rebuild.")
        if not PICTURE.is_file():
            print(f"Rendering {GRID['frames']} frames with {workers} worker(s)", flush=True)
            run([*NODE, "template/core/render/video.mjs", "film/full", "--q", "frame=0",
                 "--size", "1920x1080", "--fps", GRID["fps"], "--workers", workers, "--out", PICTURE],
                env=env, capture=False)
        check_video(PICTURE, (1920, 1080), False)
        for target in (MASTER, SHARE):
            stage = target.with_name(f".{target.stem}.{os.getpid()}.mp4")
            staging.append(stage)
        master_stage, share_stage = staging
        ff = [ffmpeg, "-hide_banner", "-nostdin", "-v", "error", "-n"]
        run([*ff, "-i", PICTURE, "-i", audio, "-map", "0:v:0", "-map", "1:a:0",
             "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart", master_stage])
        run([*ff, "-i", master_stage, "-map", "0:v:0", "-map", "0:a:0",
             "-vf", "scale=1280:720:flags=lanczos", "-c:v", "libx264", "-preset", "slow",
             "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", share_stage])
        check_video(master_stage, (1920, 1080), True)
        check_video(share_stage, (1280, 720), True)
        master_stage.rename(MASTER)
        share_stage.rename(SHARE)
        print(MASTER)
        print(SHARE)
    finally:
        for file in staging:
            file.unlink(missing_ok=True)
        lock.unlink()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workers", default=4, type=int)
    parser.add_argument("--audio", default=MIX, type=Path, help="Read a restored copy of the approved master")
    parser.add_argument("--check", action="store_true", help="Check input audio and encoders without rendering")
    args = parser.parse_args()
    if args.workers < 1:
        parser.error("--workers must be at least 1")
    try:
        if args.check:
            binary("ffmpeg")
            check_mix(args.audio.resolve())
            print(f"WAV: {GRID['samples']} stereo sample frames, no render started")
        else:
            build(args.workers, args.audio.resolve())
    except (OSError, RuntimeError, ValueError) as error:
        parser.exit(1, f"{error}\n")
