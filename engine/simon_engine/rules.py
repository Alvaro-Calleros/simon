import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

RULES_DIR = Path(__file__).parent.parent / "rules"

Check = dict[str, Any]
Trait = dict[str, Any]
Range = tuple[float, float]


@dataclass(frozen=True)
class RepResult:
    number: int
    duration: float
    min_angle: float
    score: int
    failed: tuple[str, ...]
    messages: tuple[str, ...]


def load_rules(exercise: str) -> dict[str, Any]:
    return json.loads((RULES_DIR / f"{exercise}.json").read_text(encoding="utf-8"))


def available_exercises() -> list[str]:
    return sorted(path.stem for path in RULES_DIR.glob("*.json"))


def check_passes(check: Check, ranges: dict[str, Range]) -> bool:
    """`ranges` holds the (min, max) each feature reached during the rep."""
    match check["type"]:
        case "max_angle":
            return ranges[check["angle"]][1] <= check["max"]
        case "min_angle":
            return ranges[check["angle"]][0] >= check["min"]
        case "reach_angle":
            return ranges[check["angle"]][0] <= check["max"]
        case "hip_below_knee":
            return ranges["hip_depth"][1] >= -check.get("tolerance", 0)
        case "chin_above_hands":
            return ranges["chin_height"][1] >= -check.get("tolerance", 0)
    raise ValueError(f"Unknown check type: {check['type']}")


def matches_signature(signature: list[Trait], ranges: dict[str, Range]) -> bool:
    """Whether a rep moved like the exercise it was counted for. Used only to suggest the exercise."""
    return all(_has_trait(trait, ranges) for trait in signature)


def _has_trait(trait: Trait, ranges: dict[str, Range]) -> bool:
    def travel(feature: str) -> float:
        return ranges[feature][1] - ranges[feature][0]

    if "still" in trait:
        return travel(trait["still"]) < travel(trait["moving"])
    low, peak = ranges[trait["feature"]]
    return (
        trait.get("low_min", -math.inf) <= low
        and trait.get("peak_min", -math.inf) <= peak <= trait.get("peak_max", math.inf)
    )


def evaluate_rep(checks: list[Check], ranges: dict[str, Range], number: int, duration: float, min_angle: float) -> RepResult:
    failed = [check for check in checks if not check_passes(check, ranges)]
    score = round(100 * (len(checks) - len(failed)) / len(checks)) if checks else 100
    return RepResult(
        number=number,
        duration=round(duration, 2),
        min_angle=round(min_angle, 1),
        score=score,
        failed=tuple(check["id"] for check in failed),
        messages=tuple(check["message"] for check in failed),
    )
