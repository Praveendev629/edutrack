import React from 'react';
import {
  LayoutGrid,
  BookOpen,
  Users,
  BarChart3,
  Sparkles,
  FileText,
  Sun,
  Moon,
  ChevronDown,
  X,
  Download,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'classes', label: 'Classes', icon: BookOpen },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'analytics', label: 'Performance Analytics', icon: BarChart3 },
  { id: 'ai', label: 'AI Recommendations', icon: Sparkles },
  { id: 'reports', label: 'Reports', icon: FileText },
];

export default function Sidebar({
  activeNav,
  onSelectNav,
  darkMode,
  onToggleDark,
  teacher,
  mobileOpen,
  onCloseMobile,
  canInstall,
  onInstallApp,
}) {
  return (
    <>
      {/* Smooth Fade-in / Fade-out Mobile Backdrop */}
      <div
        onClick={onCloseMobile}
        aria-hidden={!mobileOpen}
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-[4px] transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        className={`fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] w-full flex-col justify-between overflow-y-auto rounded-t-3xl border-t border-white/15 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:static lg:max-h-none lg:w-68 lg:translate-y-0 lg:rounded-none lg:border-t-0 lg:opacity-100 lg:pointer-events-auto ${
          mobileOpen
            ? 'translate-y-0 opacity-100 shadow-[0_-20px_50px_rgba(0,0,0,0.45)] pointer-events-auto'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{
          backgroundColor: 'var(--bg-sidebar)',
        }}
      >
        <div>
          {/* Mobile Shutter Handle & Close */}
          <div className="flex items-center justify-between px-5 pt-3 pb-1 lg:hidden">
            <div className="w-8" />
            <div className="h-1.5 w-12 rounded-full bg-white/30" />
            <button
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Official SIET Logo & Separate College Name */}
          <div className="flex flex-col items-center px-4 pt-5 pb-4 text-center">
            <div className="mb-3 flex items-center justify-center">
              <img
                src="/logo.png"
                alt="Sri Shakthi Institute of Engineering and Technology Logo"
                className="h-28 w-auto max-w-[165px] object-contain drop-shadow-md transition-transform duration-300 hover:scale-[1.03]"
              />
            </div>
            <div className="w-full border-t border-white/15 pt-2.5">
              <h2 className="font-display text-[15px] font-bold tracking-wide text-[#E6B840]">
                Sri Shakthi
              </h2>
              <p className="mt-0.5 text-[11.5px] font-medium leading-snug text-white/90">
                Institute of Engineering
                <br />
                and Technology
              </p>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-white/70">
                Coimbatore
              </p>
            </div>
          </div>

          <div className="mx-4 mb-3 h-px bg-white/15" />

          {/* Navigation */}
          <nav className="space-y-1 px-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectNav(item.id);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-[#D9A52B] text-[#1E1A10] font-semibold shadow-sm'
                      : 'nav-line-hover text-white/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#1E1A10]' : 'text-white/80'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Controls: Install App + Light/Dark + Teacher Profile */}
        <div className="px-3 pb-4 pt-2">
          <div className="mx-1 mb-3 h-px bg-white/15" />

          {canInstall && (
            <button
              onClick={onInstallApp}
              className="btn-gold mb-2.5 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs shadow-sm"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          )}

          <button
            onClick={onToggleDark}
            className="mb-3 flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-white/90 hover:bg-white/10 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              {darkMode ? <Moon className="h-4 w-4 text-[#D9A52B]" /> : <Sun className="h-4 w-4 text-[#D9A52B]" />}
              <span>Light / Dark</span>
            </span>
            <span
              className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                darkMode ? 'bg-[#D9A52B]' : 'bg-white/25'
              }`}
            >
              <span
                className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  darkMode ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <div className="flex items-center gap-3 rounded-xl bg-white/10 px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D9A52B] font-display text-sm font-bold text-[#1E1A10]">
              {teacher?.avatar_initials || 'T'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {teacher?.name || 'Dr. T. Kumar'}
              </p>
              <p className="flex items-center gap-1 text-[11px] text-white/75">
                {teacher?.role || 'Teacher'} <ChevronDown className="h-3 w-3" />
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
