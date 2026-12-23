from collections.abc import Sequence

import cv2
import numpy as np

from .pose import Landmark
from .session import MAIN_JOINTS, SIDES, FrameResult

BONES = [
    (11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24),
    (23, 25), (25, 27), (24, 26), (26, 28), (27, 29), (29, 31), (28, 30), (30, 32),
]
JOINTS = sorted({index for bone in BONES for index in bone})
MIN_DRAW_VISIBILITY = 0.3

WHITE = (255, 255, 255)
GREY = (190, 190, 190)
BLUE = (235, 120, 20)
DARK = (40, 30, 20)
FONT = cv2.FONT_HERSHEY_SIMPLEX


def _text(frame: np.ndarray, text: str, origin: tuple[int, int], scale: float, color=WHITE) -> None:
    thickness = max(1, round(scale * 2))
    cv2.putText(frame, text, origin, FONT, scale, DARK, thickness + 3, cv2.LINE_AA)
    cv2.putText(frame, text, origin, FONT, scale, color, thickness, cv2.LINE_AA)


def draw_overlay(frame: np.ndarray, landmarks: Sequence[Landmark] | None, result: FrameResult, joint: str) -> None:
    unit = min(frame.shape[:2]) / 720
    if landmarks is not None:
        _draw_skeleton(frame, landmarks, result, joint, unit)

    panel = frame[: round(150 * unit), : round(330 * unit)]
    panel[:] = (panel * 0.45).astype(np.uint8)
    _text(frame, f"REPS {result.count}", (round(20 * unit), round(65 * unit)), 1.7 * unit)
    _text(frame, result.phase.value, (round(20 * unit), round(120 * unit)), 0.9 * unit, GREY)
    if result.cue:
        _text(frame, result.cue, (round(20 * unit), frame.shape[0] - round(30 * unit)), 1.2 * unit)


def _draw_skeleton(frame: np.ndarray, landmarks: Sequence[Landmark], result: FrameResult, joint: str, unit: float) -> None:
    def pixel(index: int) -> tuple[int, int]:
        return round(landmarks[index].x), round(landmarks[index].y)

    def visible(*indexes: int) -> bool:
        return all(landmarks[index].visibility >= MIN_DRAW_VISIBILITY for index in indexes)

    for start, end in BONES:
        if visible(start, end):
            cv2.line(frame, pixel(start), pixel(end), GREY, max(2, round(3 * unit)), cv2.LINE_AA)
    for index in JOINTS:
        if visible(index):
            cv2.circle(frame, pixel(index), max(3, round(5 * unit)), WHITE, -1, cv2.LINE_AA)

    if result.features is None:
        return
    first, vertex, last = (SIDES[result.side][name] for name in MAIN_JOINTS[joint])
    for start, end in ((first, vertex), (vertex, last)):
        cv2.line(frame, pixel(start), pixel(end), BLUE, max(3, round(7 * unit)), cv2.LINE_AA)
    cv2.circle(frame, pixel(vertex), max(5, round(10 * unit)), BLUE, -1, cv2.LINE_AA)
    x, y = pixel(vertex)
    _text(frame, f"{result.features[joint]:.0f} deg", (x + round(18 * unit), y - round(12 * unit)), 1.1 * unit)
