"""Stick-figure landmark sequences, so reps and rules can be tested without video."""
import math

from simon_engine.pose import Landmark

FPS = 30


def squat_pose(knee: float, lean: float = 25, side: str = "left") -> list[Landmark]:
    """Side-view figure with an exact knee angle and trunk lean. 
    The thigh takes 72% of the bend, so it reaches parallel at a knee angle of 55, like a real squat."""
    bend = 180 - knee
    shin, thigh = math.radians(bend * 0.28), math.radians(bend * 0.72)
    ankle = (400.0, 900.0)
    knee_pt = (ankle[0] + 200 * math.sin(shin), ankle[1] - 200 * math.cos(shin))
    hip = (knee_pt[0] - 200 * math.sin(thigh), knee_pt[1] - 200 * math.cos(thigh))
    tilt = math.radians(lean)
    shoulder = (hip[0] + 250 * math.sin(tilt), hip[1] - 250 * math.cos(tilt))
    points = {11: shoulder, 13: (shoulder[0] + 60, shoulder[1] + 80), 15: (shoulder[0] + 90, shoulder[1] - 10),
              9: (shoulder[0] + 10, shoulder[1] - 60), 23: hip, 25: knee_pt, 27: ankle}
    return _figure(points, side)


def pullup_pose(elbow: float, lean: float = 5, chin_gap: float = 0) -> list[Landmark]:
    """Hanging figure with fixed hands. `chin_gap` lowers the mouth, to fake a rep that stops short."""
    half = math.radians(elbow / 2)
    wrist = (300.0, 200.0)
    shoulder = (300.0, 200 + 2 * 150 * math.sin(half))
    elbow_pt = (300 - 150 * math.cos(half), (wrist[1] + shoulder[1]) / 2)
    tilt = math.radians(lean)
    hip = (shoulder[0] + 250 * math.sin(tilt), shoulder[1] + 250 * math.cos(tilt))
    points = {11: shoulder, 13: elbow_pt, 15: wrist, 9: (shoulder[0], shoulder[1] - 230 + chin_gap),
              23: hip, 25: (hip[0], hip[1] + 200), 27: (hip[0], hip[1] + 400)}
    return _figure(points, "left")


def bench_pose(elbow: float, forearm_tilt: float = 5) -> list[Landmark]:
    """Lying figure: trunk horizontal, forearm close to vertical."""
    shoulder = (300.0, 600.0)
    tilt = math.radians(forearm_tilt)
    direction = math.radians(180 - elbow) - tilt
    elbow_pt = (shoulder[0] + 150 * math.sin(direction), shoulder[1] - 150 * math.cos(direction))
    wrist = (elbow_pt[0] - 150 * math.sin(tilt), elbow_pt[1] - 150 * math.cos(tilt))
    points = {11: shoulder, 13: elbow_pt, 15: wrist, 9: (220.0, 590.0), 23: (550.0, 600.0),
              25: (750.0, 600.0), 27: (780.0, 800.0)}
    return _figure(points, "left")


def _polar(origin: tuple[float, float], length: float, degrees: float) -> tuple[float, float]:
    """Point at `degrees` from straight up, positive to the right."""
    angle = math.radians(degrees)
    return origin[0] + length * math.sin(angle), origin[1] - length * math.cos(angle)


def pushup_pose(elbow: float, hip: float = 175) -> list[Landmark]:
    """Side view with fixed hands. A `hip` far from 180 fakes a sagging or piked body."""
    reach = 2 * 150 * math.sin(math.radians(elbow / 2))
    wrist = (300.0, 800.0)
    shoulder = (300.0, 800 - reach)
    elbow_pt = (300 + 150 * math.cos(math.radians(elbow / 2)), 800 - reach / 2)
    hip_pt = _polar(shoulder, 250, 105)
    knee = _polar(hip_pt, 200, 105 + 180 - hip)
    points = {11: shoulder, 13: elbow_pt, 15: wrist, 9: (240.0, shoulder[1]), 23: hip_pt, 25: knee,
              27: _polar(knee, 200, 105)}
    return _figure(points, "left")


def curl_pose(elbow: float, lean: float = 3) -> list[Landmark]:
    """Standing figure with the upper arm hanging and the forearm turning around the elbow."""
    hip = (400.0, 500.0)
    shoulder = _polar(hip, 250, -lean)
    elbow_pt = _polar(shoulder, 150, 180)
    points = {11: shoulder, 13: elbow_pt, 15: _polar(elbow_pt, 150, elbow), 9: _polar(shoulder, 60, 10),
              23: hip, 25: (400.0, 700.0), 27: (400.0, 900.0)}
    return _figure(points, "left")


def lunge_pose(knee: float, lean: float = 8) -> list[Landmark]:
    """Split stance: vertical front shin, back foot 400 px behind."""
    ankle = (500.0, 900.0)
    knee_pt = (500.0, 700.0)
    hip = _polar(knee_pt, 200, knee - 180)
    shoulder = _polar(hip, 250, lean)
    points = {11: shoulder, 13: _polar(shoulder, 150, 180), 15: _polar(shoulder, 300, 180), 9: _polar(shoulder, 60, 10),
              23: hip, 25: knee_pt, 27: ankle}
    return _figure(points, "left", other_ankle=(100.0, 900.0))


def deadlift_pose(hip: float, knee_bend: float = 0.55, arm: float = 0) -> list[Landmark]:
    """Hip hinge. `knee_bend` is how much the knee bends per degree of hip, `arm` pushes the bar forward."""
    bend = 180 - hip
    knee = 180 - bend * knee_bend
    shin = (180 - knee) * 0.4
    knee_pt = _polar((400.0, 900.0), 200, shin)
    thigh = shin - (180 - knee)
    hip_pt = _polar(knee_pt, 200, thigh)
    shoulder = _polar(hip_pt, 250, thigh + bend)
    points = {11: shoulder, 13: _polar(shoulder, 150, 180 - arm), 15: _polar(shoulder, 300, 180 - arm),
              9: _polar(shoulder, 60, thigh + bend), 23: hip_pt, 25: knee_pt, 27: (400.0, 900.0)}
    return _figure(points, "left")


def press_pose(shoulder_angle: float, lean: float = 3, elbow_low: float = 55) -> list[Landmark]:
    """Overhead press: the arm rises from 40 to 170 while the elbow opens from `elbow_low` to 172."""
    hip = (400.0, 600.0)
    shoulder = _polar(hip, 250, -lean)
    elbow = elbow_low + (172 - elbow_low) * (shoulder_angle - 40) / 130
    upper = 180 - lean - shoulder_angle
    elbow_pt = _polar(shoulder, 150, upper)
    points = {11: shoulder, 13: elbow_pt, 15: _polar(elbow_pt, 150, upper - (180 - elbow)), 9: _polar(shoulder, 60, 5),
              23: hip, 25: (400.0, 800.0), 27: (400.0, 1000.0)}
    return _figure(points, "left")


def _figure(
    points: dict[int, tuple[float, float]], side: str, other_ankle: tuple[float, float] | None = None
) -> list[Landmark]:
    """The far side of the body copies the near one, with the low visibility MediaPipe gives it."""
    near, far = (0, 1) if side == "left" else (1, 0)
    landmarks = [Landmark(0, 0, 0.0)] * 33
    for index, (x, y) in points.items():
        landmarks[index + near] = Landmark(x, y, 0.95)
        landmarks[index + far] = Landmark(x, y, 0.4)
    if other_ankle:
        landmarks[27 + far] = Landmark(*other_ankle, 0.4)
    return landmarks


def rep_angles(top: float, bottom: float, seconds: float = 2.0) -> list[float]:
    """One smooth rep: top, bottom, top."""
    frames = round(seconds * FPS)
    return [top - (top - bottom) * (1 - math.cos(2 * math.pi * i / frames)) / 2 for i in range(frames + 1)]


def hold(angle: float, seconds: float = 0.5) -> list[float]:
    return [angle] * round(seconds * FPS)
