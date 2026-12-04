import { restrict } from './util.js'

export const rectangle = ({ x, y, width, height }) => [
  [x, y],
  [x + width, y],
  [x + width, y + height],
  [x, y + height]
]

export const isRectangle = (points) =>
  points.length === 4 && points.every(([x, y], i) => {
    let [nx, ny] = points[(i + 1) % 4]
    return (x === nx) !== (y === ny)
  })

export const translate = (points, { x = 0, y = 0 }) =>
  points.map(([px, py]) => [px + x, py + y])

export const round = (points) =>
  points.map(([x, y]) => [Math.round(x), Math.round(y)])

export const isEqual = (a, b) =>
  a.length === b.length &&
  a.every(([x, y], i) => x === b[i][0] && y === b[i][1])

export const isClosed = (points) =>
  points.length > 1 &&
  points[0][0] === points.at(-1)[0] &&
  points[0][1] === points.at(-1)[1]

export const close = (points) =>
  isClosed(points) ? points : [...points, points[0]]

export const open = (points) =>
  isClosed(points) ? points.slice(0, -1) : points

export const bounds = (points) => {
  let xs = points.map(([x]) => x)
  let ys = points.map(([, y]) => y)
  let x = Math.min(...xs)
  let y = Math.min(...ys)

  return {
    x,
    y,
    width: Math.max(...xs) - x,
    height: Math.max(...ys) - y
  }
}

// Maps points from one box onto another.
export const fit = (points, from, to) =>
  points.map(([x, y]) => [
    to.x + (x - from.x) * to.width / from.width,
    to.y + (y - from.y) * to.height / from.height
  ])

// Returns which part of a box is at the given point, as a pair for
// the horizontal and vertical axis: -1 for the left or top edge, 1
// for the right or bottom edge and 0 in between; null if the point
// is outside. Edges extend by the tolerance on either side, but
// inwards never cover more than a quarter of the box.
export function hitBox ({ x, y, width, height }, [px, py], tolerance = 0) {
  let h = side(px, x, x + width, tolerance)
  let v = side(py, y, y + height, tolerance)

  return (h == null || v == null) ? null : [h, v]
}

function side (p, min, max, tolerance) {
  let inner = Math.min(tolerance, (max - min) / 4)

  if (p < min - tolerance || p > max + tolerance) return null
  if (p <= min + inner) return -1
  if (p >= max - inner) return 1

  return 0
}

// Moves the given edges of a box, or the whole box if there are
// none, without leaving the given size. An edge dragged past the
// opposite one flips the box: the result keeps the edges' roles,
// so a flipped box has a negative width or height. Pass it to fit
// to mirror the points and take their bounds for the actual box.
export function adjustBox (
  { x, y, width, height },
  [h, v],
  delta,
  max,
  min = 1
) {
  let left = x
  let right = x + width
  let top = y
  let bottom = y + height

  let dx = Math.round(delta.x)
  let dy = Math.round(delta.y)

  if (!h && !v) {
    dx = restrict(dx, -left, max.width - right)
    dy = restrict(dy, -top, max.height - bottom)

    return { x: x + dx, y: y + dy, width, height }
  }

  if (h < 0) left = edge(left + dx, right, max.width, min, h)
  if (h > 0) right = edge(right + dx, left, max.width, min, h)
  if (v < 0) top = edge(top + dy, bottom, max.height, min, v)
  if (v > 0) bottom = edge(bottom + dy, top, max.height, min, v)

  return { x: left, y: top, width: right - left, height: bottom - top }
}

// Keeps a moving edge within limits and off the opposite edge.
function edge (pos, opposite, limit, min, dir) {
  pos = restrict(pos, 0, limit)

  if (Math.abs(pos - opposite) >= min)
    return pos

  pos = opposite + dir * min
  return (pos < 0 || pos > limit) ? opposite - dir * min : pos
}
