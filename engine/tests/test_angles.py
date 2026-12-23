import math

import pytest

from simon_engine.angles import ema, hip_angle, joint_angle, knee_angle, trunk_lean


@pytest.mark.parametrize("degrees", [0, 30, 60, 90, 120, 179, 180])
def test_joint_angle(degrees):
    rad = math.radians(degrees)
    assert joint_angle((1, 0), (0, 0), (math.cos(rad), math.sin(rad))) == pytest.approx(degrees, abs=1e-6)
    assert joint_angle((1, 0), (0, 0), (math.cos(rad), -math.sin(rad))) == pytest.approx(degrees, abs=1e-6)


def test_standing_and_parallel_leg():
    assert knee_angle((0, 0), (0, 100), (0, 200)) == pytest.approx(180)
    assert knee_angle((-100, 100), (0, 100), (0, 200)) == pytest.approx(90)
    assert hip_angle((0, 0), (0, 100), (100, 100)) == pytest.approx(90)


@pytest.mark.parametrize("shoulder,expected", [((0, 0), 0), ((100, 0), 45), ((-100, 0), 45), ((100, 100), 90)])
def test_trunk_lean(shoulder, expected):
    assert trunk_lean(shoulder, (0, 100)) == pytest.approx(expected)


def test_ema_starts_at_first_value_and_converges():
    assert ema(None, 50, 0.1, 0.1) == 50
    value = 0.0
    for _ in range(100):
        value = ema(value, 10, 1 / 30, 0.1)
    assert value == pytest.approx(10, abs=1e-3)


def test_ema_does_not_depend_on_frame_rate():
    one_step = ema(0, 10, 0.2, 0.1)
    two_steps = ema(ema(0, 10, 0.1, 0.1), 10, 0.1, 0.1)
    assert one_step == pytest.approx(two_steps)
