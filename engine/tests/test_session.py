import pytest

from simon_engine.rules import available_exercises, check_passes, load_rules, matches_signature
from simon_engine.session import ExerciseTracker, compute_features
from synthetic import FPS, bench_pose, hold, pullup_pose, rep_angles, squat_pose


def track(exercise, poses):
    tracker = ExerciseTracker(load_rules(exercise))
    results = [tracker.update(pose, i / FPS) for i, pose in enumerate(poses)]
    return tracker, results


@pytest.mark.parametrize("knee", [170, 120, 90, 70])
def test_synthetic_squat_has_the_requested_angles(knee):
    features = compute_features(squat_pose(knee, lean=30), "left")
    assert features["knee"] == pytest.approx(knee)
    assert features["trunk_vs_vertical"] == pytest.approx(30)


@pytest.mark.parametrize("side", ["left", "right"])
def test_good_squats_score_100_on_either_side(side):
    tracker, _ = track("squat", [squat_pose(k, side=side) for k in hold(175) + rep_angles(175, 55) * 3 + hold(175)])
    assert [rep.score for rep in tracker.reps] == [100, 100, 100]
    assert tracker.side == side


def test_squat_above_parallel_fails_depth():
    tracker, _ = track("squat", [squat_pose(k) for k in hold(175) + rep_angles(175, 92) + hold(175)])
    assert [rep.failed for rep in tracker.reps] == [("depth",)]


def test_leaning_squat_fails_trunk():
    poses = [squat_pose(k, lean=20 + (175 - k) * 0.4) for k in hold(175) + rep_angles(175, 55) + hold(175)]
    tracker, _ = track("squat", poses)
    assert [rep.failed for rep in tracker.reps] == [("trunk_lean",)]
    assert tracker.reps[0].score == 50


def test_half_squat_only_gives_a_cue():
    tracker, results = track("squat", [squat_pose(k) for k in hold(175) + rep_angles(175, 125) + hold(175)])
    assert tracker.reps == []
    assert results[-1].cue == "Rep not counted: go deeper"


def test_pullup_rules():
    angles = hold(170) + rep_angles(170, 50, 3) + hold(170)
    assert [rep.failed for rep in track("pullup", [pullup_pose(a) for a in angles])[0].reps] == [()]
    assert track("pullup", [pullup_pose(a, chin_gap=120) for a in angles])[0].reps[0].failed == ("chin_over_bar",)
    assert track("pullup", [pullup_pose(a, lean=35) for a in angles])[0].reps[0].failed == ("swing",)


def test_bench_rules():
    full = hold(170) + rep_angles(170, 70, 3) + hold(170)
    short = hold(170) + rep_angles(170, 90, 3) + hold(170)
    assert track("bench", [bench_pose(a) for a in full])[0].reps[0].failed == ()
    assert track("bench", [bench_pose(a) for a in short])[0].reps[0].failed == ("full_range",)
    assert track("bench", [bench_pose(a, forearm_tilt=40) for a in full])[0].reps[0].failed == ("forearm",)


def test_short_pose_dropout_keeps_the_rep():
    poses = [squat_pose(k) for k in hold(175) + rep_angles(175, 55) + hold(175)]
    poses[40:50] = [None] * 10
    assert track("squat", poses)[0].state.count == 1


def test_long_pose_dropout_drops_the_rep():
    poses = [squat_pose(k) for k in hold(175) + rep_angles(175, 55)[:30]] + [None] * 45 + [squat_pose(175)] * 10
    assert track("squat", poses)[0].state.count == 0


def test_every_rule_file_is_valid():
    ranges = {name: (0.0, 1.0) for name in compute_features(squat_pose(170), "left")}
    for exercise in available_exercises():
        rules = load_rules(exercise)
        assert rules["exercise"] == exercise
        assert rules["rep_angle"]["bottom"] < rules["rep_angle"]["top"]
        for check in rules["checks"]:
            check_passes(check, ranges)
        matches_signature(rules["signature"], ranges)
