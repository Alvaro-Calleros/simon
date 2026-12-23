"""Every exercise: a good rep, each error alone, both errors, and a rep too short to count."""
import json

import pytest

from make_fixtures import FIXTURES
from simon_engine.detect import ExerciseDetector
from simon_engine.pose import Landmark
from simon_engine.rules import available_exercises, load_rules
from simon_engine.session import ExerciseTracker
from synthetic import (
    FPS, bench_pose, curl_pose, deadlift_pose, hold, lunge_pose, press_pose, pullup_pose, pushup_pose, rep_angles,
    squat_pose,
)

# exercise: (top, good bottom, short bottom, uncounted bottom)
RANGES = {
    "squat": (172, 55, 92, 125),
    "pullup": (172, 50, 50, 110),
    "bench": (172, 70, 90, 115),
    "pushup": (172, 75, 96, 120),
    "curl": (170, 45, 68, 95),
    "lunge": (172, 90, 108, 130),
    "deadlift": (175, 80, 80, 130),
    "press": (170, 45, 45, 110),
}
# exercise: (good, first error, second error, both), each a function of the main angle
POSES = {
    "squat": (squat_pose, squat_pose, lambda a: squat_pose(a, lean=50), lambda a: squat_pose(a, lean=50)),
    "pullup": (
        pullup_pose, lambda a: pullup_pose(a, chin_gap=120), lambda a: pullup_pose(a, lean=35),
        lambda a: pullup_pose(a, lean=35, chin_gap=120),
    ),
    "bench": (bench_pose, bench_pose, lambda a: bench_pose(a, 40), lambda a: bench_pose(a, 40)),
    "pushup": (pushup_pose, pushup_pose, lambda a: pushup_pose(a, 140), lambda a: pushup_pose(a, 140)),
    "curl": (curl_pose, curl_pose, lambda a: curl_pose(a, 28), lambda a: curl_pose(a, 28)),
    "lunge": (lunge_pose, lunge_pose, lambda a: lunge_pose(a, 40), lambda a: lunge_pose(a, 40)),
    "deadlift": (
        deadlift_pose, lambda a: deadlift_pose(a, 1.05), lambda a: deadlift_pose(a, arm=35),
        lambda a: deadlift_pose(a, 1.05, 35),
    ),
    "press": (
        press_pose, lambda a: press_pose(a, elbow_low=110), lambda a: press_pose(a, 28),
        lambda a: press_pose(a, 28, 110),
    ),
}
EXERCISES = list(POSES)


def angles(exercise, bottom, reps=1):
    top = RANGES[exercise][0]
    return hold(top) + rep_angles(top, bottom, 2.5) * reps + hold(top)


def feed(target, poses):
    return [target.update(pose, i / FPS) for i, pose in enumerate(poses)]


def test_every_exercise_is_covered():
    assert sorted(EXERCISES) == available_exercises()


@pytest.mark.parametrize("exercise", EXERCISES)
def test_scores_and_messages(exercise):
    rules = load_rules(exercise)
    first, second = rules["checks"]
    _, good, short, _ = RANGES[exercise]
    cases = [(good, []), (short, [first]), (good, [second]), (short, [first, second])]
    for pose, (bottom, failed) in zip(POSES[exercise], cases):
        tracker = ExerciseTracker(rules)
        last = feed(tracker, [pose(a) for a in angles(exercise, bottom)])[-1]
        assert [rep.failed for rep in tracker.reps] == [tuple(check["id"] for check in failed)]
        assert tracker.reps[0].score == 100 - 50 * len(failed)
        assert last.cue == (failed[0]["message"] if failed else "Good rep")


@pytest.mark.parametrize("exercise", EXERCISES)
def test_short_rep_is_not_counted_and_says_so(exercise):
    tracker = ExerciseTracker(load_rules(exercise))
    last = feed(tracker, [POSES[exercise][0](a) for a in angles(exercise, RANGES[exercise][3])])[-1]
    assert tracker.reps == []
    assert tracker.partials == 1
    assert last.cue.startswith("Rep not counted: ")


@pytest.mark.parametrize("exercise,expected", [("deadlift", 2), ("press", 2), ("squat", 1)])
def test_first_rep_counts_from_the_bottom_only_where_the_lift_starts_there(exercise, expected):
    top, bottom, *_ = RANGES[exercise]
    one = rep_angles(top, bottom, 2.5)
    from_bottom = hold(bottom) + one[len(one) // 2:] + one + one[: len(one) // 2] + hold(bottom)
    tracker = ExerciseTracker(load_rules(exercise))
    feed(tracker, [POSES[exercise][0](a) for a in from_bottom])
    assert tracker.state.count == expected


@pytest.mark.parametrize("exercise", EXERCISES)
@pytest.mark.parametrize("case", range(4))
def test_detector_suggests_the_exercise_even_with_bad_form(exercise, case):
    detector = ExerciseDetector()
    bottom = RANGES[exercise][2 if case in (1, 3) else 1]
    feed(detector, [POSES[exercise][case](a) for a in angles(exercise, bottom, 2)])
    # Bending the knees that much is a squat for any camera
    if exercise == "deadlift" and case in (1, 3):
        assert detector.suggestion != "deadlift"
        return
    assert detector.suggestion == exercise
    assert detector.trackers[exercise].state.count == 2


@pytest.mark.parametrize("exercise", ["squat", "pullup", "bench"])
def test_detector_names_the_real_clips(exercise):
    frames = json.loads((FIXTURES / f"{exercise}_real.json").read_text())
    length = frames[-1]["t"] + 1 / FPS
    detector = ExerciseDetector()
    for loop in range(3):  # the pull-up clip is cut mid-rep, so it only holds a full rep when looped
        for frame in frames:
            landmarks = frame["landmarks"] and [Landmark(*point) for point in frame["landmarks"]]
            detector.update(landmarks, frame["t"] + loop * length)
    assert detector.suggestion == exercise


def test_detector_stays_silent_without_a_rep():
    detector = ExerciseDetector()
    feed(detector, [squat_pose(a) for a in hold(172, 2)] + [None] * 10)
    assert detector.suggestion is None
