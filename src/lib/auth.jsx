import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [state, setState] = useState({ ready: false, user: null, vapidKey: '', error: null })

  const refresh = useCallback(() => api('/auth/me/')
    .then((d) => setState({ ready: true, user: d.user, vapidKey: d.vapid_public_key, error: null }))
    .catch((error) => setState((s) => ({ ...s, ready: true, error }))), [])

  useEffect(() => {
    refresh()
    window.addEventListener('sy:forbidden', refresh) // the session may have expired
    return () => window.removeEventListener('sy:forbidden', refresh)
  }, [refresh])

  const setUser = useCallback((user) => setState((s) => ({ ...s, user })), [])
  const logout = useCallback(async () => {
    await api('/auth/logout/', { method: 'POST' })
    setUser(null)
    refresh() // new CSRF token
  }, [refresh, setUser])

  return <AuthContext.Provider value={{ ...state, refresh, setUser, logout }}>{children}</AuthContext.Provider>
}
