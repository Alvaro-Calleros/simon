from dataclasses import dataclass, replace
from enum import StrEnum


class Phase(StrEnum):
    WAITING = "waiting"
    TOP = "top"
    DESCENDING = "descending"
    BOTTOM = "bottom"
    ASCENDING = "ascending"


class Event(StrEnum):
    STARTED = "started"
    COMPLETED = "completed"
    PARTIAL = "partial"


@dataclass(frozen=True)
class RepConfig:
    top: float
    bottom: float
    hysteresis: float = 10
    min_duration: float = 0.5
    starts_at_bottom: bool = False


@dataclass(frozen=True)
class RepState:
    phase: Phase = Phase.WAITING
    count: int = 0
    started_at: float = 0
    min_angle: float = 180


def step(state: RepState, angle: float, t: float, config: RepConfig) -> tuple[RepState, Event | None]:
    """Advance one frame. `angle` is the smoothed main angle: extended at the top, flexed at the bottom."""
    if state.phase is Phase.WAITING:
        if config.starts_at_bottom and angle <= config.bottom:
            return replace(state, phase=Phase.BOTTOM, started_at=t, min_angle=angle), Event.STARTED
        return (replace(state, phase=Phase.TOP) if angle >= config.top else state), None

    if state.phase is Phase.TOP:
        if angle >= config.top - config.hysteresis:
            return state, None
        return replace(state, phase=Phase.DESCENDING, started_at=t, min_angle=angle), Event.STARTED

    state = replace(state, min_angle=min(state.min_angle, angle))

    if state.phase is Phase.DESCENDING:
        if angle <= config.bottom:
            return replace(state, phase=Phase.BOTTOM), None
        if angle >= config.top:
            return replace(state, phase=Phase.TOP), Event.PARTIAL
        return state, None

    if angle >= config.top:
        if t - state.started_at < config.min_duration:
            return replace(state, phase=Phase.TOP), None
        return replace(state, phase=Phase.TOP, count=state.count + 1), Event.COMPLETED
    if state.phase is Phase.BOTTOM and angle >= config.bottom + config.hysteresis:
        return replace(state, phase=Phase.ASCENDING), None
    if state.phase is Phase.ASCENDING and angle <= config.bottom:
        return replace(state, phase=Phase.BOTTOM), None
    return state, None


def reset_phase(state: RepState) -> RepState:
    """Drop the rep in progress (pose lost for too long) but keep the count."""
    return RepState(count=state.count)
