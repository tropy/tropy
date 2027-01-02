import { mkprojtmp } from '../support/project.js'
import item from '#tropy/models/item.js'
import photo from '#tropy/models/photo.js'
import selection from '#tropy/models/selection.js'
import subject from '#tropy/models/subject.js'

const template = 'https://tropy.org/v1/templates/photo'
const TRIANGLE = [[10, 20], [40, 20], [25, 50], [10, 20]]

describe('models/selection', () => {
  let tpy = mkprojtmp('selection.tpy', { name: 'Selections' })
  let db
  let parent

  const bbox = ({ x, y, width, height }) => ({ x, y, width, height })

  beforeEach(async () => {
    db = tpy.current.db

    let { id } = await item.create(db, template)

    parent = await photo.create(db, { template }, {
      item: id,
      data: {},
      image: {
        path: 'photo.jpg',
        checksum: '123',
        mimetype: 'image/jpeg',
        width: 640,
        height: 480
      }
    })
  })

  describe('create', () => {
    it('derives the bounding box from the polygon', async () => {
      let s = await selection.create(db, {
        template, photo: parent.id, polygon: TRIANGLE
      })

      expect(s.polygon).to.eql(TRIANGLE)
      expect(bbox(s)).to.eql({ x: 10, y: 20, width: 30, height: 30 })
    })

    it('keeps fractional polygons and rounds bounding box', async () => {
      let polygon = [
        [0.25, 0.25], [1.75, 0.25], [1.75, 1.75], [0.25, 1.75], [0.25, 0.25]
      ]
      let s = await selection.create(db, {
        template, photo: parent.id, polygon
      })

      expect(s.polygon).to.eql(polygon)
      expect(bbox(s)).to.eql({ x: 0, y: 0, width: 2, height: 2 })
    })

    it('covers negative fractions', async () => {
      let polygon = [
        [-0.5, -1.5], [2.5, -1.5], [2.5, 0.5], [-0.5, 0.5], [-0.5, -1.5]
      ]
      let s = await selection.create(db, {
        template, photo: parent.id, polygon
      })

      expect(s.polygon).to.eql(polygon)
      expect(bbox(s)).to.eql({ x: -1, y: -2, width: 4, height: 3 })
    })

    it('derives the polygon from a rectangle', async () => {
      let s = await selection.create(db, {
        template, photo: parent.id, x: 1, y: 2, width: 3, height: 4
      })

      expect(s.polygon).to.eql([[1, 2], [4, 2], [4, 6], [1, 6], [1, 2]])
      expect(bbox(s)).to.eql({ x: 1, y: 2, width: 3, height: 4 })
    })

    it('defaults to zero', async () => {
      let s = await selection.create(db, {
        template, photo: parent.id
      })

      expect(s.polygon.flat()).to.eql(Array(10).fill(0))
      expect(bbox(s)).to.eql({ x: 0, y: 0, width: 0, height: 0 })
    })
  })

  describe('copy', () => {
    it('keeps the polygon', async () => {
      let { id } = await selection.create(db, {
        template, photo: parent.id, polygon: TRIANGLE
      })

      let copy = await selection.copy(db, { source: id, target: parent.id })

      expect(copy.selection.id).not.to.equal(id)
      expect(copy.selection.polygon).to.eql(TRIANGLE)
      expect(bbox(copy.selection))
        .to.eql({ x: 10, y: 20, width: 30, height: 30 })
    })
  })

  describe('triggers', () => {
    // Tropy 1.17 and older know only about the rectangle.
    const legacy = async ({ x, y, width, height }) => {
      let { id } = await subject.create(db, { template })

      await db.run(
        'INSERT INTO images (id, width, height) VALUES (?, ?, ?)',
        id, width, height)
      await db.run(
        'INSERT INTO selections (id, photo_id, x, y) VALUES (?, ?, ?, ?)',
        id, parent.id, x, y)

      return id
    }

    it('derive the polygon when only a rectangle is inserted', async () => {
      let rect = { x: 5, y: 6, width: 70, height: 80 }
      let id = await legacy(rect)
      let s = (await selection.load(db, [id]))[id]

      expect(s.polygon).to.eql([[5, 6], [75, 6], [75, 86], [5, 86], [5, 6]])
      expect(bbox(s)).to.eql(rect)
    })

    it('move the bounding box when the polygon is updated', async () => {
      let id = await legacy({ x: 5, y: 6, width: 70, height: 80 })

      await db.run(
        'UPDATE selections SET polygon = ? WHERE id = ?',
        JSON.stringify(TRIANGLE), id)

      let s = (await selection.load(db, [id]))[id]

      expect(s.polygon).to.eql(TRIANGLE)
      expect(bbox(s)).to.eql({ x: 10, y: 20, width: 30, height: 30 })
    })

    it('reject polygons that are not closed', async () => {
      let id = await legacy({ x: 5, y: 6, width: 70, height: 80 })

      let error

      try {
        await db.run(
          'UPDATE selections SET polygon = ? WHERE id = ?',
          JSON.stringify(TRIANGLE.slice(0, -1)), id)
      } catch (e) {
        error = e
      }

      expect(error).to.be.an('error')
      expect(error.message).to.match(/CHECK constraint failed/)
    })

    it('reject polygons with invalid points', async () => {
      let id = await legacy({ x: 5, y: 6, width: 70, height: 80 })

      let error

      try {
        await db.run(
          'UPDATE selections SET polygon = ? WHERE id = ?',
          JSON.stringify([['a', 'b'], ['c', 'd'], ['e', 'f'], ['a', 'b']]),
          id)
      } catch (e) {
        error = e
      }

      expect(error).to.be.an('error')
      expect(error.message).to.match(/invalid polygon/)
    })

    it('cover fractional rectangles with whole pixels', async () => {
      let id = await legacy({ x: 0.25, y: 0.5, width: 1.5, height: 1 })
      let s = (await selection.load(db, [id]))[id]

      expect(s.polygon).to.eql(
        [[0.25, 0.5], [1.75, 0.5], [1.75, 1.5], [0.25, 1.5], [0.25, 0.5]])
      expect(bbox(s)).to.eql({ x: 0, y: 0, width: 2, height: 2 })
    })
  })
})
