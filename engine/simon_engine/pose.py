from collections.abc import Iterator
from pathlib import Path
from typing import NamedTuple

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

MODEL_PATH = Path(__file__).parent.parent / "models" / "pose_landmarker_full.task"


class Landmark(NamedTuple):
    x: float
    y: float
    visibility: float


class PoseEstimator:
    """MediaPipe PoseLandmarker in VIDEO mode. Returns 33 landmarks in pixels, or None."""

    def __init__(self, model_path: Path = MODEL_PATH):
        if not model_path.exists():
            raise FileNotFoundError(f"Pose model not found: {model_path}")
        self._landmarker = vision.PoseLandmarker.create_from_options(
            vision.PoseLandmarkerOptions(
                base_options=BaseOptions(model_asset_buffer=model_path.read_bytes()),
                running_mode=vision.RunningMode.VIDEO,
            )
        )

    def detect(self, frame_bgr: np.ndarray, timestamp_ms: int) -> list[Landmark] | None:
        height, width = frame_bgr.shape[:2]
        image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB))
        result = self._landmarker.detect_for_video(image, timestamp_ms)
        if not result.pose_landmarks:
            return None
        return [Landmark(p.x * width, p.y * height, p.visibility or 0.0) for p in result.pose_landmarks[0]]

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self._landmarker.close()


def read_frames(capture: cv2.VideoCapture, fps: float) -> Iterator[tuple[float, np.ndarray]]:
    index = 0
    while True:
        ok, frame = capture.read()
        if not ok:
            return
        yield index / fps, frame
        index += 1
