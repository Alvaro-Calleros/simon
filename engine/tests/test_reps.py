from simon_engine.reps import Event, Phase, RepConfig, RepState, reset_phase, step
from synthetic import FPS, hold, rep_angles

CONFIG = RepConfig(top=160, bottom=100)


def run(angles, state=RepState()):
    events = []
    for i, angle in enumerate(angles):
        state, event = step(state, angle, i / FPS, CONFIG)
        if event:
            events.append(event)
    return state, events


def test_counts_full_reps():
    state, events = run(hold(175) + rep_angles(175, 80) * 3)
    assert state.count == 3
    assert events == [Event.STARTED, Event.COMPLETED] * 3


def test_visits_every_phase_in_order():
    state, seen = RepState(), []
    for i, angle in enumerate(hold(175) + rep_angles(175, 80)):
        state, _ = step(state, angle, i / FPS, CONFIG)
        if not seen or seen[-1] is not state.phase:
            seen.append(state.phase)
    assert seen == [Phase.TOP, Phase.DESCENDING, Phase.BOTTOM, Phase.ASCENDING, Phase.TOP]


def test_shallow_rep_is_partial_and_not_counted():
    state, events = run(hold(175) + rep_angles(175, 120))
    assert state.count == 0
    assert events == [Event.STARTED, Event.PARTIAL]


def test_jitter_around_thresholds_does_not_add_reps():
    jitter_bottom = [99, 101, 98, 103, 97, 104] * 5
    jitter_top = [161, 158, 162, 157, 163, 155] * 5
    down, up = rep_angles(175, 95)[:31], rep_angles(175, 95)[30:]
    state, events = run(hold(175) + down + jitter_bottom + up + jitter_top)
    assert state.count == 1
    assert events == [Event.STARTED, Event.COMPLETED]


def test_starting_at_the_bottom_does_not_count():
    state, _ = run(hold(80) + rep_angles(175, 80)[30:] + hold(175))
    assert state.count == 0
    assert state.phase is Phase.TOP


def test_impossibly_fast_rep_is_ignored():
    state, _ = run([175, 175, 130, 90, 130, 175, 175])
    assert state.count == 0


def test_reset_keeps_count_and_drops_rep_in_progress():
    state, _ = run(hold(175) + rep_angles(175, 80) + rep_angles(175, 80)[:30])
    assert state.phase is Phase.BOTTOM
    state = reset_phase(state)
    assert (state.count, state.phase) == (1, Phase.WAITING)
