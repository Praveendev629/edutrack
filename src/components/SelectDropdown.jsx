import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Search } from 'lucide-react';

export default function SelectDropdown({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  searchable = false,
  searchPlaceholder = 'Search...',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setSearchTerm('');
      if (searchable || options.length > 6) {
        setTimeout(() => inputRef.current?.focus(), 40);
      }
    }
  }, [open, searchable, options.length]);

  const selected = options.find((o) => String(o.value) === String(value));
  const showSearch = searchable || options.length > 6;
  const filteredOptions = showSearch && searchTerm.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(searchTerm.trim().toLowerCase()))
    : options;

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2.5 rounded-xl border bg-[var(--bg-card)] px-3.5 py-2 text-sm font-medium text-[var(--text-main)] shadow-xs transition-all duration-200 ${
          open
            ? 'border-[#D9A52B] ring-2 ring-[#D9A52B]/25'
            : 'border-[var(--border-subtle)] hover:border-[#D9A52B]/70'
        }`}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? 'rotate-180 text-[#D9A52B]' : ''
          }`}
        />
      </button>

      <div
        className={`absolute right-0 z-40 mt-1.5 min-w-[230px] w-full origin-top overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 shadow-xl transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none -translate-y-1.5 scale-95 opacity-0'
        }`}
      >
        {showSearch && (
          <div className="relative mb-1.5 px-1 pt-0.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              ref={inputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-main)] py-1.5 pl-8 pr-2.5 text-xs text-[var(--text-main)] outline-none focus:border-[#D9A52B]"
            />
          </div>
        )}
        <div className="max-h-64 overflow-y-auto space-y-0.5">
          {filteredOptions.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(String(opt.value));
                  setOpen(false);
                }}
                className={`nav-line-hover flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${
                  isSelected
                    ? 'bg-[#D9A52B]/20 font-semibold text-[#064526] dark:text-[#E6B840]'
                    : 'text-[var(--text-main)] hover:bg-[#D9A52B]/10'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#D9A52B]" />}
              </button>
            );
          })}
          {filteredOptions.length === 0 && (
            <p className="px-3 py-2 text-center text-xs text-[var(--text-muted)]">
              No matching options
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
