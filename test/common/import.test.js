import { eachItem, normalize } from '#tropy/common/import.js'

describe('import', () => {
  describe('eachItem', () => {
    it('imports photo transcriptions', async () => {
      let [item] = [...eachItem(await normalize({
        '@graph': [{
          photo: [{
            path: 'photo.jpg',
            transcription: [{ text: 'Lorem ipsum' }]
          }]
        }]
      }))]

      expect(item.photos[0].data).to.eql({})
      expect(item.photos[0].transcriptions).to.eql([
        { text: 'Lorem ipsum', alto: undefined }
      ])
    })

    describe('selection polygons', () => {
      const TRIANGLE = [[0, 0], [3, 0], [1, 4], [0, 0]]

      const selections = async (...selection) => {
        let items = [...eachItem(await normalize({
          '@graph': [{
            photo: [{ path: 'photo.jpg', selection }]
          }]
        }))]

        expect(items).to.have.length(1)
        return items[0].photos[0].selections
      }

      it('imports closed polygons', async () => {
        let [rect, poly] = await selections(
          { x: 1, y: 2, width: 3, height: 4 },
          { x: 0, y: 0, width: 3, height: 4, polygon: TRIANGLE })

        expect(rect.polygon).to.be.undefined
        expect(poly.polygon).to.eql(TRIANGLE)
        expect(poly.data).to.eql({})
      })

      it('falls back to the rectangle otherwise', async () => {
        for (let polygon of [
          JSON.stringify(TRIANGLE),
          '[object Object]',
          TRIANGLE.slice(0, -1),
          [[0, 0], [3, '0'], [1, 4], [0, 0]],
          [1, 2, 3, 4],
          { x: 1 }
        ]) {
          let [s] = await selections(
            { x: 1, y: 2, width: 3, height: 4, polygon })

          expect(s.polygon).to.be.undefined
          expect(s).to.include({ x: 1, y: 2, width: 3, height: 4 })
          expect(s.data).to.eql({})
        }
      })
    })

    it('skips empty properties', async () => {
      let [item] = [...eachItem(await normalize({
        '@graph': [{
          'http://purl.org/dc/elements/1.1/title': [],
          'photo': [{
            path: 'photo.jpg',
            transcription: []
          }]
        }]
      }))]

      expect(item.data).to.eql({})
      expect(item.photos[0].image.path).to.equal('photo.jpg')
      expect(item.photos[0].transcriptions).to.eql([])
    })
  })
})
