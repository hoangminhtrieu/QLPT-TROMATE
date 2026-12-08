import { ReactNode } from 'react'
import Header from './Header'
import Footer from './Footer'

interface LayoutProps {
  children: ReactNode
  role?: 'guest' | 'landlord' | 'tenant' | 'seeker' | 'collaborator' | 'admin'
}

export default function Layout({ children, role = 'guest' }: LayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <Header role={role} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}
