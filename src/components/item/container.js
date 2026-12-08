import React from 'react'
import { connect } from 'react-redux'
import { Resizable } from '../resizable.js'
import { Esper } from '../esper/index.js'
import { NotePad } from '../note/index.js'
import * as act from '../../actions/index.js'
import cx from 'classnames'
import { SASS, ITEM } from '../../constants/index.js'


import {
  selectCachePrefix,
  selectEsperSelections,
  selectEsperView
} from '../../selectors/index.js'
import { selectActiveTranscription } from '../../slices/transcriptions.js'

const { LAYOUT } = ITEM
const { ESPER } = SASS

class Item extends React.PureComponent {
  get dimension () {
    return (this.props.settings.layout === LAYOUT.SIDE_BY_SIDE) ?
      'width' : 'height'
  }

  get size () {
    switch (this.props.settings.layout) {
      case LAYOUT.STACKED:
        return this.props.esper.height
      case LAYOUT.SIDE_BY_SIDE:
        return this.props.esper.width
      default:
        return 100
    }
  }

  get hasSideBySideLayout () {
    return this.props.settings.layout === LAYOUT.SIDE_BY_SIDE
  }

  get hasOverlayToolbars () {
    return this.props.settings.overlayToolbars &&
      this.props.settings.layout !== LAYOUT.SIDE_BY_SIDE
  }

  getResizableProps (layout = this.props.settings.layout) {
    return layout === LAYOUT.SIDE_BY_SIDE ?
        { edge: 'right', margin: ESPER.MIN_WIDTH, min: ESPER.MIN_WIDTH } :
        { edge: 'bottom', margin: ESPER.MIN_HEIGHT, min: ESPER.MIN_HEIGHT }
  }

  handleContextMenu = (event, scope = 'item-view', opts = {}) => {
    this.props.onContextMenu(event, scope, {
      layout: this.props.settings.layout,
      maximize: this.props.settings.maximize,
      ...opts
    })
  }

  handleEsperChange = ({ photo, selection, view, esper }) => {
    if (esper != null) {
      this.props.onUiUpdate({ esper })
    }
    if (photo != null) {
      this.props.onPhotoSave(photo)
    }
    if (selection != null) {
      this.props.onSelectionSave(selection)
    }
    if (view != null) {
      this.props.onEsperChange({ view })
    }
  }

  handleEsperResize = (value) => {
    this.props.onUiUpdate({
      esper: { [this.dimension]: value }
    })
  }

  render () {
    let { settings } = this.props

    return (
      <div
        className={cx(
          'item-container',
          settings.layout,
          `${settings.maximize}-maximized`
        )}
        onContextMenu={this.handleContextMenu}>
        {settings.maximize !== 'notepad' && (
          <Resizable
            {...this.getResizableProps()}
            isBuffered
            isRelative
            skip={settings.maximize === 'esper'}
            value={this.size}
            onChange={this.handleEsperResize}>
            <Esper
              {...this.props.view}
              cache={this.props.cache}
              mode={this.props.view.mode || settings.zoomMode}
              hasOverlayToolbar={this.hasOverlayToolbars}
              hasSideBySideLayout={this.hasSideBySideLayout}
              invertScroll={settings.invertScroll}
              invertZoom={settings.invertZoom}
              isDisabled={this.props.isDisabled || !this.props.photo}
              isReadOnly={this.props.isDisabled || this.props.isReadOnly}
              isPanelVisible={this.props.esper.panel}
              keymap={this.props.keymap.Esper}
              photo={this.props.photo}
              selection={this.props.selection}
              selections={this.props.selections}
              tool={this.props.esper.tool}
              transcription={this.props.transcription}
              overlay={this.props.esper.overlay}
              onContextMenu={this.handleContextMenu}
              onChange={this.handleEsperChange}
              onMaximize={this.handleMaximize}
              onPhotoError={this.props.onPhotoError}
              onSelect={this.props.onPhotoSelect}
              onSelectionCreate={this.props.onSelectionCreate}
              onSelectionDelete={this.props.onSelectionDelete}
              onSelectionReshape={this.props.onSelectionReshape}/>
          </Resizable>
        )}
        {settings.maximize !== 'esper' && (
          <NotePad
            note={this.props.note}
            hasTitlebar={this.hasSideBySideLayout || settings.maximize === 'notepad'}
            isDisabled={this.props.isDisabled || !this.props.photo}
            isReadOnly={this.props.isDisabled || this.props.isReadOnly}
            keymap={this.props.keymap.NotePad}
            onContextMenu={this.handleContextMenu}/>
        )}
      </div>
    )
  }
}

export const ItemContainer = connect(
  // Cursor-bound props follow the `photoCursor` and `photo` props,
  // not the store's cursor: off screen, the item view defers them.
  (state, { photoCursor, photo }) => ({
    cache: selectCachePrefix(state),
    esper: state.ui.esper,
    view: selectEsperView(state, photoCursor),
    keymap: state.keymap,
    selection: state.selections[photoCursor] ?? null,
    selections: selectEsperSelections(state, photo?.id),
    settings: state.settings,
    transcription: selectActiveTranscription(state, photoCursor)
  }),

  dispatch => ({
    onSelectionCreate (...args) {
      dispatch(act.selection.create(...args))
    },

    onSelectionDelete (...args) {
      dispatch(act.selection.delete(...args))
    },

    onSelectionReshape ({ id, polygon }) {
      dispatch(act.selection.save({ id, data: { polygon } }, {
        history: 'add'
      }))
    },

    onSelectionSave (...args) {
      dispatch(act.selection.save(...args))
    },

    onEsperChange (...args) {
      dispatch(act.esper.update(...args))
    },

    onPhotoError (...args) {
      dispatch(act.photo.error(...args))
    }

  }), null, { forwardRef: true }
)(Item)
