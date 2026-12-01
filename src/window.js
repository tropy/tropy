import { ipcRenderer as ipc } from 'electron'
import { EventEmitter } from 'node:events'
import { existsSync as exists } from 'node:fs'
import { basename, join } from 'node:path'
import { logger, warn } from './common/log.js'
import { darwin, linux } from './common/os.js'
import { KeyMap, altKey, getModifiers } from './keymap.js'
import { Plugins } from './common/plugins.js'
import { debounce, delay } from './common/util.js'
import ARGS, { update } from './args.js'
import { StyleSheet } from './res.js'
import * as dialog from './dialog.js'
import { createDialogService } from './dialog.js'
import * as json from './common/json.js'
import * as sharp from './image/sharp.js'
import { WindowControls } from './window-controls.js'
import { QuickLook } from './quicklook.js'
import { resetAccessToken } from './account.js'

import {
  $$,
  append,
  bounds,
  emit,
  isLiveInput,
  load,
  on,
  toggle,
  stylesheet,
  remove
} from './dom.js'

const EDIT = new KeyMap({
  undo: 'CmdOrCtrl+z',
  redo: darwin ? 'CmdOrCtrl+Shift+z' : ['CmdOrCtrl+Shift+z', 'Ctrl+y']
})

let instance
export { instance as default }

export function createWindowInstance () {
  return new Window()
}

export class Window extends EventEmitter {
  type = basename(window.location.pathname, '.html')

  plugins = new Plugins(ARGS.plugins, {
    dialog,
    json,
    sharp,
    window: this
  })

  quicklook = new QuickLook(this)

  dialog
  store
  unloaders = []

  state = {
    isDragging: false
  }

  constructor () {
    if (instance) {
      throw Error('window singleton instance already exists')
    }
    super()
    instance = this
  }

  async init () {
    await Promise.all([
      this.plugins.reload().then(p => p.create()),

      new Promise((resolve) => {
        this.unloaders.push(this.plugins.unload)
        this.unloaders.push(this.plugins.flush)

        this.handleIpcEvents()
        this.handleEditorCommands()
        this.handleModifierKeys()
        this.handleDragEvents()
        this.handleMouseButtons()
        this.handleUncaughtExceptions()

        toggle(this.html, process.platform, true)

        if (ARGS.aqua)
          toggle(this.html, ARGS.aqua, true)

        this.setScrollBarStyle()
        this.setVibrancyEffect()
        this.setZoomLevel()
        this.setFontSize()

        if (ARGS.frameless) {
          toggle(this.html, 'frameless', true)

          this.controls = new WindowControls()
          this.controls.mount(this)
        }

        resolve()
      }),

      this.appendStyleSheets(false)
    ])

    this.send('init')
    this.toggle('init')
  }

  async load () {
    let { store } = await import(`./views/${this.type}.js`)

    this.store = store
    this.dialog = createDialogService(store)
    this.unloaders.push(this.dialog.stop)

    this.send('ready')
    this.toggle('ready')
  }

  close () {
    this.send('close')
  }

  undo () {
    this.send('undo')
  }

  redo () {
    this.send('redo')
  }

  get args () {
    return ARGS
  }

  get body () {
    return document.body
  }

  get html () {
    return document.documentElement
  }

  get stylesheets () {
    return [
      StyleSheet.expand('base'),
      StyleSheet.expand(this.type),
      join(ARGS.data, 'style.css')
    ]
  }

  setArgs (args) {
    update(args)
    this.emit('settings.update', args)
  }

  setFontSize (fontSize = ARGS.fontSize) {
    if (this.type !== 'print') {
      this.html.style.fontSize = fontSize
    }
  }

  setScrollBarStyle (scrollbars = ARGS.scrollbars) {
    toggle(this.html, 'scrollbar-style-old-school', scrollbars)
  }

  setVibrancyEffect (vibrancy = ARGS.vibrancy) {
    toggle(this.html, 'vibrancy', vibrancy)
  }

  setZoomLevel (zoom = ARGS.zoom) {
    this.html.style.setProperty('--zoom', zoom)
  }

  handleIpcEvents () {
    ipc
      .on('win', (_, state) => {
        this.toggle(state)
      })
      .on('theme', (_, theme, { dark, contrast, vibrancy } = ARGS) => {
        this.setArgs({ theme, dark, contrast, vibrancy })
        this.setVibrancyEffect(vibrancy)
      })
      .on('fontSize', (_, fontSize) => {
        this.setArgs({ fontSize })
        this.setFontSize(fontSize)
      })
      .on('recent', (_, recent) => {
        this.setArgs({ recent })
      })
      .on('locale', (_, locale) => {
        this.setArgs({ locale })
      })
      .on('debug', (_, debug) => {
        this.setArgs({ debug })
      })
      .on('level', (_, level) => {
        logger.level = level
        this.setArgs({ level })
      })
      .on('api', (_, api) => {
        this.setArgs({ api })
      })
      .on('account', (_, account) => {
        resetAccessToken()
        this.setArgs({ account })
      })
      .on('scrollbars', (_, scrollbars) => {
        this.setArgs({ scrollbars })
        this.setScrollBarStyle(scrollbars)
        this.appendStyleSheets(true) // TODO still required?
      })
      .on('zoom', (_, zoom) => {
        this.setArgs({ zoom })
        this.setZoomLevel(zoom)
      })
      .on('refresh', () => {
        this.appendStyleSheets(true)
      })
      .on('unload', () => {
        this.unload()
      })
      .on('idle', (_, state) => {
        this.emit('idle', state)
      })
      .on('quicklook', (_, { isVisible }) => {
        this.quicklook.setVisible(isVisible)
      })
      .on('print', (_, data) => {
        this.emit('print', data)
      })
      .on('menu', (_, state) => {
        this.toggle('menu', state)
      })
      .on('plugins-reload', async () => {
        await this.plugins.reload()
        await this.plugins.create()
      })
      .on('global', (_, action) => {
        // TODO use window instance emitter
        emit(document, `global:${action}`)
      })
  }

  async unload () {
    if (this.isUnloading) return
    this.isUnloading = true
    this.toggle('unload')

    try {
      for (let unload of this.unloaders) {
        try {
          await unload()
        } catch (err) {
          warn({ err }, 'unloader failed')
        }
      }
    } finally {
      this.send('unloaded')
    }
  }

  handleEditorCommands () {
    on(document, 'keydown', this.handleEditorCommand)
  }

  handleEditorCommand = (event) => {
    if (event.defaultPrevented) return

    switch (EDIT.match(event)) {
      case 'undo':
        if (isLiveInput(event.target))
          this.undo()
        else
          this.emit('app.undo')
        break

      case 'redo':
        if (isLiveInput(event.target))
          this.redo()
        else
          this.emit('app.redo')
        break

      default:
        return
    }

    event.preventDefault()
    event.stopImmediatePropagation()
  }

  handleModifierKeys () {
    on(document, 'keydown', this.handleModifierKeyDown, {
      passive: true,
      capture: true
    })

    on(document, 'keyup', this.updateModifierKeys, {
      passive: true,
      capture: true
    })

    on(window, 'blur', this.updateModifierKeys, { passive: true })
  }

  handleModifierKeyDown = (event) => {
    this.updateModifierKeys(event)

    if (this.isFullScreen && altKey(event))
      toggle(this.html, 'full-screen-menu')
  }

  updateModifierKeys = (event) => {
    let { alt, ctrl, meta } = getModifiers(event)

    toggle(this.html, 'alt-key', alt)
    toggle(this.html, 'meta-key', meta)
    toggle(this.html, 'ctrl-key', ctrl)
  }

  handleDragEvents () {
    on(window, 'dragstart', () => {
      this.toggle('drag-start')
    }, { passive: true, capture: true })
    on(window, 'dragend', () => {
      this.toggle('drag-end')
    }, { passive: true, capture: true })
    on(window, 'dragenter', () => {
      this.toggle('focus')
    }, { passive: true, capture: true })
    on(window, 'dragleave', () => {
      if (!(this.state.isDragging || document.hasFocus())) {
        this.toggle('blur')
      }
    }, { passive: true, capture: true })
    on(window, 'dragover', this.handleDragOver)
  }

  handleDragOver = (event) => {
    if (event.defaultPrevented || isLiveInput(event.target))
      return

    // Refuse unhandled drag/drop on the window.
    event.preventDefault()
    event.dataTransfer.dropEffect = 'none'
  }

  handleMouseButtons () {
    on(document, 'mousedown', event => {
      if (!event.defaultPrevented) {
        switch (event.button) {
          case 3:
          case 8:
            emit(document, 'global:back')
            break
          case 4:
          case 9:
            emit(document, 'global:forward')
            break
        }
      }
    }, { passive: true, capture: false })
  }

  handleUncaughtExceptions () {
    let handleError = debounce(({ message, stack, code } = {}) => {
      ipc.send('error', { message, stack, code })
    }, 250)

    on(window, 'error', (event) => {
      event.preventDefault()
      if (event.error) handleError(event.error)
    })

    on(window, 'unhandledrejection', (event) => {
      event.preventDefault()
      if (event.reason) handleError(event.reason)
    })

    on(window, 'securitypolicyviolation', (e) => {
      warn(`CSP violation for ${e.violatedDirective}: ${e.blockedURI}`)
    })
  }

  async appendStyleSheets (prune = false) {
    if (prune) {
      for (let css of $$('head > link[rel="stylesheet"]'))
        remove(css)
    }

    let { stylesheets } = this
    let loaded = []

    for (let i = 0; i < stylesheets.length; ++i) {
      let src = stylesheets[i]
      if (i < 2 || exists(src)) {
        let css = stylesheet(src)
        loaded.push(load(css, `Load error: ${src}`))
        append(css, document.head)
      }
    }

    await Promise.race([
      Promise.all(loaded),
      delay(250)
    ])
  }

  handleBlur = debounce(() => {
    toggle(this.html, 'is-blurred', !this.state.isDragging)
  }, linux ? 250 : 0)

  toggle (state, ...args) {
    switch (state) {
      case 'focus':
        this.handleBlur.cancel()
        toggle(this.html, 'is-blurred', false)
        break
      case 'blur':
        this.handleBlur()
        break
      case 'maximize':
        toggle(this.html, 'is-maximized', true)
        break
      case 'unmaximize':
        toggle(this.html, 'is-maximized', false)
        break
      case 'init':
        toggle(this.html, 'init', true)
        break
      case 'busy':
        toggle(this.html, 'busy', ...args)
        break
      case 'ready':
        toggle(this.html, 'ready', true)
        break
      case 'react':
        toggle(this.html, 'react', true)
        break
      case 'disable':
      case 'unload':
        toggle(this.html, 'inactive', true)
        break
      case 'enable':
        toggle(this.html, 'inactive', false)
        break
      case 'enter-full-screen':
        this.handleEnterFullScreen()
        break
      case 'leave-full-screen':
        this.handleLeaveFullScreen()
        break
      case 'menu':
        toggle(this.html, 'window-controls-menu-open', ...args)
        break
      case 'drag-start':
        this.state.isDragging = true
        toggle(this.html, 'dragging', true)
        break
      case 'drag-end':
        this.state.isDragging = false
        toggle(this.html, 'dragging', false)
        break
    }

    this.emit('toggle', state)
  }

  maximize () {
    this.send('maximize')
  }

  minimize () {
    this.send('minimize')
  }

  fullscreen () {
    this.send('fullscreen')
  }

  handleEnterFullScreen () {
    this.isFullScreen = true
    toggle(this.html, 'is-full-screen', true)
    toggle(this.html, 'full-screen-menu', false)
  }

  handleLeaveFullScreen () {
    this.isFullScreen = false
    toggle(this.html, 'is-full-screen', false)
    toggle(this.html, 'full-screen-menu', false)
  }

  menu (event) {
    let { left, right, bottom } = bounds(event.target)
    this.send('show-menu', {
      x: Math.round(ARGS.zoom * ((linux || !ARGS.rtl) ? left : right)),
      y: Math.round(ARGS.zoom * (bottom + 12))
    })
  }

  setFixedSize (isFixed, { width, height, animate, timeout = 0 } = {}) {
    if (linux && ARGS.frameless)
      height += 46

    clearTimeout(this.setFixedSize.pending)
    this.setFixedSize.pending = setTimeout(() => {
      this.send('fixed-size', isFixed, {
        width,
        height,
        animate
      })
    }, timeout)
  }

  get isResizeAnimated () {
    return darwin && ARGS.motion
  }

  send (type, ...params) {
    ipc.send('wm', type, ...params)
  }
}
