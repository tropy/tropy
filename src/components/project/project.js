import { useLayoutEffect, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import cx from 'classnames'
import { useDraftState } from '../../hooks/use-draft-state.js'
import { useTransitionState } from '../../hooks/use-transition-state.js'
import { useEvent } from '../../hooks/use-event.js'
import { useGlobalEvent } from '../../hooks/use-global-event.js'
import { useGlobalKeys } from '../../hooks/use-global-keys.js'
import { ProjectView } from './view.js'
import { ItemView } from '../item/view.js'
import { ModalLayer } from '../modal-layer.js'
import { MessageBox } from '../message-box.js'
import { TranscriptionConfig } from '../transcription/config.js'
import { PhotoPreview } from '../photo/preview.js'
import { QuickLook } from '../quicklook.js'
import * as act from '../../actions/index.js'
import * as nav from '../../slices/nav/index.js'
import { IconTropyLarge } from '../icons.js'

const MODALS = {
  'message-box': MessageBox,
  'transcription-config': TranscriptionConfig
}

const modeToString = (mode) =>
  `${mode}-mode`

export const ProjectClosed = () =>
  <div className="project closed"/>

export const ProjectCover = () => (
  <div className="cover">
    <IconTropyLarge/>
  </div>
)

export const Project = ({
  isOver,
  project,
  ref,
  timeout = 3000
}) => {
  let dispatch = useDispatch()

  let dom = useRef(null)

  let navMode = useSelector(state => state.nav.mode)
  let isTrash = useSelector(state => nav.selectIsView(state, 'trash'))

  let mode = useTransitionState(dom, navMode, {
    timeout,
    toString: modeToString,
    skipTransition: !project.isReady
  })

  let isItemMode = !!(
    (mode.current === 'item') ^ mode.isChanging
  )

  let inert = !project.isReady || !!project.isClosing

  let keymap = useSelector(state => state.keymap.global)
  useGlobalKeys(inert ? null : keymap)

  useGlobalEvent('back', () => {
    if (isItemMode)
      dispatch(act.nav.mode.back())
  })

  // TODO use event propagation instead of passing down callback!
  let handleContextMenu = useEvent((event, ...args) => {
    event.stopPropagation()
    dispatch(act.context.show(event, ...args))
  })

  let panel = useSelector(state => state.ui.panel)
  let [offset, setOffset] = useDraftState(panel.width)

  let handlePanelResize = useEvent(({ value }) => {
    setOffset(value)
  })

  let handlePanelDragStop = useEvent(() => {
    dispatch(act.ui.update({
      panel: { width: Math.round(offset) }
    }))
  })

  // HACK set opening/closing class on DOM element
  // because these typically coincide
  // with the component's fade transition classes
  // which are overwritten by changing the className prop!
  useLayoutEffect(() => {
    dom.current?.classList.toggle('closing', !!project.isClosing)
    dom.current?.classList.toggle('opening', !project.isReady)
  }, [project.isReady, project.isClosing])

  if (project.closed)
    return <ProjectClosed/>

  return (
    <div
      ref={(node) => {
        dom.current = node
        ref?.(node)
      }}
      className={cx('project', mode.className, {
        over: isOver
      })}
      onContextMenu={handleContextMenu}>

      <ProjectView
        inert={inert}
        isDisabled={isItemMode}
        offset={offset}
        onContextMenu={handleContextMenu}
        project={project}/>

      <ItemView
        inert={inert}
        isItemMode={isItemMode}
        isProjectClosing={project.isClosing}
        isReadOnly={project.isReadOnly || isTrash}
        offset={offset}
        panel={panel}
        onContextMenu={handleContextMenu}
        onPanelDragStop={handlePanelDragStop}
        onPanelResize={handlePanelResize}/>

      <ModalLayer modals={MODALS}/>

      <QuickLook>
        <PhotoPreview/>
      </QuickLook>

      <ProjectCover/>
    </div>
  )
}
