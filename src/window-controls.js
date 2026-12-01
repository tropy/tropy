import { linux, win32 } from './common/os.js'
import { append, create, on } from './dom.js'

// The native window controls overlay draws the window buttons.
// We add only the menu button (and the app icon on Windows).
// In fullscreen the overlay is gone,
// so on Linux we add our own button to leave fullscreen.
export function mountWindowControls (win) {
  let root = create('div', { class: 'window-controls' })

  if (win32)
    append(create('div', { class: 'app-icon' }), root)

  let menu = create('button', { class: 'menu', tabindex: '0' })
  on(menu, 'click', (event) => { win.menu(event) })
  append(menu, root)

  if (linux) {
    let fullscreen = create('button', { class: 'fullscreen', tabindex: '-1' })
    on(fullscreen, 'click', () => { win.fullscreen() })
    append(fullscreen, root)
  }

  append(root, win.body)
}
