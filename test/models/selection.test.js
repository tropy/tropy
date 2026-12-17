import { mkprojtmp } from '../support/project.js'
import item from '#tropy/models/item.js'
import photo from '#tropy/models/photo.js'
import selection from '#tropy/models/selection.js'
import subject from '#tropy/models/subject.js'

const TEMPLATE = 'https://tropy.org/v1/templates/photo'
const TRIANGLE = [[10, 20], [40, 20], [25, 50], [10, 20]]

describe('models/selection', () => {
  let tpy = mkprojtmp('selection.tpy', { name: 'Selections' })
  let db
  let parent

  const bbox = ({ x, y, width, height }) => ({ x, y, width, height })

  beforeEach(async () => {
    db = tpy.current.db

    let { id } = await item.create(db, TEMPLATE)

    parent = await photo.create(db, { template: TEMPLATE }, {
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

  describe('triggers', () => {
    // Tropy 1.17 and older know only about the rectangle.
    const legacy = async ({ x, y, width, height }) => {
      let { id } = await subject.create(db, { template: TEMPLATE })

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
  })
})
