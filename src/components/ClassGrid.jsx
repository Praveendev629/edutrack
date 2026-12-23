import React from 'react';
import { BarChart3, Users, Plus } from 'lucide-react';

export default function ClassGrid({ classes, onSelectClass, onManageClasses }) {
  return (
    <section className="mt-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--text-main)]">
          <BarChart3 className="h-5 w-5 text-[#16834A]" />
          <span>Select a Class</span>
        </h2>
        {onManageClasses && (
          <button
            onClick={onManageClasses}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[#064526] dark:text-[#D9A52B] hover:border-[#D9A52B] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Manage Classes
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {classes.map((cls) => (
          <div
            key={cls.id}
            className="card-surface flex flex-col items-center rounded-2xl p-5 text-center transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F1F8] text-[#1E6B9B] dark:bg-[#193B29] dark:text-[#D9A52B]">
              <Users className="h-6 w-6" />
            </div>

            <h3 className="font-display text-[15px] font-bold text-[var(--text-main)]">
              {cls.name}
            </h3>
            <p className="mt-1 text-xs font-medium text-[var(--text-muted)]">
              {cls.student_count ?? cls.totalStudents ?? 0} Students
            </p>

            <button
              onClick={() => onSelectClass(cls)}
              className="btn-gold mt-4 w-full rounded-xl py-2 text-sm shadow-sm"
            >
              Select
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
