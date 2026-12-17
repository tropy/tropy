import { times } from '../common/util.js'

const BODY = {
  linux: {
    dark: '#292929',
    light: '#f6f6f6'
  },
  darwin: {
    dark: '#292929',
    light: '#f6f6f6'
  },
  win32: {
    dark: '#292929',
    light: '#f6f6f6'
  }
}

const COLUMN = {
  MIN: 48,
  POSITION: 54,
  PADDING: 5 + 4,
  FIRST: 3

}

const FONTSIZE = {
  BASE: 13
}

const GRID = {
  SIZE: 12,
  PADDING: 12
}

const ICON = {
  SIZE: 48,
  MAX: 512
}

const TILE = {
  MIN: ICON.SIZE,
  FACTOR: 1.2
}

const ROW = {
  HEIGHT: 30
}

const ITEM = {
  TILE: {
    MIN: TILE.MIN,
    MAX: ICON.MAX,
    FACTOR: TILE.FACTOR
  }
}

ITEM.ZOOM = [
  ICON.SIZE / 2,
  ITEM.TILE.MIN,
  ...times(
    (ITEM.TILE.MAX / 2 - 4 - ITEM.TILE.MIN) / 4,
    i => i * 4 + ITEM.TILE.MIN + 4
  ),
  ...times(
    ITEM.TILE.MAX / 2 / 8, i => i * 8 + ITEM.TILE.MAX / 2
  ),
  ITEM.TILE.MAX
]


const PHOTO = {
  TILE: {
    MIN: TILE.MIN,
    MAX: 256,
    FACTOR: TILE.FACTOR
  }
}

PHOTO.ZOOM = [
  ICON.SIZE / 2,
  PHOTO.TILE.MIN,
  ...times(
    (PHOTO.TILE.MAX / 2 - 4 - PHOTO.TILE.MIN) / 4,
    i => i * 4 + PHOTO.TILE.MIN + 4
  ),
  ...times(
    PHOTO.TILE.MAX / 2 / 8, i => i * 8 + PHOTO.TILE.MAX / 2
  ),
  PHOTO.TILE.MAX
]


const PANEL = {
  MIN_HEIGHT: 100,

  HEADER_HEIGHT: 30,
  HEADER_MARGIN: 4,

  TOOLBAR: 46,

  PADDING: 12
}

PANEL.CLOSED_HEIGHT =
  PANEL.HEADER_HEIGHT + PANEL.HEADER_MARGIN

PANEL.MIN_WIDTH =
  Math.round(PHOTO.TILE.MAX * PHOTO.TILE.FACTOR + 2 * PANEL.PADDING)

PANEL.MAX_WIDTH =
  PANEL.MIN_WIDTH * 2

PANEL.DEFAULT_WIDTH = PANEL.MIN_WIDTH

const SCROLLBAR = {
  WIDTH: 12
}

const SIDEBAR = {
  MIN_WIDTH: 150,
  MAX_WIDTH: 500,
  DEFAULT_WIDTH: 240
}

const TAG = {
  COLORS: [
    'red',
    'orange',
    'yellow',
    'green',
    'blue',
    'purple',
    'gray',
    'brown',
    'apricot',
    'dark-green',
    'light-blue',
    'lavender'
  ]
}

const ESPER = {
  MIN_HEIGHT: 38,
  MIN_WIDTH: 240,
  TOOLBAR: 38,
  FADE_DURATION: 250,
  ROTATE_DURATION: 250,
  MAX_ZOOM: 4,
  MIN_ZOOM: 1,
  PAN_STEP_SIZE: 10,
  PAN_DURATION: 250,
  SYNC_DURATION: 400,
  ZOOM_LINEAR_MAX: 1.96,
  ZOOM_STEP_SIZE: 0.5,
  ZOOM_DURATION: 300,
  ZOOM_PRECISION: 10000,
  ZOOM_PINCH_BOOST: 10,
  ZOOM_WHEEL_FACTOR: 1 / 500,
  ZOOM_MODIFIER: 8,

  CURSOR: {
    arrow: {
      default: 'arrow-black',
      active: 'arrow-black',
      x: 1,
      y: 1
    },
    move: {
      default: 'arrow-black',
      active: 'arrow-black',
      x: 1,
      y: 1
    },
    pan: {
      default: 'grab',
      active: 'grabbing',
      x: 9,
      y: 9
    },
    selection: {
      default: 'crosshairs',
      active: 'crosshairs',
      x: 7,
      y: 7
    },
    close: {
      default: 'crosshairs-close',
      active: 'crosshairs-close',
      x: 7,
      y: 7
    },
    add: {
      default: 'crosshairs-plus',
      active: 'crosshairs-plus',
      x: 7,
      y: 7
    },
    'ew-resize': {
      default: 'ew-resize',
      active: 'ew-resize',
      x: 10,
      y: 10
    },
    'ns-resize': {
      default: 'ns-resize',
      active: 'ns-resize',
      x: 10,
      y: 10
    },
    'nesw-resize': {
      default: 'nesw-resize',
      active: 'nesw-resize',
      x: 10,
      y: 10
    },
    'nwse-resize': {
      default: 'nwse-resize',
      active: 'nwse-resize',
      x: 10,
      y: 10
    },
    vertex: {
      default: 'arrow-white',
      active: 'arrow-white',
      x: 1,
      y: 1
    },
    zoomIn: {
      default: 'zoom-in',
      active: 'zoom-in',
      x: 8,
      y: 8
    },
    zoomOut: {
      default: 'zoom-out',
      active: 'zoom-out',
      x: 8,
      y: 8
    }
  }
}

const EDITOR = {
  MAX_PADDING: 48
}

const NOTE = {
  ROW_HEIGHT: 60
}

const INPUT = {
  BORDER_WIDTH: 1,
  FOCUS_SHADOW_WIDTH: 2
}

const OPTION = {
  HEIGHT: 26,
  LIST_MARGIN: 4
}

const POPOVER = {
  PADDING: 2
}

const LIST = {
  HEIGHT: 26,
  INDENT: 12,
  PADDING: 16
}

export default {
  BODY,
  COLUMN,
  EDITOR,
  ESPER,
  FONTSIZE,
  GRID,
  ICON,
  INPUT,
  ITEM,
  LIST,
  NOTE,
  OPTION,
  PANEL,
  PHOTO,
  POPOVER,
  ROW,
  SCROLLBAR,
  SIDEBAR,
  TAG,
  TILE
}
