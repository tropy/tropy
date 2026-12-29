import React from 'react'
import { join } from 'node:path'
import ARGS from '../../args.js'
import { Item } from './item.js'
import { WindowContext } from '../window.js'
import { debug, trace } from '../../common/log.js'


export class PrintContainer extends React.Component {
  state = {
    items: []
  }

  componentDidMount () {
    this.context.on('print', this.onPrint)
  }

  componentWillUnmount () {
    this.context.removeListener('print', this.onPrint)
  }

  onPrint = (opts) => {
    this.setState({
      canOverflow: opts.overflow,
      hasPhotos: opts.photos,
      hasMetadata: opts.metadata,
      hasNotes: opts.notes,
      hasTranscriptions: opts.transcriptions,
      hasOnlyNotes: opts.onlyNotes,
      items: opts.items,
      cache: join(ARGS.cache, opts.project)
    }, this.handleItemsReceived)
  }

  handleItemsReceived = async () => {
    // The print view may use prepared or cached images. Wait for each
    // rendered image even if another one fails to decode.
    trace({ images: document.images.length }, 'decoding images for printing ...')
    await Promise.allSettled(
      Array.from(document.images, img => img.decode()))

    debug('ready to print')
    requestIdleCallback(() => {
      this.context.send('print:ready')
    })
  }

  render () {
    return (
      this.state.items.map(item => (
        <Item
          key={item.id}
          item={item}
          cache={this.state.cache}
          canOverflow={this.state.canOverflow}
          hasPhotos={this.state.hasPhotos}
          hasMetadata={this.state.hasMetadata}
          hasNotes={this.state.hasNotes}
          hasTranscriptions={this.state.hasTranscriptions}
          hasOnlyNotes={this.state.hasOnlyNotes}/>
      ))
    )
  }

  static contextType = WindowContext
}
