import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import ErrorBoundary from './ErrorBoundary'
import ScrollToTop from './ScrollToTop'
import { useRevealAll } from '@/hooks/useScrollReveal'
import ToastContainer from './ToastContainer'
import Container from './Container'

export default function Layout() {
  const location = useLocation()
  const navigate  = useNavigate()
  const { user, accessToken, isAdmin, logout } = useAuthStore()
  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  useRevealAll()

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false)
  }, [location.pathname])

  const navItems = [
    { path: '/',            label: 'Home' },
    { path: '/about',       label: 'About Me' },
    { path: '/articles',    label: 'Articles' },
    { path: '/thoughts',    label: 'Thoughts' },
    { path: '/photography', label: 'Photography' },
  ]

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/'
    return location.pathname.startsWith(path)
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Navigation */}
      <nav
        className={cn(
          'sticky top-0 z-50 border-b border-border transition-all duration-base',
          isScrolled
            ? 'bg-[#F5F7F5]/92 backdrop-blur-md shadow-sm'
            : 'bg-transparent'
        )}
      >
        <Container>
          <div className="flex items-center justify-between h-16">
            <Link
              to="/"
              className="text-xl font-bold text-foreground hover:text-accent transition-colors duration-base"
            >
              Personal
            </Link>

            {/* Desktop nav */}
            <div className="hidden md:flex gap-8">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    'nav-link-animated text-sm font-medium transition-colors duration-base',
                    isActive(item.path)
                      ? 'text-accent active'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {/* Desktop auth cluster */}
              <div className="hidden md:flex items-center gap-4">
                {accessToken ? (
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors outline-none data-[state=open]:text-foreground">
                      <span className="max-w-[10rem] truncate">{user?.name ?? 'Account'}</span>
                      <svg className="w-3.5 h-3.5 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="center"
                        sideOffset={8}
                        className="z-[60] min-w-[9rem] rounded-lg border border-border bg-white shadow-lg p-1"
                      >
                        {isAdmin && (
                          <DropdownMenu.Item asChild>
                            <Link
                              to="/admin/dashboard"
                              className="block px-3 py-1.5 text-sm rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer outline-none"
                            >
                              Dashboard
                            </Link>
                          </DropdownMenu.Item>
                        )}
                        <DropdownMenu.Item
                          onSelect={handleLogout}
                          className="px-3 py-1.5 text-sm rounded-md text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer outline-none"
                        >
                          Sign Out
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                ) : (
                  <>
                    <Link to="/login" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      className="text-sm font-medium px-3 py-1.5 rounded-lg bg-accent text-white hover:opacity-90 transition-opacity"
                    >
                      Sign Up
                    </Link>
                  </>
                )}
              </div>

              {/* Search icon */}
              <button
                onClick={() => navigate('/search')}
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="Search"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </button>

              {/* Mobile hamburger button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              >
              {mobileMenuOpen ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
              </button>
            </div>
          </div>
        </Container>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-border bg-white/95 backdrop-blur-md animate-slide-down">
            <Container className="py-3 space-y-1">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    'block px-4 py-3 rounded-lg text-sm font-medium transition-colors',
                    isActive(item.path)
                      ? 'bg-accent/10 text-accent'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  )}
                >
                  {item.label}
                </Link>
              ))}

              {/* Auth entries */}
              <div className="border-t border-border mt-2 pt-2 space-y-1">
                {accessToken ? (
                  <>
                    {user?.name && (
                      <span className="block px-4 py-2 text-xs uppercase tracking-wide text-muted-foreground/70">{user.name}</span>
                    )}
                    {isAdmin && (
                      <Link
                        to="/admin/dashboard"
                        className="block px-4 py-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        Dashboard
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="block w-full text-left px-4 py-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      Sign Out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="block px-4 py-3 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      className="block px-4 py-3 rounded-lg text-sm font-medium text-accent hover:bg-muted transition-colors"
                    >
                      Sign Up
                    </Link>
                  </>
                )}
              </div>
            </Container>
          </div>
        )}
      </nav>

      {/* Main Content */}
      <main className="flex-1">
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-16">
        <Container className="py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            {/* About */}
            <div>
              <h3 className="text-lg font-semibold text-foreground mb-4">About</h3>
              <p className="text-sm text-muted-foreground">
                A personal website showcasing thoughts on AI, travel, photography, and history.
              </p>
            </div>

            {/* Quick Links */}
            <div>
              <h3 className="text-lg font-semibold text-foreground mb-4">Quick Links</h3>
              <ul className="space-y-2 text-sm">
                {navItems.map((item) => (
                  <li key={item.path}>
                    <Link
                      to={item.path}
                      className="text-muted-foreground hover:text-accent transition-colors duration-base"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h3 className="text-lg font-semibold text-foreground mb-4">Contact</h3>
              <p className="text-sm text-muted-foreground">
                Feel free to reach out via email or social media.
              </p>
            </div>
          </div>

          <div className="border-t border-border pt-8 text-center text-sm text-muted-foreground">
            <p>&copy; 2024 Personal Website. All rights reserved.</p>
          </div>
        </Container>
      </footer>

      {/* Scroll to Top Button */}
      <ScrollToTop threshold={300} />
      <ToastContainer />
    </div>
  )
}
