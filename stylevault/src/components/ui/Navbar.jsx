import { NavLink, useNavigate } from 'react-router-dom'
import UserMenu from '../auth/UserMenu'

const LINKS = [
  { to: '/', label: 'Archive' },
  { to: '/feed', label: 'Feed' },
  { to: '/profile', label: 'Profile' },
]

function Navbar({ children }) {
  const navigate = useNavigate()

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-10 py-5 sm:py-6 border-b border-zinc-900">
      <div className="flex items-center gap-5 sm:gap-8">
        <button onClick={() => navigate('/')} className="flex items-baseline" aria-label="StyleVault home">
          <span className="font-editorial text-white text-xl sm:text-2xl italic">Style</span>
          <span className="text-white text-xl sm:text-2xl font-light tracking-widest">VAULT</span>
        </button>
        <div className="flex items-center gap-4 sm:gap-6">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `text-[10px] uppercase tracking-[0.3em] transition-colors duration-300 ${
                  isActive ? 'text-white' : 'text-zinc-600 hover:text-zinc-300'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3 sm:gap-4">
        {children}
        <UserMenu />
      </div>
    </nav>
  )
}

export default Navbar
