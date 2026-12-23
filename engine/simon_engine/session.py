import math
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from .angles import elbow_angle, ema, hip_angle, joint_angle, knee_angle, trunk_lean
from .pose import Landmark
from .reps import Event, Phase, RepConfig, RepState, reset_phase, step
from .rules import RepResult, evaluate_rep, matches_signature

LEFT = {"shoulder": 11, "elbow": 13, "wrist": 15, "hip": 23, "knee": 25, "ankle": 27, "mouth": 9}
SIDES = {"left": LEFT, "right": {name: index + 1 for name, index in LEFT.items()}}
MAIN_JOINTS = {
    "knee": ("hip", "knee", "ankle"),
    "hip": ("shoulder", "hip", "knee"),
    "elbow": ("shoulder", "elbow", "wrist"),
    "shoulder": ("hip", "shoulder", "elbow"),
}

MIN_VISIBILITY = 0.5
SIDE_SWITCH_MARGIN = 0.15
SMOOTHING_TAU = 0.08
LOST_POSE_TIMEOUT = 1.0


@dataclass(frozen=True)
class FrameResult:
    side: str
    features: dict[str, float] | None
    phase: Phase
    count: int
    cue: str | None
    rep: RepResult | None


def compute_features(landmarks: Sequence[Landmark], side: str) -> dict[str, float]:
    p = {name: landmarks[index][:2] for name, index in SIDES[side].items()}
    other_ankle = landmarks[SIDES["right" if side == "left" else "left"]["ankle"]]
    thigh = math.dist(p["hip"], p["knee"]) or 1.0
    trunk = math.dist(p["shoulder"], p["hip"]) or 1.0
    return {
        "knee": knee_angle(p["hip"], p["knee"], p["ankle"]),
        "hip": hip_angle(p["shoulder"], p["hip"], p["knee"]),
        "elbow": elbow_angle(p["shoulder"], p["elbow"], p["wrist"]),
        "shoulder": joint_angle(p["hip"], p["shoulder"], p["elbow"]),
        "trunk_vs_vertical": trunk_lean(p["shoulder"], p["hip"]),
        "forearm_vs_vertical": trunk_lean(p["wrist"], p["elbow"]),
        "arm_vs_vertical": trunk_lean(p["shoulder"], p["wrist"]),
        "hip_depth": (p["hip"][1] - p["knee"][1]) / thigh,
        "chin_height": (p["wrist"][1] - p["mouth"][1]) / trunk,
        "hand_height": (p["shoulder"][1] - p["wrist"][1]) / trunk,
        "stride": abs(p["ankle"][0] - other_ankle.x) / trunk,
        "wrist_y": p["wrist"][1],
        "shoulder_y": p["shoulder"][1],
    }


class ExerciseTracker:
    """Feeds landmarks through features, rep counter and rules. Mirrored in app/src/engine/session.ts."""

    def __init__(self, rules: dict[str, Any]):
        rep_angle = rules["rep_angle"]
        self.joint: str = rep_angle["joint"]
        self.checks = rules["checks"]
        self.signature = rules["signature"]
        self.matches = 0
        self.partials = 0
        self.partial_message = rules["partial_message"]
        self.config = RepConfig(
            top=rep_angle["top"], bottom=rep_angle["bottom"], starts_at_bottom=rep_angle.get("starts") == "bottom"
        )
        self.state = RepState()
        self.side = "left"
        self.reps: list[RepResult] = []
        self._features: dict[str, float] | None = None
        self._ranges: dict[str, tuple[float, float]] = {}
        self._last_seen: float | None = None
        self._cue: str | None = None

    def update(self, landmarks: Sequence[Landmark] | None, t: float) -> FrameResult:
        if self._last_seen is not None and t - self._last_seen > LOST_POSE_TIMEOUT:
            self.state = reset_phase(self.state)
            self._features = None
        if landmarks is None or not self._pick_side(landmarks):
            return self._result(None, None)

        dt = 0.0 if self._last_seen is None else t - self._last_seen
        previous = self._features or {}
        self._features = {
            name: ema(previous.get(name), value, dt, SMOOTHING_TAU)
            for name, value in compute_features(landmarks, self.side).items()
        }
        self._last_seen = t

        self.state, event = step(self.state, self._features[self.joint], t, self.config)
        if event is Event.STARTED:
            self._ranges = {name: (value, value) for name, value in self._features.items()}
        self._ranges = {
            name: (min(low, self._features[name]), max(high, self._features[name]))
            for name, (low, high) in self._ranges.items()
        }

        rep = None
        if event is Event.PARTIAL:
            self.partials += 1
            self._cue = self.partial_message
        if event is Event.COMPLETED:
            rep = evaluate_rep(
                self.checks, self._ranges, self.state.count, t - self.state.started_at, self.state.min_angle
            )
            self.reps.append(rep)
            self.matches += matches_signature(self.signature, self._ranges)
            self._cue = rep.messages[0] if rep.messages else "Good rep"
        return self._result(self._features, rep)

    def _pick_side(self, landmarks: Sequence[Landmark]) -> bool:
        def visibility(side: str) -> float:
            return min(landmarks[SIDES[side][joint]].visibility for joint in MAIN_JOINTS[self.joint])

        other = "right" if self.side == "left" else "left"
        if visibility(other) > visibility(self.side) + SIDE_SWITCH_MARGIN:
            self.side = other
            self._features = None
        return visibility(self.side) >= MIN_VISIBILITY

    def _result(self, features: dict[str, float] | None, rep: RepResult | None) -> FrameResult:
        return FrameResult(self.side, features, self.state.phase, self.state.count, self._cue, rep)
