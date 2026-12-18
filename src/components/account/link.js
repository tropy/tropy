import { useState, useTransition } from 'react'
import { FormattedMessage } from 'react-intl'
import { useArgs } from '../../hooks/use-args.js'
import { useIpc } from '../../hooks/use-ipc.js'
import { Button } from '../button.js'
import { Link } from '../link.js'
import { Form, FormElement } from '../form.js'

function formatCode (value) {
  let hex = value
    .replace(/[^0-9a-f]/ig, '')
    .toUpperCase()
    .slice(0, 10)

  return (hex.length > 5)
    ? `${hex.slice(0, 5)}-${hex.slice(5)}`
    : hex
}

export function AccountLink ({ ref }) {
  let account = useArgs('account')
  let ipc = useIpc()

  let [isPending, startTransition] = useTransition()
  let [error, setError] = useState(null)
  let [code, setCode] = useState('')

  let isComplete = code.length === 11

  let link = () => {
    setCode('')
    startTransition(async () => {
      let { error } = await ipc.invoke('account', 'link')
      setError(error ? 'error.account.link.unknown' : null)
    })
  }

  let handleSubmit = (event) => {
    event.preventDefault()
    if (!isComplete) return

    startTransition(async () => {
      await ipc.invoke('account', 'link.redeem', code)
    })
  }

  let cancel = () => {
    setCode('')
    setError(null)
    ipc.invoke('account', 'link.cancel')
  }

  let message = account.request?.error ?? error

  return (
    <div className="link" ref={ref}>
      <figure className="tropy-icon"/>
      {account.request ? (
        <>
          <h1><FormattedMessage id="prefs.account.pending.title"/></h1>
          <p className="lead">
            <FormattedMessage id="prefs.account.pending.description"/>
          </p>
          <Form onSubmit={handleSubmit}>
            <FormElement id="prefs.account.code" isCompact>
              <input
                id="prefs.account.code"
                className="form-control form-control-lg"
                name="code"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="XXXXX-XXXXX"
                pattern="[0-9A-F]{5}-[0-9A-F]{5}"
                value={code}
                onChange={(event) => setCode(formatCode(event.target.value))}
                disabled={isPending}
                required
                tabIndex={0}/>
            </FormElement>
            <Button
              isPrimary
              isBlock
              size="xl"
              tabIndex={0}
              isDisabled={isPending || !isComplete}
              text="prefs.account.connect"
              type="submit"/>
          </Form>
          {message && (
            <p className="form-description error">
              <FormattedMessage id={message}/>
            </p>
          )}
          <p className="switch">
            <Button
              isLink
              isDisabled={isPending}
              text="prefs.account.cancel"
              onClick={cancel}/>
            <Button
              isLink
              isDisabled={isPending}
              text="prefs.account.retry-browser"
              onClick={link}/>
          </p>
        </>
      ) : (
        <>
          <h1><FormattedMessage id="prefs.account.title"/></h1>
          <p class="lead"><FormattedMessage id="prefs.account.description"/></p>
          <Button
            isPrimary
            isBlock
            size="xl"
            tabIndex={0}
            isDisabled={isPending}
            text="prefs.account.link"
            onClick={link}/>
          <p className="switch">
            <FormattedMessage id="prefs.account.register.1"/>
            {' '}
            <Link url={`${account.url}/signup`}>
              <FormattedMessage id="prefs.account.register.2"/>
            </Link>
          </p>
        </>
      )}
    </div>
  )
}
