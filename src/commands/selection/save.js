import { call, select } from 'redux-saga/effects'
import { Command } from '../command.js'
import { SELECTION } from '../../constants/index.js'
import { pick } from '../../common/util.js'
import { bounds, isEqual, round } from '../../common/geometry.js'
import * as mod from '../../models/index.js'
import act from '../../actions/selection.js'


export class Save extends Command {
  *exec () {
    let { db } = this.options
    let { payload, meta } = this.action
    let { id, data } = payload

    if (data.polygon != null)
      data = { ...data, polygon: round(data.polygon) }

    let original = yield select(state =>
      pick(state.selections[id], Object.keys(data)))

    yield call(db.transaction, tx =>
      mod.selection.save(tx, { id, timestamp: meta.now, ...data }))

    this.undo = act.save({ id, data: original })

    if (data.polygon == null)
      return { id, ...data }

    if (original.polygon == null || !isEqual(data.polygon, original.polygon))
      this.meta = { consolidate: true }

    return { id, ...data, ...bounds(data.polygon) }
  }
}

Save.register(SELECTION.SAVE)
