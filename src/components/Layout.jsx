import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Clock,
  Command,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getRemainingMs } from '../utils/authStorage.js';
import { formatSessionRemaining } from '../utils/formatters.js';
import { getNavItemsForRole, ROLE_LABELS } from '../utils/roles.js';
import CommandPalette from './CommandPalette.jsx';

const ROLE_BADGE_STYLES = {
  admin: 'bg-[#0e241e] text-emerald-50 border-[#0e241e]',
  marketing: 'bg-sky-50 text-sky-900 border-sky-200',
  finance: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  operations: 'bg-amber-50 text-amber-900 border-amber-200',
};

function NavIcon({ id }) {
  switch (id) {
    case 'admin':
      return <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'marketing':
      return <Users className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'finance':
      return <Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'operations':
      return <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />;
    default:
      return null;
  }
}

export default function Layout({
  title,
  subtitle,
  hidePageHeading = false,
  children,
}) {
  const { session, logout } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [remainingText, setRemainingText] = useState(() =>
    session ? formatSessionRemaining(getRemainingMs(session.expiresAt)) : ''
  );

  useEffect(() => {
    if (!session) return undefined;
    const update = () => {
      setRemainingText(formatSessionRemaining(getRemainingMs(session.expiresAt)));
    };
    update();
    const interval = window.setInterval(update, 30_000);
    return () => window.clearInterval(interval);
  }, [session]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!session) return null;

  const navItems = getNavItemsForRole(session.role);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  const renderNavLinks = (onNavigate) => (
    <nav aria-label="Portal navigation" className="flex flex-col gap-1 px-3 py-4">
      {navItems.map((item) => {
        const isActive = location.pathname === item.path;
        return (
          <NavLink
            key={item.id}
            to={item.path}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-white/12 text-white border border-white/12'
                : 'text-emerald-100/70 hover:bg-white/6 hover:text-white border border-transparent'
            }`}
          >
            <NavIcon id={item.id} />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-[#141a18] flex">
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-[#0e241e] text-stone-100 border-r border-[#17352c]">
        <div className="h-14 flex items-center gap-2.5 px-6 border-b border-white/10">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 shrink-0">
            <Landmark className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            FinDesk
          </span>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        <div className="border-t border-white/10 px-5 py-4 space-y-2">
          <div
            data-testid="session-countdown"
            className="flex items-center gap-2 text-xs text-emerald-100/80 font-mono tabular-nums"
          >
            <Clock className="h-3.5 w-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
            <span>Session · {remainingText}</span>
          </div>
          <p className="text-xs text-emerald-100/50">
            Auto-logout at 24h expiry
          </p>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#0b1b16]/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-[#0e241e] text-stone-100 border-r border-[#17352c] flex flex-col">
            <div className="h-14 flex items-center justify-between px-5 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 shrink-0">
                  <Landmark className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="font-display text-lg font-bold tracking-tight text-white">
                  FinDesk
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-emerald-100/75 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>

            <div className="border-t border-white/10 px-5 py-4 space-y-1.5 bg-[#0b1d18]">
              <p className="text-sm font-medium text-white truncate">
                {session.name}
              </p>
              <p className="text-xs text-emerald-100/70 font-mono tabular-nums">
                {ROLE_LABELS[session.role]} · {remainingText}
              </p>
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-[#e4e4df] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 shrink-0"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-stone-400 whitespace-nowrap">
                FinDesk
              </span>
              <span className="hidden sm:inline text-stone-300" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-stone-900 truncate">
                {title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick navigation"
              className="hidden md:inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-[#f7f7f5] px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:border-stone-300 hover:text-stone-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <Command className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
              <span>Quick jump</span>
              <kbd className="font-mono text-[11px] text-stone-500">⌘K</kbd>
            </button>

            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="hidden sm:inline text-sm font-medium text-stone-800 truncate max-w-[160px]"
                data-testid="topbar-user-name"
              >
                {session.name}
              </span>
              <span
                data-testid="topbar-role-badge"
                className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold tracking-tight whitespace-nowrap shrink-0 ${ROLE_BADGE_STYLES[session.role]}`}
              >
                {ROLE_LABELS[session.role]}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-stone-700 hover:bg-stone-50 hover:text-stone-950 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{loggingOut ? 'Signing out...' : 'Logout'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 max-w-[1400px] w-full mx-auto">
          {!hidePageHeading && (
            <div className="mb-4">
              <h1 className="font-display text-2xl font-bold tracking-tight text-stone-950">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-0.5 text-sm text-stone-600">{subtitle}</p>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
