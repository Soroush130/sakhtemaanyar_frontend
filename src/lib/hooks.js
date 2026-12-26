import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

export function useTitle(title) {
  useEffect(() => { document.title = title ? `${title} | ساختمان یار` : 'ساختمان یار' }, [title])
}

export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: null })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let alive = true
    api(path)
      .then((data) => alive && setState({ path, data, error: null }))
      .catch((error) => alive && setState({ path, data: null, error }))
    return () => { alive = false }
  }, [path, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  // Data of a previous path is not shown, except while only the query string changes (filters, pages).
  const same = state.path?.split('?')[0] === path.split('?')[0]
  return { data: same ? state.data : null, error: same ? state.error : null, reload }
}
