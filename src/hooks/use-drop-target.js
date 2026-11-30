import { useEffect, useState } from 'react'
import { useEvent } from './use-event.js'
import { dropTargetForElements, monitorForElements } from '../components/dnd.js'
import { darwin, linux } from '../common/os.js'

const isCopy = (input) =>
  input != null && (darwin ? input.altKey : input.ctrlKey)

// Workaround: On Wayland Chromium reports no modifier keys
// while dragging. So on Linux we record the modifiers on dragstart.
let initial = null

if (linux)
  monitorForElements({
    onGenerateDragPreview: ({ location }) => {
      initial = location.initial.input
    },
    onDrop: () => {
      initial = null
    }
  })

export function useDropTarget ({
  accept,
  canCopy = false,
  canDrop,
  isDisabled = false,
  onDrag,
  onDrop
}) {
  let [element, setElement] = useState(null)
  let [isOver, setIsOver] = useState(false)

  let handleCanDrop = useEvent((data) =>
    !isDisabled &&
    [accept].flat().includes(data.type) &&
    (canDrop == null || canDrop(data)))

  let handleDrag = useEvent((data, input) => {
    onDrag?.(data, { input })
  })

  let handleDrop = useEvent((data, args) => {
    onDrop?.(data, args)
  })

  useEffect(() => {
    if (element == null) return

    return dropTargetForElements({
      element,
      canDrop: ({ source }) => handleCanDrop(source.data),
      getDropEffect: ({ input }) =>
        (canCopy && (isCopy(input) || isCopy(initial))) ? 'copy' : 'move',
      onDragEnter: ({ location, source }) => {
        setIsOver(true)
        handleDrag(source.data, location.current.input)
      },
      onDrag: ({ location, source }) => {
        handleDrag(source.data, location.current.input)
      },
      onDragLeave: () => {
        setIsOver(false)
      },
      onDrop: ({ location, self, source }) => {
        setIsOver(false)

        if (location.current.dropTargets[0]?.element === element)
          handleDrop(source.data, {
            dropEffect: self.dropEffect,
            input: location.current.input
          })
      }
    })
  }, [element, canCopy, handleCanDrop, handleDrag, handleDrop])

  return [{ isOver }, setElement]
}
