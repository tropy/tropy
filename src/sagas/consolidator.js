import { cancel, delay, fork, put, select, take } from 'redux-saga/effects'
import { getPhotosWithErrors } from '../selectors/index.js'
import * as act from '../actions/index.js'
import { warn } from '../common/log.js'

const getStaleSelections = ({ selections }) =>
  Object.values(selections).filter(selection =>
    selection.stale && !selection.consolidating)

const needsConsolidation = ({ meta }) =>
  !!meta.consolidate

const DELAY = 1000

export function *consolidate () {
  try {
    yield delay(DELAY)

    let photos = yield select(getPhotosWithErrors)

    if (photos.length > 0) {
      yield put(act.photo.consolidate(photos, { force: true }))
    }

    let selections = yield select(getStaleSelections)

    if (selections.length > 0) {
      yield put(act.photo.consolidate(
        selections.map(selection => selection.id),
        { type: 'selection', hidden: true }))
    }

  } catch (err) {
    warn({ err }, 'unexpected error in *consolidate')
  }
}

export function *consolidator () {
  let task

  while (true) {
    yield take(needsConsolidation)
    if (task) {
      yield cancel(task)
    }
    task = yield fork(consolidate)
  }
}
