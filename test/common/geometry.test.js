import { close, open } from '#tropy/common/geometry.js'

describe('geometry', () => {
  const TRIANGLE = [[10, 20], [40, 20], [25, 50]]

  describe('close/open', () => {
    it('add and remove the closing vertex', () => {
      let ring = close(TRIANGLE)

      expect(ring).to.eql([...TRIANGLE, [10, 20]])
      expect(open(ring)).to.eql(TRIANGLE)
    })
  })
})
