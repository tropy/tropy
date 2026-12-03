import assert from 'node:assert'
import { call, put, select } from 'redux-saga/effects'
import { Command } from '../command.js'
import { ITEM } from '../../constants/index.js'
import { CodeError } from '../../common/error.js'
import { isDistinct, remove } from '../../common/util.js'
import * as act from '../../actions/index.js'
import * as mod from '../../models/index.js'


export class Explode extends Command {
  *exec () {
    let { db } = this.options
    let { payload, meta } = this.action

    let item = yield select(state => state.items[payload.id])

    if (item == null || item.deleted)
      throw new CodeError('ENOENT', `unknown item: ${payload.id}`)

    let photos = payload.photos || item.photos.slice(1)

    if (photos.length === 0)
      throw new CodeError('EINVAL', 'no photos to explode')
    if (!isDistinct(photos))
      throw new CodeError('EINVAL', 'photos must be unique')

    for (let photo of photos)
      if (!item.photos.includes(photo))
        throw new CodeError('EINVAL', `photo ${photo} is not in item ${item.id}`)

    let items = {}
    let moves = {}

    if (payload.items == null) {
      yield call(db.transaction, async tx => {
        await mod.subject.touch(tx, { id: item.id, timestamp: meta.now })

        for (let photo of photos) {
          let dup = await mod.item.dup(tx, item.id)

          await mod.photo.move(tx, { ids: [photo], item: dup.id })
          moves[photo] = { item: dup.id }
          dup.photos.push(photo)

          items[dup.id] = dup
        }
      })

    } else {
      items = payload.items
      let restored = Object.values(items).map(it => it.id)

      assert(restored.length === photos.length)

      yield call(db.transaction, async tx => {
        await mod.subject.touch(tx, { id: item.id, timestamp: meta.now })
        await mod.item.restore(tx, restored)

        for (let i = 0, ii = photos.length; i < ii; ++i) {
          let pid = photos[i]
          let iid = restored[i]

          await mod.photo.move(tx, { ids: [pid], item: iid })
          moves[pid] = { item: iid }
        }
      })
    }

    // Reload metadata into state!
    let ids = Object.values(items).map(it => it.id)

    yield put(act.metadata.load(ids))
    yield put(act.photo.bulk.update(moves))

    this.undo = act.item.implode({ item, items: ids })

    this.redo = act.item.explode({
      id: item.id,
      photos, items
    })

    this.meta = {
      inc: photos.length
    }

    return {
      ...items,
      [item.id]: {
        ...item,
        modified: new Date(meta.now),
        photos: remove(item.photos, ...photos)
      }
    }
  }
}

Explode.register(ITEM.EXPLODE)


export class Implode extends Command {
  *exec () {
    let { db } = this.options
    let { payload, meta } = this.action
    let { item, items } = payload
    let { id, photos } = item

    yield call(db.transaction, async tx => {
      await mod.subject.touch(tx, { id, timestamp: meta.now })
      await mod.item.implode(tx, { id, photos, items })
    })

    yield put(act.photo.bulk.update([photos, { item: id }]))
    yield put(act.item.remove(items))
    yield put(act.nav.select.item({ item: id }))

    this.meta = {
      dec: items.length
    }

    return { ...item, modified: new Date(meta.now) }
  }
}

Implode.register(ITEM.IMPLODE)
