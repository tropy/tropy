import { selections } from '#tropy/reducers/selections.js'
import { PHOTO, SELECTION } from '#tropy/constants/index.js'

describe('selections reducer', () => {
  const state = { 2: { id: 2, photo: 1, angle: 0 } }

  let save = (payload, meta) =>
    selections(state, {
      type: SELECTION.SAVE,
      payload,
      meta: { done: true, was: 0, ...meta }
    })[2]

  it('applies saves, marking those in need of consolidation as stale', () => {
    expect(save({ id: 2, angle: 90 }))
      .to.include({ photo: 1, angle: 90 })
      .and.not.have.property('stale')
    expect(save({ id: 2, x: 5 }, { consolidate: true }))
      .to.include({ x: 5, stale: true })
  })

  describe('on consolidation of selections', () => {
    const stale = { 2: { ...state[2], stale: true } }

    let consolidate = (payload, meta, error, was = stale) =>
      selections(was, {
        type: PHOTO.CONSOLIDATE,
        payload,
        error,
        meta: { type: 'selection', ...meta }
      })

    let done = (payload, selection, error) =>
      consolidate(payload, {
        done: true,
        now: 42,
        selections: [2]
      }, error, {
        2: { ...state[2], stale: false, consolidating: true, ...selection }
      })[2]

    it('clears the mark at the start', () => {
      expect(consolidate([2])).to.eql({
        2: { ...state[2], stale: false, consolidating: true }
      })
    })

    it('keeps the mark of selections saved in the meantime', () => {
      expect(done([2]))
        .to.include({ stale: false, consolidating: false, consolidated: 42 })
      expect(done([2], { stale: true }))
        .to.include({ stale: true, consolidating: false, consolidated: 42 })
    })

    it('gives up on selections that failed', () => {
      expect(done([]))
        .to.include({ stale: false, consolidating: false })
      expect(done({ message: 'failed' }, {}, true))
        .to.include({ stale: false, consolidating: false })
        .and.not.have.property('consolidated')
    })

    it('ignores consolidations of photos', () => {
      expect(consolidate([2], { type: undefined, done: true }))
        .to.equal(stale)
    })
  })
})
