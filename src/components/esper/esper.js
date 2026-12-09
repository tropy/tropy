import React from 'react'
import cx from 'classnames'
import { debounce, memoize, throttle } from '../../common/util.js'
import { copy } from '../../clipboard.js'
import { Toolbar } from '../toolbar.js'
import { FILTERS } from '../../esper/index.js'
import { EsperContainer } from './container.js'
import { EsperError } from './error.js'
import { EsperHeader } from './header.js'
import * as ToolGroup from './tools.js'
import { EsperPanel } from './panel.js'
import { EsperOverlay } from './overlay.js'
import { EsperView } from './view.js'
import { Transcription } from '../transcription/transcription.js'
import { TranscriptionPanel } from '../transcription/panel.js'
import { pick, restrict } from '../../common/util.js'
import { Cache } from '../../common/cache.js'
import { isHorizontal, rotate, round } from '../../common/math.js'
import { growingEdge } from '../../common/selection.js'
import { addOrientation, subOrientation } from '../../common/iiif.js'
import { match } from '../../keymap.js'
import { getResolution } from '../../dom.js'
import { getActiveTool, textBounds } from '../../esper/util.js'
import { ESPER, SASS } from '../../constants/index.js'
import { Document } from 'alto-xml'

const {
  TOOL,
  MODE,
  OVERLAY
} = ESPER

const {
  MAX_ZOOM,
  MIN_WIDTH,
  MIN_HEIGHT,
  MIN_ZOOM,
  PAN_DURATION,
  PAN_STEP_SIZE,
  ROTATE_DURATION,
  TOOLBAR,
  ZOOM_DURATION,
  ZOOM_STEP_SIZE,
  ZOOM_PRECISION
} = SASS.ESPER

const parseAltoDocument = memoize((data, width, height, angle, mirror) => {
  let doc = Document.parse(data)

  return (doc.strings().next().done) ?
    null :
    doc.setTransform({ width, height, angle, mirror })
})


export class Esper extends React.Component {

  #lastImageChangeData

  container = React.createRef()
  esper = React.createRef()

  state = {
    isTextureMissing: false,
    isTextureReady: false,
    isVisible: false,
    over: false,
    quicktool: null,

    activeSelection: null,
    alt: false,

    // Derived from props; constrained by photo/selection and resize
    minZoom: MIN_ZOOM,
    zoom: 1,
    zoomToFill: MIN_ZOOM,

    // Derived from photo/selection
    width: 0,
    height: 0,
    ...Esper.defaultImageProps
  }

  static getDerivedStateFromProps (props, prevState) {
    let id
    let src
    let image = Esper.getDerivedImageStateFromProps(props)

    let text = parseAltoDocument(
      props.transcription?.data,
      image.width,
      image.height,
      props.transcription?.angle,
      props.transcription?.mirror)

    if (props.photo && !props.photo.pending) {
      id = props.selection?.id ?? props.photo.id
      src = Cache.url(props.cache, 'full', props.photo)
    }


    if (id === prevState.id && src === prevState.src && text === prevState.text)
      return null
    else
      return {
        ...prevState,
        text,
        textSelection: new Map,
        quicktool: null,
        activeSelection: (id === prevState.id) ? prevState.activeSelection : null,
        id,
        src,
        zoom: props.zoom || prevState.zoom,
        ...image
      }
  }

  static getDerivedImageStateFromProps ({ photo, selection }) {
    let image = selection || photo
    let state = { ...Esper.defaultImageProps }

    if (image != null) {
      for (let prop in Esper.defaultImageProps) {
        state[prop] = image[prop]
      }

      Object.assign(state, addOrientation(image, photo))
    }

    return state
  }

  // Subtle: we missappropriate shouldComponentUpdate to detect
  // changes to the active image that happen outside of Esper,
  // for example a rotation via context menu or an undo/redo.
  //
  // All the pertinent image props are in the derived state: but
  // the state acts like a buffer and may deviate when the image
  // is manipulated in Esper. Because we don't want props that
  // change because of manipulations in Esper to overwrite the
  // state (which may be ahead of the props). For this reason,
  // we need a way to detect changes image props which result from
  // actions outside of Esper. The suggested way to do this is
  // to derive all the values a second time so we can compare them
  // in `getDerivedStateFromProps`.
  //
  // We can't do this in componentDidUpdate because the prop
  // changes alone will not cause the component to update. We do
  // this here instead, so as not to pollute the state with
  // duplicates of all image props.

  shouldComponentUpdate (nextProps, nextState) {
    if (this.state.src !== nextState.src)
      return true // view going to reset anyway!
    if (this.state.id !== nextState.id)
      return true // view going to sync anyway!
    if (this.props.transcription !== nextProps.transcription)
      return true

    if (this.didImageChange(nextProps, nextState)) {
      let state = Esper.getDerivedImageStateFromProps(nextProps)
      let duration = !this.state.isVisible ? 0 : undefined // -> default

      this.esper.current.sync({
        ...nextProps,
        x: this.esper.current.x,
        y: this.esper.current.y
      }, { ...nextState, ...state }, duration)

      this.setState(state)
      this.#lastImageChangeData = null
    }

    return true
  }

  // Returns true if any of the image props changed and if the
  // new values are different from next state. The intent is that
  // this flags only changes which happened outside of Esper.
  didImageChange (nextProps, nextState) {
    let image = this.props.selection || this.props.photo
    let nextImage = nextProps.selection || nextProps.photo

    if (nextImage == null || nextImage === image)
      return false

    if (nextImage.mirror !== image.mirror || nextImage.angle !== image.angle) {
      let { angle, mirror } = addOrientation(nextImage, nextProps.photo)

      if (mirror !== nextState.mirror)
        return true

      if (angle !== nextState.angle &&
        nextImage.angle !== this.#lastImageChangeData?.angle)
        return true
    }

    for (let prop in FILTERS) {
      if (nextImage[prop] !== image[prop] &&
        nextImage[prop] !== nextState[prop]) {
        return true
      }
    }

    return false
  }

  componentDidUpdate (prevProps, prevState) {
    let shouldViewReset = this.state.src !== prevState.src
    let shouldViewSync = this.state.id !== prevState.id
    let hasBecomeVisible = this.state.isVisible && !prevState.isVisible

    if (shouldViewReset || shouldViewSync || hasBecomeVisible) {
      let next = getZoomBounds(this.props, this.state, this.screen)
      let state = {
        ...this.state,
        ...next
      }

      if (this.state.isVisible) {
        shouldViewReset = shouldViewReset || !this.esper.current.photo

        if (shouldViewReset)
          this.esper.current.reset(this.props, state, hasBecomeVisible ? 850 : 0)
        else
          this.esper.current.sync(this.props, state)

      } else {
        this.esper.current.clear()
      }

      this.setState(next)

    } else {
      if (this.state.isVisible) {
        if (this.props.selections !== prevProps.selections)
          this.handleNewSelection(prevProps)

        if (this.props.selections !== prevProps.selections ||
          this.tool !== getActiveTool(prevProps, prevState) ||
          this.state.text !== prevState.text ||
          this.state.activeSelection !== prevState.activeSelection ||
          this.state.alt !== prevState.alt
        ) {
          this.esper.current.photo?.sync(this.props, this.state)
          this.esper.current.refreshCursor()
          this.esper.current.resume()
        }
      }
    }
  }

  componentWillUnmount () {
    this.handleImageChange.flush()
    this.handleViewChange.flush()
  }

  get isDisabled () {
    return this.props.isDisabled ||
      !this.state.isVisible ||
      this.state.isTextureMissing || /* TODO should be read-only */
      this.props.photo?.pending === true
  }

  get isSelectionOpen () {
    return this.props.selection != null
  }

  get screen () {
    return this.esper.current.app.screen
  }

  get tool () {
    return getActiveTool(this.props, this.state)
  }

  focus () {
    this.container.current.focus()
  }

  pan ({ x = 0, y = 0 }, animate) {
    if (this.props.mode !== MODE.FIT) {
      this.esper.current.move({
        x: Math.floor(this.esper.current.x + x),
        y: Math.floor(this.esper.current.y + y)
      }, {
        duration: animate ? PAN_DURATION : 0
      })
    }
  }

  // Subtle: textRange is the head/tail string index of the selection,
  // if it is contiguous. Selections made on the canvas are not, so it
  // is cleared unless the caller passes one in!
  setTextSelection = (textSelection, textRange = []) => {
    this.textRange = textRange
    this.setState({ textSelection })
  }

  // Subtle: when text is selected in the transcription, we may have to
  // pan the view to follow the growing edge of the selection!
  handleTranscriptionSelect = (textSelection, textRange) => {
    let edge = growingEdge(textRange, this.textRange)

    this.setTextSelection(textSelection, textRange)

    if (edge === 0)
      return

    let string = this.state.text?.getStringAt(
      (edge < 0) ? textRange[0] : textRange[1])

    if (string != null)
      this.esper.current.reveal(
        textBounds(string, this.props.selection), {
          padding: this.props.hasOverlayToolbar ? { top: TOOLBAR } : 0
        })
  }

  handleTextSelection = (textSelection) => {
    if (this.state.text) {
      this.setTextSelection(textSelection)
    }
  }

  copyTextSelection () {
    let text = this.state.text?.toPlainText(this.state.textSelection)
    if (text) {
      copy({ text })
      return true
    } else {
      return false
    }
  }

  handleChange = (esper) => {
    this.props.onChange({ esper })
  }

  handlePanelChange = (panel = !this.props.isPanelVisible) => {
    this.handleChange({ panel })
  }

  handleRevertToOriginal = () => {
    this.handleFilterChange(FILTERS)
    this.focus()
  }

  handleRotationChange = throttle((by) => {
    if (this.props.isReadOnly) return

    let state = {
      ...this.state,
      angle: rotate(this.state.angle, by)
    }

    Object.assign(state, getZoomBounds(this.props, state, this.screen))

    this.esper.current.rotate(state, {
      duration: ROTATE_DURATION,
      clockwise: by > 0,
      fixate: this.props.mode === MODE.ZOOM
    })

    this.setState(state)
    this.handleImageChange()
  }, ROTATE_DURATION / 2)

  handleWheelPan = ({ x, y }) => {
    this.pan({
      x: this.props.invertScroll ? -x : x,
      y: this.props.invertScroll ? -y : y
    })
  }

  handleWheelZoom = ({ x, y, by }) => {
    this.handleZoomChange({
      x,
      y,
      zoom: this.state.zoom + (this.props.invertZoom ? -by : by)
    })
  }

  handleZoomIn = ({ x, y } = {}, animate = false) => {
    this.handleZoomChange({
      x,
      y,
      zoom: this.state.zoom + ZOOM_STEP_SIZE
    }, animate)
  }

  handleZoomOut = ({ x, y } = {}, animate = false) => {
    this.handleZoomChange({
      x,
      y,
      zoom: this.state.zoom - ZOOM_STEP_SIZE
    }, animate)
  }

  handleZoomChange = ({ x, y, zoom }, animate) => {
    zoom = restrict(
      round(zoom, ZOOM_PRECISION),
      this.state.minZoom,
      MAX_ZOOM)

    this.setState({ zoom })

    this.esper.current.scale({
      zoom,
      mirror: this.state.mirror
    }, {
      duration: animate ? ZOOM_DURATION : 0,
      x,
      y
    })

    this.props.onChange({
      view: {
        [this.state.id]: { mode: MODE.ZOOM }
      }
    })
  }

  handleMirrorChange = () => {
    if (this.props.isReadOnly) return

    this.esper.current.flip()

    // Subtle: when flipping rotated photos, the angle will
    // change by 180 degrees, so we extract both mirror and
    // angle after the fact.
    this.setState({
      angle: this.esper.current.photo.angle,
      mirror: this.esper.current.photo.mirror
    })

    this.handleImageChange()
  }

  handleModeChange = ({ mode }) => {
    let { minZoom, mirror, zoom, zoomToFill } = this.state

    switch (mode) {
      case MODE.FILL:
        zoom = zoomToFill
        break
      case MODE.FIT:
        zoom = minZoom
        break
    }

    this.setState({ zoom })
    this.esper.current.scale({ zoom, mirror }, { duration: ZOOM_DURATION })

    this.props.onChange({
      view: { [this.state.id]: { mode } }
    })
  }

  handleToolChange = (tool) => {
    this.handleChange({ tool })
  }

  handleFilterChange = (opts) => {
    if (this.props.isReadOnly) return

    this.esper.current.filter({ ...this.state, ...opts })
    this.setState(opts)
    this.handleImageChange()
  }

  handleSelectionOpen = (selection) => {
    this.props.onSelect({
      photo: this.props.photo.id,
      item: this.props.photo.item,
      selection: selection.id,
      note: selection.notes[0]
    })
    this.handleToolChange(TOOL.ARROW)
  }

  handleSelectionClose = () => {
    this.props.onSelect({
      photo: this.props.photo.id,
      item: this.props.photo.item
    })
  }

  handleSelectionActivate = (selection) => {
    let activeSelection = this.props.isReadOnly ? null : (selection?.id ?? null)

    if (activeSelection !== this.state.activeSelection)
      this.setState({ activeSelection })
  }

  // Activates new selections, including ones added by undo/redo and API
  handleNewSelection (prevProps) {
    if (this.props.isReadOnly) return
    if (this.props.photo?.id !== prevProps.photo?.id) return

    let created = this.props.selections.find(s =>
      !prevProps.selections.some(p => p.id === s.id))

    if (created != null)
      this.setState({ activeSelection: created.id })
  }

  handleSelectionCreate = (selection) => {
    if (this.props.isReadOnly) return

    let { photo } = this.props
    let { angle, mirror } = subOrientation(this.state, photo)

    this.props.onSelectionCreate({
      photo: photo.id,
      angle,
      mirror,
      ...selection
    })
  }

  clearSelection () {
    if (this.esper.current.cancelDraft()) return true
    if (this.state.activeSelection == null) return false

    this.setState({ activeSelection: null })
    return true
  }

  deleteSelection () {
    if (this.esper.current.undoDraft()) return true
    if (this.props.isReadOnly || this.state.activeSelection == null)
      return false

    this.props.onSelectionDelete({
      photo: this.props.photo.id,
      selections: [this.state.activeSelection]
    })
    this.setState({ activeSelection: null })
    return true
  }

  handleSelectionReshape = (selection) => {
    if (this.props.isReadOnly) return
    this.props.onSelectionReshape(selection)
  }

  handleTextureChange = (isTextureReady) => {
    this.setState({
      isTextureReady,
      isTextureMissing: false
    })
  }


  handleKeyDown = (event) => {
    if (event.key === 'Alt') {
      if (!this.state.alt)
        this.setState({ alt: true })

      // Keep the alt key from activating the window menu
      if (this.state.activeSelection != null || this.tool === TOOL.SELECT)
        event.preventDefault()
    }

    if (this.state.quicktool != null) {
      this.handleQuickToolKeyDown(event)

    } else {
      switch (match(this.props.keymap, event)) {
        case 'copy':
          if (!this.copyTextSelection()) return
          break
        case 'selectAll':
          if (!this.state.text) return
          this.setTextSelection(this.state.text.select(true))
          break
        case 'zoomIn':
          this.handleZoomIn()
          break
        case 'zoomOut':
          this.handleZoomOut()
          break
        case 'zoomToFit':
          this.handleModeChange({ mode: MODE.FIT })
          break
        case 'zoomToFill':
          this.handleModeChange({ mode: MODE.FILL })
          break
        case 'rotateLeft':
          if (this.props.isReadOnly) return
          this.handleRotationChange(-90)
          break
        case 'rotateRight':
          if (this.props.isReadOnly) return
          this.handleRotationChange(90)
          break
        case 'up':
          this.pan({ y: PAN_STEP_SIZE * this.state.zoom })
          break
        case 'down':
          this.pan({ y: -PAN_STEP_SIZE * this.state.zoom })
          break
        case 'left':
          this.pan({ x: PAN_STEP_SIZE * this.state.zoom })
          break
        case 'right':
          this.pan({ x: -PAN_STEP_SIZE * this.state.zoom })
          break
        case 'panel':
          this.handlePanelChange()
          break
        case 'quicktool':
          this.setState({ quicktool: TOOL.PAN })
          break
        case 'arrow':
          this.handleToolChange(TOOL.ARROW)
          break
        case 'selection':
          if (this.props.isReadOnly || this.isSelectionOpen) return
          this.handleToolChange(TOOL.SELECT)
          break
        case 'clear':
          if (!this.clearSelection()) return
          break
        case 'delete':
          if (!this.deleteSelection()) return
          break
        default:
          return
      }
    }

    event.preventDefault()
    event.stopPropagation()
    event.nativeEvent.stopImmediatePropagation()
  }

  handleKeyUp = (event) => {
    if (event.key === 'Alt' && this.state.alt)
      this.setState({ alt: false })

    if (this.state.quicktool != null) {
      this.handleQuickToolKeyUp(event)
    }
  }

  handleQuickToolKeyDown ({ ctrlKey, metaKey, altKey }) {
    switch (this.state.quicktool) {
      case TOOL.PAN:
        if (ctrlKey || metaKey) {
          this.setState({ quicktool: altKey ? TOOL.ZOOM_OUT : TOOL.ZOOM_IN })
        }
        break
      case TOOL.ZOOM_IN:
        if (altKey) {
          this.setState({ quicktool: TOOL.ZOOM_OUT })
        }
        break
    }
  }

  // Subtle: On macOS pressing the cmd key suppresses all repeats
  // on key-down and all key-up events. To work around this, we clear
  // everything on key-up of cmd/ctrl or by default. The only valid
  // state without cmd/ctrl is just the space key, which will continue
  // to repeat as soon as cmd/ctrl are released, so the quicktool
  // will be initialized straight away on keydown.
  handleQuickToolKeyUp ({ key, ctrlKey, metaKey }) {
    switch (key) {
      case ' ':
      case 'Meta':
      case 'Control':
        this.setState({ quicktool: null })
        break
      case 'Alt':
        if (this.state.quicktool === TOOL.ZOOM_OUT) {
          this.setState({ quicktool: TOOL.ZOOM_IN })
        }
        break
      default:
        if (!(ctrlKey || metaKey)) {
          this.setState({ quicktool: null })
        }
        break
    }
  }

  // Subtle: the key-up event is lost if focus moves away first.
  handleBlur = () => {
    if (this.state.alt)
      this.setState({ alt: false })
  }

  handleContextMenu = (event) => {
    if (!this.props.isReadOnly) {
      this.props.onContextMenu(event, 'esper')
    }
  }

  handleMouseMove = () => {
    this.esper.current.resume()
  }

  handlePhotoError = (photo, isTextureMissing) => {
    if (!photo.broken)
      this.props.onPhotoError(photo.id)

    this.setState({
      isTextureMissing
    })
  }

  handleSlideIn = () => {
    if (!this.state.isVisible) {
      this.setState({ isVisible: true })
      requestIdleCallback(this.esper.current.resume)
    }
  }

  handleSlideOut = () => {
    if (this.state.isVisible) {
      this.setState({ isVisible: false })
      this.esper.current.stop()
      this.esper.current.stop.flush()
    }
  }

  handleResize = throttle(({ width, height }) => {
    let next = getZoomBounds(this.props, this.state, { width, height })

    this.esper.current.resize({
      width,
      height,
      zoom: next.zoom,
      mirror: this.state.mirror
    })

    this.setState(next)
  }, 50)

  handleResolutionChange = () => {
    this.setState({
      ...getZoomBounds(this.props, this.state, this.screen)
    })
  }

  handleImageChange = debounce(() => {
    try {
      if (this.state.id != null) {
        var data = {
          ...subOrientation(this.state, this.props.photo),
          ...pick(this.state, Object.keys(FILTERS))
        }

        this.props.onChange({
          [this.isSelectionOpen ? 'selection' : 'photo']: {
            id: this.state.id,
            data
          }
        })
      }
    } finally {
      this.#lastImageChangeData = data
    }
  }, 650)

  handleViewChange = debounce(() => {
    this.props.onChange({
      view: {
        [this.state.id]: {
          x: Math.round(this.esper.current.x),
          y: Math.round(this.esper.current.y),
          zoom: this.state.zoom
        }
      }
    })
  }, 650)


  render () {
    let { isDisabled } = this
    let { hasSideBySideLayout, overlay, transcription } = this.props

    let isOverlayVisible =
      overlay && transcription != null
    let isOverlaySplit = isOverlayVisible && overlay === OVERLAY.SPLIT

    return (
      <EsperContainer
        className={cx(this.tool, {
          'read-only': this.props.isReadOnly,
          'texture-missing': this.state.isTextureMissing,
          'panel-visible': this.props.isPanelVisible,
          [`text-overlay-${overlay}`]: isOverlayVisible
        })}
        ref={this.container}
        isDisabled={isDisabled}
        hasOverlayToolbar={this.props.hasOverlayToolbar}
        onEnter={this.handleSlideIn}
        onLeave={this.handleSlideOut}
        onContextMenu={this.handleContextMenu}
        onMouseMove={this.handleMouseMove}
        onBlur={this.handleBlur}
        onKeyDown={this.handleKeyDown}
        onKeyUp={this.handleKeyUp}>

        <div className="esper-container">
          <EsperHeader>
            <Toolbar.Left>
              <ToolGroup.Tool
                current={this.tool}
                isDisabled={isDisabled}
                isReadOnly={this.props.isReadOnly}
                isSelectionOpen={this.isSelectionOpen}
                onChange={this.handleChange}/>
              <ToolGroup.Rotation
                isDisabled={isDisabled || this.props.isReadOnly}
                mirror={this.state.mirror}
                onMirrorChange={this.handleMirrorChange}
                onRotationChange={this.handleRotationChange}/>
              <ToolGroup.Mode
                current={this.props.mode}
                isDisabled={isDisabled}
                onChange={this.handleModeChange}/>
              <ToolGroup.Zoom
                current={this.state.zoom}
                isDisabled={isDisabled}
                max={MAX_ZOOM}
                min={this.state.minZoom}
                onChange={this.handleZoomChange}/>
            </Toolbar.Left>
            <Toolbar.Right>
              <ToolGroup.Layout
                isAltLayout={hasSideBySideLayout && isOverlaySplit}
                isDisabled={isDisabled}
                onChange={this.handleChange}
                overlay={overlay}
                panel={this.props.isPanelVisible}/>
            </Toolbar.Right>
          </EsperHeader>
          <EsperView
            ref={this.esper}
            textSelection={this.state.textSelection}
            onChange={this.handleViewChange}
            onPhotoError={this.handlePhotoError}
            onResize={this.handleResize}
            onResolutionChange={this.handleResolutionChange}
            onSelectionOpen={this.handleSelectionOpen}
            onSelectionCreate={this.handleSelectionCreate}
            onSelectionReshape={this.handleSelectionReshape}
            onSelectionClose={this.handleSelectionClose}
            onSelectionActivate={this.handleSelectionActivate}
            onSelectText={this.handleTextSelection}
            onTextureChange={this.handleTextureChange}
            onWheelPan={this.handleWheelPan}
            onWheelZoom={this.handleWheelZoom}
            onZoomIn={this.handleZoomIn}
            onZoomOut={this.handleZoomOut}>

            {this.state.isTextureMissing &&
              <EsperError photoId={this.props.photo?.id}/>}

            <EsperPanel
              brightness={this.state.brightness}
              contrast={this.state.contrast}
              hue={this.state.hue}
              negative={this.state.negative}
              saturation={this.state.saturation}
              sharpen={this.state.sharpen}
              isDisabled={isDisabled || this.props.isReadOnly}
              isVisible={this.props.isPanelVisible}
              onChange={this.handleFilterChange}
              onRevert={this.handleRevertToOriginal}/>
          </EsperView>
        </div>

        {isOverlayVisible && (
          <EsperOverlay
            mode={overlay}
            isDisabled={isDisabled}
            panel={(
              <TranscriptionPanel
                active={transcription.id}
                isDisabled={isDisabled || this.props.isReadOnly}
                id={this.state.id}/>
            )}>
            <Transcription
              key={transcription.id}
              id={transcription.id}
              config={transcription.config}
              data={this.state.text}
              onSelect={this.handleTranscriptionSelect}
              selection={this.state.textSelection}
              status={transcription.status}
              text={transcription.text}/>
          </EsperOverlay>
        )}

      </EsperContainer>
    )
  }

  static defaultProps = {
    tool: TOOL.ARROW,
    zoom: 1
  }

  static defaultImageProps = {
    angle: 0,
    mirror: false,
    ...FILTERS
  }
}


const getZoomBounds = (props, state, screen = {}) => {
  let minZoom = MIN_ZOOM / getResolution()
  let zoom = state.zoom
  let zoomToFill = minZoom
  let image = props.selection || state

  if (image) {
    let { width, height } = image

    if (!isHorizontal(state.angle)) {
      [width, height] = [height, width]
    }

    minZoom = getZoomToFit(screen, width, height, minZoom)
    zoomToFill = getZoomToFill(screen, width)

    switch (props.mode) {
      case MODE.FILL:
        zoom = zoomToFill
        break
      case MODE.FIT:
        zoom = minZoom
        break
    }

    if (minZoom > zoom) zoom = minZoom
  }

  return { minZoom, zoom, zoomToFill }
}

const getZoomToFill = ({ width = MIN_WIDTH }, w) =>
  round(Math.min(MAX_ZOOM, width / w), ZOOM_PRECISION)

const getZoomToFit =
  ({ width = MIN_WIDTH, height = MIN_HEIGHT }, w, h, minZoom) =>
    round(
      Math.min(minZoom, Math.min(width / w, height / h)),
      ZOOM_PRECISION)
