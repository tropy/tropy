import { Container, Graphics, Polygon } from 'pixi.js'
import { BLANK } from '../common/util.js'
import { ESPER } from '../constants/index.js'
import { getActiveTool, getHandleMode, normalize } from './util.js'
import { rectangle, split } from '../common/geometry.js'


export class SelectionLayer extends Container {
  constructor () {
    super()
    this.on('mousemove', this.handleMouseMove)
    this.visible = false
  }

  update ({ selection, tool } = BLANK, reshape) {
    if (!this.children.length) return

    const scale = 1 / this.parent.scale.y
    let i = 0

    for (; i < this.children.length - 1; ++i) {
      let child = this.children[i]
      child.update(scale, (reshape?.id === child.data.id) ? reshape : undefined)
    }

    let liveSelection = (selection && tool === ESPER.TOOL.SELECT)
      ? normalize(selection)
      : BLANK

    this.children[i].update(scale, liveSelection, 'live')
  }

  destroy () {
    super.destroy({ children: true })
  }

  // Subtle: the hovered selection is set by Esper, because the
  // layer does not see the pointer leave a selection for the photo.
  handleMouseMove (event) {
    if (event.target instanceof Selection)
      event.stopPropagation()
  }

  isVisible (selection, tool) {
    return selection == null && (
      tool === ESPER.TOOL.ARROW || tool === ESPER.TOOL.SELECT
    )
  }

  getEventModeFor (tool) {
    return (tool === ESPER.TOOL.ARROW) ? 'static' : 'none'
  }

  sync (props, state) {
    let tool = getActiveTool(props, state)

    this.visible = this.isVisible(props.selection, tool)
    this.eventMode = this.getEventModeFor(tool)
    this.active = state.activeSelection

    let selections = props.selections.toSorted((a, b) =>
      b.width * b.height - a.width * a.height)

    for (let i = 0; i < selections.length; ++i) {
      if (i >= this.children.length) {
        this.addChild(new Selection())
      }

      this.children[i].sync(selections[i])
    }

    if (this.children.length <= selections.length) {
      this.addChild(new Selection())
    }

    this.children[selections.length].sync(BLANK)

    if (this.children.length > selections.length + 1) {
      for (let s of this.removeChildren(selections.length + 1)) {
        s.destroy()
      }
    }
  }
}

const points = ({ x, y, width, height, polygon }) =>
  polygon ?? ((width && height) ? rectangle({ x, y, width, height }) : null)

const outline = (data) =>
  points(data)?.flat()

const parts = (data) =>
  split(points(data) ?? []).map(part => part.flat())


export class Selection extends Graphics {
  constructor () {
    super()
    this.data = BLANK
    this.eventMode = 'static'
  }

  get isBlank () {
    return this.data === BLANK
  }

  get isHovered () {
    return !this.isBlank && this.data.id === this.parent.hovered
  }

  get isActive () {
    return !this.isBlank && this.data.id === this.parent.active
  }

  destroy () {
    this.data = null
    super.destroy(true)
  }

  update (
    scale = 1,
    data = this.data,
    state = (this.isHovered || this.isActive) ? 'hovered' : 'default'
  ) {
    this.clear()

    let line = outline(data)
    if (!line) return

    let colors = ESPER.COLOR.selection[state]

    for (let part of (data === this.data) ? this.parts : parts(data))
      this.poly(part, true).fill(colors.fill)

    this
      .poly(line, true)
      .stroke({ width: scale, ...colors.line })
  }

  sync (data = BLANK) {
    this.data = data
    this.parts = parts(data)

    if (this.isBlank || this.parent.eventMode !== 'none') {
      this.hitArea = null
    } else {
      this.hitArea = new Polygon(outline(data))
    }
  }
}


export class SelectionOverlay extends Container {
  constructor () {
    super()

    this.cacheAsTexture = false
    this.visible = false

    this.addChild(new Graphics(), new Graphics())
  }

  update () {
    this.children[1].clear()
    this.children[0].clear()

    if (this.open == null || this.parent == null) return

    let scale = 1 / this.parent.scale.y
    let { bg } = this.parent

    this.children[1]
      .poly(outline(this.open), true)
      .fill({ color: 0, alpha: 0 })
      .stroke({ width: scale, ...ESPER.COLOR.mask.line })

    this.children[0]
      .rect(0, 0, bg.width, bg.height)
      .fill(ESPER.COLOR.mask.fill)

    for (let part of parts(this.open))
      this.children[0].poly(part, true).cut()
  }


  sync ({ selection }) {
    this.open = selection
    this.children[0].clear()
    this.visible = (selection != null)
  }

  contains (point) {
    return this.children[0].containsPoint(point)
  }
}


export class SelectionPreview extends Graphics {
  constructor () {
    super()
    this.eventMode = 'none'
    this.created = []
    this.draft = null
    this.pointer = null
  }

  sync (props) {
    this.visible = this.parent.selections.visible

    if (props.tool !== ESPER.TOOL.SELECT || props.selection != null)
      this.draft = null

    this.created = this.created.filter(({ x, y, width, height }) =>
      !props.selections.some(s =>
        s.x === x && s.y === y && s.width === width && s.height === height))
  }

  update () {
    this.clear()

    let scale = 1 / this.parent.scale.y
    let { fill, line } = ESPER.COLOR.selection.live

    for (let data of this.created) {
      for (let part of parts(data))
        this.poly(part, true).fill(fill)

      this
        .poly(outline(data), true)
        .stroke({ width: scale, ...line })
    }

    if (this.draft == null) return

    let [first, ...rest] = this.draft

    this.moveTo(...first)

    for (let point of rest)
      this.lineTo(...point)

    if (this.pointer != null)
      this.lineTo(this.pointer.x, this.pointer.y)

    this.stroke({ width: scale, ...line })

    for (let [x, y] of this.draft) {
      let size = ESPER.HANDLE.vertex * scale

      this
        .rect(x - size / 2, y - size / 2, size, size)
        .fill(ESPER.COLOR.handle.line)
    }
  }
}


export class SelectionHandles extends Graphics {
  constructor () {
    super()
    this.eventMode = 'none'
    this.visible = false
  }

  sync (props, state) {
    this.data = (props.selection == null && state.activeSelection != null) ?
      props.selections.find(s => s.id === state.activeSelection) :
      null

    this.mode = getHandleMode(getActiveTool(props, state), state.alt)
    this.visible = this.data != null && this.mode != null
  }

  update ({ handle, selection, tool } = BLANK, reshape) {
    this.clear()

    // Subtle: a drag keeps the mode it started in.
    let mode = (handle == null) ?
      this.mode :
      Array.isArray(handle) ? 'box' : 'vertices'

    let isLive =
      tool === ESPER.TOOL.SELECT && selection?.width && selection.height
    let data = isLive ?
      { ...normalize(selection), polygon: selection.polygon } :
      this.current(reshape)

    this.visible = data != null && mode != null

    if (!this.visible || this.parent == null) return

    let scale = 1 / this.parent.scale.y
    let { line, fill } = ESPER.COLOR.handle

    if (mode === 'box') {
      let box = rectangle(data)

      this
        .poly(box.flat(), true)
        .stroke({ width: scale, ...line })

      for (let [x, y] of box)
        this
          .square(x, y, ESPER.HANDLE.box * scale)
          .fill(fill)
          .stroke({ width: scale, ...line })

    } else {
      let points = data.polygon ?? rectangle(data)

      for (let i = 0; i < points.length; ++i) {
        let size = (i === this.hovered) ?
          ESPER.HANDLE.hovered :
          ESPER.HANDLE.vertex

        this
          .square(...points[i], size * scale)
          .fill(line)
      }

      if (this.ghost != null && !isLive)
        this
          .square(...this.ghost, ESPER.HANDLE.vertex * scale)
          .fill(fill)
          .stroke({ width: scale, ...line })
    }
  }

  current (reshape) {
    return (this.data != null && reshape?.id === this.data.id) ?
      reshape :
      this.data
  }

  square (x, y, size) {
    return this.rect(x - size / 2, y - size / 2, size, size)
  }
}
