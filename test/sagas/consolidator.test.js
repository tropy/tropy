import { run } from '../support/saga.js'
import { consolidate } from '#tropy/sagas/consolidator.js'
import * as act from '#tropy/actions/index.js'

describe('consolidator saga', () => {
  let puts = (state) => {
    let saga = consolidate()
    saga.next()
    return run(saga, { state }).puts
  }

  it('consolidates broken photos', () => {
    expect(puts({
      photos: { 1: { id: 1, broken: true } },
      selections: {}
    })).to.eql([
      act.photo.consolidate([1], { force: true })
    ])
  })

  it('consolidates stale selections, unless in progress', () => {
    expect(puts({
      photos: { 1: { id: 1 } },
      selections: {
        2: { id: 2, photo: 1, stale: true },
        3: { id: 3, photo: 1 },
        4: { id: 4, photo: 1, stale: true, consolidating: true }
      }
    })).to.eql([
      act.photo.consolidate([2], { type: 'selection', hidden: true })
    ])
  })
})
