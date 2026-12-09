import { useState } from 'react'
import { Link } from 'react-router-dom'
import Navigation from './Navigation'
import { LogoMark } from './Icons'

interface HeaderProps {
  role?: 'guest' | 'landlord' | 'tenant' | 'seeker' | 'collaborator' | 'admin'
  onLogout?: () => void
  userEmail?: string
}

export default function Header({ role = 'guest', onLogout, userEmail }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-50">
      <div className="page-container">
        <div className="flex items-center justify-between h-16">
          <Link
            to="/"
            className="flex items-center gap-2.5 flex-shrink-0"
            onClick={() => setMobileMenuOpen(false)}
          >
            <LogoMark className="w-8 h-8" />
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900 block leading-none">
                TrọMate
              </span>
              <span className="text-[11px] text-slate-500 hidden sm:block mt-0.5">
                PropTech All-in-One
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {userEmail && (
              <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                {userEmail}
              </span>
            )}
            <Navigation role={role} className="hidden md:flex" onLogout={onLogout} />
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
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

        {mobileMenuOpen && (
          <div id="mobile-navigation" className="md:hidden border-t border-slate-200 py-4">
            <Navigation role={role} mobile onNavigate={() => setMobileMenuOpen(false)} onLogout={onLogout} />
          </div>
        )}
      </div>
    </header>
  )
}
