export type Point = readonly [x: number, y: number]

const degrees = (radians: number) => (radians * 180) / Math.PI

/** Angle at `vertex` in degrees (0-180). Points must be in pixels, not normalized. */
export const jointAngle = (a: Point, vertex: Point, c: Point) => {
  const [ax, ay] = [a[0] - vertex[0], a[1] - vertex[1]]
  const [cx, cy] = [c[0] - vertex[0], c[1] - vertex[1]]
  return degrees(Math.atan2(Math.abs(ax * cy - ay * cx), ax * cx + ay * cy))
}

/** Segment angle vs vertical: 0 is upright, 90 is horizontal. Image y grows downwards. */
export const leanFromVertical = (upper: Point, lower: Point) =>
  degrees(Math.atan2(Math.abs(upper[0] - lower[0]), lower[1] - upper[1]))

/** Time-based EMA: `tau` is in seconds, so smoothing does not depend on the frame rate. */
export const ema = (previous: number | undefined, value: number, dt: number, tau: number) => {
  if (previous === undefined || tau <= 0) return value
  const alpha = 1 - Math.exp(-Math.max(dt, 0) / tau)
  return previous + alpha * (value - previous)
}
