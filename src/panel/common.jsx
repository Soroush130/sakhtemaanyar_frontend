import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { date, dateTime, fa, faText, noon } from '../lib/format'
import { Badge, Modal, useToast } from '../components/ui'

/** A value of a list cell or a read-only line, printed by its type. */
export function Cell({ cell }) {
  const { type, value, code } = cell
  if (value === null || value === undefined || value === '') return '—'
  if (type === 'bool') return <Badge code={value ? 'approved' : 'low'}>{value ? 'بله' : 'خیر'}</Badge>
  if (type === 'datetime') return dateTime(value)
  if (type === 'date') return date(noon(value))
  if (type === 'money') return `${fa(value)} تومان`
  if (type === 'choice') return code === true || code === false ? value : <Badge code={code}>{value}</Badge>
  return typeof value === 'number' ? faText(value) : String(value)
}

/** Shows what goes with the chosen records before they are deleted. */
export function DeleteDialog({ resource, ids, onClose, onDone }) {
  const toast = useToast()
  const [plan, setPlan] = useState(null)
  const [busy, setBusy] = useState(false)
  const list = ids.join()

  useEffect(() => {
    api(`/panel/r/${resource}/delete-preview/`, { method: 'POST', body: { ids: list.split(',').map(Number) } })
      .then(setPlan)
      .catch((e) => setPlan({ blocked: e.message, items: [] }))
  }, [resource, list])

  const remove = async () => {
    setBusy(true)
    try {
      const result = await api(`/panel/r/${resource}/actions/delete/`, { method: 'POST', body: { ids } })
      toast(result.message)
      onDone()
    } catch (e) {
      toast(e.message, true)
      setBusy(false)
    }
  }

  return (
    <Modal title="حذف" onClose={onClose}>
      {!plan && <p className="muted">در حال بررسی…</p>}
      {plan?.blocked && <div className="alert alert-warning mb-0">{plan.blocked}</div>}
      {plan && !plan.blocked && (
        <>
          <p>این موارد برای همیشه حذف می‌شوند و برنمی‌گردند:</p>
          <ul>{plan.items.map((i) => <li key={i.title}>{i.title}: {fa(i.count)}</li>)}</ul>
          <div className="actions">
            <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>{busy ? 'کمی صبر کنید…' : 'بله، حذف کن'}</button>
            <button type="button" className="btn btn-outline-primary" onClick={onClose}>انصراف</button>
          </div>
        </>
      )}
    </Modal>
  )
}
