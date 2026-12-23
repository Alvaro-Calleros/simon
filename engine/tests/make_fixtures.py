"""Regenerates expected.json, the contract the TypeScript engine is tested against.
Run from engine/: python tests/make_fixtures.py"""
import json
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent.parent), str(Path(__file__).parent)]

from simon_engine.detect import ExerciseDetector
from simon_engine.pose import Landmark
from simon_engine.rules import load_rules
from simon_engine.session import ExerciseTracker
from synthetic import (
    FPS, bench_pose, curl_pose, deadlift_pose, hold, lunge_pose, press_pose, pullup_pose, pushup_pose, rep_angles,
    squat_pose,
)

FIXTURES = Path(__file__).parent / "fixtures"


def to_frames(poses):
    return [
        {"t": round(i / FPS, 4), "landmarks": pose and [[round(p.x, 1), round(p.y, 1), p.visibility] for p in pose]}
        for i, pose in enumerate(poses)
    ]


def synthetic_poses():
    rest = hold(172)
    squat = [squat_pose(k) for k in rest + rep_angles(172, 55) + rep_angles(172, 92) + rep_angles(172, 125)]
    squat += [squat_pose(k, lean=20 + (172 - k) * 0.4) for k in rest + rep_angles(172, 55) + rest]
    squat += [squat_pose(k) for k in rep_angles(172, 55)[:30]] + [None] * 45
    squat += [squat_pose(k, side="right") for k in rest + rep_angles(172, 55) + rest]
    pull = rest + rep_angles(172, 50, 3) + rest
    pullup = [pullup_pose(a) for a in pull] + [pullup_pose(a, chin_gap=120) for a in pull] + [pullup_pose(a, lean=35) for a in pull]
    press = rest + rep_angles(172, 70, 3) + rest
    bench = [bench_pose(a) for a in press + rep_angles(172, 90, 3) + rest] + [bench_pose(a, forearm_tilt=40) for a in press]
    return {"squat": squat, "pullup": pullup, "bench": bench} | new_exercise_poses()


def new_exercise_poses():
    """Per exercise: a good rep, one rep per error, and a rep too short to count."""
    def angles(top, bottom):
        return hold(top) + rep_angles(top, bottom, 2.5) + hold(top)

    # From the bottom up, as a bar on the floor or on the shoulders starts
    def lift(top, bottom):
        return hold(bottom) + rep_angles(top, bottom, 2.5)[37:] + angles(top, bottom)

    return {
        "pushup": [pushup_pose(a) for a in angles(172, 75) + angles(172, 96) + angles(172, 120)]
        + [pushup_pose(a, 140) for a in angles(172, 75)],
        "curl": [curl_pose(a) for a in angles(170, 45) + angles(170, 68) + angles(170, 95)]
        + [curl_pose(a, 28) for a in angles(170, 45)],
        "lunge": [lunge_pose(a) for a in angles(172, 90) + angles(172, 108) + angles(172, 130)]
        + [lunge_pose(a, 40) for a in angles(172, 90)],
        "deadlift": [deadlift_pose(a) for a in lift(175, 80) + angles(175, 130)]
        + [deadlift_pose(a, 1.05) for a in angles(175, 80)]
        + [deadlift_pose(a, arm=35) for a in angles(175, 80)],
        "press": [press_pose(a) for a in lift(170, 45) + angles(170, 110)]
        + [press_pose(a, elbow_low=110) for a in angles(170, 45)]
        + [press_pose(a, 28) for a in angles(170, 45)],
    }


def expected(exercise, frames):
    tracker = ExerciseTracker(load_rules(exercise))
    detector = ExerciseDetector()
    trace = []
    for frame in frames:
        landmarks = frame["landmarks"] and [Landmark(*point) for point in frame["landmarks"]]
        result = tracker.update(landmarks, frame["t"])
        angle = result.features and round(result.features[tracker.joint], 3)
        trace.append([result.phase, result.count, angle, result.cue, detector.update(landmarks, frame["t"])])
    reps = [{"number": r.number, "score": r.score, "failed": r.failed, "min_angle": r.min_angle} for r in tracker.reps]
    counts = {name: [each.state.count, each.matches] for name, each in detector.trackers.items()}
    return {"exercise": exercise, "reps": reps, "partials": tracker.partials, "counts": counts, "trace": trace}


if __name__ == "__main__":
    for exercise, poses in synthetic_poses().items():
        (FIXTURES / f"{exercise}_synthetic.json").write_text(json.dumps(to_frames(poses), separators=(",", ":")))
    contract = {
        path.stem: expected(path.stem.split("_")[0], json.loads(path.read_text()))
        for path in sorted(FIXTURES.glob("*_*.json"))
    }
    (FIXTURES / "expected.json").write_text(json.dumps(contract, separators=(",", ":")))
    for name, case in contract.items():
        print(name, [(rep["score"], list(rep["failed"])) for rep in case["reps"]], case["trace"][-1][-1])
