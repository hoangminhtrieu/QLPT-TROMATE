import { ReactNode } from 'react'
import Header from './Header'
import Footer from './Footer'
import { useAuth } from '../services/authContext'

interface LayoutProps {
  children: ReactNode
  role?: 'guest' | 'landlord' | 'tenant' | 'seeker' | 'collaborator' | 'admin'
}

export default function Layout({ children, role = 'guest' }: LayoutProps) {
  const { user, logout } = useAuth()
  const displayRole = user?.roles?.[0]?.toLowerCase() || role

  const handleLogout = async () => {
    await logout()
    window.location.href = '/'
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Header role={displayRole as any} onLogout={handleLogout} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}
