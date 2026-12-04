import { HISTORY } from '../constants/index.js'


function target ({ payload }) {
  return payload.id ?? payload.item ?? payload.photo
}

// Steps merge only if they change the same fields, 
// because the merged step keeps the first undo only
function fields ({ payload }) {
  return (payload.data == null) ?
    null :
    Object.keys(payload.data).sort().join()
}

function canMerge (a, b) {
  if (a.redo.meta?.agent !== b.redo.meta?.agent)
    return false

  if (a.undo.type !== b.undo.type)
    return false

  if (fields(a.undo) !== fields(b.undo))
    return false

  let id = target(a.undo)
  return id != null && id === target(b.undo)
}

export function history (state = { past: [], future: [] }, {
  type,
  payload,
  meta
}) {
  switch (type) {
    case HISTORY.UNDO:
      return {
        past: state.past.slice(1),
        future: [state.past[0], ...state.future]
      }
    case HISTORY.REDO:
      return {
        past: [state.future[0], ...state.past],
        future: state.future.slice(1)
      }
    case HISTORY.TICK:
      if (meta.mode === 'merge' && state.past.length) {
        const { undo } = state.past[0]

        if (canMerge(state.past[0], payload)) {
          return {
            past: [
              { ...payload, undo }, ...state.past.slice(1)
            ],
            future: []
          }
        }
      }

      return {
        past: [payload, ...state.past],
        future: []
      }

    case HISTORY.DROP:
      return {
        past: [],
        future: []
      }
    default:
      return state
  }
}
