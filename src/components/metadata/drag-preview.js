import cx from 'classnames'

export const FieldDragPreview = ({ item }) => (
  <div className={cx('metadata-field', 'drag-preview', {
    mixed: item.isMixed
  })}>
    <div className="drag-preview-container">
      {item.value}
    </div>
    {item.id.length > 1 &&
      <div className="badge">{item.id.length}</div>}
  </div>
)
