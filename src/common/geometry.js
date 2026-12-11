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

export const area = (points) =>
  Math.abs(points.reduce((sum, [x, y], i) => {
    let [nx, ny] = points[(i + 1) % points.length]
    return sum + x * ny - nx * y
  }, 0)) / 2

// Splits an outline which crosses itself into simple parts, which
// do not overlap and cover its inside by the even-odd rule: areas
// enclosed twice are outside. Simple outlines are kept as they are.
export function split (points) {
  let edges = points.map((p, i) => [p, points[(i + 1) % points.length]])
  let ys = new Set()

  for (let i = 0; i < edges.length; ++i) {
    for (let j = i + 2; j < edges.length; ++j) {
      // The first and the last edge are neighbours too.
      if (i === 0 && j === edges.length - 1) continue

      let p = crossing(...edges[i], ...edges[j])
      if (p != null) ys.add(p[1])
    }
  }

  if (!ys.size) return [points]

  for (let [, y] of points) ys.add(y)
  ys = [...ys].sort((a, b) => a - b)

  let parts = []

  for (let k = 1; k < ys.length; ++k) {
    let top = ys[k - 1]
    let bottom = ys[k]

    let spans = edges
      .filter(([[, ay], [, by]]) =>
        Math.min(ay, by) <= top && Math.max(ay, by) >= bottom)
      .map(([a, b]) => [xAt(a, b, top), xAt(a, b, bottom)])
      .sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]))

    for (let i = 1; i < spans.length; i += 2) {
      let [l, r] = [spans[i - 1], spans[i]]

      parts.push([
        [l[0], top],
        ...(r[0] !== l[0] ? [[r[0], top]] : []),
        [r[1], bottom],
        ...(l[1] !== r[1] ? [[l[1], bottom]] : [])
      ])
    }
  }

  return parts
}

// Returns where the line through two points is at the given height.
function xAt ([ax, ay], [bx, by], y) {
  if (y === ay) return ax
  if (y === by) return bx

  return ax + (y - ay) * (bx - ax) / (by - ay)
}

// Returns the point where two segments cross each other
function crossing ([ax, ay], [bx, by], [cx, cy], [dx, dy]) {
  let d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx)
  if (d === 0) return null

  let t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d
  let u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d

  if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return null

  return [ax + t * (bx - ax), ay + t * (by - ay)]
}

// Returns the index of the point closest to the given position,
// if it is within the tolerance on both axes; null otherwise.
export function hitPoint (points, [px, py], tolerance = 0) {
  let index = null
  let min = Infinity

  for (let i = 0; i < points.length; ++i) {
    let dx = Math.abs(points[i][0] - px)
    let dy = Math.abs(points[i][1] - py)
    let distance = Math.max(dx, dy)

    if (distance <= tolerance && distance < min) {
      index = i
      min = distance
    }
  }

  return index
}

// Returns the edge closest to the given position, if it is within
// the tolerance: the index of the point the edge starts at and the
// point on the edge next to the position; null otherwise.
export function hitEdge (points, [px, py], tolerance = 0) {
  let hit = null
  let min = Infinity

  for (let i = 0; i < points.length; ++i) {
    let [ax, ay] = points[i]
    let [bx, by] = points[(i + 1) % points.length]
    let dx = bx - ax
    let dy = by - ay
    let length = dx * dx + dy * dy

    let t = length ?
      restrict(((px - ax) * dx + (py - ay) * dy) / length, 0, 1) :
      0

    let point = [ax + t * dx, ay + t * dy]
    let distance = Math.hypot(px - point[0], py - point[1])

    if (distance <= tolerance && distance < min) {
      hit = { index: i, point }
      min = distance
    }
  }

  return hit
}

// Moves a single point, without leaving the given size.
export function movePoint (points, index, delta, max) {
  let [x, y] = points[index]

  return points.with(index, [
    restrict(x + delta.x, 0, max.width),
    restrict(y + delta.y, 0, max.height)
  ])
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
