import { isSupported, mkesper } from '../support/esper.js'

// Measures the photo in a rendered 1px checkerboard. Defects are
// grey pixels (resampled) and pixels equal to their right or bottom
// neighbor (skipped or duplicated texels).
const measure = ({ data, width, height }) => {
  let at = (x, y) => (y * width + x) * 4
  let opaque = (x, y) => x < width && y < height && data[at(x, y) + 3] === 255

  let defects = 0
  let cols = new Set()
  let rows = new Set()

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!opaque(x, y)) continue

      cols.add(x)
      rows.add(y)

      let v = data[at(x, y)]

      if (v > 8 && v < 247 ||
        opaque(x + 1, y) && data[at(x + 1, y)] === v ||
        opaque(x, y + 1) && data[at(x, y + 1)] === v) defects++
    }
  }

  return { width: cols.size, height: rows.size, defects }
}

describe('esper', () => {
  describe('at 100%', { skip: !isSupported() }, () => {
    const esper = mkesper({ height: 200 })

    for (let resolution of [1, 1.5, 2]) {
      for (let width of [200, 201, 202, 203]) {
        for (let image of [[64, 64], [65, 64]]) {
          let [w, h] = image

          it(`renders ${w}x${h} crisp at ${resolution}x in ${width}px`, async () => {
            await esper.create({ width, resolution })
            await esper.load({
              src: F.image.url(`checker-${w}x${h}.png`),
              width: w,
              height: h,
              zoom: 1 / resolution
            })

            expect(measure(esper.pixels()))
              .to.eql({ width: w, height: h, defects: 0 })
          })
        }
      }
    }
  })
})
