import { run } from '../../support/saga.js'
import { Merge, Split } from '#tropy/commands/item/merge.js'
import * as act from '#tropy/actions/index.js'

describe('Merge items', () => {
  const state = {
    items: {
      1: { id: 1, photos: [11], tags: [], lists: [] },
      2: { id: 2, photos: [12], tags: [], lists: [] },
      3: { id: 3, photos: [13], tags: [], lists: [], deleted: true }
    },
    metadata: { 1: { id: 1 }, 2: { id: 2 } }
  }

  const db = { transaction () {} }

  const exec = (payload) =>
    run(new Merge(act.item.merge(payload), { db }).exec(), {
      state,
      mocks: [[db.transaction, () => ({
        photos: [12], tags: [], lists: [], data: {}
      })]]
    })

  const fails = (payload, code) =>
    expect(() => exec(payload)).to.throw().with.property('code', code)

  it('marks the merged items deleted', () => {
    let { puts } = exec([1, 2])

    expect(puts).to.deep.include(
      act.item.bulk.update([[2], { deleted: true, photos: [] }]))
  })

  it('fails without items to merge', () => {
    fails([1], 'EINVAL')
    fails([1, 1], 'EINVAL')
  })

  it('fails for unknown or deleted items', () => {
    fails([1, 4], 'ENOENT')
    fails([4, 1], 'ENOENT')
    fails([1, 3], 'ENOENT')
  })

  it('restores the merged items on split', () => {
    let item = state.items[1]
    let items = [state.items[2]]
    let { puts } = run(new Split(act.item.split({
      item, items, data: {}, lists: [], tags: []
    }), { db }).exec())

    expect(puts).to.deep.include(act.item.bulk.update({ 2: items[0] }))
  })
})
