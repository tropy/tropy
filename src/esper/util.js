import * as css from '../css.js'
import { restrict } from '../common/util.js'
import { darwin } from '../common/os.js'
import { ESPER, SASS } from '../constants/index.js'

const { CURSOR, ZOOM_LINEAR_MAX } = SASS.ESPER

export function getActiveTool ({ selection, tool }, { quicktool }) {
  tool = quicktool || tool

  if (selection && tool === ESPER.TOOL.SELECT)
    return ESPER.TOOL.ARROW
  else
    return tool
}

export function getHandleMode (tool, alt = false) {
  switch (tool) {
    case ESPER.TOOL.ARROW:
      return alt ? 'vertices' : 'box'
    case ESPER.TOOL.SELECT:
      return 'vertices'
    default:
      return null
  }
}

const RESIZE = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize']

export function getHandleCursor (handle, rotation = 0, mirror = false) {
  if (handle == null) return null

  let [h, v] = handle
  if (!h && !v) return 'move'

  let angle = Math.atan2(v, mirror ? -h : h) + rotation
  return RESIZE[((Math.round(angle / (Math.PI / 4)) % 4) + 4) % 4]
}

export function constrain (pos, { left, top, bottom, right }) {
  pos.x = (restrict(pos.x, left, right))
  pos.y = (restrict(pos.y, top, bottom))

  return pos
}

export const coords = (event) => ({
  x: event.offsetX,
  y: event.offsetY,
  dx: event.deltaX,
  dy: event.deltaY,
  ctrl: event.ctrlKey || event.metaKey,
  shift: event.shiftKey,
  pinch: isPinchToZoom(event)
})

export const isDoubleClickSupported = (tool) =>
  tool === ESPER.TOOL.PAN || tool === ESPER.TOOL.ARROW

const isPinchToZoom = ({ type, ctrlKey, metaKey, shiftKey }) =>
  darwin && type === 'wheel' && ctrlKey && !(metaKey || shiftKey)

export const equal = (p1, p2) =>
  p1.x === p2.x && p1.y === p2.y

export const center = ({ x = 0, y = 0, width, height }) => ({
  x: Math.round(x + width / 2),
  y: Math.round(y + height / 2)
})

export function setScaleMode (texture, zoom) {
  if (texture == null) return

  let { source } = texture
  let crisp = (zoom > ZOOM_LINEAR_MAX) || (zoom === 1)
  let scaleMode = crisp ? 'nearest' : 'linear'

  if (source.scaleMode !== scaleMode) {
    source.scaleMode = scaleMode
  }
}

const svg = (name) =>
  [`${name}@1x.svg`, `${name}@2x.svg`]

export function addCursorStyle (styles, name, cursor = CURSOR[name]) {
  if (cursor == null) return

  styles[name] = css.cursor(svg(cursor.default), cursor)
  styles[`${name}-active`] = css.cursor(svg(cursor.active), cursor)
}

export function move (pos, { x = 0, y = 0 } = {}) {
  pos.x += x
  pos.y += y

  return pos
}

// Returns the position which brings the given rectangle into view,
// moving by the minimal amount; rectangles which do not fit will be
// centered. Snaps to whole pixels, because we don't round on render.
export function intoView ({ x, y }, { left, top, right, bottom }, view) {
  return {
    x: Math.round(x + shift([left, right], [view.left, view.right])),
    y: Math.round(y + shift([top, bottom], [view.top, view.bottom]))
  }
}

// Returns the offset which brings the interval [a, b] into [c, d].
// Invariant: a <= b and c <= d
function shift ([a, b], [c, d]) {
  if (b - a > d - c)
    return (c + d) / 2 - (a + b) / 2

  if (a < c) return c - a
  if (b > d) return d - b

  return 0
}

// Subtle: text coordinates are relative to the photo selection!
// Returns null for strings without coordinates.
export const textBounds = (node, offset) => {
  let bounds = node.bounds()

  if (bounds == null)
    return null

  bounds = normalize(bounds)

  return offset ? move(bounds, offset) : bounds
}

// True if rectangle covers given fraction of the box on both axes.
export const covers = (rect, box, fraction = 0.5) =>
  spans(rect.x, rect.width, box.x, box.width, fraction) &&
  spans(rect.y, rect.height, box.y, box.height, fraction)

export const intersects = (a, b) =>
  covers(a, b, 0)

const spans = (a, aw = 0, b, bw = 0, fraction) =>
  Math.min(a + aw, b + bw) - Math.max(a, b) >= Math.min(aw, bw) * fraction

export function union (a, b) {
  if (a == null) return b
  if (b == null) return a

  let x = Math.min(a.x, b.x)
  let y = Math.min(a.y, b.y)

  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y
  }
}

// Returns a point's offset from the center of a rectangle,
// scaled by its size, as a measure for overlapping string bounds.
export const centerOffset = ({ x, y }, rect) => ({
  dx: (x - (rect.x + rect.width / 2)) / (rect.width / 2 || 1),
  dy: (y - (rect.y + rect.height / 2)) / (rect.height / 2 || 1)
})

export const inset = ({ x, y, width, height }, p = 0) => {
  let padding = (typeof p === 'number')
    ? { top: p, bottom: p, left: p, right: p }
    : { top: 0, bottom: 0, left: 0, right: 0, ...p }

  return {
    left: x + padding.left,
    top: y + padding.top,
    right: x + width - padding.right,
    bottom: y + height - padding.bottom
  }
}

export function clamp ({ x, y, width, height }, bounds) {
  if (x < 0) {
    width += x
    x = 0
  }
  if (y < 0) {
    height += y
    y = 0
  }
  if (x + width > bounds.width) {
    width = bounds.width - x
  }
  if (y + height > bounds.height) {
    height = bounds.height - y
  }

  return { x, y, width, height }
}

export function normalize ({
  x = 0, y = 0, width = 0, height = 0
}, round = false) {

  if (width < 0) {
    x = x + width
    width = -width
  }

  if (height < 0) {
    y = y + height
    height = -height
  }

  if (round) {
    x = Math.round(x)
    y = Math.round(y)
    width = Math.round(width)
    height = Math.round(height)
  }

  return {
    x, y, width, height
  }
}
