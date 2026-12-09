import { Navigate } from 'react-router-dom'
import { useAuth } from '../services/authContext'
import Spinner from '../components/Spinner'

export function ProtectedRoute({ children, requiredRole }: { children: React.ReactNode; requiredRole?: string }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spinner />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />
  if (requiredRole && !user.roles.includes(requiredRole)) return <Navigate to="/dashboard" replace />
  return <>{children}</>
}
