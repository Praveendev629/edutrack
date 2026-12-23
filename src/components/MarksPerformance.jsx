import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  AlertTriangle,
  Star,
  Plus,
  Trash2,
  CheckCircle2,
  BookOpen,
  FileSpreadsheet,
  FileText,
  FileType,
  Download,
  ChevronDown,
} from 'lucide-react';
import { api } from '../api';
import SelectDropdown from './SelectDropdown';
import ExcelMarksImporter from './ExcelMarksImporter';
import { exportToExcel, exportToPdf, exportToWord } from '../utils/exportUtils';

const BAR_COLORS = ['#064526', '#16834A', '#D9A52B', '#064526', '#16834A'];

export default function MarksPerformance({
  selectedClass,
  initialStudentId = '',
  onNavigateAi,
}) {
  const [tab, setTab] = useState('subject'); // subject | topic | gaps | manage
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId);
  const [students, setStudents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [exams, setExams] = useState([]);
  const [marksList, setMarksList] = useState([]);
  const [filterExamId, setFilterExamId] = useState('');
  const [filterStudentQuery, setFilterStudentQuery] = useState('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  // Mark entry form
  const [markForm, setMarkForm] = useState({
    student_id: '',
    examination_id: '',
    topic_id: '',
    marks_obtained: '',
    max_marks: 100,
  });
  const [examForm, setExamForm] = useState({ name: '', exam_type: 'Internal', date: '2026-12-23', max_marks: 100 });
  const [feedback, setFeedback] = useState('');

  const loadAll = async () => {
    if (!selectedClass?.id) return;
    try {
      const [subs, stus] = await Promise.all([
        api.getSubjects(selectedClass.id),
        api.getStudents(selectedClass.id),
      ]);
      setSubjects(subs);
      setStudents(stus);
      const subId = selectedSubjectId || (subs[0]?.id ? String(subs[0].id) : '');
      if (!selectedSubjectId && subId) setSelectedSubjectId(subId);

      const [an, ex, mk] = await Promise.all([
        api.getAnalytics(selectedClass.id, subId, selectedStudentId),
        api.getExams(selectedClass.id, subId),
        api.getMarks({
          classId: selectedClass.id,
          ...(subId ? { subjectId: subId } : {}),
          ...(selectedStudentId ? { studentId: selectedStudentId } : {}),
          ...(filterExamId ? { examId: filterExamId } : {}),
        }),
      ]);
      setAnalytics(an);
      setExams(ex);
      setMarksList(mk);

      if (stus.length > 0 && !markForm.student_id) {
        setMarkForm((f) => ({ ...f, student_id: String(stus[0].id) }));
      }
      if (ex.length > 0 && !markForm.examination_id) {
        setMarkForm((f) => ({ ...f, examination_id: String(ex[0].id) }));
      }
    } catch (err) {
      setFeedback(err.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, [selectedClass?.id, selectedSubjectId, selectedStudentId, filterExamId]);

  const currentSubject = subjects.find((s) => String(s.id) === String(selectedSubjectId));

  const handleSaveMark = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      await api.saveMark({
        student_id: Number(markForm.student_id),
        examination_id: Number(markForm.examination_id),
        subject_id: Number(selectedSubjectId),
        topic_id: markForm.topic_id ? Number(markForm.topic_id) : null,
        marks_obtained: Number(markForm.marks_obtained),
        max_marks: Number(markForm.max_marks),
      });
      setFeedback('Marks saved and analytics updated!');
      setMarkForm((f) => ({ ...f, marks_obtained: '' }));
      await loadAll();
    } catch (err) {
      setFeedback(`Error: ${err.message}`);
    }
  };

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      const created = await api.createExam({
        ...examForm,
        class_id: selectedClass.id,
        subject_id: Number(selectedSubjectId),
      });
      setExamForm({ name: '', exam_type: 'Internal', date: '2026-12-23', max_marks: 100 });
      if (created?.id) {
        setMarkForm((f) => ({ ...f, examination_id: String(created.id) }));
      }
      setFeedback(`Examination "${created?.name || 'New Exam'}" created and selected.`);
      await loadAll();
    } catch (err) {
      setFeedback(`Error: ${err.message}`);
    }
  };

  const handleQuickExport = async (type) => {
    try {
      const reportData = await api.getFullReportData(selectedClass.id);
      if (type === 'pdf') await exportToPdf(reportData);
      else if (type === 'word') await exportToWord(reportData);
      else if (type === 'excel') exportToExcel(reportData);
    } catch (err) {
      setFeedback(`Export error: ${err.message}`);
    }
  };

  const handleDeleteMark = async (id) => {
    try {
      await api.deleteMark(id);
      await loadAll();
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const weakTopicNames = (analytics?.weak_topics || []).map((t) => t.topic_name).join(', ');

  return (
    <div className="space-y-5">
      {/* Header Row: Title + Filters + Single Export Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="h-6 w-6 text-[#16834A]" />
          <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
            Marks &amp; Performance
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SelectDropdown
            searchable
            searchPlaceholder="Search student..."
            value={selectedStudentId}
            onChange={setSelectedStudentId}
            options={[
              { value: '', label: 'All Students' },
              ...students.map((st) => ({
                value: String(st.id),
                label: `${st.name} (${st.roll_no})`,
              })),
            ]}
          />

          <SelectDropdown
            value={selectedSubjectId}
            onChange={(val) => {
              setSelectedSubjectId(val);
              setFilterExamId('');
              setMarkForm((f) => ({ ...f, topic_id: '', examination_id: '' }));
            }}
            options={subjects.map((sub) => ({
              value: String(sub.id),
              label: sub.name,
            }))}
          />

          {/* Unified Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setExportMenuOpen((o) => !o)}
              className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm shadow-xs"
            >
              <Download className="h-4 w-4" />
              <span>Export</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  exportMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div
              className={`absolute right-0 z-40 mt-1.5 w-48 origin-top rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 shadow-xl transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                exportMenuOpen
                  ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                  : 'pointer-events-none -translate-y-1.5 scale-95 opacity-0'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  handleQuickExport('pdf');
                }}
                className="nav-line-hover flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-[var(--text-main)] hover:bg-[#D9A52B]/10"
              >
                <FileType className="h-4 w-4 text-[#D9A52B]" />
                <span>Export as PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  handleQuickExport('word');
                }}
                className="nav-line-hover flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-[var(--text-main)] hover:bg-[#D9A52B]/10"
              >
                <FileText className="h-4 w-4 text-[#064526] dark:text-[#66B2D8]" />
                <span>Export as Word</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  handleQuickExport('excel');
                }}
                className="nav-line-hover flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-[var(--text-main)] hover:bg-[#D9A52B]/10"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#16834A]" />
                <span>Export as Excel</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Clean Single-Bar Segmented Navigation */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1 shadow-xs">
        {[
          { id: 'subject', label: 'Subject-wise' },
          { id: 'topic', label: 'Topic-wise' },
          { id: 'gaps', label: 'Learning Gaps' },
          { id: 'manage', label: 'Enter Marks' },
          { id: 'excel', label: 'Excel Upload' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-all duration-200 ${
              tab === t.id
                ? 'bg-[#D9A52B] text-[#1E1A10] shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-black/5 hover:text-[var(--text-main)] dark:hover:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#16834A]/30 bg-[#16834A]/10 px-4 py-2.5 text-sm font-medium text-[#064526] dark:text-[#4ADE80]">
          {feedback}
        </div>
      )}

      <div key={tab} className="page-enter space-y-5">
      {tab === 'subject' && (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Left: Subject-wise Bar Chart */}
            <div className="card-surface rounded-2xl p-6">
              <h2 className="mb-4 font-display text-base font-bold text-[var(--text-main)]">
                Subject-wise Performance
              </h2>

              <div className="relative flex h-60 items-end justify-around gap-4 border-b border-l border-[var(--border-subtle)] pl-8 pr-4">
                {/* Y-axis guide labels */}
                <div className="pointer-events-none absolute left-1 top-0 bottom-0 flex flex-col justify-between text-[10px] text-[var(--text-muted)]">
                  <span>100</span>
                  <span>80</span>
                  <span>60</span>
                  <span>40</span>
                  <span>20</span>
                  <span>0</span>
                </div>

                {(analytics?.subjects || []).map((sub, idx) => {
                  const pct = Math.min(100, Math.max(0, Math.round(sub.avg_pct || 0)));
                  const color = BAR_COLORS[idx % BAR_COLORS.length];
                  return (
                    <button
                      key={sub.subject_id}
                      onClick={() => setSelectedSubjectId(String(sub.subject_id))}
                      className="group relative flex h-full flex-1 items-end justify-center"
                      title={`Click to view ${sub.name} topics`}
                    >
                      <div
                        className="relative w-full max-w-[54px] rounded-t-lg transition-all duration-300 group-hover:opacity-90"
                        style={{
                          height: `${Math.max(4, pct)}%`,
                          backgroundColor: color,
                        }}
                      >
                        <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-bold text-[var(--text-main)]">
                          {pct}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 flex justify-around pl-8 pr-4">
                {(analytics?.subjects || []).map((sub) => (
                  <span
                    key={sub.subject_id}
                    className={`flex-1 truncate text-center text-xs font-semibold ${
                      String(sub.subject_id) === String(selectedSubjectId)
                        ? 'text-[#064526] dark:text-[#D9A52B] underline'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {sub.name === 'Mathematics' ? 'Maths' : sub.name}
                  </span>
                ))}
              </div>
            </div>

            {/* Right: Topic-wise Horizontal Progress Bars */}
            <div className="card-surface rounded-2xl p-6">
              <h2 className="mb-5 font-display text-base font-bold text-[var(--text-main)]">
                {currentSubject?.name || 'Subject'} - Topic-wise
              </h2>

              <div className="space-y-5">
                {(analytics?.topics || []).map((tp) => {
                  const pct = Math.min(100, Math.max(0, Math.round(tp.avg_pct || 0)));
                  const isWeak = pct < 65;
                  return (
                    <div key={tp.topic_id}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="font-medium text-[var(--text-main)]">{tp.topic_name}</span>
                        <span className="font-bold text-[var(--text-main)]">{pct}%</span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-card-alt)]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: isWeak ? '#D9A52B' : '#16834A',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
                {(analytics?.topics || []).length === 0 && (
                  <p className="text-sm text-[var(--text-muted)]">No topic marks recorded yet.</p>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Callout Cards matching reference */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex items-start gap-3.5 rounded-2xl border border-[#F5C2C2] bg-[#FDECEC] p-4 dark:border-[#7F1D1D] dark:bg-[#3A1B1B]">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[#DC2626]" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#991B1B] dark:text-[#FCA5A5]">
                  Learning Gaps Identified
                </h3>
                <p className="mt-0.5 text-sm text-[#7F1D1D] dark:text-[#FECACA]">
                  {weakTopicNames
                    ? `Focus on: ${weakTopicNames}`
                    : 'All topics in this subject are above the 65% benchmark!'}
                </p>
              </div>
            </div>

            <button
              onClick={onNavigateAi}
              className="flex items-start gap-3.5 rounded-2xl border border-[#EED99C] bg-[#FDF6E2] p-4 text-left transition-all hover:border-[#D9A52B] dark:border-[#5C4918] dark:bg-[#332911]"
            >
              <Star className="mt-0.5 h-6 w-6 shrink-0 fill-[#D9A52B] text-[#D9A52B]" />
              <div>
                <h3 className="font-display text-sm font-bold text-[#7C5A10] dark:text-[#FCD34D]">
                  AI Recommendation
                </h3>
                <p className="mt-0.5 text-sm text-[#6B4E10] dark:text-[#FDE68A]">
                  Provide practice questions &amp; revision notes. (Click to view tailored plan)
                </p>
              </div>
            </button>
          </div>
        </>
      )}

      {tab === 'topic' && (
        <div className="card-surface rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">
            Detailed Topic Mastery — {currentSubject?.name}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {(analytics?.topics || []).map((tp) => {
              const pct = Math.round(tp.avg_pct || 0);
              const strong = pct >= 75;
              const weak = pct < 65;
              return (
                <div
                  key={tp.topic_id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{tp.topic_name}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        strong
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : weak
                          ? 'bg-[#FEE2E2] text-[#991B1B]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {strong ? 'Strong' : weak ? 'Needs Focus' : 'Developing'} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: weak ? '#D9A52B' : '#16834A',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'gaps' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {Object.entries(analytics?.groups || {}).map(([groupName, members]) => (
            <div key={groupName} className="card-surface rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[var(--text-main)]">
                  {groupName}
                </h3>
                <span className="rounded-full bg-[#D9A52B]/20 px-2.5 py-0.5 text-xs font-bold text-[#064526] dark:text-[#D9A52B]">
                  {members.length}
                </span>
              </div>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {members.map((m) => (
                  <div
                    key={m.student_id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-main)]">{m.name}</p>
                      <p className="text-[var(--text-muted)]">
                        {m.roll_no} • Att: {m.attendance_pct}%
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{m.avg_score}%</p>
                      {m.declining && (
                        <span className="text-[10px] font-semibold text-[#DC2626]">
                          ↓ {Math.abs(m.trend_delta)}% drop
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {members.length === 0 && (
                  <p className="text-xs text-[var(--text-muted)]">No students in this group.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'manage' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Forms */}
          <div className="space-y-5 lg:col-span-5">
            <form onSubmit={handleSaveMark} className="card-surface rounded-2xl p-5 space-y-3">
              <h3 className="flex items-center gap-2 font-display text-base font-bold">
                <CheckCircle2 className="h-4 w-4 text-[#16834A]" />
                Enter / Update Student Marks
              </h3>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                  Student
                </label>
                <SelectDropdown
                  className="w-full"
                  searchable
                  searchPlaceholder="Search student name or roll..."
                  value={markForm.student_id}
                  onChange={(val) => setMarkForm({ ...markForm, student_id: val })}
                  options={students.map((s) => ({
                    value: String(s.id),
                    label: `${s.name} (${s.roll_no})`,
                  }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                    Examination
                  </label>
                  <select
                    required
                    value={markForm.examination_id}
                    onChange={(e) => setMarkForm({ ...markForm, examination_id: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
                  >
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                    Topic
                  </label>
                  <select
                    required
                    value={markForm.topic_id}
                    onChange={(e) => setMarkForm({ ...markForm, topic_id: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
                  >
                    <option value="">Select Topic</option>
                    {(currentSubject?.topics || []).map((tp) => (
                      <option key={tp.id} value={tp.id}>
                        {tp.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                    Marks Obtained
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={markForm.max_marks}
                    required
                    value={markForm.marks_obtained}
                    onChange={(e) => setMarkForm({ ...markForm, marks_obtained: e.target.value })}
                    placeholder="e.g. 84"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                    Max Marks
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={markForm.max_marks}
                    onChange={(e) => setMarkForm({ ...markForm, max_marks: e.target.value })}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              <button type="submit" className="btn-gold w-full rounded-xl py-2.5 text-sm">
                Save Mark &amp; Recalculate AI
              </button>
            </form>

            <form onSubmit={handleCreateExam} className="card-surface rounded-2xl p-5 space-y-3">
              <h3 className="flex items-center gap-2 font-display text-base font-bold">
                <BookOpen className="h-4 w-4 text-[#D9A52B]" />
                Create New Examination
              </h3>
              <input
                type="text"
                required
                placeholder="Exam Name (e.g. Model Exam 1)"
                value={examForm.name}
                onChange={(e) => setExamForm({ ...examForm, name: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={examForm.date}
                  onChange={(e) => setExamForm({ ...examForm, date: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
                />
                <input
                  type="number"
                  required
                  min="1"
                  value={examForm.max_marks}
                  onChange={(e) => setExamForm({ ...examForm, max_marks: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm outline-none"
                />
              </div>
              <button type="submit" className="btn-forest inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-sm">
                <Plus className="h-4 w-4" /> Add Examination
              </button>
            </form>
          </div>

          {/* Marks Table */}
          <div className="card-surface overflow-hidden rounded-2xl lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-5 py-3.5">
              <h3 className="font-display text-base font-bold">
                Recorded Marks ({marksList.filter((m) => !filterStudentQuery.trim() || m.student_name.toLowerCase().includes(filterStudentQuery.trim().toLowerCase()) || (m.roll_no || '').toLowerCase().includes(filterStudentQuery.trim().toLowerCase())).length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={filterStudentQuery}
                  onChange={(e) => setFilterStudentQuery(e.target.value)}
                  placeholder="Filter student..."
                  className="w-36 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-1.5 text-xs outline-none focus:border-[#D9A52B]"
                />
                <SelectDropdown
                  value={filterExamId}
                  onChange={setFilterExamId}
                  options={[
                    { value: '', label: 'All Exams' },
                    ...exams.map((ex) => ({ value: String(ex.id), label: ex.name })),
                  ]}
                />
              </div>
            </div>
            <div className="max-h-[460px] overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-[var(--bg-card-alt)] text-xs uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Exam</th>
                    <th className="px-3 py-2.5">Topic</th>
                    <th className="px-3 py-2.5 text-center">Score</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {marksList
                    .filter(
                      (m) =>
                        !filterStudentQuery.trim() ||
                        m.student_name.toLowerCase().includes(filterStudentQuery.trim().toLowerCase()) ||
                        (m.roll_no || '').toLowerCase().includes(filterStudentQuery.trim().toLowerCase())
                    )
                    .map((m) => (
                    <tr key={m.id} className="hover:bg-black/5">
                      <td className="px-4 py-2 font-medium">{m.student_name}</td>
                      <td className="px-3 py-2 text-xs text-[var(--text-muted)]">{m.exam_name}</td>
                      <td className="px-3 py-2 text-xs">{m.topic_name || 'Overall'}</td>
                      <td className="px-3 py-2 text-center font-bold">
                        {m.marks_obtained}/{m.max_marks}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => handleDeleteMark(m.id)}
                          className="rounded-lg p-1 text-[#DC2626] hover:bg-[#FEE2E2]"
                          title="Delete mark"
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
      )}

      {tab === 'excel' && (
        <ExcelMarksImporter
          selectedClass={selectedClass}
          subject={currentSubject}
          exams={exams}
          students={students}
          onImported={loadAll}
        />
      )}
      </div>
    </div>
  );
}
