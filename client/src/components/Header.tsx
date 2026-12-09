import { useState } from 'react'
import Navigation from './Navigation'

interface HeaderProps {
  role?: 'guest' | 'landlord' | 'tenant' | 'seeker' | 'collaborator' | 'admin'
  onLogout?: () => void
}

export default function Header({ role = 'guest', onLogout }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <header className="bg-white shadow-card border-b border-gray-100 sticky top-0 z-50">
      <div className="page-container">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <a href="/" className="flex items-center gap-2 flex-shrink-0">
            <span className="text-2xl">🏡</span>
            <div className="hidden sm:block">
              <h1 className="text-lg font-semibold text-primary-700">TrọMate</h1>
              <p className="text-xs text-gray-500 leading-none">Quản lý nhà trọ</p>
            </div>
            <span className="sm:hidden text-lg font-semibold text-primary-700">TrọMate</span>
          </a>

          {/* Desktop Navigation */}
          <Navigation role={role} className="hidden md:flex" onLogout={onLogout} />

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-100 py-4">
            <Navigation role={role} mobile onNavigate={() => setMobileMenuOpen(false)} onLogout={onLogout} />
          </div>
        )}
      </div>
    </header>
  )
}
