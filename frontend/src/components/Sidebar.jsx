import { NavLink, useLocation, useNavigate } from 'react-router-dom'

const links = [
  { code: '01', label: 'Dashboard',  to: '/'           },
  { code: '02', label: 'Disasters',  to: '/disasters'  },
  { code: '03', label: 'Shelters',   to: '/shelters'   },
  { code: '04', label: 'Warehouses', to: '/warehouses' },
  { code: '05', label: 'Allocation', to: '/allocation' },
  { code: '06', label: 'Map',        to: '/map'        },
  { code: '07', label: 'Simulation', to: '/simulation' },
  { code: '08', label: 'Analytics',  to: '/analytics'  },
]

export function MobileNavigation() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  return <select aria-label="Navigate to module" className="field-control w-auto max-w-44 py-1.5 text-[11px] md:hidden"
    value={pathname} onChange={event => navigate(event.target.value)}>
    {links.map(link => <option key={link.to} value={link.to}>{link.label}</option>)}
  </select>
}

export default function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-ink/20 bg-ink text-paper md:flex">
      <div className="flex h-14 items-center gap-3 border-b border-white/10 px-5">
        <span className="relative flex h-8 w-8 items-center justify-center border border-white/25">
          <span className="absolute -right-px -top-px h-2 w-2 bg-signal" />
          <span className="font-display text-lg leading-none">S</span>
        </span>
        <div>
          <p className="font-mono text-[11px] font-semibold tracking-[0.22em]">SUTRA</p>
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/40">Relief command</p>
        </div>
      </div>

      <p className="px-5 pb-2 pt-5 font-mono text-[9px] uppercase tracking-[0.18em] text-white/35">
        Modules
      </p>

      <nav className="flex flex-col">
        {links.map((link) => (
          <NavLink
            key={link.label}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) =>
              `group flex items-center gap-3 border-l-2 px-5 py-2.5 text-sm transition-colors ${
                isActive
                  ? 'border-signal bg-white/[0.06] text-paper'
                  : 'border-transparent text-white/55 hover:bg-white/[0.04] hover:text-paper'
              }`
            }
          >
            <span className="font-mono text-[10px] tracking-[0.08em] text-white/30 group-hover:text-white/50">
              {link.code}
            </span>
            <span className="tracking-wide">{link.label}</span>
            <span className="ml-auto h-1 w-1 bg-signal opacity-0 transition-opacity group-hover:opacity-40" />
          </NavLink>
        ))}
      </nav>


    </aside>
  )
}
