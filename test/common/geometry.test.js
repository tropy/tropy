import {
  adjustBox, area, close, fit, hitBox, hitEdge, hitPoint, isRectangle,
  movePoint,
  open, rectangle, split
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

  describe('area', () => {
    it('is zero for collapsed outlines', () => {
      expect(area(TRIANGLE)).to.equal(450)
      expect(area(TRIANGLE.toReversed())).to.equal(450)
      expect(area([[10, 20], [40, 20], [25, 20]])).to.equal(0)
    })
  })

  describe('split', () => {
    it('keeps simple outlines', () => {
      expect(split(TRIANGLE)).to.eql([TRIANGLE])
    })

    it('splits outlines where they cross themselves', () => {
      expect(split([[0, 0], [10, 10], [10, 0], [0, 10]])).to.eql([
        [[0, 0], [5, 5], [0, 5]],
        [[10, 0], [10, 5], [5, 5]],
        [[0, 5], [5, 5], [0, 10]],
        [[5, 5], [10, 5], [10, 10]]
      ])
    })

    it('leaves out areas enclosed twice', () => {
      let parts = split([
        [0, 0], [10, 0], [10, 10], [4, 10], [4, 4], [8, 4], [8, 8], [0, 8]
      ])

      expect(parts.reduce((sum, part) => sum + area(part), 0))
        .to.equal(92 - 16)
    })
  })

  describe('hitPoint', () => {
    it('finds the closest point within the tolerance', () => {
      expect(hitPoint(TRIANGLE, [42, 18], 3)).to.equal(1)
      expect(hitPoint(TRIANGLE, [44, 20], 3)).to.be.null
      expect(hitPoint([[0, 0], [4, 0]], [3, 0], 5)).to.equal(1)
    })
  })

  describe('hitEdge', () => {
    it('finds the closest edge and the point on it', () => {
      expect(hitEdge(TRIANGLE, [20, 22], 3))
        .to.eql({ index: 0, point: [20, 20] })
      expect(hitEdge(TRIANGLE, [20, 24], 3)).to.be.null
      expect(hitEdge(TRIANGLE, [8, 19], 3))
        .to.eql({ index: 0, point: [10, 20] })
    })
  })

  describe('movePoint', () => {
    it('moves one point within the maximum size', () => {
      let max = { width: 100, height: 100 }

      expect(movePoint(TRIANGLE, 2, { x: 5, y: -5 }, max))
        .to.eql([[10, 20], [40, 20], [30, 45]])
      expect(movePoint(TRIANGLE, 0, { x: -50, y: 500 }, max))
        .to.eql([[0, 100], [40, 20], [25, 50]])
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
