import React from 'react'
import cx from 'classnames'
import { useIntl } from 'react-intl'
import { lispcase } from '../common/util.js'
import { maze } from '../common/maze.js'

const ICONS = Object.create(null)

function renderIcon ({ iconClass, render }, {
  className,
  style,
  title,
  ...props
}) {
  return (
    <span
      className={cx(iconClass, className)}
      style={style}
      title={title}>
      {render(props)}
    </span>
  )
}

export const Icon = React.memo(({ name, ...props }) => {
  let icon = ICONS[name]
  return (icon == null) ? null : renderIcon(icon, props)
})

Icon.displayName = 'Icon'

export function FormattedIcon ({ title, values, ...props }) {
  let intl = useIntl()

  return (
    <Icon {...props} title={
      title && intl.formatMessage({ id: title }, values)
    }/>
  )
}

function i (name, svg) {
  let icon = {
    iconClass: `icon icon-${lispcase(name)}`,
    render: (typeof svg === 'function') ? svg : () => svg
  }

  ICONS[name] = ICONS[`Icon${name}`] = icon

  let IconComponent = React.memo(props => renderIcon(icon, props))
  IconComponent.displayName = `Icon${name}`

  return IconComponent
}


export const IconCircle = i('Circle', (
  <svg width="10" height="10">
    <circle className="border" fill="currentColor" cx="5" cy="5" r="5"/>
    <circle className="color" fill="currentColor" cx="5" cy="5" r="4"/>
  </svg>
))

export const IconCrescentCircle = i('CrescentCircle', (
  <svg width="7" height="10">
    <path className="border" fill="currentColor" d="M2,0A4.947,4.947,0,0,0,.614.219,5.968,5.968,0,0,1,1.5,1.05h.008l1.68.945A5.964,5.964,0,0,1,4,5a5.964,5.964,0,0,1-.812,3.005l-1.68.945-.011,0a5.968,5.968,0,0,1-.883.827A4.947,4.947,0,0,0,2,10,5,5,0,0,0,2,0Z"/>
    <path className="color" fill="currentColor" d="M2,1a3.947,3.947,0,0,0-.492.05A5.97,5.97,0,0,1,3,5,5.97,5.97,0,0,1,1.508,8.95,3.947,3.947,0,0,0,2,9,4,4,0,0,0,2,1Z"/>
  </svg>
))


/* 12 x 12 */

export const IconArrowBranch = i('ArrowBranch', (
  <svg width="12" height="12">
    <g className="line" fill="currentColor">
      <path d="M11,1.5v3.5l-1.293-1.293-2.707,2.707v2.086c0,.276-.224.5-.5.5h-1c-.276,0-.5-.224-.5-.5v-2.086l-2.707-2.707-1.293,1.293V1.5c0-.276.224-.5.5-.5h3.5l-1.293,1.293,2.293,2.293,2.293-2.293-1.293-1.293h3.5c.276,0,.5.224.5.5ZM6.5,10h-1c-.276,0-.5.224-.5.5v1c0,.276.224.5.5.5h1c.276,0,.5-.224.5-.5v-1c0-.276-.224-.5-.5-.5Z"/>
    </g>
  </svg>
))

export const IconArrowTurn = i('ArrowTurn', (
  <svg width="12" height="12">
    <g className="line" fill="currentColor">
      <path d="M6.5,10A.5.5,0,0,1,6,9.5V2.707L8.293,5,9,4.293,5.854,1.146a.5.5,0,0,0-.708,0L2,4.293,2.707,5,5,2.707V9.5A1.5,1.5,0,0,0,6.5,11H10V10Z"/>
    </g>
  </svg>
))

export const IconFilterSmall = i('FilterSmall', (
  <svg width="12" height="12">
    <g className="line" fill="currentColor">
      <path d="M11,1v.586L7.293,5.293,7,5.586v4L5.586,11H5V5.586l-.293-.293L1,1.586V1H11m1-1H0V2L4,6v6H6l2-2V6l4-4V0Z"/>
    </g>
  </svg>
))

export const IconGearSmall = i('GearSmall', (
  <svg width="12" height="12">
    <g className="line" fill="currentColor">
      <path d="M4.795 0.402 C4.841 0.168 5.047 0 5.285 0 L6.715 0 C6.953 0 7.159 0.168 7.205 0.402 C7.274 0.747 7.363 1.188 7.363 1.188 C7.741 1.295 8.102 1.446 8.438 1.635 C8.438 1.635 8.813 1.384 9.106 1.189 C9.304 1.057 9.568 1.083 9.737 1.252 L10.748 2.263 C10.917 2.432 10.943 2.696 10.811 2.894 C10.616 3.187 10.365 3.562 10.365 3.562 C10.554 3.898 10.705 4.259 10.812 4.637 C10.812 4.637 11.253 4.726 11.598 4.795 C11.832 4.841 12 5.047 12 5.285 L12 6.715 C12 6.953 11.832 7.159 11.598 7.205 C11.253 7.274 10.812 7.363 10.812 7.363 C10.705 7.741 10.554 8.102 10.365 8.438 C10.365 8.438 10.616 8.813 10.811 9.106 C10.943 9.304 10.917 9.568 10.748 9.737 L9.737 10.748 C9.568 10.917 9.304 10.943 9.106 10.811 C8.813 10.616 8.438 10.365 8.438 10.365 C8.102 10.554 7.741 10.705 7.363 10.812 C7.363 10.812 7.274 11.253 7.205 11.598 C7.159 11.832 6.953 12 6.715 12 L5.285 12 C5.047 12 4.841 11.832 4.795 11.598 C4.726 11.253 4.637 10.812 4.637 10.812 C4.259 10.705 3.898 10.554 3.562 10.365 C3.562 10.365 3.187 10.616 2.894 10.811 C2.696 10.943 2.432 10.917 2.263 10.748 L1.252 9.737 C1.083 9.568 1.057 9.304 1.189 9.106 C1.384 8.813 1.635 8.438 1.635 8.438 C1.446 8.102 1.295 7.741 1.188 7.363 C1.188 7.363 0.747 7.274 0.402 7.205 C0.168 7.159 0 6.953 0 6.715 L0 5.285 C0 5.047 0.168 4.841 0.402 4.795 C0.747 4.726 1.188 4.637 1.188 4.637 C1.295 4.259 1.446 3.898 1.635 3.562 C1.635 3.562 1.384 3.187 1.189 2.894 C1.057 2.696 1.083 2.432 1.252 2.263 L2.263 1.252 C2.432 1.083 2.696 1.057 2.894 1.189 C3.187 1.384 3.562 1.635 3.562 1.635 C3.898 1.446 4.259 1.295 4.637 1.188 C4.637 1.188 4.726 0.747 4.795 0.402 Z M5.531 0.8 L5.325 1.825 L4.855 1.958 C4.538 2.048 4.235 2.174 3.954 2.332 L3.526 2.573 L2.655 1.991 L1.991 2.655 L2.573 3.526 L2.332 3.954 C2.174 4.235 2.048 4.538 1.958 4.855 L1.825 5.325 L0.8 5.531 L0.8 6.469 L1.825 6.675 L1.958 7.145 C2.048 7.462 2.174 7.765 2.332 8.046 L2.573 8.474 L1.991 9.345 L2.655 10.009 L3.526 9.427 L3.954 9.668 C4.235 9.826 4.538 9.952 4.855 10.042 L5.325 10.175 L5.531 11.2 L6.469 11.2 L6.675 10.175 L7.145 10.042 C7.462 9.952 7.765 9.826 8.046 9.668 L8.474 9.427 L9.345 10.009 L10.009 9.345 L9.427 8.474 L9.668 8.046 C9.826 7.765 9.952 7.462 10.042 7.145 L10.175 6.675 L11.2 6.469 L11.2 5.531 L10.175 5.325 L10.042 4.855 C9.952 4.538 9.826 4.235 9.668 3.954 L9.427 3.526 L10.009 2.655 L9.345 1.991 L8.474 2.573 L8.046 2.332 C7.765 2.174 7.462 2.048 7.145 1.958 L6.675 1.825 L6.469 0.8 Z M6 3 C7.656 3 9 4.344 9 6 C9 7.656 7.656 9 6 9 C4.344 9 3 7.656 3 6 C3 4.344 4.344 3 6 3 Z M6 4 C4.896 4 4 4.896 4 6 C4 7.104 4.896 8 6 8 C7.104 8 8 7.104 8 6 C8 4.896 7.104 4 6 4 Z"/>
    </g>
  </svg>
))

export const IconGridSmall = i('GridSmall', (
  <svg width="12" height="12">
    <g className="line" fill="currentColor">
      <path d="M4,1V4H1V1H4M4,0H1A1,1,0,0,0,0,1V4A1,1,0,0,0,1,5H4A1,1,0,0,0,5,4V1A1,1,0,0,0,4,0Zm7,1V4H8V1h3m0-1H8A1,1,0,0,0,7,1V4A1,1,0,0,0,8,5h3a1,1,0,0,0,1-1V1a1,1,0,0,0-1-1Zm0,8v3H8V8h3m0-1H8A1,1,0,0,0,7,8v3a1,1,0,0,0,1,1h3a1,1,0,0,0,1-1V8a1,1,0,0,0-1-1ZM4,8v3H1V8H4M4,7H1A1,1,0,0,0,0,8v3a1,1,0,0,0,1,1H4a1,1,0,0,0,1-1V8A1,1,0,0,0,4,7Z"/>
    </g>
  </svg>
))

export const IconListSmall = i('ListSmall', (
  <svg width="12" height="12">
    <g className="line" fill="currentColor">
      <path d="M12,2H0V1H12Zm0,2H0V5H12Zm0,3H0V8H12Zm0,3H0v1H12Z"/>
    </g>
  </svg>
))

export const IconLock = i('Lock', (
  <svg width="12" height="12">
    <g className="line" fill="currentColor">
      <path d="M9,4V3A3,3,0,0,0,3,3V4H1v8H11V4ZM4,3A2,2,0,0,1,8,3V4H4Zm6,8H2V5h8Z"/>
    </g>
    <g className="block" fill="currentColor">
      <path d="M9,4V3A3,3,0,0,0,3,3V4H1v8H11V4ZM4,3A2,2,0,0,1,8,3V4H4Z"/>
    </g>
  </svg>
))

export const IconPlusSmall = i('PlusSmall', (
  <svg width="12" height="12">
    <g className="line" fill="currentColor">
      <polygon points="12 5 7 5 7 0 6 0 6 5 1 5 1 6 6 6 6 11 7 11 7 6 12 6 12 5"/>
    </g>
  </svg>
))

export const IconSelectionOverlay = i('SelectionOverlay', (
  <svg width="12" height="12" viewBox="0 0 12 12">
    <rect x="1" width="11" height="11" fill="#5c93e5" opacity="0.5"/>
    <rect x="1" width="11" height="11" fill="#fff" opacity="0.5"/>
    <path d="M11,1v9H2V1h9m1-1H1V11H12V0Z" fill="#5c93e5"/>
  </svg>
))

export const IconTranscriptionOverlay = i('TranscriptionOverlay', (
  <svg width="12" height="12" viewBox="0 0 12 12">
    <path d="M1,0V11H12V0Z" opacity="0.5"/>
    <path d="M2,1v9h9V1ZM9,5H8V4H7V7H8V8H5V7H6V4H5V5H4V3H9Z" fill="#fff"/>
  </svg>
))

export const IconTranscriptionFailedOverlay = i('TranscriptionFailedOverlay', (
  <svg width="12" height="12" viewBox="0 0 12 12">
    <path d="M1,0V11H12V0Z" opacity="0.5"/>
    <path d="M2,1v9h9V1ZM8.924,7.076a.6.6,0,1,1-.848.848L6.5,6.349,4.924,7.924a.6.6,0,0,1-.848-.848L5.651,5.5,4.076,3.924a.6.6,0,0,1,.848-.848L6.5,4.651,8.076,3.076a.6.6,0,0,1,.848.848L7.349,5.5Z" fill="#fff"/>
  </svg>
))

export const IconTranscriptionSmall = i('TranscriptionSmall', (
  <svg width="12" height="12" viewBox="0 0 12 12">
    <g className="line" fill="currentColor">
      <path d="M7,10L9,10L9,11L4,11L4,10L6,10L6,2L3,2L3,4L2,4L2,1L11,1L11,4L10,4L10,2L7,2L7,10Z"/>
    </g>
  </svg>
))

export const IconWarningSm = i('WarningSm', (
  <svg width="12" height="12">
    <g className="line" fill="currentColor">
      <path d="M11.606,10.211,6.894.789C6.4-.2,5.6-.2,5.106.789L.394,10.211A1.139,1.139,0,0,0,1.5,12h9A1.139,1.139,0,0,0,11.606,10.211ZM7,10.5a.5.5,0,0,1-.5.5h-1a.5.5,0,0,1-.5-.5v-1A.5.5,0,0,1,5.5,9h1a.5.5,0,0,1,.5.5Zm0-3a.5.5,0,0,1-.5.5h-1A.5.5,0,0,1,5,7.5v-4A.5.5,0,0,1,5.5,3h1a.5.5,0,0,1,.5.5Z"/>
    </g>
  </svg>
))

export const IconXCircleSmall = i('XCircleSmall', (
  <svg width="12" height="12" viewBox="0 0 12 12">
    <g className="line" fill="currentColor">
      <path fillRule="evenodd" d="M6,0A6,6,0,1,0,6,12A6,6,0,1,0,6,0ZM9.536,8.828L6.707,6L9.536,3.172L8.828,2.464L6,5.293L3.172,2.464L2.464,3.172L5.293,6L2.464,8.828L3.172,9.536L6,6.707L8.828,9.536Z"/>
    </g>
  </svg>
))

export const IconCheckmarkCircleSmall = i('CheckmarkCircleSmall', (
  <svg width="12" height="12" viewBox="0 0 12 12">
    <g className="line" fill="currentColor">
      <path fillRule="evenodd" d="M2.151,6.5l2.93,2.93,4.254-6.077-.983-.688-3.434,4.906-1.494-1.494-.424-.424-.849.849ZM6,0c3.314,0,6,2.686,6,6s-2.686,6-6,6S0,9.314,0,6,2.686,0,6,0Z"/>
    </g>
  </svg>
))


/* 16 x 16 */

export const IconALarge = i('ALarge', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M11.396,15L13.54,15L9.125,1L6.875,1L2.46,15L4.498,15L5.623,11.139L10.28,11.139L11.396,15ZM7.922,3.241L7.99,3.241L9.805,9.499L6.098,9.499L7.922,3.241Z"/>
    </g>
  </svg>
))


export const IconAlignCenter = i('AlignCenter', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M13,3H3V2H13Zm2,2H1V6H15ZM13,8H3V9H13Zm2,3H1v1H15Zm-2,3H3v1H13Z"/>
    </g>
  </svg>
))

export const IconAlignLeft = i('AlignLeft', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M13,3H1V2H13Zm2,2H1V6H15ZM13,8H1V9H13Zm2,3H1v1H15Zm-2,3H1v1H13Z"/>
    </g>
  </svg>
))

export const IconAlignRight = i('AlignRight', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M3,14H15v1H3ZM1,12H15V11H1ZM3,9H15V8H3ZM1,6H15V5H1ZM3,3H15V2H3Z"/>
    </g>
  </svg>
))

export const IconASmall = i('ASmall', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M6.936,3C5.922,6.333 4.908,9.667 3.894,13L5.717,13C5.944,12.155 6.172,11.309 6.399,10.464L9.473,10.464C9.697,11.309 9.921,12.155 10.145,13L12.106,13C11.092,9.667 10.078,6.333 9.064,3L6.936,3ZM9.091,9.029L6.784,9.029C7.157,7.638 7.53,6.248 7.903,4.857L7.983,4.857C8.352,6.248 8.722,7.638 9.091,9.029Z"/>
    </g>
  </svg>
))

export const IconB = i('B', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M3,15H9.3c2.728,0,4.862-1.426,4.862-3.969A3.253,3.253,0,0,0,11,7.646V7.492a2.951,2.951,0,0,0,2.492-3.056C13.492,2.282,11.769,1,9.195,1H3ZM6.333,3.41h2.01c1.179,0,1.856.636,1.856,1.61,0,1-.667,1.662-2.226,1.662H6.333Zm0,5.467H8.5c1.487,0,2.246.738,2.246,1.867S9.995,12.59,8.159,12.59H6.333Z"/>
    </g>
  </svg>
))

export const IconBook = i('Book', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M14,0H4a.994.994,0,0,0-.716.306L1.305,2.284A.994.994,0,0,0,1,3V15a1,1,0,0,0,1,1H12a1,1,0,0,0,1-1V3a1,1,0,0,0-1-1H3L4,1H14V14a1,1,0,0,0,1-1V1A1,1,0,0,0,14,0ZM12,15H2V3H12Z"/>
    </g>
  </svg>
))

export const IconBookLock = i('BookLock', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M7,16H2a1,1,0,0,1-1-1V3a.994.994,0,0,1,.305-.716L3.284.306A.994.994,0,0,1,4,0H14a1,1,0,0,1,1,1V5H14V1H4L3,2h9a1,1,0,0,1,1,1V5H12V3H2V15H7Zm9-6v6H8V10H9V9a3,3,0,0,1,6,0v1Zm-6,0h4V9a2,2,0,0,0-4,0Zm5,1H9v4h6Z"/>
    </g>
  </svg>
))

export const IconBookTemplate = i('BookTemplate', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M14,0H4a.994.994,0,0,0-.716.306L1.305,2.284A.994.994,0,0,0,1,3V15a1,1,0,0,0,1,1H7V15H2V3H12V5h1V3a1,1,0,0,0-1-1H3L4,1H14V5h1V1a1,1,0,0,0-1-1ZM12.707,6H8V16h8V9.293L12.707,6ZM9,15V7h3v3h3v5Zm4-6V7.707L14.293,9ZM11,9H10v1h1V9Zm3,2H10v1h4V11Zm0,2H10v1h4V13Z"/>
    </g>
  </svg>
))

export const IconBulletList = i('BulletList', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M4,3.5A1.5,1.5,0,1,1,2.5,2,1.5,1.5,0,0,1,4,3.5ZM2.5,10A1.5,1.5,0,1,0,4,11.5,1.5,1.5,0,0,0,2.5,10ZM6,2V3H16V2Zm8,3H6V6h8ZM6,11H16V10H6Zm0,3h8V13H6Z"/>
    </g>
  </svg>
))

export const IconChevron7 = i('Chevron7', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <polygon points="5.707,10 8.5,7.207 11.293,10 12,9.293 8.5,5.793 5,9.293"/>
    </g>
  </svg>
))

export const IconChevron9 = i('Chevron9', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <polygon points="4.707 10 8.5 6.207 12.293 10 13 9.293 8.5 4.793 4 9.293 4.707 10"/>
    </g>
  </svg>
))

export const IconChevron16 = i('Chevron16', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <polygon points="15.146,11.854 8,4.707 0.854,11.854 0.146,11.146 8,3.293 15.854,11.146"/>
    </g>
  </svg>
))

export const IconClock = i('Clock', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8.5,0A7.5,7.5,0,1,0,16,7.5,7.5,7.5,0,0,0,8.5,0Zm0,14A6.5,6.5,0,1,1,15,7.5,6.507,6.507,0,0,1,8.5,14Zm3.354-3.854a.5.5,0,1,1-.707.707l-3-3A.507.507,0,0,1,8,7.5v-5a.5.5,0,0,1,1,0V7.293Z"/>
    </g>
  </svg>
))

export const IconContrast = i('Contrast', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8,1a7,7,0,1,0,7,7A7.008,7.008,0,0,0,8,1ZM2,8A6.007,6.007,0,0,1,8,2V14A6.007,6.007,0,0,1,2,8Z"/>
    </g>
  </svg>
))

export const IconCopy = i('Copy', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M12,3V0H1V13H4v3H15V3ZM2,1h9V12H2ZM14,15H5V13h7V4h2Z"/>
    </g>
  </svg>
))

export const IconDocument = i('Document', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M7,6H5V5H7Zm5,2H5V9h7Zm0,3H5v1h7Zm3-5.707V16H2V0H9.707ZM10,5h3.293L10,1.707Zm4,1H9V1H3V15H14Z"/>
    </g>
  </svg>
))

export const IconDrop = i('Drop', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8,1.439c2.525,2.7,5,6.308,5,8.561A5,5,0,0,1,3,10C3,7.747,5.475,4.141,8,1.439M8,0C6,2,2,6.686,2,10a6,6,0,0,0,12,0c0-3.314-4-8-6-10Z"/>
    </g>
  </svg>
))

export const IconExport = i('Export', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M16,10v5H1V10H2v4H15V10ZM8,2.707V11H9V2.707L11.293,5,12,4.293,8.5.793,5,4.293,5.707,5Z"/>
    </g>
  </svg>
))

export const IconEye = i('Eye', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8,3C11.519,3 14.552,5.042 16,8C14.552,10.958 11.519,13 8,13C4.481,13 1.448,10.958 0,8C1.448,5.042 4.481,3 8,3ZM8,4C5.127,4 2.538,5.52 1.13,8C2.538,10.48 5.127,12 8,12C10.873,12 13.462,10.48 14.87,8C13.462,5.52 10.873,4 8,4ZM11,8C11,9.657 9.657,11 8,11C6.343,11 5,9.657 5,8C5,6.343 6.343,5 8,5C9.657,5 11,6.343 11,8ZM9.25,8C9.25,7.31 8.69,6.75 8,6.75C7.31,6.75 6.75,7.31 6.75,8C6.75,8.69 7.31,9.25 8,9.25C8.69,9.25 9.25,8.69 9.25,8Z"/>
    </g>
  </svg>
))

export const IconEyeClosed = i('EyeClosed', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M2.385,10.984C1.624,10.357 0.967,9.606 0.446,8.763C0.301,8.528 0.373,8.22 0.608,8.075C0.843,7.93 1.151,8.002 1.296,8.237C2.688,10.487 5.16,12 8,12C10.84,12 13.312,10.487 14.704,8.237C14.849,8.002 15.157,7.93 15.392,8.075C15.627,8.22 15.699,8.528 15.554,8.763C15.22,9.303 14.83,9.806 14.393,10.262L15.779,11.758C15.967,11.96 15.955,12.277 15.752,12.464C15.55,12.652 15.233,12.64 15.046,12.438L13.663,10.945C13.138,11.383 12.563,11.761 11.947,12.07L12.743,13.934C12.852,14.188 12.734,14.482 12.48,14.59C12.226,14.698 11.932,14.58 11.824,14.327L11.029,12.466C10.393,12.699 9.722,12.86 9.027,12.941L9.148,14.97C9.164,15.246 8.954,15.483 8.679,15.499C8.403,15.516 8.166,15.305 8.15,15.03L8.029,13C8.019,13 8.01,13 8,13C7.308,13 6.635,12.92 5.99,12.77L5.423,14.71C5.346,14.975 5.068,15.127 4.803,15.05C4.538,14.972 4.386,14.694 4.464,14.429L5.031,12.488C4.379,12.255 3.762,11.947 3.191,11.576L1.999,13.219C1.837,13.442 1.524,13.492 1.3,13.33C1.077,13.168 1.027,12.855 1.189,12.632L2.385,10.984Z"/>
    </g>
  </svg>
))

export const IconFill = i('Fill', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M13.207,7.5l-2.854,2.854-.707-.707L11.293,8H4.707L6.354,9.646l-.707.707L2.793,7.5,5.646,4.646l.707.707L4.707,7h6.586L9.646,5.354l.707-.707ZM1,0H0V15H1ZM16,0H15V15h1Z"/>
    </g>
  </svg>
))

export const IconFit = i('Fit', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M2,14H7v1H1V9H2ZM9,1V2h5V7h1V1Z"/>
    </g>
  </svg>
))

export const IconAgentStatus = i('AgentStatus', (
  <svg width="16" height="16" viewBox="0 0 16 16" overflow="visible">
    <g className="line" fill="currentColor">
      <path d="M12,6h-3.153l-.003.007.931-4.033c.124-.536-.045-.614-.375-.174l-4.8,6.4c-.33.44-.15.8.4.8h3.153v-.003s0,.003,0,.003l-.929,4.026c-.124.536.045.614.375.174l4.8-6.4c.33-.44.15-.8-.4-.8"/>
    </g>
    <circle className="track" fill="none" stroke="currentColor" strokeWidth="1.5" cx="8.5" cy="7.5" r="8.75"/>
    <circle className="progress" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" pathLength="100" strokeDasharray="var(--progress, 75) 100" cx="8.5" cy="7.5" r="8.75"/>
  </svg>
))

export const IconFolder = i('Folder', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M15,3H9L8.276,1.553C8.107,1.214,7.761,1,7.382,1H3.618C3.239,1,2.893,1.214,2.724,1.553L2,3H1C0.448,3,0,3.448,0,4v10c0,0.552,0.448,1,1,1h14c0.552,0,1-0.448,1-1V4C16,3.448,15.552,3,15,3z M15,14H1V6h14V14z M1,5V4h1c0.379,0,0.725-0.214,0.894-0.553L3.618,2h3.764v0l0.724,1.447C8.275,3.786,8.621,4,9,4h6v1H1z"/>
    </g>
    <g className="block" fill="currentColor">
      <path d="M15,15H1c-0.552,0-1-0.448-1-1V7c0-0.552,0.448-1,1-1h14c0.552,0,1,0.448,1,1v7C16,14.552,15.552,15,15,15z M16,5V4c0-0.552-0.448-1-1-1H9L8.276,1.553C8.107,1.214,7.761,1,7.382,1H3.618C3.239,1,2.893,1.214,2.724,1.553L2,3H1C0.448,3,0,3.448,0,4v1H16z"/>
    </g>
  </svg>
))

export const IconGear = i('Gear', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8.68,1l.139.7.121.6.594.164a5.717,5.717,0,0,1,1.3.536l.536.3.513-.342.589-.393.962.962-.393.589-.342.513.3.536a5.717,5.717,0,0,1,.536,1.3l.164.594.6.121.7.139V8.68l-.7.139-.6.121-.164.594a5.717,5.717,0,0,1-.536,1.3l-.3.536.342.513.393.589-.962.962-.589-.393-.513-.342-.536.3a5.717,5.717,0,0,1-1.3.536L8.94,13.7l-.121.6L8.68,15H7.32l-.139-.7-.121-.6-.594-.164A5.717,5.717,0,0,1,5.169,13l-.536-.3-.513.342-.589.393-.962-.962.393-.589.342-.513L3,10.831a5.717,5.717,0,0,1-.536-1.3L2.3,8.94l-.6-.121L1,8.68V7.32l.7-.139.6-.121.164-.594A5.717,5.717,0,0,1,3,5.169l.3-.536L2.962,4.12l-.393-.589.962-.962.589.393.513.342L5.169,3a5.717,5.717,0,0,1,1.3-.536L7.06,2.3l.121-.6L7.32,1H8.68M8,12A4,4,0,1,0,4,8a4,4,0,0,0,4,4M9.09,0H6.91a.5.5,0,0,0-.49.4L6.2,1.5a6.7,6.7,0,0,0-1.525.63l-.93-.62a.494.494,0,0,0-.277-.084.5.5,0,0,0-.354.146L1.572,3.114a.5.5,0,0,0-.062.631l.62.93A6.7,6.7,0,0,0,1.5,6.2L.4,6.42a.5.5,0,0,0-.4.49V9.09a.5.5,0,0,0,.4.49l1.1.22a6.7,6.7,0,0,0,.63,1.525l-.62.93a.5.5,0,0,0,.062.631l1.542,1.542a.5.5,0,0,0,.354.146.494.494,0,0,0,.277-.084l.93-.62A6.7,6.7,0,0,0,6.2,14.5l.22,1.1a.5.5,0,0,0,.49.4H9.09a.5.5,0,0,0,.49-.4l.22-1.1a6.7,6.7,0,0,0,1.525-.63l.93.62a.494.494,0,0,0,.277.084.5.5,0,0,0,.354-.146l1.542-1.542a.5.5,0,0,0,.062-.631l-.62-.93A6.7,6.7,0,0,0,14.5,9.8l1.1-.22a.5.5,0,0,0,.4-.49V6.91a.5.5,0,0,0-.4-.49L14.5,6.2a6.7,6.7,0,0,0-.63-1.525l.62-.93a.5.5,0,0,0-.062-.631L12.886,1.572a.5.5,0,0,0-.354-.146.494.494,0,0,0-.277.084l-.93.62A6.7,6.7,0,0,0,9.8,1.5L9.58.4A.5.5,0,0,0,9.09,0ZM8,11a3,3,0,1,1,3-3,3,3,0,0,1-3,3Z"/>
    </g>
  </svg>
))

export const IconGhost = i('Ghost', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8,1a7.008,7.008,0,0,1,7,7v5.586l-.293-.293L14,12.586l-.707.707L12,14.586l-1.293-1.293L10,12.586l-.707.707L8,14.586,6.708,13.293,6,12.586l-.707.707L4,14.586,2.708,13.293,2,12.586l-.707.707L1,13.586V8A7.008,7.008,0,0,1,8,1M8,0A8,8,0,0,0,0,8v8l2-2,2,2,2-2,2,2,2-2,2,2,2-2,2,2V8A8,8,0,0,0,8,0ZM5,5c.533,0,1,.7,1,1.5S5.534,8,5,8,4,7.3,4,6.5,4.468,5,5,5M5,4A2.292,2.292,0,0,0,3,6.5,2.292,2.292,0,0,0,5,9,2.293,2.293,0,0,0,7,6.5,2.293,2.293,0,0,0,5,4Zm6,1c.533,0,1,.7,1,1.5S11.534,8,11,8s-1-.7-1-1.5S10.468,5,11,5m0-1A2.292,2.292,0,0,0,9,6.5,2.292,2.292,0,0,0,11,9a2.293,2.293,0,0,0,2-2.5A2.293,2.293,0,0,0,11,4Z"/>
    </g>
  </svg>
))

export const IconGrid = i('Grid', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M6,2v4H2V2H6 M6,1H2C1.448,1,1,1.448,1,2v4c0,0.552,0.448,1,1,1h4c0.552,0,1-0.448,1-1V2C7,1.448,6.552,1,6,1L6,1z"/>
      <path d="M14,2v4h-4V2H14 M14,1h-4C9.448,1,9,1.448,9,2v4c0,0.552,0.448,1,1,1h4c0.552,0,1-0.448,1-1V2C15,1.448,14.552,1,14,1L14,1z"/>
      <path d="M6,10v4H2v-4H6 M6,9H2c-0.552,0-1,0.448-1,1v4c0,0.552,0.448,1,1,1h4c0.552,0,1-0.448,1-1v-4C7,9.448,6.552,9,6,9L6,9z"/>
      <path d="M14,10v4h-4v-4H14 M14,9h-4c-0.552,0-1,0.448-1,1v4c0,0.552,0.448,1,1,1h4c0.552,0,1-0.448,1-1v-4C15,9.448,14.552,9,14,9L14,9z"/>
    </g>
  </svg>
))

export const IconGrip = i('Grip', (
  <svg width="16" height="18">
    <g className="line" fill="currentColor">
      <path d="M7,2H5V0H7Zm4-2H9V2h2ZM7,4H5V6H7Zm4,0H9V6h2ZM7,8H5v2H7Zm4,0H9v2h2ZM7,12H5v2H7Zm4,0H9v2h2ZM7,16H5v2H7Zm4,0H9v2h2Z"/>
    </g>
  </svg>
))

export const IconHand = i('Hand', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8.7,1a.875.875,0,0,1,.875.875V7.267a.437.437,0,0,0,.875,0h0V2.75a.875.875,0,0,1,1.75,0v5.6a.249.249,0,0,0,.249.249.245.245,0,0,0,.243-.194l.575-3.259a.875.875,0,0,1,1.723.3l-1.1,6.251c0,.009-.008.016-.01.026A4.585,4.585,0,0,1,9.189,15,4.823,4.823,0,0,1,4.76,12.5L1.7,7.188a1.749,1.749,0,0,1,2.391.64L5.2,9.75h0V3.625a.875.875,0,1,1,1.75,0V7.6l.006,0a.435.435,0,0,0,.869-.031V1.875A.875.875,0,0,1,8.7,1m0-1A1.877,1.877,0,0,0,6.821,1.875v.032A1.875,1.875,0,0,0,4.2,3.625V6.486a2.745,2.745,0,0,0-3-.164l-.866.5.5.866,3.045,5.274A5.809,5.809,0,0,0,9.189,16a5.6,5.6,0,0,0,5.636-3.942l.014-.028.031-.161,1.1-6.249A1.876,1.876,0,0,0,13.2,3.664V2.75a1.874,1.874,0,0,0-2.787-1.638A1.878,1.878,0,0,0,8.7,0Z"/>
    </g>
  </svg>
))

export const IconHangtag = i('Hangtag', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M6.086,1l8.5,8.5L9.5,14.586L1,6.086V1H6.086 M6.5,0h-6C0.224,0,0,0.224,0,0.5v6l9.146,9.146c0.098,0.098,0.226,0.146,0.354,0.146c0.128,0,0.256-0.049,0.354-0.146l5.793-5.793c0.195-0.195,0.195-0.512,0-0.707L6.5,0L6.5,0z"/>
      <circle cx="4" cy="4" r="1.25"/>
    </g>
  </svg>
))

export const IconHue = i('Hue', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8,1a7,7,0,1,0,7,7A7,7,0,0,0,8,1Zm5.975,6.5H11.95a3.973,3.973,0,0,0-1.54-2.674l1.01-1.75A6,6,0,0,1,13.975,7.5ZM8,11a3,3,0,1,1,3-3A3,3,0,0,1,8,11ZM8,2a5.954,5.954,0,0,1,2.553.578l-1,1.734a4.007,4.007,0,0,0-3.1,0l-1-1.734A5.954,5.954,0,0,1,8,2ZM4.58,3.077l1.01,1.75A3.973,3.973,0,0,0,4.05,7.5H2.025A6,6,0,0,1,4.58,3.077ZM2.025,8.5H4.05a3.973,3.973,0,0,0,1.54,2.674L4.58,12.923A6,6,0,0,1,2.025,8.5ZM8,14a5.953,5.953,0,0,1-2.553-.578l1-1.734a4.006,4.006,0,0,0,3.1,0l1,1.734A5.953,5.953,0,0,1,8,14Zm3.419-1.076-1.01-1.75A3.973,3.973,0,0,0,11.95,8.5h2.025A6,6,0,0,1,11.419,12.924Z"/>
    </g>
  </svg>
))

export const IconI = i('I', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <polygon points="6 1 6 3 8 3 6 13 4 13 4 15 10 15 10 13 8 13 10 3 12 3 12 1 6 1"/>
    </g>
  </svg>
))

export const IconImport = i('Import', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M16,10v5H1V10H2v4H15V10ZM12,6.707,11.293,6,9,8.293V0H8V8.293L5.707,6,5,6.707l3.5,3.5Z"/>
    </g>
  </svg>
))

export const IconItemSmall = i('ItemSmall', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M15,3V15H1V3H15m1-1H0V16H16V2ZM2,1H14V0H2Z"/>
    </g>
  </svg>
))

export const IconLift = i('Lift', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M7,1H8V16H7Zm7,1H9V3h5ZM9,12h7V11H9ZM9,5V6h7V5Zm5,3H9V9h5ZM9,15h5V14H9ZM3,10.293,1.707,9H6V8H1.707L3,6.707,2.293,6l-2.5,2.5,2.5,2.5Z"/>
    </g>
  </svg>
))

export const IconLink = i('Link', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M12.5,13h-4a3.5,3.5,0,0,1,0-7h.408a1.4,1.4,0,0,1,0,1H8.5a2.5,2.5,0,0,0,0,5h4a2.5,2.5,0,0,0,0-5h-.547A4.394,4.394,0,0,0,12,6.5a4.394,4.394,0,0,0-.047-.5H12.5a3.5,3.5,0,0,1,0,7ZM0,6.5A3.5,3.5,0,0,0,3.5,10h.547A4.394,4.394,0,0,1,4,9.5,4.394,4.394,0,0,1,4.047,9H3.5a2.5,2.5,0,0,1,0-5h4a2.5,2.5,0,0,1,0,5H7.092a1.4,1.4,0,0,0,0,1H7.5a3.5,3.5,0,0,0,0-7h-4A3.5,3.5,0,0,0,0,6.5Z"/>
    </g>
  </svg>
))

export const IconList = i('List', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <rect x="1" y="3" width="14" height="1"/>
      <rect x="1" y="6" width="14" height="1"/>
      <rect x="1" y="9" width="14" height="1"/>
      <rect x="1" y="12" width="14" height="1"/>
    </g>
  </svg>
))

export const IconMaximize = i('Maximize', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M15,1.5v4.5h-1v-3.293l-4.146,4.146c-.098.098-.226.146-.354.146s-.256-.049-.354-.146c-.195-.195-.195-.512,0-.707l4.146-4.146h-3.293v-1h4.5c.065,0,.13.013.191.038.122.051.22.148.271.271.025.061.038.126.038.191ZM6.146,9.146l-4.146,4.146v-3.293h-1v4.5c0,.065.013.13.038.191.051.122.148.22.271.271.061.025.126.038.191.038h4.5v-1h-3.293l4.146-4.146c.195-.195.195-.512,0-.707s-.512-.195-.707,0Z"/>
    </g>
  </svg>
))

const DEFAULT_MAZE = 'M16,0v15H9v-1h4v-2h1v2h1v-3h-3v2h-1V8h1v2h3V5h-4V4h4V1h-5v1h4v1H9V0H16z M5,13h5V8H5v1h4v3H6v-1h2v-1H4V7h9v2h1V6h-4V4H8V0H1v15h7v-1H4v-2H3v2H2V1h5v3H6V2H5v3h4v1H4V2H3v9h2V13L5,13z'

export const IconMaze = i('Maze', ({ seed }) => (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d={seed ? maze(seed).toPath() : DEFAULT_MAZE }/>
    </g>
  </svg>
))

export const IconMerge = i('Merge', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M15,5v6H1V5H15m1-1H0v8H16V4Z"/>
    </g>
  </svg>
))

export const IconMetadata = i('Metadata', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M13,10c-0.947,0-1.781,0.447-2.331,1.133L6.818,8.994C6.929,8.681,7,8.35,7,8S6.929,7.319,6.818,7.006l3.851-2.139C11.219,5.552,12.053,6,13,6c1.657,0,3-1.343,3-3s-1.343-3-3-3s-3,1.343-3,3c0,0.35,0.071,0.681,0.182,0.994L6.331,6.133C5.781,5.448,4.947,5,4,5C2.343,5,1,6.343,1,8s1.343,3,3,3c0.947,0,1.781-0.447,2.331-1.133l3.851,2.139C10.071,12.319,10,12.65,10,13c0,1.657,1.343,3,3,3s3-1.343,3-3S14.657,10,13,10z M13,1c1.103,0,2,0.897,2,2c0,1.103-0.897,2-2,2s-2-0.897-2-2C11,1.897,11.897,1,13,1z M4,10c-1.103,0-2-0.897-2-2c0-1.103,0.897-2,2-2s2,0.897,2,2C6,9.103,5.103,10,4,10z M13,15c-1.103,0-2-0.897-2-2c0-1.103,0.897-2,2-2s2,0.897,2,2C15,14.103,14.103,15,13,15z"/>
    </g>
  </svg>
))

export const IconMinimize = i('Minimize', (
  <svg width="16" height="16" viewBox="0 0 16 16" overflow="visible">
    <g className="line" fill="currentColor">
      <path fillRule="evenodd" d="M-8,-8h32v32h-32ZM14.854,1.854l-4.146,4.146h3.293v1h-4.5c-.065,0-.13-.013-.191-.038-.122-.051-.22-.148-.271-.271-.025-.061-.038-.126-.038-.191V2h1v3.293L14.146,1.146c.195-.195.512-.195.707,0s.195.512,0,.707ZM6.691,9.038c-.061-.025-.126-.038-.191-.038H2v1h3.293L1.146,14.146c-.195.195-.195.512,0,.707.098.098.226.146.354.146s.256-.049.354-.146l4.146-4.146v3.293h1v-4.5c0-.065-.013-.13-.038-.191-.051-.122-.148-.22-.271-.271Z"/>
    </g>
  </svg>
))

export const IconMinusCircle = i('MinusCircle', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8.5,0A7.5,7.5,0,1,0,16,7.5,7.5,7.5,0,0,0,8.5,0Zm0,14A6.5,6.5,0,1,1,15,7.5,6.507,6.507,0,0,1,8.5,14ZM4,7h9V8H4Z"/>
    </g>
  </svg>
))

export const IconMinusCircles = i('MinusCircles', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M3,4H8V5H3ZM2,4.5a3.5,3.5,0,1,1,6.92.733,5.465,5.465,0,0,1,1.027-.205A4.428,4.428,0,0,0,10,4.5,4.5,4.5,0,1,0,5.22,8.972a5.455,5.455,0,0,1,.391-.983C5.573,7.99,5.538,8,5.5,8A3.5,3.5,0,0,1,2,4.5Zm13,6A4.5,4.5,0,1,1,10.5,6,4.5,4.5,0,0,1,15,10.5Zm-1,0A3.5,3.5,0,1,0,10.5,14,3.5,3.5,0,0,0,14,10.5ZM8,10v1h5V10Z"/>
    </g>
  </svg>
))

export const IconMirror = i('Mirror', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M9,15H8V0H9ZM2.049,4.384v6.232L5.448,7.5l-3.4-3.116M1,2,7,7.5,1,13V2ZM16,13V2L10,7.5Z"/>
    </g>
  </svg>
))

export const IconNew = i('New', (
  <svg width="16" height="18">
    <g className="line" fill="currentColor">
      <path d="M13,9.276V5.293L8.707,1H0V16H7.76A4.495,4.495,0,1,0,13,9.276ZM9,2.707,11.293,5H9ZM7.276,15H1V2H8V6h4V9.05A4.43,4.43,0,0,0,11.5,9a4.457,4.457,0,0,0-4.224,6ZM11.5,17A3.5,3.5,0,1,1,15,13.5,3.5,3.5,0,0,1,11.5,17ZM14,13v1H12v2H11V14H9V13h2V11h1v2Z"/>
    </g>
  </svg>
))

export const IconNote = i('Note', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M15,10.707V0L1,0v16h8.707L15,10.707z M10,14.293V11h3.293L10,14.293z M14,10H9v5H2V1h12V10z"/>
      <rect x="4" y="10" width="3" height="1"/>
      <rect x="4" y="7" width="8" height="1"/>
      <rect x="4" y="4" width="8" height="1"/>
    </g>
  </svg>
))

export const IconNumberedList = i('NumberedList', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M1.427,14.147H4V15H.069v-.642l2.185-2.392a1.93,1.93,0,0,0,.664-1.241.888.888,0,0,0-.965-.884.925.925,0,0,0-.983.935v.052H.034V10.78A1.783,1.783,0,0,1,1.974,9,1.717,1.717,0,0,1,3.9,10.634,2.764,2.764,0,0,1,2.879,12.5L1.427,14.095ZM6,2V3H16V2Zm8,3H6V6h8ZM6,11H16V10H6Zm0,3h8V13H6ZM2,2V7H3V1H2L0,2.717v1L1.96,2Z"/>
    </g>
  </svg>
))

export const IconO = i('O', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8,3.8a2.788,2.788,0,0,1,3,2.75v3.9A2.788,2.788,0,0,1,8,13.2a2.788,2.788,0,0,1-3-2.75V6.55A2.788,2.788,0,0,1,8,3.8ZM8,2A4.793,4.793,0,0,0,3,6.75v3.5A4.793,4.793,0,0,0,8,15a4.793,4.793,0,0,0,5-4.75V6.75A4.793,4.793,0,0,0,8,2Zm7-1V0H1V1Z"/>
    </g>
  </svg>
))

export const IconPencil = i('Pencil', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M14.293,4.293,11.707,1.707a1,1,0,0,0-1.414,0L1,11v4H5l9.293-9.293A1,1,0,0,0,14.293,4.293ZM4.586,14H2V11.414L9.332,4.081l2.587,2.586Zm8.04-8.04L10.039,3.374l.96-.96h0L13.586,5ZM4,12.707,3.293,12,9.5,5.793l.707.707Z"/>
    </g>
  </svg>
))

export const IconPhoto = i('Photo', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M12.5,3C13.327,3,14,3.673,14,4.5S13.327,6,12.5,6S11,5.327,11,4.5S11.673,3,12.5,3 M12.5,2C11.119,2,10,3.119,10,4.5S11.119,7,12.5,7S15,5.881,15,4.5S13.881,2,12.5,2L12.5,2z"/>
      <path d="M5.333,6.762l2.515,4.356L8.5,12.247l0.922-0.922l1.245-1.245L13.586,13h-2.919H5.333H1.732L5.333,6.762M5.333,4.762L0,14h5.333h5.333H16l-5.333-5.333l-1.952,1.952L5.333,4.762L5.333,4.762z"/>
    </g>
  </svg>
))

export const IconPlugin = i('Plugin', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M14,4V1H9V4H7V1H2V4H0V15H16V4ZM10,2h3V4H10ZM3,2H6V4H3ZM15,14H1V5H15Z"/>
    </g>
  </svg>
))

export const IconPlus = i('Plus', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <polygon points="15 7 9 7 9 1 8 1 8 7 2 7 2 8 8 8 8 14 9 14 9 8 15 8 15 7"/>
    </g>
  </svg>
))

export const IconPlusCircle = i('PlusCircle', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8.5,0A7.5,7.5,0,1,0,16,7.5,7.5,7.5,0,0,0,8.5,0Zm0,14A6.5,6.5,0,1,1,15,7.5,6.507,6.507,0,0,1,8.5,14ZM9,7h4V8H9v4H8V8H4V7H8V3H9Z"/>
    </g>
  </svg>
))

export const IconPlusCircles = i('PlusCircles', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M5,7V5H3V4H5V2H6V4H8V5H6V7ZM2,4.5a3.5,3.5,0,1,1,6.92.733,5.465,5.465,0,0,1,1.027-.205A4.428,4.428,0,0,0,10,4.5,4.5,4.5,0,1,0,5.22,8.972a5.455,5.455,0,0,1,.391-.983C5.573,7.99,5.538,8,5.5,8A3.5,3.5,0,0,1,2,4.5Zm13,6A4.5,4.5,0,1,1,10.5,6,4.5,4.5,0,0,1,15,10.5Zm-1,0A3.5,3.5,0,1,0,10.5,14,3.5,3.5,0,0,0,14,10.5ZM11,10V8H10v2H8v1h2v2h1V11h2V10Z"/>
    </g>
  </svg>
))

export const IconQ = i('Q', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M14,9.25V5.75A4.793,4.793,0,0,0,9,1,4.793,4.793,0,0,0,4,5.75v3.5A4.793,4.793,0,0,0,9,14a5.4,5.4,0,0,0,2.025-.393L12,15h2l-1.577-2.253A4.579,4.579,0,0,0,14,9.25ZM10.5,10h-2l1.444,2.063A3.51,3.51,0,0,1,9,12.2,2.788,2.788,0,0,1,6,9.45V5.55A2.788,2.788,0,0,1,9,2.8a2.788,2.788,0,0,1,3,2.75v3.9a2.627,2.627,0,0,1-.656,1.756Z"/>
      <rect x="1" y="1" width="1" height="14"/>
    </g>
  </svg>
))

export const IconRemoveLink = i('RemoveLink', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M12,3H11V1h1ZM5,13H4v2H5ZM15,3H13V4h2ZM3,12H1v1H3ZM13,6.05v1A2.5,2.5,0,0,1,12.5,12h-4A2.5,2.5,0,0,1,8,7.051v-1A3.492,3.492,0,0,0,8.5,13h4A3.492,3.492,0,0,0,13,6.05ZM7.5,3h-4A3.492,3.492,0,0,0,3,9.95v-1A2.5,2.5,0,0,1,3.5,4h4A2.5,2.5,0,0,1,8,8.949v1A3.492,3.492,0,0,0,7.5,3Z"/>
    </g>
  </svg>
))

export const IconRotate = i('Rotate', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8,1A6.971,6.971,0,0,0,2,4.441V2H1V6H5V5H2.826a5.99,5.99,0,1,1,1.4,7.659l-.5.874A7,7,0,1,0,8,1Z"/>
    </g>
  </svg>
))

export const IconS = i('S', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M12.756,11.048C12.756,13.778,10.366,15,8,15c-2.8,0-4.754-1.646-4.754-4h2c0,1.477,1.423,2,2.754,2,.461,0,2.758-.094,2.758-1.952,0-1.182-.554-1.452-2.135-1.926L6.883,8.644A3.817,3.817,0,0,1,3.615,4.926C3.615,2.614,5.461,1,8.1,1c2.532,0,4.441,1.6,4.441,3.714h-2C10.546,3.721,9.52,3,8.1,3c-1.512,0-2.489.756-2.489,1.926,0,.8.3,1.381,1.791,1.787l1.788.493C10.612,7.631,12.756,8.272,12.756,11.048ZM3.074,7H0V8H3.765A4.076,4.076,0,0,1,3.074,7ZM11.4,7a4.844,4.844,0,0,1,1.281,1H16V7Z"/>
    </g>
  </svg>
))

export const IconSearch = i('Search', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M15.824,14.977L11.5,10.652C12.436,9.526,13,8.079,13,6.5C13,2.91,10.09,0,6.5,0S0,2.91,0,6.5S2.91,13,6.5,13c1.579,0,3.026-0.564,4.152-1.5l4.324,4.324C15.094,15.941,15.247,16,15.4,16s0.307-0.059,0.424-0.176C16.059,15.591,16.059,15.21,15.824,14.977z M6.5,11.8c-2.922,0-5.3-2.378-5.3-5.3s2.378-5.3,5.3-5.3s5.3,2.378,5.3,5.3S9.422,11.8,6.5,11.8z"/>
    </g>
  </svg>
))

export const IconSelection = i('Selection', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M0,1H4V2H1V4H0ZM1,6H0v4H1Zm0,6H0v3H4V14H1Zm14,2H12v1h4V12H15Zm0-4h1V6H15ZM12,1V2h3V4h1V1ZM6,2h4V1H6ZM6,15h4V14H6Z"/>
    </g>
  </svg>
))

export const IconSharpen = i('Sharpen', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M14.5,15H1.5a.5.5,0,0,1-.447-.724l6.5-13a.521.521,0,0,1,.894,0l6.5,13A.5.5,0,0,1,14.5,15ZM2.309,14H13.691L8,2.618Z"/>
    </g>
  </svg>
))

export const IconSink = i('Sink', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M7,1H8V16H7Zm7,1H9V3h5ZM9,12h7V11H9ZM9,5V6h7V5Zm5,3H9V9h5ZM9,15h5V14H9ZM3,6.707,4.293,8H0V9H4.293L3,10.293,3.707,11l2.5-2.5L3.707,6Z"/>
    </g>
  </svg>
))

export const IconSliders = i('Sliders', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M12.95,4a2.5,2.5,0,0,0-4.9,0H0V5H8.05a2.5,2.5,0,0,0,4.9,0H16V4ZM10.5,6A1.5,1.5,0,1,1,12,4.5,1.5,1.5,0,0,1,10.5,6Zm-5,3a2.5,2.5,0,0,0-2.45,2H0v1H3.05a2.5,2.5,0,0,0,4.9,0H16V11H7.95A2.5,2.5,0,0,0,5.5,9Zm0,4A1.5,1.5,0,1,1,7,11.5,1.5,1.5,0,0,1,5.5,13Z"/>
    </g>
  </svg>
))

export const IconSpin = i('Spin', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="none" stroke="currentColor">
      <path strokeWidth="1.5" d="M8,15c-3.866,0-7-3.134-7-7s3.134-7,7-7s7,3.134,7,7"/>
    </g>
  </svg>
))

export const IconSplit = i('Split', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="none" stroke="currentColor">
      <path d="M6,5v6H1V5H6M7,4H0v8H7V4Zm8,1v6H10V5h5m1-1H9v8h7V4Z"/>
    </g>
  </svg>
))

export const IconStatus = i('Status', (
  <svg width="16" height="16" viewBox="0 0 16 16" overflow="visible">
    <circle className="track" fill="none" stroke="currentColor" strokeWidth="1.5" cx="8.5" cy="7.5" r="8.75"/>
    <circle className="progress" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" pathLength="100" strokeDasharray="var(--progress, 75) 100" cx="8.5" cy="7.5" r="8.75"/>
  </svg>
))

export const IconSub = i('Sub', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M11,2V4H7V14H5V4H1V2Zm1.427,12.147v-.052L13.879,12.5A2.764,2.764,0,0,0,14.9,10.634,1.717,1.717,0,0,0,12.974,9a1.783,1.783,0,0,0-1.94,1.78v.047h.935v-.052a.925.925,0,0,1,.983-.935.888.888,0,0,1,.965.884,1.93,1.93,0,0,1-.664,1.241l-2.185,2.392V15H15v-.853Z"/>
    </g>
  </svg>
))

export const IconSun = i('Sun', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M12.776,6.609,15.6,5.467,15.23,4.54,12.413,5.678A4.958,4.958,0,0,0,10.4,3.628l1.187-2.8L10.666.441,9.483,3.227A4.992,4.992,0,0,0,8,3a4.992,4.992,0,0,0-1.39.223L5.467.4,4.54.77,5.682,3.6A4.944,4.944,0,0,0,3.637,5.6L.831,4.414l-.391.921L3.246,6.525a4.945,4.945,0,0,0-.023,2.865L.4,10.533l.375.927,2.817-1.138A4.958,4.958,0,0,0,5.6,12.372l-1.187,2.8.921.391,1.183-2.787A4.992,4.992,0,0,0,8,13a4.992,4.992,0,0,0,1.39-.223L10.533,15.6l.927-.375L10.318,12.4A4.944,4.944,0,0,0,12.363,10.4l2.806,1.191.391-.92L12.754,9.475A4.945,4.945,0,0,0,12.776,6.609ZM9.5,11.709h0A4,4,0,0,1,4.291,9.5h0A4,4,0,1,1,9.5,11.709Z"/>
    </g>
  </svg>
))

export const IconSup = i('Sup', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M1,2H11V4H7V14H5V4H1ZM13.427,5.147V5.095L14.879,3.5A2.764,2.764,0,0,0,15.9,1.634,1.717,1.717,0,0,0,13.974,0a1.783,1.783,0,0,0-1.94,1.78v.047h.935V1.776a.925.925,0,0,1,.983-.935.888.888,0,0,1,.965.884,1.93,1.93,0,0,1-.664,1.241L12.069,5.358V6H16V5.147Z"/>
    </g>
  </svg>
))

export const IconTag = i('Tag', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <circle className="border" fill="currentColor" cx="8" cy="8" r="6"/>
    <circle className="color" fill="currentColor" cx="8" cy="8" r="5"/>
  </svg>
))

export const IconTick = i('Tick', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M7,14a1,1,0,0,1-.8-.4l-3-4A1,1,0,1,1,4.8,8.4l2.152,2.87,5.216-7.825a1,1,0,0,1,1.664,1.11l-6,9a1,1,0,0,1-.8.445Z"/>
    </g>
  </svg>
))

export const IconTranscription = i('Transcription', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M9,11h2v1H6V11H8V5H6V7H5V4h7V7H11V5H9Zm5-9a1,1,0,0,1,1,1V13a1,1,0,0,1-1,1H3a1,1,0,0,1-1-1V3A1,1,0,0,1,3,2H14m0-1H3A2,2,0,0,0,1,3V13a2,2,0,0,0,2,2H14a2,2,0,0,0,2-2V3a2,2,0,0,0-2-2Z"/>
    </g>
  </svg>
))

export const IconTranscriptionFailed = i('TranscriptionFailed', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M14,2a1,1,0,0,1,1,1V13a1,1,0,0,1-1,1H3a1,1,0,0,1-1-1V3A1,1,0,0,1,3,2H14m0-1H3A2,2,0,0,0,1,3V13a2,2,0,0,0,2,2H14a2,2,0,0,0,2-2V3a2,2,0,0,0-2-2ZM9.348,8l2.576-2.576a.6.6,0,0,0-.848-.848L8.5,7.152,5.924,4.576a.6.6,0,0,0-.848.848L7.652,8,5.076,10.576a.6.6,0,1,0,.848.848L8.5,8.848l2.576,2.576a.6.6,0,0,0,.848-.848Z"/>
    </g>
  </svg>
))

export const IconCloudStatus = i('CloudStatus', (
  <svg width="16" height="16" viewBox="0 0 16 16" overflow="visible">
    <g className="line" fill="currentColor">
      <path d="M12,7c-.018,0-.034.005-.051.005.034-.163.051-.332.051-.505,0-1.38-1.12-2.5-2.5-2.5-.926,0-1.726.51-2.158,1.259-.24-.163-.53-.259-.842-.259-.828,0-1.5.672-1.5,1.5,0,.18.037.35.095.51-.032-.002-.062-.01-.095-.01-1.104,0-2,.896-2,2s.896,2,2,2h7c1.104,0,2-.896,2-2s-.896-2-2-2Z"/>
    </g>
    <circle className="track" fill="none" stroke="currentColor" strokeWidth="1.5" cx="8.5" cy="7.5" r="8.75"/>
    <circle className="progress" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" pathLength="100" strokeDasharray="var(--progress, 75) 100" cx="8.5" cy="7.5" r="8.75"/>
  </svg>
))

export const IconTranscriptionLarge = i('TranscriptionLarge', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M9,11h2v1H6V11H8V4H5V6H4V3h9V6H12V4H9ZM14,1a1,1,0,0,1,1,1V13a1,1,0,0,1-1,1H3a1,1,0,0,1-1-1V2A1,1,0,0,1,3,1H14m0-1H3A2,2,0,0,0,1,2V13a2,2,0,0,0,2,2H14a2,2,0,0,0,2-2V2a2,2,0,0,0-2-2Z"/>
    </g>
  </svg>
))

export const IconTranscriptionSplitView = i('TranscriptionSplitView', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M6,8v2H7V9H8v3H7v1h3V12H9V9h1v1h1V8Zm8-8H3A2,2,0,0,0,1,2V13a2,2,0,0,0,2,2H14a2,2,0,0,0,2-2V2A2,2,0,0,0,14,0Zm1,13a1,1,0,0,1-1,1H3a1,1,0,0,1-1-1V7H15Zm0-7H2V2A1,1,0,0,1,3,1H14a1,1,0,0,1,1,1Z"/>
    </g>
  </svg>
))

export const IconTranscriptionVersions = i('TranscriptionVersions', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M16,3H7v-1h9v1ZM14,5h-7v1h7v-1ZM16,10H7v1h9v-1ZM14,13h-7v1h7v-1ZM0,1v2h1v-1h1v4h-1v1h3v-1h-1V2h1v1h1V1H0ZM0,9v2h1v-1h1v4h-1v1h3v-1h-1v-4h1v1h1v-2H0Z"/>
    </g>
  </svg>
))

export const IconTrash = i('Trash', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M13,14.542C13,14.79,12.729,15,12.409,15H4.591C4.271,15,4,14.79,4,14.542V4H3v10.542C3,15.346,3.714,16,4.591,16h7.818C13.286,16,14,15.346,14,14.542V4h-1V14.542z"/>
      <path d="M12,2V1c0-0.552-0.448-1-1-1H6C5.448,0,5,0.448,5,1v1H2v1h3h7h3V2H12z M6,2V1h5v1H6z"/>
      <rect x="6" y="5" width="1" height="8"/>
      <rect x="10" y="5" width="1" height="8"/>
    </g>
  </svg>
))

export const IconTriangle = i('Triangle', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g fill="currentColor">
      <polygon points="8.5 3.938 5 10 12 10 8.5 3.938"/>
    </g>
  </svg>
))

export const IconU = i('U', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <rect x="2" y="15" width="12" height="1"/>
      <path d="M8,14c-2.944,0-5-1.851-5-4.5V1H5V9.7c0,1.846,1.616,2.5,3,2.5s3-.654,3-2.5V1h2V9.5C13,12.149,10.944,14,8,14Z"/>
    </g>
  </svg>
))

export const IconUnlistedItems = i('UnlistedItems', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M10,1H2V0h8ZM3,9H1V3H11V5h1V2H0v8H3ZM15,9H5v6H15V9m1-1v8H4V8ZM14,6H6V7h8Z"/>
    </g>
  </svg>
))

export const IconUser = i('User', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8,0C10.209,0 12,1.791 12,4C12,6.209 10.209,8 8,8C5.791,8 4,6.209 4,4C4,1.791 5.791,0 8,0ZM8,1.2C6.456,1.2 5.2,2.456 5.2,4C5.2,5.544 6.456,6.8 8,6.8C9.544,6.8 10.8,5.544 10.8,4C10.8,2.456 9.544,1.2 8,1.2ZM15.1,15L13.9,15C13.9,13.26 13.661,12.019 12.791,11.23C11.892,10.414 10.385,10.1 8,10.1C5.615,10.1 4.108,10.414 3.209,11.23C2.339,12.019 2.1,13.26 2.1,15L0.9,15C0.9,12.833 1.319,11.325 2.402,10.341C3.458,9.383 5.2,8.9 8,8.9C10.8,8.9 12.542,9.383 13.598,10.341C14.681,11.325 15.1,12.833 15.1,15Z"/>
    </g>
  </svg>
))

export const IconWifiWarning = i('WifiWarning', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M5.75,5.273c-1.589,0.393 -3.093,1.209 -4.334,2.448l-1.416,-1.414c1.633,-1.631 3.642,-2.659 5.75,-3.083l-0,2.049Zm4.5,-2.049c2.108,0.425 4.117,1.452 5.75,3.083l-1.416,1.414c-1.241,-1.239 -2.745,-2.055 -4.334,-2.448l-0,-2.049Zm0,4.399c0.964,0.336 1.868,0.888 2.638,1.657l0.068,0.068l-1.416,1.414l-0.067,-0.069c-0.369,-0.369 -0.782,-0.668 -1.222,-0.897l0,-2.174Zm-4.5,2.106c-0.491,0.237 -0.951,0.559 -1.358,0.966l-1.416,-1.414c0.806,-0.805 1.759,-1.372 2.774,-1.703l0,2.152Zm3.25,-6.729l0,6.5c0,0.552 -0.448,1 -1,1c-0.552,-0 -1,-0.448 -1,-1l0,-6.5c-0,-0.552 0.448,-1 1,-1c0.552,-0 1,0.448 1,1Zm-1,8.625c0.759,0 1.375,0.616 1.375,1.375c0,0.759 -0.616,1.375 -1.375,1.375c-0.759,0 -1.375,-0.616 -1.375,-1.375c0,-0.759 0.616,-1.375 1.375,-1.375Z"/>
    </g>
  </svg>
))

export const IconXSmall = i('XSmall', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <polygon points="11.536 10.828 8.707 8 11.536 5.172 10.828 4.464 8 7.293 5.172 4.464 4.464 5.172 7.293 8 4.464 10.828 5.172 11.536 8 8.707 10.828 11.536 11.536 10.828"/>
    </g>
  </svg>
))

export const IconXMedium = i('XMedium', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <polygon points="13.424 3.424 12.576 2.576 8 7.152 3.424 2.576 2.576 3.424 7.152 8 2.576 12.576 3.424 13.424 8 8.848 12.576 13.424 13.424 12.576 8.848 8 13.424 3.424"/>
    </g>
  </svg>
))

export const IconXLarge = i('XLarge', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <polygon points="14.924 1.924 14.076 1.076 8 7.152 1.924 1.076 1.076 1.924 7.152 8 1.076 14.076 1.924 14.924 8 8.848 14.076 14.924 14.924 14.076 8.848 8 14.924 1.924"/>
    </g>
  </svg>
))

export const IconDotsVertical = i('DotsVertical', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="fill" fill="currentColor">
      <circle cx="8" cy="3" r="1.25"/>
      <circle cx="8" cy="8" r="1.25"/>
      <circle cx="8" cy="13" r="1.25"/>
    </g>
  </svg>
))


/* 20 x 20 */

export const IconArrow = i('Arrow', (
  <svg width="16" height="16" viewBox="2 2 16 16" overflow="visible">
    <g className="line" fill="currentColor">
      <path d="M6,4.273,14.429,12h-4.9l-.3.36L6,16.238V4.273M5,2V19l5-6h7L5,2Z"/>
    </g>
  </svg>
))

export const IconArrowFilled = i('ArrowFilled', (
  <svg width="16" height="16" viewBox="2 2 16 16" overflow="visible">
    <g className="line" fill="currentColor">
      <path d="M5,2V19l5-6h7L5,2Z"/>
    </g>
  </svg>
))


/* 24 x 24 */

export const IconItem = i('Item', (
  <svg viewBox="0 0 24 24">
    <g className="line" fill="currentColor">
      <path d="M16.5,10c1.381,0,2.5-1.119,2.5-2.5C19,6.119,17.881,5,16.5,5S14,6.119,14,7.5C14,8.881,15.119,10,16.5,10z M16.5,6C17.327,6,18,6.673,18,7.5S17.327,9,16.5,9S15,8.327,15,7.5S15.673,6,16.5,6z"/>
      <path d="M14.667,11.667l-1.952,1.952L9.333,7.762L4,17h5.333h5.333H20L14.667,11.667z M9.333,16H5.732l3.601-6.238l2.515,4.356l0.652,1.129l0.922-0.922l1.245-1.245L17.586,16h-2.919H9.333z"/>
    </g>
  </svg>
))


/* 32 x 32 */

export const IconWarning = i('Warning', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <g className="line" fill="currentColor">
      <path d="M8,2.136c.018.028.038.06.059.1l6.118,11.471a.711.711,0,0,1,.09.254A.711.711,0,0,1,14,14H2a.711.711,0,0,1-.267-.04.711.711,0,0,1,.09-.254L7.941,2.235c.021-.039.04-.071.059-.1m0-1.1a1.148,1.148,0,0,0-.941.728L.941,13.235A1.1,1.1,0,0,0,2,15H14a1.1,1.1,0,0,0,1.059-1.765L8.941,1.765A1.148,1.148,0,0,0,8,1.037ZM9,9.5V6a.5.5,0,0,0-.5-.5h-1A.5.5,0,0,0,7,6V9.5a.5.5,0,0,0,.5.5h1A.5.5,0,0,0,9,9.5Zm0,3v-1a.5.5,0,0,0-.5-.5h-1a.5.5,0,0,0-.5.5v1a.5.5,0,0,0,.5.5h1A.5.5,0,0,0,9,12.5Z"/>
    </g>
  </svg>
))

export const IconWarningOverlay = i('WarningOverlay', (
  <svg width="16" height="16" viewBox="0 0 16 16">
    <path d="M8,1.037a1.148,1.148,0,0,0-.941.728L.941,13.235A1.1,1.1,0,0,0,2,15H14a1.1,1.1,0,0,0,1.059-1.765L8.941,1.765A1.148,1.148,0,0,0,8,1.037Z" opacity="0.5"/>
    <path d="M14.176,13.706,8.059,2.235c-.021-.039-.04-.071-.059-.1-.018.028-.038.06-.059.1L1.824,13.706a.711.711,0,0,0-.09.254A.711.711,0,0,0,2,14H14a.711.711,0,0,0,.267-.04A.71.71,0,0,0,14.176,13.706ZM9,12.5a.5.5,0,0,1-.5.5h-1a.5.5,0,0,1-.5-.5v-1a.5.5,0,0,1,.5-.5h1a.5.5,0,0,1,.5.5Zm0-3a.5.5,0,0,1-.5.5h-1A.5.5,0,0,1,7,9.5V6a.5.5,0,0,1,.5-.5h1A.5.5,0,0,1,9,6Z" fill="#fff"/>
  </svg>
))


/* 80 x 80 */

export const IconWarningExtraLarge = i('WarningExtraLarge', (
  <svg width="80" height="80">
    <path className="line" fill="currentColor" d="M40,10.625,71.667,70H8.333L39.976,10.628a.074.074,0,0,1,.024,0h0m0-5a4.947,4.947,0,0,0-4.412,2.647L3.922,67.647A5,5,0,0,0,8.333,75H71.667a5,5,0,0,0,4.411-7.353L44.412,8.272A4.947,4.947,0,0,0,40,5.625ZM40,56.5a3.75,3.75,0,1,0,3.75,3.75A3.75,3.75,0,0,0,40,56.5Zm3.75-25.25a3.75,3.75,0,0,0-7.5,0c0,.095.021.183.028.276l-.028,0L37.5,49.192l.022,0a2.487,2.487,0,0,0,4.962,0h.012L43.74,31.528h-.018C43.729,31.434,43.75,31.345,43.75,31.25Z"/>
  </svg>
))

export const IconTranscriptionExtraLarge = i('TranscriptionExtraLarge', (
  <svg width="80" height="80" viewBox="0 0 80 80">
    <defs>
      <clipPath id="clip">
        <path className="clip" d="M80 0 L0 0 L0 80 L80 80 L80 0 L65 10 L65 70 L15 70 L15 10 L65 10 Z"/>
      </clipPath>
    </defs>
    <path className="line" fill="currentColor" clipPath="url(#clip)" d="M65,10c2.757,0,5,2.243,5,5v50c0,2.757-2.243,5-5,5H15c-2.757,0-5-2.243-5-5V15c0-2.757,2.243-5,5-5h50M65,5H15c-5.523,0-10,4.477-10,10v50c0,5.523,4.477,10,10,10h50c5.523,0,10-4.477,10-10V15c0-5.523-4.477-10-10-10h0ZM22,20v10h3.5l.8-4.8,1.2-1.2h9.5v31l-1.2,1.2-4.8.8v3h18v-3l-4.8-.8-1.2-1.2v-31h9.5l1.2,1.2.8,4.8h3.5v-10H22Z"/>
  </svg>
))

export const IconTranscriptionFailedExtraLarge = i('TranscriptionFailedExtraLarge', (
  <svg width="80" height="80">
    <path className="line" fill="currentColor" d="M65,5C70.525,5 75,9.475 75,15L75,65C75,70.525 70.525,75 65,75L15,75C9.475,75 5,70.525 5,65L5,15C5,9.475 9.475,5 15,5L65,5ZM65,10L15,10C12.245,10 10,12.245 10,15L10,65C10,67.755 12.245,70 15,70L65,70C67.755,70 70,67.755 70,65L70,15C70,12.245 67.755,10 65,10ZM60,55L60,60L20,60L20,55L60,55ZM21.464,30L15.732,24.268L19.268,20.732L25,26.464L30.732,20.732L34.268,24.268L28.536,30L34.268,35.732L30.732,39.268L25,33.536L19.268,39.268L15.732,35.732L21.464,30ZM51.464,30L45.732,24.268L49.268,20.732L55,26.464L60.732,20.732L64.268,24.268L58.536,30L64.268,35.732L60.732,39.268L55,33.536L49.268,39.268L45.732,35.732L51.464,30Z"/>
  </svg>
))

export const IconTranscriptionEmptyExtraLarge = i('TranscriptionEmptyExtraLarge', (
  <svg width="80" height="80">
    <path className="line" fill="currentColor" d="M65,5C70.525,5 75,9.475 75,15L75,65C75,70.525 70.525,75 65,75L15,75C9.475,75 5,70.525 5,65L5,15C5,9.475 9.475,5 15,5L65,5ZM65,10L15,10C12.245,10 10,12.245 10,15L10,65C10,67.755 12.245,70 15,70L65,70C67.755,70 70,67.755 70,65L70,15C70,12.245 67.755,10 65,10ZM55,20C60.519,20 65,24.481 65,30C65,35.519 60.519,40 55,40C49.481,40 45,35.519 45,30C45,24.481 49.481,20 55,20ZM55,25C52.24,25 50,27.24 50,30C50,32.76 52.24,35 55,35C57.76,35 60,32.76 60,30C60,27.24 57.76,25 55,25ZM25,20C30.519,20 35,24.481 35,30C35,35.519 30.519,40 25,40C19.481,40 15,35.519 15,30C15,24.481 19.481,20 25,20ZM25,25C22.24,25 20,27.24 20,30C20,32.76 22.24,35 25,35C27.76,35 30,32.76 30,30C30,27.24 27.76,25 25,25ZM60,55L60,60L20,60L20,55L60,55Z"/>
  </svg>
))


/* 144 x 144 */

export const IconTropyLarge = i('TropyLarge', (
  <svg width="144" height="144">
    <polygon fill="transparent" points="121.524 49 143.464 11 0.536 11 22.475 49 27.094 49 7.464 15 136.536 15 119.216 45 53 45 53 134.464 91 112.524 91 74.906 87 77.215 87 110.216 57 127.536 57 49 121.524 49"/>
  </svg>
))
