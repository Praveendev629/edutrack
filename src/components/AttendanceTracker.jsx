import React, { useEffect, useState } from 'react';
import {
  CalendarCheck,
  Download,
  UserX,
  Clock,
  Check,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api';
import SelectDropdown from './SelectDropdown';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function buildCalendarGrid(yearMonth) {
  const [y, m] = yearMonth.split('-').map(Number);
  const firstDay = new Date(y, m - 1, 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  // Convert JS getDay (0=Sun..6=Sat) to Mon=0..Sun=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

export default function AttendanceTracker({ selectedClass, initialStudentId = '' }) {
  const [tab, setTab] = useState('overview'); // overview | daily | individual | calendar
  const [month, setMonth] = useState('2026-12');
  const [selectedDate, setSelectedDate] = useState('2026-12-23');
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId);
  const [data, setData] = useState(null);
  const [dailyEntries, setDailyEntries] = useState([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const loadAttendance = async () => {
    if (!selectedClass?.id) return;
    try {
      const res = await api.getAttendance(
        selectedClass.id,
        month,
        selectedDate,
        tab === 'individual' ? selectedStudentId : ''
      );
      setData(res);
      setDailyEntries(res.dailyEntry || []);
      if (!selectedStudentId && res.studentRows?.length > 0) {
        setSelectedStudentId(String(res.studentRows[0].student_id));
      }
    } catch (err) {
      setMessage(err.message);
    }
  };

  useEffect(() => {
    loadAttendance();
  }, [selectedClass?.id, month, selectedDate, tab, selectedStudentId]);

  const handleStatusChange = (studentId, status) => {
    setDailyEntries((prev) =>
      prev.map((row) => (row.student_id === studentId ? { ...row, status } : row))
    );
  };

  const handleSaveDaily = async () => {
    setSaving(true);
    setMessage('');
    try {
      await api.saveAttendanceBulk({
        class_id: selectedClass.id,
        date: selectedDate,
        entries: dailyEntries,
      });
      setMessage(`Attendance saved for ${selectedDate}`);
      await loadAttendance();
    } catch (err) {
      setMessage(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const pct = data?.classAttendancePct ?? 92;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const calendarCells = buildCalendarGrid(month);
  const markedMap = new Map((data?.calendarDays || []).map((d) => [d.date, d]));

  const lowAttendanceStudents = (data?.studentRows || []).filter((s) => s.attendance_pct < 78);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CalendarCheck className="h-6 w-6 text-[#16834A]" />
          <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
            Attendance Tracker
          </h1>
          <span className="rounded-lg bg-[#064526]/10 px-2.5 py-0.5 text-xs font-semibold text-[#064526] dark:bg-[#D9A52B]/20 dark:text-[#D9A52B]">
            {selectedClass.name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <SelectDropdown
            value={month}
            onChange={(val) => {
              setMonth(val);
              setSelectedDate(`${val}-01`);
            }}
            options={[
              { value: '2026-12', label: 'December 2026' },
              { value: '2026-11', label: 'November 2026' },
              { value: '2026-10', label: 'October 2026' },
            ]}
          />
        </div>
      </div>

      {/* Tabs matching reference */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'overview', label: 'Class Overview' },
          { id: 'daily', label: 'Daily Entry' },
          { id: 'individual', label: 'Individual Student' },
          { id: 'calendar', label: 'Attendance Calendar' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              tab === t.id
                ? 'bg-[#D9A52B] text-[#1E1A10] shadow-xs'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {lowAttendanceStudents.length > 0 && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#FCA5A5] bg-[#FDECEC] px-4 py-2.5 text-sm text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#3A1B1B] dark:text-[#FCA5A5]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            <strong>Low Attendance Alert:</strong> {lowAttendanceStudents.length} student
            {lowAttendanceStudents.length > 1 ? 's' : ''} below 78% threshold (
            {lowAttendanceStudents.map((s) => `${s.name} ${s.attendance_pct}%`).join(', ')}).
          </span>
        </div>
      )}

      {message && (
        <div className="rounded-xl border border-[#16834A]/30 bg-[#16834A]/10 px-4 py-2.5 text-sm font-medium text-[#064526] dark:text-[#4ADE80]">
          {message}
        </div>
      )}

      <div key={tab} className="page-enter space-y-5">
      {tab === 'overview' && (
        <>
          <div className="card-surface grid grid-cols-1 gap-6 rounded-2xl p-6 lg:grid-cols-12">
            {/* Left Ring & Stats */}
            <div className="flex flex-col justify-center lg:col-span-5">
              <div className="flex items-center gap-5">
                <div className="relative h-28 w-28 shrink-0">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke="var(--border-subtle)"
                      strokeWidth="10"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke="#16834A"
                      strokeWidth="10"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center font-display text-2xl font-bold text-[var(--text-main)]">
                    {pct}%
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-main)]">
                    Class Attendance
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">(This Month)</p>
                </div>
              </div>

              <div className="mt-6 space-y-2.5 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center gap-3 text-sm">
                  <UserX className="h-4 w-4 text-[#1E6B9B]" />
                  <span className="font-bold text-[var(--text-main)]">
                    {data?.absentDaysCount ?? 0}
                  </span>
                  <span className="text-[var(--text-muted)]">Days with Absences</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <Clock className="h-4 w-4 text-[#16834A]" />
                  <span className="font-bold text-[var(--text-main)]">
                    {data?.onDutyDaysCount ?? 0}
                  </span>
                  <span className="text-[var(--text-muted)]">Days with On Duty</span>
                </div>
              </div>
            </div>

            {/* Right Monthly Calendar */}
            <div className="lg:col-span-7">
              <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-[var(--text-muted)]">
                {WEEKDAYS.map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1.5 text-center text-sm">
                {calendarCells.map((day, i) => {
                  if (!day) return <div key={`empty-${i}`} />;
                  const iso = `${month}-${String(day).padStart(2, '0')}`;
                  const info = markedMap.get(iso);
                  const isSelected = iso === selectedDate;
                  return (
                    <button
                      key={iso}
                      onClick={() => {
                        setSelectedDate(iso);
                        setTab('daily');
                      }}
                      title={
                        info
                          ? `${iso}: ${info.present} Present, ${info.absent} Absent, ${info.onDuty} On Duty`
                          : `Click to mark attendance for ${iso}`
                      }
                      className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-[#D9A52B] text-[#1E1A10] ring-2 ring-[#D9A52B]/40'
                          : info
                          ? 'bg-[#16834A] text-white hover:bg-[#064526]'
                          : 'text-[var(--text-main)] hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Student Attendance Table */}
          <div className="card-surface overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-card-alt)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-4 py-3 text-center">Present</th>
                    <th className="px-4 py-3 text-center">Absent</th>
                    <th className="px-4 py-3 text-center">Attendance %</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {(data?.studentRows || []).map((st) => (
                    <tr
                      key={st.student_id}
                      onClick={() => {
                        setSelectedStudentId(String(st.student_id));
                        setTab('individual');
                      }}
                      className="cursor-pointer transition-colors hover:bg-[#D9A52B]/10"
                    >
                      <td className="px-5 py-3 font-medium text-[var(--text-main)]">
                        {st.name}
                        <span className="ml-2 text-xs text-[var(--text-muted)]">{st.roll_no}</span>
                      </td>
                      <td className="px-4 py-3 text-center">{st.present}</td>
                      <td className="px-4 py-3 text-center">{st.absent}</td>
                      <td className="px-4 py-3 text-center font-semibold">{st.attendance_pct}%</td>
                      <td className="px-5 py-3 text-right">
                        <span
                          className={`inline-block rounded-full px-3 py-0.5 text-xs font-semibold ${
                            st.status === 'Good'
                              ? 'bg-[#DCFCE7] text-[#166534]'
                              : st.status === 'Average'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#FEE2E2] text-[#991B1B]'
                          }`}
                        >
                          {st.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end border-t border-[var(--border-subtle)] px-5 py-3">
              <a
                href={api.getAttendanceExportUrl(selectedClass.id, month)}
                className="btn-gold inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm shadow-xs"
              >
                <span>Export Report</span>
                <Download className="h-4 w-4" />
              </a>
            </div>
          </div>
        </>
      )}

      {tab === 'daily' && (
        <div className="card-surface rounded-2xl p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-sm font-semibold text-[var(--text-main)]">Date:</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-1.5 text-sm outline-none focus:border-[#D9A52B]"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  setDailyEntries((prev) => prev.map((r) => ({ ...r, status: 'Present' })))
                }
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[#16834A]/10"
              >
                Mark All Present
              </button>
              <button
                onClick={handleSaveDaily}
                disabled={saving}
                className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm"
              >
                <Check className="h-4 w-4" />
                {saving ? 'Saving...' : 'Save Attendance'}
              </button>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {dailyEntries.map((row) => (
              <div
                key={row.student_id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--text-main)]">{row.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">{row.roll_no}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {['Present', 'Absent', 'On Duty'].map((st) => (
                    <button
                      key={st}
                      onClick={() => handleStatusChange(row.student_id, st)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                        row.status === st
                          ? st === 'Present'
                            ? 'bg-[#16834A] text-white'
                            : st === 'Absent'
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-[#D9A52B] text-[#1E1A10]'
                          : 'border border-[var(--border-subtle)] text-[var(--text-muted)] hover:bg-black/5'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'individual' && (
        <div className="card-surface rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-base font-bold">Individual Student History</h3>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3.5 py-2 text-sm font-medium outline-none"
            >
              {(data?.studentRows || []).map((s) => (
                <option key={s.student_id} value={s.student_id}>
                  {s.name} ({s.roll_no}) — {s.attendance_pct}%
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
            {(data?.rawRecords || [])
              .filter((r) => String(r.student_id) === String(selectedStudentId))
              .map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-sm"
                >
                  <span className="font-medium">{rec.date}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      rec.status === 'Present'
                        ? 'bg-[#DCFCE7] text-[#166534]'
                        : rec.status === 'On Duty'
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : 'bg-[#FEE2E2] text-[#991B1B]'
                    }`}
                  >
                    {rec.status}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {tab === 'calendar' && (
        <div className="card-surface rounded-2xl p-6">
          <p className="mb-4 text-sm text-[var(--text-muted)]">
            Click any date below to enter or edit daily attendance for {selectedClass.name}.
          </p>
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-[var(--text-muted)]">
            {WEEKDAYS.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-2">
            {calendarCells.map((day, idx) => {
              if (!day) return <div key={`c-empty-${idx}`} />;
              const iso = `${month}-${String(day).padStart(2, '0')}`;
              const info = markedMap.get(iso);
              return (
                <button
                  key={iso}
                  onClick={() => {
                    setSelectedDate(iso);
                    setTab('daily');
                  }}
                  className={`flex flex-col items-center justify-center rounded-xl border p-2 text-xs transition-all ${
                    info
                      ? 'border-[#16834A]/40 bg-[#16834A]/10 hover:bg-[#16834A]/20'
                      : 'border-[var(--border-subtle)] hover:border-[#D9A52B]'
                  }`}
                >
                  <span className="font-bold text-[var(--text-main)]">{day}</span>
                  {info ? (
                    <span className="mt-0.5 text-[10px] font-medium text-[#16834A]">
                      {info.present + info.onDuty}P / {info.absent}A
                    </span>
                  ) : (
                    <span className="mt-0.5 text-[10px] text-[var(--text-muted)]">—</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
