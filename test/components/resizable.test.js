import { render } from '../support/react.js'
import { Resizable } from '#tropy/components/resizable.js'

describe('Resizable', () => {
  it('keeps its children mounted when toggling skip', () => {
    let { $, rerender } = render(
      <Resizable edge="right" value={100}>
        <input/>
      </Resizable>
    )

    let input = $('input')
    input.focus()

    rerender(
      <Resizable edge="right" value={100} skip>
        <input/>
      </Resizable>
    )

    expect($('input')).to.equal(input)
    expect(document.activeElement).to.equal(input)
  })
})
