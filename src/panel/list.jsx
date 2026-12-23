/* The list of any resource: search, filters, sorting, pages and actions on the ticked rows. */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { api } from '../lib/api'
import { fa } from '../lib/format'
import { useApi, useTitle } from '../lib/hooks'
import { Empty, Load, Pager, useToast } from '../components/ui'
import { Cell, DeleteDialog } from './common'
import { PageHead } from './head'
import { Picker } from './fields'

export default function ListPage({ meta }) {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const query = params.toString()
  const state = useApi(`/panel/r/${meta.key}/?${query}`)
  const [search, setSearch] = useState(params.get('q') || '')
  const [picked, setPicked] = useState([])
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  useTitle(meta.title)
  useEffect(() => { setPicked([]) }, [query])
  useEffect(() => { setSearch(params.get('q') || '') }, [params])

  const set = (name, value) => {
    const next = new URLSearchParams(params)
    if (value === '' || value === null) next.delete(name)
    else next.set(name, value)
    if (name !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }

  // a new record starts with whatever the list is filtered by
  const preset = new URLSearchParams(meta.filters.filter((f) => f.type === 'fk' && params.get(f.name)).map((f) => [f.name, params.get(f.name)]))

  const run = async (name) => {
    setBusy(true)
    try {
      const result = await api(`/panel/r/${meta.key}/actions/${name}/`, { method: 'POST', body: { ids: picked } })
      toast(result.message)
      setPicked([])
      state.reload()
    } catch (e) {
      toast(e.message, true)
    } finally {
      setBusy(false)
    }
  }

  const bulk = meta.actions.length > 0 || meta.can_delete
  const order = params.get('o') || ''

  return (
    <>
      <PageHead section={meta.section} title={meta.title}>
        {meta.can_add && <Link className="btn btn-primary" to={`/panel/r/${meta.key}/new?${preset}`}><Plus size={18} /> افزودن</Link>}
      </PageHead>

      {(meta.searchable || meta.filters.length > 0) && <div className="card p-3 mb-3 filters">
        {meta.searchable && (
          <form className="d-flex gap-2" onSubmit={(e) => { e.preventDefault(); set('q', search.trim()) }}>
            <input className="form-control" type="search" placeholder="جستجو" aria-label="جستجو" value={search} onChange={(e) => setSearch(e.target.value)} />
            <button type="submit" className="btn btn-outline-primary">بگرد</button>
          </form>
        )}
        {meta.filters.map((f) => (
          <div key={f.name}>
            <span className="small muted d-block">{f.label}</span>
            {f.type === 'fk'
              ? <Picker resource={f.resource} value={Number(params.get(f.name)) || null} onChange={(id) => set(f.name, id)} placeholder="همه" />
              : (
                <select className="form-select" aria-label={f.label} value={params.get(f.name) || ''} onChange={(e) => set(f.name, e.target.value)}>
                  <option value="">همه</option>
                  {f.choices.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
                </select>
              )}
          </div>
        ))}
      </div>}

      <Load state={state}>
        {(data) => (
          <>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="small muted">{fa(data.count)} مورد</span>
              {picked.length > 0 && (
                <>
                  <span className="small fw-bold">· {fa(picked.length)} انتخاب شده</span>
                  {meta.actions.map((a) => (
                    <button key={a.name} type="button" className="btn btn-sm btn-outline-primary" disabled={busy} onClick={() => run(a.name)}>{a.label}</button>
                  ))}
                  {meta.can_delete && <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setDeleting(true)}>حذف</button>}
                </>
              )}
            </div>
            {data.items.length === 0 ? <Empty>چیزی پیدا نشد.</Empty> : (
              <div className="card p-2">
                <div className="table-responsive">
                  <table className="table table-hover stack">
                    <thead>
                      <tr>
                        {bulk && (
                          <th>
                            <input type="checkbox" className="form-check-input" aria-label="انتخاب همه"
                                   checked={picked.length === data.items.length}
                                   onChange={(e) => setPicked(e.target.checked ? data.items.map((i) => i.id) : [])} />
                          </th>
                        )}
                        {meta.columns.map((c) => (
                          <th key={c.name}>
                            {data.sortable.includes(c.name) ? (
                              <button type="button" className="btn btn-link p-0 fw-bold" onClick={() => set('o', order === c.name ? `-${c.name}` : c.name)}>
                                {c.label}{order === c.name ? ' ▲' : order === `-${c.name}` ? ' ▼' : ''}
                              </button>
                            ) : c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((item) => (
                        <tr key={item.id} className="clickable" onClick={(e) => !e.target.closest('input, a') && navigate(`/panel/r/${meta.key}/${item.id}`)}>
                          {bulk && (
                            <td data-label="انتخاب">
                              <input type="checkbox" className="form-check-input" aria-label={`انتخاب ${item.label}`} checked={picked.includes(item.id)}
                                     onChange={(e) => setPicked((p) => (e.target.checked ? [...p, item.id] : p.filter((x) => x !== item.id)))} />
                            </td>
                          )}
                          {meta.columns.map((c, index) => (
                            <td key={c.name} data-label={c.label}>
                              {index === 0
                                ? <Link to={`/panel/r/${meta.key}/${item.id}`} className="fw-bold"><Cell cell={item.cells[c.name]} /></Link>
                                : <Cell cell={item.cells[c.name]} />}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            <Pager page={data.page} pages={data.pages} onPage={(page) => set('page', page)} />
          </>
        )}
      </Load>
      {deleting && <DeleteDialog resource={meta.key} ids={picked} onClose={() => setDeleting(false)} onDone={() => { setDeleting(false); setPicked([]); state.reload() }} />}
    </>
  )
}
