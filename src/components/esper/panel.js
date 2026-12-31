import { useState } from 'react'
import { FilterControls } from './filter.js'
import { Button, ButtonContainer } from '../button.js'
import { shallow } from '../../common/util.js'
import { FILTERS } from '../../esper/photo.js'
import { TABS } from '../../constants/index.js'

export const EsperPanel = ({
  adjustments,
  isDisabled,
  isVisible,
  onChange,
  onCopy,
  onPaste,
  onRevert
}) => {
  let [copied, setCopied] = useState(null)
  let disabled = isDisabled || !isVisible

  let copy = () => {
    onCopy()
    setCopied(adjustments)
  }

  return (
    <div className="esper-panel">
      <FilterControls
        isDisabled={disabled}
        {...adjustments}
        onChange={onChange}/>

      <ButtonContainer className="adjustments">
        <Button
          isDefault
          isDisabled={disabled}
          tabIndex={TABS.EsperPanel}
          text="esper.panel.copy"
          onClick={copy}/>
        <Button
          isDefault
          isDisabled={disabled || !copied || shallow(copied, adjustments)}
          tabIndex={TABS.EsperPanel}
          text="esper.panel.paste"
          onClick={() => onPaste(copied)}/>
        <Button
          isBlock
          isDefault
          isDisabled={disabled || shallow(FILTERS, adjustments)}
          tabIndex={TABS.EsperPanel}
          text="esper.panel.revert"
          onClick={onRevert}/>
      </ButtonContainer>
    </div>
  )
}
