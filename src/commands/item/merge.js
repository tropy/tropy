import { all, call, put, select } from 'redux-saga/effects'
import { Command } from '../command.js'
import { ITEM } from '../../constants/index.js'
import { CodeError } from '../../common/error.js'
import { isDistinct } from '../../common/util.js'
import * as act from '../../actions/index.js'
import * as mod from '../../models/index.js'


export class Merge extends Command {
  *exec () {
    let { db } = this.options
    let { payload, meta } = this.action

    if (payload.length < 2)
      throw new CodeError('EINVAL', 'merge needs at least two items')
    if (!isDistinct(payload))
      throw new CodeError('EINVAL', 'items must be unique')

    let [[item, ...items], metadata] = yield select(state => [
      payload.map(id => state.items[id]),
      state.metadata
    ])

    for (let [i, it] of [item, ...items].entries())
      if (it == null || it.deleted)
        throw new CodeError('ENOENT', `unknown item: ${payload[i]}`)

    let { id } = item
    let data = { ...metadata[id] }
    delete data.id

    let m = yield call(db.transaction, tx =>
      mod.item.merge(tx, item, items, metadata, meta.now))

    let ids = items.map(it => it.id)

    yield all([
      put(act.photo.bulk.update([m.photos, { item: id }])),
      put(act.item.bulk.update([ids, { deleted: true, photos: [] }])),
      put(act.metadata.insert({ id, ...m.data })),
      put(act.nav.select.item({ item: id }))
    ])

    this.undo = act.item.split({
      item, items, data, lists: m.lists, tags: m.tags
    })
    this.meta = { dec: items.length }

    return {
      ...item,
      modified: new Date(meta.now),
      lists: [...item.lists, ...m.lists],
      photos: [...item.photos, ...m.photos],
      tags: [...item.tags, ...m.tags]
    }
  }
}

Merge.register(ITEM.MERGE)


export class Split extends Command {
  *exec () {
    let { db } = this.options
    let { payload, meta } = this.action
    let { item, items, data, lists, tags } = payload
    let photos = items.flatMap(it =>
      it.photos.map(id => ({ id, item: it.id })))

    yield call(db.transaction, tx =>
      mod.item.split(tx, item.id, items, data, lists, tags, meta.now))

    yield all([
      put(act.photo.update(photos)),
      put(act.item.bulk.update(Object.fromEntries(
        items.map(it => [it.id, it])))),
      put(act.metadata.insert({ id: item.id, ...data }))
    ])

    this.undo = act.item.merge([item.id, ...items.map(i => i.id)])
    this.meta = { inc: items.length }

    return { ...item, modified: new Date(meta.now) }
  }
}

Split.register(ITEM.SPLIT)
