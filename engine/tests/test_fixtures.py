import json

import pytest

from make_fixtures import FIXTURES, expected

CONTRACT = json.loads((FIXTURES / "expected.json").read_text())


@pytest.mark.parametrize("name", CONTRACT)
def test_engine_matches_recorded_contract(name):
    frames = json.loads((FIXTURES / f"{name}.json").read_text())
    assert json.loads(json.dumps(expected(name.split("_")[0], frames))) == CONTRACT[name]


def test_real_squat_video_has_two_good_reps():
    assert [rep["score"] for rep in CONTRACT["squat_real"]["reps"]] == [100, 100]
