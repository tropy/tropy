import { run } from '../../support/saga.js'
import { Explode } from '#tropy/commands/item/explode.js'
import * as act from '#tropy/actions/index.js'

describe('Explode item', () => {
  const state = {
    items: {
      1: { id: 1, photos: [11, 12, 13], tags: [], lists: [] },
      2: { id: 2, photos: [14], tags: [], lists: [] },
      3: { id: 3, photos: [15, 16], tags: [], lists: [], deleted: true }
    }
  }

  const db = { transaction () {} }

  const exec = (payload) => {
    let cmd = new Explode(act.item.explode(payload), { db })
    run(cmd.exec(), { state })
    return cmd
  }

  const fails = (payload, code) =>
    expect(() => exec(payload)).to.throw().with.property('code', code)

  it('fails for unknown or deleted items', () => {
    fails({ id: 4 }, 'ENOENT')
    fails({ id: 3 }, 'ENOENT')
  })

  it('fails without photos to explode', () => {
    fails({ id: 2 }, 'EINVAL')
    fails({ id: 1, photos: [] }, 'EINVAL')
  })

  it('fails for duplicate photos or photos of other items', () => {
    fails({ id: 1, photos: [12, 12] }, 'EINVAL')
    fails({ id: 1, photos: [14] }, 'EINVAL')
  })

  describe('on redo', () => {
    const redo = () => {
      let cmd = new Explode(act.item.explode({
        id: 1,
        photos: [12, 13],
        items: { 5: { id: 5 }, 6: { id: 6 } }
      }), { db })
      return { cmd, ...run(cmd.exec(), { state }) }
    }

    it('keeps item ids numbers', () => {
      expect(redo().cmd.undo.payload.items).to.eql([5, 6])
    })

    it('loads the metadata undo removed', () => {
      expect(redo().puts).to.deep.include(act.metadata.load([5, 6]))
    })
  })
})
