import {
  adjustBox, close, fit, hitBox, isRectangle, open, rectangle
} from '#tropy/common/geometry.js'

describe('geometry', () => {
  const TRIANGLE = [[10, 20], [40, 20], [25, 50]]
  const BOX = { x: 10, y: 20, width: 30, height: 30 }

  describe('isRectangle', () => {
    it('is true for the corners of a box in any order', () => {
      expect(isRectangle(rectangle(BOX))).to.be.true
      expect(isRectangle(rectangle(BOX).reverse())).to.be.true
    })

    it('is false otherwise', () => {
      expect(isRectangle(TRIANGLE)).to.be.false
      expect(isRectangle([[0, 0], [10, 0], [10, 10], [0, 11]])).to.be.false
      expect(isRectangle([[0, 0], [10, 10], [10, 0], [0, 10]])).to.be.false
      expect(isRectangle([[0, 0], [0, 0], [10, 10], [10, 10]])).to.be.false
    })
  })

  describe('close/open', () => {
    it('add and remove the closing vertex', () => {
      let ring = close(TRIANGLE)

      expect(ring).to.eql([...TRIANGLE, [10, 20]])
      expect(open(ring)).to.eql(TRIANGLE)
    })
  })

  describe('fit', () => {
    it('keeps the relative position of points in the box', () => {
      expect(fit(TRIANGLE, BOX, { x: 0, y: 0, width: 60, height: 15 }))
        .to.eql([[0, 0], [60, 0], [30, 15]])
      expect(fit(TRIANGLE, BOX, { ...BOX, x: 11, y: 18 }))
        .to.eql([[11, 18], [41, 18], [26, 48]])
    })
  })

  describe('hitBox', () => {
    it('finds edges, corners and the interior', () => {
      expect(hitBox(BOX, [10, 20])).to.eql([-1, -1])
      expect(hitBox(BOX, [25, 50])).to.eql([0, 1])
      expect(hitBox(BOX, [40, 35])).to.eql([1, 0])
      expect(hitBox(BOX, [25, 35])).to.eql([0, 0])
      expect(hitBox(BOX, [41, 35])).to.be.null

      // With tolerance on both sides of an edge
      expect(hitBox(BOX, [7, 35], 3)).to.eql([-1, 0])
      expect(hitBox(BOX, [13, 35], 3)).to.eql([-1, 0])
      expect(hitBox(BOX, [43, 53], 3)).to.eql([1, 1])
      expect(hitBox(BOX, [6, 35], 3)).to.be.null
      expect(hitBox(BOX, [14, 35], 3)).to.eql([0, 0])
    })

    it('keeps the interior of small boxes', () => {
      let box = { x: 0, y: 0, width: 8, height: 8 }

      expect(hitBox(box, [4, 4], 5)).to.eql([0, 0])
      expect(hitBox(box, [2, 4], 5)).to.eql([-1, 0])
      expect(hitBox(box, [-5, 13], 5)).to.eql([-1, 1])
    })
  })

  describe('adjustBox', () => {
    const MAX = { width: 100, height: 100 }

    it('moves the given edges only', () => {
      expect(adjustBox(BOX, [1, 0], { x: 5, y: 9 }, MAX))
        .to.eql({ ...BOX, width: 35 })
      expect(adjustBox(BOX, [-1, -1], { x: -4, y: 6 }, MAX))
        .to.eql({ x: 6, y: 26, width: 34, height: 24 })
    })

    it('moves the whole box without edges', () => {
      expect(adjustBox(BOX, [0, 0], { x: 5.4, y: -3 }, MAX))
        .to.eql({ ...BOX, x: 15, y: 17 })
    })

    it('flips the box if an edge passes the opposite one', () => {
      let box = adjustBox(BOX, [1, 1], { x: -50, y: 5 }, MAX)

      expect(box).to.eql({ ...BOX, width: -10, height: 35 })
      expect(fit(TRIANGLE, BOX, box)).to.eql([[10, 20], [0, 20], [5, 55]])
    })

    it('never collapses the box', () => {
      expect(adjustBox(BOX, [1, 0], { x: -30, y: 0 }, MAX))
        .to.eql({ ...BOX, width: 1 })
      expect(adjustBox(BOX, [-1, 0], { x: 30, y: 0 }, MAX))
        .to.eql({ ...BOX, x: 39, width: 1 })
    })

    it('stays within the maximum size', () => {
      expect(adjustBox(BOX, [1, -1], { x: 500, y: -500 }, MAX))
        .to.eql({ x: 10, y: 0, width: 90, height: 50 })
      expect(adjustBox(BOX, [0, 0], { x: 500, y: -500 }, MAX))
        .to.eql({ ...BOX, x: 70, y: 0 })
    })
  })
})
