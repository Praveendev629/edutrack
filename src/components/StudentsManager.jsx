import React, { useEffect, useState } from 'react';
import { Users, Plus, Pencil, Trash2, Search, X } from 'lucide-react';
import { api } from '../api';

export default function StudentsManager({ classes, initialClassId = '', onClassesChanged }) {
  const [selectedClassId, setSelectedClassId] = useState(initialClassId || (classes[0]?.id ? String(classes[0].id) : ''));
  const [students, setStudents] = useState([]);
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ roll_no: '', name: '', email: '', phone: '', class_id: '' });
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedClassId && classes.length > 0) {
      setSelectedClassId(String(classes[0].id));
    }
  }, [classes]);

  const loadStudents = async () => {
    try {
      const list = await api.getStudents(selectedClassId, query);
      setStudents(list);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    loadStudents();
  }, [selectedClassId, query]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form, class_id: Number(form.class_id || selectedClassId) };
      if (editingId) {
        await api.updateStudent(editingId, payload);
        setEditingId(null);
      } else {
        await api.createStudent(payload);
      }
      setForm({ roll_no: '', name: '', email: '', phone: '', class_id: selectedClassId });
      await loadStudents();
      onClassesChanged && onClassesChanged();
    } catch (e) {
      setError(e.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this student?')) return;
    await api.deleteStudent(id);
    await loadStudents();
    onClassesChanged && onClassesChanged();
  };

  const openProfile = async (studentId) => {
    try {
      const p = await api.getStudentProfile(studentId);
      setProfile(p);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Users className="h-6 w-6 text-[#16834A]" />
          <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
            Students Directory
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-sm font-medium outline-none focus:border-[#D9A52B]"
          >
            <option value="">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or roll no..."
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#D9A52B]"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FEE2E2] px-4 py-2 text-sm text-[#991B1B]">{error}</div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="card-surface h-fit space-y-3 rounded-2xl p-5 lg:col-span-4">
          <h2 className="font-display text-base font-bold">
            {editingId ? 'Edit Student' : 'Add Student'}
          </h2>
          <input
            required
            placeholder="Roll Number (e.g. 26CSE1A29)"
            value={form.roll_no}
            onChange={(e) => setForm({ ...form, roll_no: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
          />
          <input
            required
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
          />
          <input
            type="email"
            placeholder="Email (optional)"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
          />
          <select
            required
            value={form.class_id || selectedClassId}
            onChange={(e) => setForm({ ...form, class_id: e.target.value })}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <button type="submit" className="btn-gold flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm">
              <Plus className="h-4 w-4" />
              {editingId ? 'Update' : 'Add Student'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm({ roll_no: '', name: '', email: '', phone: '', class_id: selectedClassId });
                }}
                className="rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="card-surface overflow-hidden rounded-2xl lg:col-span-8">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-card-alt)] text-xs uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">Roll No</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3 text-center">Attendance</th>
                  <th className="px-4 py-3 text-center">Avg Marks</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {students.map((st) => (
                  <tr key={st.id} className="hover:bg-[#D9A52B]/10">
                    <td className="px-4 py-2.5 text-xs font-mono text-[var(--text-muted)]">{st.roll_no}</td>
                    <td className="px-4 py-2.5">
                      <button
                        onClick={() => openProfile(st.id)}
                        className="font-semibold text-[#064526] hover:underline dark:text-[#D9A52B]"
                      >
                        {st.name}
                      </button>
                      <p className="text-xs text-[var(--text-muted)]">{st.class_name}</p>
                    </td>
                    <td className="px-4 py-2.5 text-center font-semibold">{st.attendance_pct}%</td>
                    <td className="px-4 py-2.5 text-center font-semibold">{st.avg_performance}%</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => {
                          setEditingId(st.id);
                          setForm({
                            roll_no: st.roll_no,
                            name: st.name,
                            email: st.email || '',
                            phone: st.phone || '',
                            class_id: String(st.class_id),
                          });
                        }}
                        className="mr-1 rounded-lg p-1.5 hover:bg-black/5"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(st.id)}
                        className="rounded-lg p-1.5 text-[#DC2626] hover:bg-[#FEE2E2]"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Individual Student Profile Modal */}
      {profile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card-surface max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold">{profile.student.name}</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {profile.student.roll_no} • {profile.student.class_name} • {profile.student.email}
                </p>
              </div>
              <button
                onClick={() => setProfile(null)}
                className="rounded-lg p-1.5 hover:bg-black/5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {profile.insight && (
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-[var(--bg-main)] p-3 text-center">
                  <p className="text-xs text-[var(--text-muted)]">Avg Score</p>
                  <p className="font-display text-lg font-bold">{profile.insight.avg_score}%</p>
                </div>
                <div className="rounded-xl bg-[var(--bg-main)] p-3 text-center">
                  <p className="text-xs text-[var(--text-muted)]">Attendance</p>
                  <p className="font-display text-lg font-bold text-[#16834A]">
                    {profile.insight.attendance_pct}%
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-main)] p-3 text-center">
                  <p className="text-xs text-[var(--text-muted)]">Learning Stage</p>
                  <p className="mt-0.5 text-xs font-bold text-[#D9A52B]">
                    {profile.insight.learning_group}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-5">
              <h4 className="mb-2 font-display text-sm font-bold">Subject Performance</h4>
              <div className="space-y-2">
                {profile.subjectPerformance.map((sp) => (
                  <div key={sp.subject_id} className="flex items-center gap-3 text-xs">
                    <span className="w-28 font-medium">{sp.name}</span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${sp.avg_pct}%`,
                          backgroundColor: sp.avg_pct < 65 ? '#D9A52B' : '#16834A',
                        }}
                      />
                    </div>
                    <span className="w-10 text-right font-bold">{sp.avg_pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
