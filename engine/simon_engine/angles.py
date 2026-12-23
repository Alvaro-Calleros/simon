import math

Point = tuple[float, float]


def joint_angle(a: Point, vertex: Point, c: Point) -> float:
    """Angle at `vertex` in degrees (0-180). Points must be in pixels: normalized
    coordinates distort angles whenever the frame is not square."""
    ax, ay = a[0] - vertex[0], a[1] - vertex[1]
    cx, cy = c[0] - vertex[0], c[1] - vertex[1]
    return math.degrees(math.atan2(abs(ax * cy - ay * cx), ax * cx + ay * cy))


def knee_angle(hip: Point, knee: Point, ankle: Point) -> float:
    return joint_angle(hip, knee, ankle)


def hip_angle(shoulder: Point, hip: Point, knee: Point) -> float:
    return joint_angle(shoulder, hip, knee)


def elbow_angle(shoulder: Point, elbow: Point, wrist: Point) -> float:
    return joint_angle(shoulder, elbow, wrist)


def trunk_lean(shoulder: Point, hip: Point) -> float:
    """Trunk angle vs vertical: 0 is upright, 90 is horizontal. Image y grows downwards."""
    return math.degrees(math.atan2(abs(shoulder[0] - hip[0]), hip[1] - shoulder[1]))


def ema(previous: float | None, value: float, dt: float, tau: float) -> float:
    """Time-based EMA: `tau` is in seconds, so smoothing does not depend on the frame rate."""
    if previous is None or tau <= 0:
        return value
    alpha = 1 - math.exp(-max(dt, 0) / tau)
    return previous + alpha * (value - previous)
