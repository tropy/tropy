import { Photo } from '#tropy/esper/photo.js'
import { ESPER } from '#tropy/constants/index.js'

describe('esper/Photo', () => {
  describe('created', () => {
    it('are kept until the store has the new selections', () => {
      let photo = new Photo({ width: 100, height: 100 })
      let first = { x: 1, y: 2, width: 3, height: 4 }
      let second = { x: 5, y: 6, width: 7, height: 8 }
      let props = { selections: [], tool: ESPER.TOOL.SELECT }

      photo.preview.created.push(first, second)

      photo.sync(props, { width: 100, height: 100 })
      expect(photo.preview.created).to.eql([first, second])

      photo.sync({ ...props, selections: [{ id: 1, ...first }] }, {
        width: 100,
        height: 100
      })
      expect(photo.preview.created).to.eql([second])

      photo.destroy()
    })
  })
})
