import { Photo } from '#tropy/esper/photo.js'
import { ESPER } from '#tropy/constants/index.js'

describe('esper/Photo', () => {
  describe('reshape', () => {
    const OLD = [[0, 0], [9, 0], [9, 9]]
    const FIRST = [[1, 1], [9, 1], [9, 9]]
    const SECOND = [[2, 2], [9, 2], [9, 9]]

    let sync = (photo, polygon) => {
      photo.sync({
        selections: polygon ? [{ id: 1, width: 9, height: 9, polygon }] : [],
        tool: ESPER.TOOL.ARROW
      }, { width: 100, height: 100 })

      return photo.reshape
    }

    let photo

    beforeEach(() => {
      photo = new Photo({ width: 100, height: 100 })
      photo.reshape = { id: 1, polygon: SECOND }
    })

    afterEach(() => {
      photo.destroy()
    })

    it('is kept while the store is behind', () => {
      expect(sync(photo, OLD)).to.have.property('polygon', SECOND)
      expect(sync(photo, FIRST)).to.have.property('polygon', SECOND)
    })

    it('is dropped once the store has the same shape', () => {
      expect(sync(photo, SECOND.map(([x, y]) => [x, y]))).to.be.null

      // Or if the selection is gone
      photo.reshape = { id: 1, polygon: SECOND }
      expect(sync(photo)).to.be.null
    })
  })
})
