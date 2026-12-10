import argparse
import base64
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fmt", choices=["png", "jpeg"], default="jpeg")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--out", default="out/google_maps_traffic_9x16.mp4")
    args = parser.parse_args()

    out_path = ROOT / args.out
    out_path.parent.mkdir(parents=True, exist_ok=True)

    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", "4175", "--bind", "127.0.0.1"],
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(1.0)

    vcodec_in = "png" if args.fmt == "png" else "mjpeg"
    mime = "image/png" if args.fmt == "png" else "image/jpeg"

    ffmpeg_cmd = [
        "ffmpeg", "-y",
        "-f", "image2pipe", "-vcodec", vcodec_in, "-framerate", "30", "-i", "-",
        "-i", str(ROOT / "audio" / "master.wav"),
        "-vf", "ass=packaging/overlays.ass",
        "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-shortest",
        str(out_path),
    ]
    ffmpeg_proc = subprocess.Popen(
        ffmpeg_cmd,
        cwd=str(ROOT),
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )

    try:
        with sync_playwright() as p:
            launch_kwargs = {
                "headless": True,
                "args": [
                    "--use-gl=angle",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                ],
            }
            if sys.platform == "win32":
                launch_kwargs["channel"] = "chrome"
            browser = p.chromium.launch(**launch_kwargs)
            page = browser.new_page(
                viewport={"width": 1080, "height": 1920},
                device_scale_factor=1,
            )
            page.goto("http://127.0.0.1:4175/index.html")
            page.wait_for_function("() => window.__SCENE_READY__ === true", timeout=20000)

            total_frames = page.evaluate("() => window.__TOTAL_FRAMES__")
            if args.limit > 0:
                total_frames = min(total_frames, args.limit)

            print(f"Rendering {total_frames} frames ({args.fmt}) -> {out_path}", flush=True)
            t0 = time.perf_counter()

            js_fn = (
                "([f, mime]) => { window.__RENDER_FRAME__(f); "
                "return document.querySelector('canvas').toDataURL(mime, 0.96); }"
            )
            for f in range(total_frames):
                data_url = page.evaluate(js_fn, [f, mime])
                b64 = data_url.split(",", 1)[1]
                ffmpeg_proc.stdin.write(base64.b64decode(b64))
                if (f + 1) % 100 == 0 or f + 1 == total_frames:
                    dt = time.perf_counter() - t0
                    fps_cur = (f + 1) / dt
                    rem = (total_frames - f - 1) / max(0.01, fps_cur)
                    print(f"  Frame {f+1}/{total_frames} ({fps_cur:.2f} fps, ETA {rem:.0f}s)", flush=True)

            ffmpeg_proc.stdin.close()
            stderr_data = ffmpeg_proc.stderr.read()
            ffmpeg_proc.wait()
            if ffmpeg_proc.returncode != 0:
                print("FFmpeg error:\n", stderr_data.decode("utf-8", errors="replace"))
                sys.exit(ffmpeg_proc.returncode)
            browser.close()
            print(f"Done in {time.perf_counter() - t0:.1f}s -> {out_path}", flush=True)
    finally:
        server.terminate()
        server.wait()


if __name__ == "__main__":
    main()
