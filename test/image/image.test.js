import { Image } from '#tropy/image/index.js'

describe('Image', () => {
  describe('given an image', () => {
    let image = new Image({ path: F.image.path('apricot.jpg') })

    before(() => image.open())

    it('computes its checksum', () => {
      expect(image.checksum).to.equal('ee2292e7f608174ec7c51c2623a08ba2')
    })

    it('computes its mimetype', () => {
      expect(image.mimetype).to.equal('image/jpeg')
    })

    it('computes its title', () => {
      expect(image.name).to.equal('apricot')
    })

    it('computes its size', () => {
      expect(image).to.have.property('width', 640)
      expect(image).to.have.property('height', 480)
    })

    it('computes exif data', () => {
      expect(image.meta[0].exif).to.contain.keys([
        'http://www.w3.org/2003/12/exif/ns#orientation',
        'http://www.w3.org/2003/12/exif/ns#dateTimeOriginal',
        'http://www.w3.org/2003/12/exif/ns#dateTime'
      ])
    })

    it('computes file stats', () => {
      expect(image)
        .to.have.property('fs')
        .that.contains.keys(['size', 'birthtimeMs'])
    })

    it('assumes UTC for exif dates without offset', () => {
      expect(image.date).to.equal('2026-11-11T10:16:00Z')
    })

    it('crops selections to the image', async () => {
      let { info } = await (await image.resize(null, {
        x: -10, y: 470, width: 100, height: 20
      })).toBuffer({ resolveWithObject: true })

      expect([info.width, info.height]).to.eql([90, 10])
    })
  })

  describe('given an image and local timezone', () => {
    let image = new Image({ path: F.image.path('apricot.jpg') })

    before(() => image.open({ useLocalTimezone: true }))

    it('assumes local time for exif dates without offset', () => {
      expect(image.date).to.match(/^2026-11-11T10:16:00[+-]\d{2}:\d{2}$/)
      expect(new Date(image.date).getTime())
        .to.equal(new Date('2026-11-11T10:16:00').getTime())
    })
  })

  describe('given an image with exif offset time', () => {
    for (let useLocalTimezone of [true, false]) {
      it(`keeps the offset (local timezone: ${useLocalTimezone})`, async () => {
        let image = await Image.open({
          path: F.image.path('blue.jpg'),
          useLocalTimezone
        })
        expect(image.date).to.equal('2026-11-11T10:16:00-03:00')
      })
    }
  })

  describe('formats', () => {
    for (let [file, mimetype, width, height] of [
      ['apricot.jpg', 'image/jpeg', 640, 480],
      ['sand.jpg', 'image/jpeg', 640, 480], // CMYK
      ['mint.png', 'image/png', 240, 240],
      ['rose.webp', 'image/webp', 640, 480],
      ['butter.tif', 'image/tiff', 320, 240],
      ['coral.jxl', 'image/jxl', 400, 300],
      ['aqua.j2k', 'image/jp2', 640, 480] // JPEG 2000 codestream
    ]) {
      it(`opens ${file} and makes its icon`, async () => {
        let image = new Image({ path: F.image.path(file) })
        await image.open()

        expect([image.mimetype, image.width, image.height])
          .to.eql([mimetype, width, height])

        let { info } = await (await image.resize(Image.SIZE[48]))
          .toBuffer({ resolveWithObject: true })

        expect(Math.max(info.width, info.height)).to.equal(48)
      })
    }
  })
})
