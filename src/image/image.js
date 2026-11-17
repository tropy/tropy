import { hash } from 'node:crypto'
import { rdjpgcom } from 'rdjpgcom'
import { Asset } from '../asset/index.js'
import { exif } from './exif.js'
import { xmp } from './xmp.js'
import sharp, { defaults, init } from './sharp.js'
import { inspectPdfPage } from './pdf.js'
import { debug, warn } from '../common/log.js'
import { pMap, pick, restrict } from '../common/util.js'
import { isRectangle, translate } from '../common/geometry.js'
import { rgb } from '../css.js'
import { IMAGE, MIME } from '../constants/index.js'
import { exif as exifns } from '../ontology/ns.js'

const Orientation = (o) => (o > 0 && o < 9) ? Number(o) : 1

export class Image extends Asset {
  get orientation () {
    switch (this.mimetype) {
      case MIME.HEIC:
      case MIME.HEIF:
        return 1
      default: {
        let meta = this.meta?.[this.page]
        return Orientation(
          meta?.exif?.[exifns.orientation]?.text ||
          meta?.orientation ||
          1
        )
      }
    }
  }

  get channels () {
    return this.meta?.[this.page]?.channels
  }

  get space () {
    return this.meta?.[this.page]?.space
  }

  get color () {
    return this.stats?.[this.page]?.color
  }

  get hasAlpha () {
    return this.meta?.[this.page]?.hasAlpha
  }

  get isOpaque () {
    return !this.hasAlpha || (this.stats?.[this.page]?.isOpaque ?? true)
  }

  get width () {
    return this.meta?.[this.page]?.width ?? 0
  }

  get height () {
    return this.meta?.[this.page]?.height ?? 0
  }

  get data () {
    return {
      ...this.meta?.[this.page]?.exif,
      ...this.meta?.[this.page]?.xmp
    }
  }

  get date () {
    try {
      let xif = this.meta?.[this.page]?.exif
      let time = xif?.[exifns.dateTimeOriginal]?.text ||
        xif?.[exifns.dateTime]?.text

      // Temporarily return as string until we add value types.
      return time || super.date.toISOString()

    } catch (err) {
      warn({ err }, 'failed to convert image date')
      return new Date().toISOString()
    }
  }

  get done () {
    return !(this.page < this.numPages)
  }

  do (page = this.page, autoOrient = false) {
    // HACK: .NEF files have TIFF headers so libvips requires filename
    let input = (this.mimetype === MIME.RAW && this.ext.toLowerCase === '.nef')
      ? this.path
      : this.original?.buffer || this.buffer || this.path

    return sharp(input, {
      autoOrient,
      page,
      density: this.density
    })
  }

  *each (fn, ...args) {
    for (let page = 0; page < this.numPages; ++page) {
      yield fn(this.do(page), page, ...args)
    }
  }

  next () {
    return ++this.page
  }

  rewind () {
    this.page = 0
  }

  async optimize ({ quality = 0.8 } = {}) {
    if (this.original) {
      Object.assign(this, this.original)
    } else {
      this.original = {
        buffer: this.buffer,
        path: this.path,
        protocol: this.protocol,
        checksum: this.checksum,
        mimetype: this.mimetype,
        fs: { ...this.fs }
      }
    }

    if (this.mimetype === MIME.JPG)
      return false
    if (this.mimetype === MIME.PNG && !this.isOpaque)
      return false

    let jpegQuality = restrict(Math.round(quality * 100), 1, 100)
    let outputBuffer, ext, mimetype

    if (this.mimetype === MIME.PDF) {
      let inspection = await inspectPdfPage(this.buffer, this.page)

      if (inspection?.kind === 'jpeg') {
        outputBuffer = inspection.data
        ext = '.jpg'
        mimetype = MIME.JPG

      } else if (inspection?.kind === 'raster') {
        let dpi = restrict(
          Math.round(inspection.dpi),
          IMAGE.MIN_DENSITY,
          IMAGE.MAX_DENSITY
        )
        let raster = sharp(this.original.buffer, {
          ...defaults,
          page: this.page,
          density: dpi
        })

        if (this.isOpaque) {
          ext = '.jpg'
          mimetype = MIME.JPG
          outputBuffer = await raster.jpeg({ quality: jpegQuality }).toBuffer()
        } else {
          ext = '.png'
          mimetype = MIME.PNG
          outputBuffer = await raster.png().toBuffer()
        }

      } else if (this.isOpaque) {
        ext = '.jpg'
        mimetype = MIME.JPG
        outputBuffer = await this.do().jpeg({ quality: jpegQuality }).toBuffer()

      } else {
        ext = '.png'
        mimetype = MIME.PNG
        outputBuffer = await this.do().png().toBuffer()
      }

    } else if (this.isOpaque) {
      ext = '.jpg'
      mimetype = MIME.JPG
      outputBuffer = await this.do().jpeg({ quality: jpegQuality }).toBuffer()
    } else {
      ext = '.png'
      mimetype = MIME.PNG
      outputBuffer = await this.do().png().toBuffer()
    }

    this.buffer = outputBuffer
    this.checksum = hash('md5', outputBuffer)
    this.path = `${this.checksum}${ext}`
    this.protocol = 'file'
    this.mimetype = mimetype
    this.fs = { ...this.fs, size: outputBuffer.length }

    return true
  }

  async open ({ page, density, useLocalTimezone } = {}) {
    this.meta = null
    this.stats = null
    this.page = 0
    this.numPages = 1

    await super.open()
    await this.parse({ page, density, useLocalTimezone })

    debug('image opened')
    return this
  }

  static async fromBuffer ({
    buffer, mimetype, filename, source, useLocalTimezone
  } = {}) {
    let image = new Image({
      path: filename,
      protocol: 'file',
      mimetype
    })

    image.buffer = buffer
    image.fs = source?.fs ? { ...source.fs, size: buffer.length } : {
      size: buffer.length,
      mtime: new Date()
    }
    image.checksum = hash('md5', buffer)
    image.meta = null
    image.stats = null
    image.page = 0
    image.numPages = 1

    await image.parse({ useLocalTimezone })

    debug('image created from buffer')
    return image
  }

  async parse ({ page, density = 72, useLocalTimezone }) {
    await init()

    if (!IMAGE.SUPPORTED[this.mimetype])
      throw new Error(`image type not supported: ${this.mimetype}`)

    if (IMAGE.SCALABLE[this.mimetype])
      this.density = restrict(density, IMAGE.MIN_DENSITY, IMAGE.MAX_DENSITY)

    let meta = await this.do().metadata()

    if (meta.pages) {
      this.numPages = meta.pages

      if (page == null)
        page = meta.primaryPage
    }

    this.meta = new Array(this.numPages)
    this.stats = new Array(this.numPages)

    if (this.mimetype === MIME.JPG) {
      try {
        let com = rdjpgcom(this.buffer).join(' ')

        if (com > 256)
          warn('dropping excessive jpeg comments')
        else
          this.description = com

      } catch (err) {
        warn({ err }, 'failed to extract jpg comments')
      }
    }

    let timezone = useLocalTimezone ? (new Date().getTimezoneOffset()) : 0

    if (page != null && page < this.numPages) {
      this.page = page
      await this.analyze(this.do(), page, { timezone })

    } else {
      await pMap(
        this.meta,
        (_, page) => this.analyze(this.do(page), page, { timezone }),
        { concurrency: 4 })
    }
  }

  analyze = async (img, page, { timezone }) => {
    let meta = await img.metadata()

    this.meta[page] = {
      ...meta,
      exif: exif(meta.exif, { timezone }),
      xmp: xmp(meta.xmp)
    }

    let stats = await img.stats()
    let { dominant, channels, isOpaque } = stats

    // Set dominant color to white if there are transparencies in use!
    if (!isOpaque)
      dominant = { r: 255, g: 255, b: 255 }

    this.stats[page] = {
      isOpaque,
      color: (dominant != null) ?
        rgb(dominant.r, dominant.g, dominant.b) :
        rgb(...channels.slice(0, 3).map(c => Math.round(c.mean)))
    }
  }

  resize = async (size, selection, { page = this.page } = {}) => {
    let image = this.do(page, !!selection)

    if (selection) {
      image = image.extract({
        left: selection.x,
        top: selection.y,
        width: selection.width,
        height: selection.height
      })

      if (selection.polygon && !isRectangle(selection.polygon)) {
        image = await mask(image, selection)
      }
    }

    if (size) {
      image = image.resize(size)
    }

    return image
  }

  toJSON () {
    return pick(this, [
      'page',
      'color',
      'density',
      'width',
      'height',
      'orientation'
    ], super.toJSON())
  }

  variants (isSelection = false) {
    let variants = [48, 512]

    if (!isSelection && (
      this.page > 0 ||
      this.isRemote ||
      !IMAGE.WEB[this.mimetype])) {
      variants.push('full')
    }

    return variants.map(name => ({
      name,
      quality: Image.QUALITY[name],
      size: Image.SIZE[name]
    }))
  }

  static SIZE = {
    48: {
      width: 48, height: 48, fit: 'inside'
    },
    512: {
      width: 512, height: 512, fit: 'inside'
    }
  }

  static QUALITY = {
    48: 85, 512: 90, full: 95
  }
}

// The mask must match the current size exactly.
// Subsequent operations (e.g., resize) are applied to the masked image.
async function mask (image, { x, y, width, height, polygon }) {
  let points = translate(polygon, { x: -x, y: -y })
  let svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">`,
    `<polygon points="${points.flat().join(' ')}"/>`,
    '</svg>'
  ].join('')

  let { data, info } = await image
    .ensureAlpha()
    .composite([{ input: Buffer.from(svg), blend: 'dest-in' }])
    .raw()
    .toBuffer({ resolveWithObject: true })

  return sharp(data, {
    raw: { width: info.width, height: info.height, channels: info.channels }
  })
}
