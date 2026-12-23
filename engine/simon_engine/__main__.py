import argparse
import json
import sys
from dataclasses import asdict
from pathlib import Path

import cv2

from .overlay import draw_overlay
from .pose import PoseEstimator, read_frames
from .rules import available_exercises, load_rules
from .session import ExerciseTracker


def open_writer(path: Path, fps: float, size: tuple[int, int]) -> cv2.VideoWriter:
    for backend, codec in ((cv2.CAP_MSMF, "avc1"), (cv2.CAP_FFMPEG, "avc1"), (cv2.CAP_FFMPEG, "mp4v")):
        writer = cv2.VideoWriter(str(path), backend, cv2.VideoWriter_fourcc(*codec), fps, size)
        if writer.isOpened():
            return writer
        writer.release()
    raise RuntimeError(f"No codec available to write {path}")


def run(args: argparse.Namespace) -> None:
    if not args.input.exists():
        raise FileNotFoundError(f"Input video not found: {args.input}")
    capture = cv2.VideoCapture(str(args.input))
    if not capture.isOpened():
        raise RuntimeError(f"Could not open video: {args.input}")

    fps = capture.get(cv2.CAP_PROP_FPS) or 30.0
    tracker = ExerciseTracker(load_rules(args.exercise))
    writer = None
    recorded = []
    detected = frames = 0

    with PoseEstimator() as pose:
        for t, frame in read_frames(capture, fps):
            # H.264 needs even dimensions
            frame = frame[: frame.shape[0] // 2 * 2, : frame.shape[1] // 2 * 2].copy()
            landmarks = pose.detect(frame, round(t * 1000))
            result = tracker.update(landmarks, t)
            frames += 1
            detected += landmarks is not None
            if args.save_landmarks:
                points = landmarks and [[round(p.x, 1), round(p.y, 1), round(p.visibility, 2)] for p in landmarks]
                recorded.append({"t": round(t, 4), "landmarks": points})
            draw_overlay(frame, landmarks, result, tracker.joint)
            if writer is None:
                writer = open_writer(args.out, fps, (frame.shape[1], frame.shape[0]))
            writer.write(frame)

    capture.release()
    if writer is None:
        raise RuntimeError(f"No frames could be read from {args.input}")
    writer.release()

    summary = {"exercise": args.exercise, "incomplete": tracker.partials, "reps": [asdict(rep) for rep in tracker.reps]}
    args.out.with_suffix(".json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    if args.save_landmarks:
        args.save_landmarks.write_text(json.dumps(recorded, separators=(",", ":")), encoding="utf-8")

    print(f"{frames} frames, pose found in {detected}. Reps: {tracker.state.count}, incomplete: {tracker.partials}")
    for rep in tracker.reps:
        print(f"  #{rep.number}  {rep.duration:.1f}s  min {tracker.joint} {rep.min_angle:.0f}  score {rep.score}  {', '.join(rep.messages) or 'good'}")
    print(f"Saved {args.out}")


def main() -> int:
    parser = argparse.ArgumentParser(prog="simon_engine")
    parser.add_argument("--exercise", choices=available_exercises(), default="squat")
    parser.add_argument("--input", type=Path, required=True)
    parser.add_argument("--out", type=Path, default=Path("out.mp4"))
    parser.add_argument("--save-landmarks", type=Path, help="write the landmark sequence as a test fixture")
    try:
        run(parser.parse_args())
    except (FileNotFoundError, RuntimeError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
