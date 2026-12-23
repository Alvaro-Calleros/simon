from collections.abc import Sequence

from .pose import Landmark
from .rules import available_exercises, load_rules
from .session import ExerciseTracker


class ExerciseDetector:
    """Counts the set as every exercise at once and suggests the one whose reps look right.
    No rep is lost while deciding, and a wrong suggestion can be swapped for another count.
    Mirrored in app/src/engine/detect.ts."""

    def __init__(self) -> None:
        self.trackers = {name: ExerciseTracker(load_rules(name)) for name in available_exercises()}
        self.suggestion: str | None = None

    def update(self, landmarks: Sequence[Landmark] | None, t: float) -> str | None:
        for name, tracker in self.trackers.items():
            tracker.update(landmarks, t)
            if self.suggestion is None:
                self.suggestion = name if tracker.matches else None
            elif tracker.matches > self.trackers[self.suggestion].matches:
                self.suggestion = name
        return self.suggestion
