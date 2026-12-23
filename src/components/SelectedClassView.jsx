import React, { useEffect, useState } from 'react';
import {
  Users,
  CalendarCheck,
  TrendingUp,
  CheckCircle2,
  Trophy,
  AlertTriangle,
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import { api } from '../api';
import SelectDropdown from './SelectDropdown';

export default function SelectedClassView({
  selectedClass,
  onOpenAttendance,
  onOpenPerformance,
  onSelectStudent,
}) {
  const [summary, setSummary] = useState(null);
  const [students, setStudents] = useState([]);
  const [semester, setSemester] = useState(selectedClass?.semester || 'This Semester');

  useEffect(() => {
    if (!selectedClass?.id) return;
    api.getClassSummary(selectedClass.id).then((d) => setSummary(d.stats)).catch(() => {});
    api.getStudents(selectedClass.id).then(setStudents).catch(() => {});
  }, [selectedClass?.id]);

  const stats = summary || {
    totalStudents: selectedClass?.student_count ?? 0,
    avgAttendance: selectedClass?.avgAttendance ?? 92,
    avgPerformance: selectedClass?.avgPerformance ?? 78,
    needAttention: selectedClass?.needAttention ?? 0,
  };

  return (
    <div className="space-y-6">
      {/* Class Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F1F8] text-[#1E6B9B] dark:bg-[#193B29] dark:text-[#D9A52B]">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
              {selectedClass.name}
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              {stats.totalStudents} Students • {selectedClass.batch}
            </p>
          </div>
        </div>

        <SelectDropdown
          value={semester}
          onChange={setSemester}
          options={[
            { value: 'This Semester', label: 'This Semester' },
            { value: 'Previous Semester', label: 'Previous Semester' },
            { value: 'Full Academic Year', label: 'Full Academic Year' },
          ]}
        />
      </div>

      {/* Two Major Functional Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Attendance Tracker Card */}
        <div className="relative overflow-hidden rounded-2xl border border-[#D4E3EE] bg-[#EDF5FA] p-6 shadow-sm dark:border-[#24434E] dark:bg-[#132930]">
          <CalendarCheck className="pointer-events-none absolute right-6 top-6 h-24 w-24 text-[#1E6B9B]/10 dark:text-white/5" />
          <div className="relative z-10 flex flex-col items-start">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white/80 text-[#1E6B9B] shadow-xs dark:bg-[#1D3B45] dark:text-[#66B2D8]">
              <CalendarCheck className="h-6 w-6" />
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--text-main)]">
              Attendance Tracker
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              View and manage class attendance records.
            </p>
            <button
              onClick={onOpenAttendance}
              className="btn-gold mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm shadow-sm"
            >
              <span>View Attendance</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Marks & Performance Card */}
        <div className="relative overflow-hidden rounded-2xl border border-[#D2E8D8] bg-[#ECF6EE] p-6 shadow-sm dark:border-[#234732] dark:bg-[#132B1E]">
          <TrendingUp className="pointer-events-none absolute right-6 top-6 h-24 w-24 text-[#16834A]/10 dark:text-white/5" />
          <div className="relative z-10 flex flex-col items-start">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white/80 text-[#16834A] shadow-xs dark:bg-[#1D3E2B] dark:text-[#4ADE80]">
              <TrendingUp className="h-6 w-6" />
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--text-main)]">
              Marks &amp; Performance
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Analyze subject-wise and topic-wise performance.
            </p>
            <button
              onClick={onOpenPerformance}
              className="btn-gold mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm shadow-sm"
            >
              <span>View Performance</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-surface flex items-center gap-3.5 rounded-2xl p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8F1F8] text-[#1E6B9B] dark:bg-[#193B29] dark:text-[#66B2D8]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-xl font-bold text-[var(--text-main)]">
              {stats.totalStudents}
            </p>
            <p className="text-xs font-medium text-[var(--text-muted)]">Total Students</p>
          </div>
        </div>

        <div className="card-surface flex items-center gap-3.5 rounded-2xl p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E7F5EC] text-[#16834A] dark:bg-[#173B27]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-xl font-bold text-[var(--text-main)]">
              {stats.avgAttendance}%
            </p>
            <p className="text-xs font-medium text-[var(--text-muted)]">Avg Attendance</p>
          </div>
        </div>

        <div className="card-surface flex items-center gap-3.5 rounded-2xl p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FDF4DC] text-[#D9A52B] dark:bg-[#362B12]">
            <Trophy className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-xl font-bold text-[var(--text-main)]">
              {stats.avgPerformance}%
            </p>
            <p className="text-xs font-medium text-[var(--text-muted)]">Avg Performance</p>
          </div>
        </div>

        <div className="card-surface flex items-center gap-3.5 rounded-2xl p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FDECEC] text-[#DC2626] dark:bg-[#3A1B1B]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-xl font-bold text-[var(--text-main)]">
              {stats.needAttention}
            </p>
            <p className="text-xs font-medium text-[var(--text-muted)]">Need Attention</p>
          </div>
        </div>
      </div>

      {/* Individual Student Quick Selector */}
      <div className="card-surface rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[var(--text-main)]">
            Student Roster ({students.length})
          </h3>
          <span className="text-xs text-[var(--text-muted)]">
            Click any student to inspect individual analytics
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {students.map((st) => (
            <button
              key={st.id}
              onClick={() => onSelectStudent(st)}
              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3.5 py-2.5 text-left transition-all hover:border-[#D9A52B] hover:bg-[#D9A52B]/10"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-main)]">{st.name}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {st.roll_no} • Att: {st.attendance_pct}% • Avg: {st.avg_performance}%
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
