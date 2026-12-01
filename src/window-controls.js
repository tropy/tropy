import { win32 } from './common/os.js'
import { append, create, on } from './dom.js'

// The native window controls overlay draws the window buttons.
// We add only the menu button (and the app icon on Windows).
export function mountWindowControls (win) {
  let root = create('div', { class: 'window-controls' })

  if (win32)
    append(create('div', { class: 'app-icon' }), root)

  let menu = create('button', { class: 'menu', tabindex: '0' })
  on(menu, 'click', (event) => { win.menu(event) })
  append(menu, root)

  append(root, win.body)
}
