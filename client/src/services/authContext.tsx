import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { AccountRole, normalizeFrontendRoles } from './accountCenterApi'

export interface User {
  id: number
  email: string
  fullName: string
  phone?: string | null
  avatarUrl?: string | null
  roles: string[]
  status: string
  createdAt?: string
}

interface AuthContextType {
  user: User | null
  loading: boolean
  authorizedRoles: AccountRole[]
  activeRole: AccountRole
  setActiveRole: (role: AccountRole) => void
  refreshUser: () => Promise<void>
  accountDarkSurface: boolean
  toggleAccountDarkSurface: () => void
  login: (email: string, password: string) => Promise<void>
  register: (email: string, fullName: string, password: string) => Promise<void>
  logout: () => Promise<void>
  error: string | null
}

const AuthContext = createContext<AuthContextType | null>(null)

function pickDefaultRole(roles: AccountRole[], userId?: number): AccountRole {
  if (roles.length === 0) return 'SEEKER'
  if (userId && typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(`tromate_active_role_${userId}`) as AccountRole | null
      if (saved && roles.includes(saved)) return saved
    } catch {
      // ignore storage errors
    }
  }
  const priority: AccountRole[] = ['ADMIN', 'LANDLORD', 'COLLABORATOR', 'TENANT', 'SEEKER']
  for (const p of priority) {
    if (roles.includes(p)) return p
  }
  return roles[0]
}

function normalizeUserPayload(raw: User): User {
  const rawRoles = raw.roles as unknown
  const roleTokens: string[] = Array.isArray(rawRoles)
    ? (rawRoles as string[])
    : typeof rawRoles === 'string'
      ? rawRoles.split(',').map((r) => r.trim()).filter(Boolean)
      : []
  return {
    ...raw,
    roles: roleTokens,
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedRole, setSelectedRole] = useState<AccountRole>('SEEKER')
  const [accountDarkSurface, setAccountDarkSurface] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.localStorage.getItem('tromate_account_dark_surface') === '1'
    } catch {
      return false
    }
  })

  const authorizedRoles = useMemo<AccountRole[]>(
    () => (user ? normalizeFrontendRoles(user.roles) : []),
    [user]
  )

  const activeRole = useMemo<AccountRole>(() => {
    if (!user || authorizedRoles.length === 0) return 'SEEKER'
    if (authorizedRoles.includes(selectedRole)) return selectedRole
    return pickDefaultRole(authorizedRoles, user.id)
  }, [user, authorizedRoles, selectedRole])

  const setActiveRole = useCallback(
    (role: AccountRole) => {
      if (!user) return
      // Security: only allow switching into roles verified by the backend /api/v1/auth/me payload
      if (!authorizedRoles.includes(role)) return
      setSelectedRole(role)
      try {
        window.localStorage.setItem(`tromate_active_role_${user.id}`, role)
      } catch {
        // ignore storage errors
      }
    },
    [user, authorizedRoles]
  )

  const toggleAccountDarkSurface = useCallback(() => {
    setAccountDarkSurface((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem('tromate_account_dark_surface', next ? '1' : '0')
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const refreshUser = useCallback(async () => {
    try {
      const res = await axios.get<{ success: boolean; data: User }>('/api/v1/auth/me')
      if (res.data.success && res.data.data) {
        const norm = normalizeUserPayload(res.data.data)
        setUser(norm)
        const roles = normalizeFrontendRoles(norm.roles)
        setSelectedRole((prev) => (roles.includes(prev) ? prev : pickDefaultRole(roles, norm.id)))
      } else {
        setUser(null)
      }
    } catch {
      setUser(null)
    }
  }, [])

  useEffect(() => {
    const init = async () => {
      await refreshUser()
      setLoading(false)
    }
    void init()
  }, [refreshUser])

  const login = async (email: string, password: string) => {
    setError(null)
    try {
      const res = await axios.post<{ success: boolean; data: User }>('/api/v1/auth/login', {
        email,
        password,
      })
      if (res.data.success && res.data.data) {
        const norm = normalizeUserPayload(res.data.data)
        setUser(norm)
        const roles = normalizeFrontendRoles(norm.roles)
        setSelectedRole(pickDefaultRole(roles, norm.id))
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Login failed')
      throw err
    }
  }

  const register = async (email: string, fullName: string, password: string) => {
    setError(null)
    try {
      await axios.post('/api/v1/auth/register', {
        email,
        fullName,
        password,
      })
      await login(email, password)
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Registration failed')
      throw err
    }
  }

  const logout = async () => {
    setError(null)
    try {
      await axios.post('/api/v1/auth/logout')
      setUser(null)
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Logout failed')
      throw err
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authorizedRoles,
        activeRole,
        setActiveRole,
        refreshUser,
        accountDarkSurface,
        toggleAccountDarkSurface,
        login,
        register,
        logout,
        error,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
