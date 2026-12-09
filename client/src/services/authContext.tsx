import { createContext, useContext, useState, useEffect } from 'react'
import axios from 'axios'

interface User {
  id: number
  email: string
  fullName: string
  roles: string[]
  status: string
}

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, fullName: string, password: string) => Promise<void>
  logout: () => Promise<void>
  error: string | null
}

const AuthContext = createContext<AuthContextType | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Check if user is logged in on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await axios.get<{ success: boolean; data: User }>('/api/v1/auth/me')
        if (res.data.success) {
          setUser(res.data.data)
        }
      } catch {
        setUser(null)
      } finally {
        setLoading(false)
      }
    }
    checkAuth()
  }, [])

  const login = async (email: string, password: string) => {
    setError(null)
    try {
      const res = await axios.post<{ success: boolean; data: User }>('/api/v1/auth/login', {
        email,
        password,
      })
      if (res.data.success) {
        setUser(res.data.data)
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Login failed')
      throw err
    }
  }

  const register = async (email: string, fullName: string, password: string) => {
    setError(null)
    try {
      const res = await axios.post<{ success: boolean; data: User }>('/api/v1/auth/register', {
        email,
        fullName,
        password,
      })
      if (res.data.success) {
        setUser(res.data.data)
      }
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
    <AuthContext.Provider value={{ user, loading, login, register, logout, error }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
