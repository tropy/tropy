import Esper from '#tropy/esper/index.js'
import { ESPER } from '#tropy/constants/index.js'

export function mkesper (defaults) {
  let esper = {
    current: null,

    async create (opts) {
      esper.current?.destroy()
      esper.current = await new Esper().init({
        resolution: 1,
        ...defaults,
        ...opts
      })
      return esper.current
    },

    // Open  photo like the Esper view does.
    async load ({
      src,
      width,
      height,
      angle = 0,
      mirror = false,
      zoom = 1
    }, props) {
      let instance = esper.current ?? await esper.create()

      await instance.reset({
        mode: ESPER.MODE.ZOOM,
        selection: null,
        selections: [],
        tool: ESPER.TOOL.ARROW,
        ...props
      }, {
        src: String(src),
        width,
        height,
        angle,
        mirror,
        zoom,
        quicktool: null
      })

      return instance
    },

    settle () {
      let instance = esper.current

      for (let i = 0; !instance.tweens.every(g => g.allStopped()); i++) {
        if (i > 10) throw new Error('animations did not settle')

        for (let group of instance.tweens)
          group.update(Infinity)
      }

      instance.update()
    },

    // Renders and reads back the canvas, like ImageData:
    // RGBA rows from top to bottom, in device pixels.
    // Subtle: render and read in the same task, because
    // the drawing buffer is cleared once it is composited!
    pixels () {
      let instance = esper.current
      instance.render()

      let { gl, name } = instance.app.renderer

      if (gl == null)
        throw new Error(
          `pixels() requires WebGL, but esper uses the ${name} renderer: ` +
          'without a GPU, run spark with --enable-unsafe-swiftshader')

      let width = gl.drawingBufferWidth
      let height = gl.drawingBufferHeight
      let rows = new Uint8Array(width * height * 4)

      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rows)

      // WebGL reads bottom to top
      let row = width * 4
      let data = new Uint8Array(rows.length)

      for (let y = 0; y < height; y++)
        data.set(rows.subarray((height - y - 1) * row, (height - y) * row), y * row)

      return { data, width, height }
    }
  }

  afterEach(() => {
    esper.current?.destroy()
    esper.current = null
  })

  return esper
}

let supported

// Whether esper can render here, as a skip condition for tests
// which need its renderer (WebGL for now, eventually WebGPU).
// Without a GPU, run spark with --enable-unsafe-swiftshader.
export function isSupported () {
  if (supported == null) {
    let canvas = document.createElement('canvas')
    supported = (canvas.getContext('webgl2') || canvas.getContext('webgl')) != null
  }

  return supported
}
