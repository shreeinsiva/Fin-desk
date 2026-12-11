import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  LayoutDashboard,
  LogOut,
  Search,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getNavItemsForRole } from '../utils/roles.js';

function CommandIcon({ type }) {
  switch (type) {
    case 'admin':
      return <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'marketing':
      return <Users className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'finance':
      return <Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'operations':
      return <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'logout':
      return <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />;
    default:
      return null;
  }
}

export default function CommandPalette({ open, onClose }) {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return undefined;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const commands = useMemo(() => {
    if (!session) return [];
    const navItems = getNavItemsForRole(session.role);
    const routeCommands = navItems.map((item) => ({
      id: `nav-${item.id}`,
      label: `Open ${item.label}`,
      section: 'Workspaces',
      keywords: `${item.label} ${item.path} workspace page`,
      icon: item.id,
      run: () => {
        navigate(item.path);
        onClose();
      },
    }));

    routeCommands.push({
      id: 'action-logout',
      label: 'Sign out of FinDesk',
      section: 'Session',
      keywords: 'logout sign out exit end session',
      icon: 'logout',
      run: () => {
        onClose();
        void logout();
      },
    });

    return routeCommands;
  }, [session, navigate, logout, onClose]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return commands;
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(term) ||
        cmd.keywords.toLowerCase().includes(term)
    );
  }, [commands, query]);

  if (!open || !session) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation"
      data-testid="command-palette"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
    >
      <div
        className="fixed inset-0 bg-[#0b1b16]/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-lg rounded-xl border border-stone-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3">
          <Search className="h-4 w-4 text-stone-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to an authorized workspace or action..."
            aria-label="Filter quick navigation commands"
            className="w-full bg-transparent text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick navigation"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-stone-500">
              No matching workspaces for your current role.
            </p>
          ) : (
            <ul role="list" className="space-y-1">
              {filtered.map((cmd) => (
                <li key={cmd.id}>
                  <button
                    type="button"
                    onClick={cmd.run}
                    className="w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-stone-800 hover:bg-stone-100 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-700"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="text-emerald-800">
                        <CommandIcon type={cmd.icon} />
                      </span>
                      <span className="font-medium truncate">{cmd.label}</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-stone-400 shrink-0">
                      <span>{cmd.section}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-stone-200 bg-stone-50 px-4 py-2 text-xs text-stone-500 flex items-center justify-between">
          <span>Role-scoped access active</span>
          <span className="font-mono">Esc to close</span>
        </div>
      </div>
    </div>
  );
}
