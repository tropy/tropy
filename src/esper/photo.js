import {
  Container, ColorMatrixFilter, Graphics, Sprite, Rectangle
} from 'pixi.js'
import { AdjustmentFilter } from 'pixi-filters'
import { SharpenFilter } from './filter/index.js'
import {
  SelectionHandles, SelectionLayer, SelectionOverlay
} from './selection.js'
import { TextLayer } from './text-layer.js'
import { constrain, getActiveTool } from './util.js'
import { getResolution } from '../dom.js'
import { deg, isHorizontal } from '../common/math.js'
import { ESPER } from '../constants/index.js'
import { rectangle, split } from '../common/geometry.js'


const NEGATIVE = [
  -1, 0, 0, 1, 0, 0, -1, 0, 1, 0, 0, 0, -1, 1, 0, 0, 0, 0, 1, 0
]

export const FILTERS = {
  brightness: 0,
  contrast: 0,
  hue: 0,
  negative: false,
  saturation: 0,
  sharpen: 0
}

export class Photo extends Container {
  #width
  #height
  #resolution
  #pivot
  #tool = ESPER.TOOL.ARROW

  constructor ({ x = 0, y = 0, width, height, resolution }) {
    super()

    this.#width = width
    this.#height = height

    this.pivot.set(x + width / 2, y + height / 2)

    this.bg = new Sprite()
    this.addChild(this.bg)

    this.bg.filters = [
      new AdjustmentFilter(),
      new SharpenFilter(0, width, height),
      new ColorMatrixFilter()
    ]

    this.current = {}

    this.handleResolutionChange(resolution)

    this.selections = new SelectionLayer()
    this.addChild(this.selections)

    // New selections, shown as they were drawn until the store
    // has a selection in their place.
    this.created = []

    // The outline being drawn point by point, if any.
    this.draft = null
    this.pointer = null
    this.pending = new Graphics()
    this.pending.eventMode = 'none'
    this.addChild(this.pending)

    this.handles = new SelectionHandles()
    this.addChild(this.handles)

    this.overlay = new SelectionOverlay()
    this.addChild(this.overlay)

    this.textLayer = new TextLayer()
    this.addChild(this.textLayer)
  }

  get adjust () {
    return this.bg.filters[0]
  }

  get angle () {
    return deg(this.rotation)
  }

  get colors () {
    return this.bg.filters[2]
  }

  get mirror () {
    return this.scale.x < 0
  }

  get tool () {
    return this.#tool
  }

  get resolution () {
    return this.#resolution
  }

  set tool (tool) {
    this.#tool = tool
    this.setCursor()
  }
  
  setCursor (cursor = this.defaultCursor) {
    this.cursor = cursor

    for (let selection of this.selections.children)
      selection.cursor = (cursor === this.#tool) ? null : cursor
  }

  get defaultCursor () {
    let { visible, mode } = this.handles

    if (visible && mode === 'vertices' && this.#tool === ESPER.TOOL.ARROW)
      return 'vertex'

    if (this.alt && this.draft == null && this.#tool === ESPER.TOOL.SELECT)
      return 'vertex'

    return this.#tool
  }

  getWidth (zoom = this.scale.y) {
    return this.#width * zoom
  }

  getHeight (zoom = this.scale.y) {
    return this.#height * zoom
  }

  getBoundsProjection ({
    zoom = this.scale.y,
    rotation = this.rotation
  } = {}) {
    let width = this.getWidth(zoom)
    let height = this.getHeight(zoom)

    return isHorizontal(deg(rotation)) ?
      new Rectangle(0, 0, width, height) :
      new Rectangle(0, 0, height, width)
  }

  // Returns the screen bounds of a rectangle in local coordinates,
  // taking rotation and mirroring into account.
  getScreenBounds ({ x, y, width, height }) {
    // Subtle: skip the transform update after the first corner only!
    let [a, b, c, d] = [
      this.toGlobal({ x, y }, undefined, false),
      this.toGlobal({ x: x + width, y }, undefined, true),
      this.toGlobal({ x, y: y + height }, undefined, true),
      this.toGlobal({ x: x + width, y: y + height }, undefined, true)
    ]

    return {
      left: Math.min(a.x, b.x, c.x, d.x),
      right: Math.max(a.x, b.x, c.x, d.x),
      top: Math.min(a.y, b.y, c.y, d.y),
      bottom: Math.max(a.y, b.y, c.y, d.y)
    }
  }

  getPanLimits (screen, ...args) {
    let { width, height } = this.getBoundsProjection(...args)

    let dx = Math.max(0, width - screen.width)
    let dy = Math.max(0, height - screen.height)

    return new Rectangle(
      (screen.width - dx) / 2, (screen.height - dy) / 2, dx, dy
    )
  }

  // Mirror the image across the x-axis without changing position
  flip (at, skipUpdate = true) {
    let origin = this.toLocal(at, null, null, skipUpdate)

    if (!isHorizontal(deg(this.rotation)))
      this.rotation = (this.rotation + Math.PI) % (2 * Math.PI)

    this.scale.x = -this.scale.x
    this.position.x += at.x - this.toGlobal(origin, null, false).x

    if (!skipUpdate && this.parent)
      this.updateLocalTransform()
  }

  // Changes pivot without changing position. For temporary pivot
  // changes, release is expected to be called as soon as possible.
  // If multiple fixate() calls come in, the original pivot is the
  // one that will be restored on released!
  fixate (at, isReleasePending = true, skipUpdate = true) {
    if (isReleasePending && this.#pivot == null) {
      this.#pivot = this.pivot.clone()
    }

    this.toLocal(at, null, this.pivot, skipUpdate)
    this.position.copyFrom(at)
  }

  // Restores previous pivot without changing position
  release (skipUpdate = true) {
    if (this.#pivot == null) return

    this.toGlobal(this.#pivot, this.position, skipUpdate)
    this.pivot.copyFrom(this.#pivot)

    this.#pivot = null
  }

  handleResolutionChange (resolution = getResolution()) {
    this.#resolution = resolution

    for (let filter of this.bg.filters) {
      filter.resolution = resolution
    }
  }

  filter ({
    brightness = 0,
    contrast = 0,
    hue = 0,
    negative = false,
    saturation = 0,
    sharpen = 0
  } = {}) {
    this.brightness(brightness)
    this.current.brightness = brightness
    this.contrast(contrast)
    this.current.contrast = contrast
    this.hue(hue)
    this.current.hue = hue
    this.negative(negative)
    this.current.negative = negative
    this.saturation(saturation)
    this.current.saturation = saturation
    this.sharpen(sharpen)
    this.current.sharpen = sharpen
  }

  brightness (value = 0) {
    if (value >= 0) {
      this.adjust.brightness = 1 + value / 100
      this.adjust.gamma = 1
    } else {
      this.adjust.brightness = 1
      this.adjust.gamma = 1 + value / 100
    }

    return this
  }

  contrast (value = 0) {
    this.adjust.contrast = 1 + value / 100
    return this
  }

  constrain (...args) {
    constrain(this.position, this.getPanLimits(...args))
  }

  destroy () {
    super.destroy({
      children: true,
      texture: true,
      textureSource: true,
      context: true
    })
  }

  hue (value = 0) {
    this.colors.hue((360 + value) % 360, false)
    return this
  }

  // Subtle: apply after hue, if you need both!
  negative (negative = false) {
    if (negative) {
      // this.colors.negative()
      this.colors.matrix =
        this.colors._multiply([], this.colors.matrix, NEGATIVE)
    }

    return this
  }

  saturation (value = 0) {
    this.adjust.saturation = 1 + value / 100
    return this
  }

  sharpen (intensity = 0) {
    this.bg.filters[1].intensity = intensity
    return this
  }

  sync (props, state = {}) {
    let { width, height } = props.selection || state

    this.#width = width
    this.#height = height

    this.alt = state.alt
    this.selections.sync(props, state)
    this.handles.sync(props, state)
    this.overlay.sync(props, state)
    this.tool = getActiveTool(props, state)
    this.textLayer.sync(props, state)

    if (props.tool !== ESPER.TOOL.SELECT || props.selection != null)
      this.draft = null

    this.created = this.created.filter(({ x, y, width, height }) =>
      !props.selections.some(s =>
        s.x === x && s.y === y && s.width === width && s.height === height))
  }

  update (dragState, textSelection) {
    this.pending.clear()

    if (this.selections.visible) {
      let last = this.created.at(-1)
      let { fill, line } = ESPER.COLOR.selection.live

      for (let { polygon, ...rect } of this.created) {
        polygon ??= rectangle(rect)

        for (let part of split(polygon))
          this.pending.poly(part.flat(), true).fill(fill)

        this.pending
          .poly(polygon.flat(), true)
          .stroke({ width: 1 / this.scale.y, ...line })
      }

      if (this.draft != null)
        this.drawDraft()

      this.selections.update(dragState, dragState?.reshape)
      this.handles.update(
        dragState ?? (last && { selection: last, tool: ESPER.TOOL.SELECT }),
        dragState?.reshape)
    }

    if (this.overlay.visible) {
      this.overlay.update()
    }

    if (this.textLayer.visible) {
      this.textLayer.update(textSelection)
    }
  }

  drawDraft () {
    let scale = 1 / this.scale.y
    let { line } = ESPER.COLOR.selection.live
    let [first, ...rest] = this.draft

    this.pending.moveTo(...first)

    for (let point of rest)
      this.pending.lineTo(...point)

    if (this.pointer != null)
      this.pending.lineTo(this.pointer.x, this.pointer.y)

    this.pending.stroke({ width: scale, ...line })

    for (let [x, y] of this.draft) {
      let size = ESPER.HANDLE.vertex * scale

      this.pending
        .rect(x - size / 2, y - size / 2, size, size)
        .fill(ESPER.COLOR.handle.line)
    }
  }
}
