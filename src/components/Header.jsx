import React, { useState, useEffect, useRef } from 'react';
import { Search, Bell, Menu, ChevronRight, Users, GraduationCap } from 'lucide-react';
import { api } from '../api';

export default function Header({
  breadcrumbs,
  onNavigateBreadcrumb,
  notifications,
  onOpenMobileMenu,
  onSelectClassFromSearch,
  onSelectStudentFromSearch,
  onOpenNotifications,
  showSearch = true,
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ classes: [], students: [] });
  const [openDropdown, setOpenDropdown] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setOpenDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      setResults({ classes: [], students: [] });
      setOpenDropdown(false);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.search(query.trim());
        setResults(res);
        setOpenDropdown(true);
      } catch {
        // ignore transient search errors
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-[var(--text-main)] hover:bg-black/5 transition-colors lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav className="flex items-center gap-1.5 text-sm font-medium overflow-x-auto">
            {breadcrumbs.map((bc, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />}
                <button
                  onClick={() => bc.onClick && bc.onClick()}
                  className={`whitespace-nowrap transition-colors ${
                    idx === breadcrumbs.length - 1
                      ? 'font-semibold text-[var(--text-main)]'
                      : 'text-[var(--text-muted)] hover:text-[#16834A]'
                  }`}
                >
                  {bc.label}
                </button>
              </React.Fragment>
            ))}
          </nav>
        ) : showSearch ? (
          <div ref={searchRef} className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search classes or students..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-2 pl-10 pr-4 text-sm text-[var(--text-main)] placeholder-[var(--text-muted)] outline-none focus:border-[#D9A52B] focus:ring-2 focus:ring-[#D9A52B]/25"
            />
            {openDropdown && (results.classes.length > 0 || results.students.length > 0) && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2 shadow-xl">
                {results.classes.length > 0 && (
                  <div className="mb-2">
                    <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Classes
                    </p>
                    {results.classes.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          onSelectClassFromSearch(c);
                          setOpenDropdown(false);
                          setQuery('');
                        }}
                        className="nav-line-hover flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-[#D9A52B]/15"
                      >
                        <Users className="h-4 w-4 text-[#16834A]" />
                        <span className="font-medium">{c.name}</span>
                        <span className="ml-auto text-xs text-[var(--text-muted)]">{c.batch}</span>
                      </button>
                    ))}
                  </div>
                )}
                {results.students.length > 0 && (
                  <div>
                    <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Students
                    </p>
                    {results.students.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          onSelectStudentFromSearch(s);
                          setOpenDropdown(false);
                          setQuery('');
                        }}
                        className="nav-line-hover flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-[#D9A52B]/15"
                      >
                        <GraduationCap className="h-4 w-4 text-[#D9A52B]" />
                        <div>
                          <p className="font-medium">{s.name}</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {s.roll_no} • {s.class_name}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Right Icons */}
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenNotifications}
          className="relative rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2 text-[var(--text-main)] hover:border-[#D9A52B] transition-colors"
          aria-label="Notifications"
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          {notifications.length > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
              {notifications.length}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
