import { createSelector as memo } from '@reduxjs/toolkit'
import { getVisiblePhotos } from './photos.js'
import { pluck } from '../common/util.js'

const NOTHING = []
const getSelections = ({ selections }) => selections

export const getActiveSelection = memo(
  getSelections,
  ({ nav }) => nav.selection,
  (selections, id) => (id != null) ? selections[id] : null
)

export const getActiveSelectionData = memo(
  ({ metadata }) => metadata,
  ({ nav }) => nav.selection,
  (metadata, id) => (id != null) ? metadata[id] : null
)


export const getPhotoSelections = memo(
  ({ nav, photos }) => photos[nav.photo]?.selections,
  getSelections,
  (photoSelections, selections) =>
    (photoSelections != null) ?
      pluck(selections, photoSelections) : NOTHING
)

export const getVisibleSelections = memo(
  getSelections,
  getVisiblePhotos,

  (selections, photos) =>
    photos
      .flatMap(photo => photo.selections ?? [])
      .map(id => selections[id])
      .filter(selection => selection != null)
)

export const getStaleSelections = memo(
  getSelections,
  (selections) =>
    Object.values(selections).filter(selection =>
      selection.stale && !selection.consolidating)
)
