import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, Pencil, Trash2, Search, ArrowRight } from 'lucide-react';
import { api } from '../api';

export default function ClassesManager({ onSelectClass, onClassesChanged }) {
  const [classes, setClasses] = useState([]);
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    department: 'CSE',
    year: 1,
    section: 'A',
    batch: '2026 - 2030',
  });
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const list = await api.getClasses(query);
      setClasses(list);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
  }, [query]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await api.updateClass(editingId, form);
        setEditingId(null);
      } else {
        await api.createClass(form);
      }
      setForm({ name: '', department: 'CSE', year: 1, section: 'A', batch: '2026 - 2030' });
      await load();
      onClassesChanged && onClassesChanged();
    } catch (e) {
      setError(e.message);
    }
  };

  const handleEdit = (cls) => {
    setEditingId(cls.id);
    setForm({
      name: cls.name,
      department: cls.department,
      year: cls.year,
      section: cls.section,
      batch: cls.batch,
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this class and all its student records?')) return;
    await api.deleteClass(id);
    await load();
    onClassesChanged && onClassesChanged();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-6 w-6 text-[#16834A]" />
          <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
            Classes Management
          </h1>
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter classes..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#D9A52B]"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FEE2E2] px-4 py-2 text-sm text-[#991B1B]">{error}</div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="card-surface h-fit space-y-3 rounded-2xl p-5 lg:col-span-4">
          <h2 className="font-display text-base font-bold">
            {editingId ? 'Edit Class' : 'Create New Class'}
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">Class Name</label>
            <input
              required
              type="text"
              placeholder="e.g. CSE - Year 3 Section A"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none focus:border-[#D9A52B]"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">Dept</label>
              <input
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">Year</label>
              <input
                type="number"
                min="1"
                max="4"
                required
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">Section</label>
              <input
                required
                value={form.section}
                onChange={(e) => setForm({ ...form, section: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">Batch</label>
            <input
              required
              value={form.batch}
              onChange={(e) => setForm({ ...form, batch: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button type="submit" className="btn-gold flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm">
              <Plus className="h-4 w-4" />
              {editingId ? 'Update Class' : 'Add Class'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm({ name: '', department: 'CSE', year: 1, section: 'A', batch: '2026 - 2030' });
                }}
                className="rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8">
          {classes.map((cls) => (
            <div key={cls.id} className="card-surface flex flex-col justify-between rounded-2xl p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold">{cls.name}</h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {cls.batch} • {cls.student_count} Students
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleEdit(cls)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-black/5 hover:text-[#064526]"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(cls.id)}
                      className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-[var(--bg-main)] p-2.5">
                    <span className="text-[var(--text-muted)]">Avg Attendance</span>
                    <p className="font-bold text-[#16834A]">{cls.avgAttendance}%</p>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-main)] p-2.5">
                    <span className="text-[var(--text-muted)]">Avg Performance</span>
                    <p className="font-bold text-[#D9A52B]">{cls.avgPerformance}%</p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => onSelectClass(cls)}
                className="btn-gold mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm"
              >
                <span>Open Class Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
