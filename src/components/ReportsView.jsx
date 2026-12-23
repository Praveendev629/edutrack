import React, { useEffect, useState } from 'react';
import { FileText, Download, Printer, FileSpreadsheet, FileType } from 'lucide-react';
import { api } from '../api';
import SelectDropdown from './SelectDropdown';
import { exportToExcel, exportToPdf, exportToWord } from '../utils/exportUtils';

export default function ReportsView({ classes, initialClassId = '' }) {
  const [classId, setClassId] = useState(initialClassId || (classes[0]?.id ? String(classes[0].id) : '1'));
  const [reportData, setReportData] = useState(null);
  const [exporting, setExporting] = useState('');

  useEffect(() => {
    if (!classId) return;
    api.getFullReportData(classId).then(setReportData).catch(() => {});
  }, [classId]);

  const handleExport = async (type) => {
    if (!reportData) return;
    setExporting(type);
    try {
      if (type === 'pdf') await exportToPdf(reportData);
      else if (type === 'word') await exportToWord(reportData);
      else if (type === 'excel') exportToExcel(reportData);
    } finally {
      setExporting('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FileText className="h-6 w-6 text-[#16834A]" />
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
              Academic &amp; Attendance Reports
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Exports include SIET College Logo, College Name, Staff Details &amp; Full Analytics
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SelectDropdown
            value={classId}
            onChange={setClassId}
            options={classes.map((c) => ({ value: String(c.id), label: c.name }))}
          />

          <button
            onClick={() => handleExport('pdf')}
            disabled={!reportData || exporting === 'pdf'}
            className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm shadow-xs"
          >
            <FileType className="h-4 w-4" />
            {exporting === 'pdf' ? 'Generating...' : 'Export PDF'}
          </button>

          <button
            onClick={() => handleExport('word')}
            disabled={!reportData || exporting === 'word'}
            className="btn-forest inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm shadow-xs"
          >
            <FileText className="h-4 w-4" />
            {exporting === 'word' ? 'Generating...' : 'Export Word (.docx)'}
          </button>

          <button
            onClick={() => handleExport('excel')}
            disabled={!reportData || exporting === 'excel'}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16834A] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#126B3C]"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel (.xlsx)
          </button>

          <a
            href={api.getAttendanceExportUrl(classId, '2026-12')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold hover:border-[#D9A52B]"
          >
            <Download className="h-3.5 w-3.5" />
            Attendance CSV
          </a>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold hover:border-[#D9A52B]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Report Header Preview Card */}
      {reportData && (
        <div className="card-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <div className="flex items-center gap-4">
            <img src="/logo.png" alt="SIET Logo" className="h-16 w-auto object-contain" />
            <div>
              <h2 className="font-display text-base font-bold text-[#064526] dark:text-[#E6B840]">
                {reportData.college?.name}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {reportData.college?.location} • Faculty: <strong>{reportData.teacher?.name}</strong> ({reportData.teacher?.department})
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Class: <strong>{reportData.classInfo?.name}</strong> • Batch: {reportData.classInfo?.batch}
              </p>
            </div>
          </div>

          <div className="flex gap-4 text-center text-xs">
            <div className="rounded-xl bg-[var(--bg-main)] px-3.5 py-2">
              <p className="font-bold text-base">{reportData.stats?.totalStudents}</p>
              <p className="text-[var(--text-muted)]">Students</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-main)] px-3.5 py-2">
              <p className="font-bold text-base text-[#16834A]">{reportData.stats?.avgAttendance}%</p>
              <p className="text-[var(--text-muted)]">Attendance</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-main)] px-3.5 py-2">
              <p className="font-bold text-base text-[#D9A52B]">{reportData.stats?.avgPerformance}%</p>
              <p className="text-[var(--text-muted)]">Performance</p>
            </div>
          </div>
        </div>
      )}

      <div className="card-surface overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-card-alt)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3">Roll No</th>
                <th className="px-4 py-3">Student Name</th>
                <th className="px-4 py-3 text-center">Avg Score</th>
                <th className="px-4 py-3 text-center">Attendance</th>
                <th className="px-5 py-3">Learning Support Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {(reportData?.students || []).map((st) => (
                <tr key={st.student_id}>
                  <td className="px-5 py-2.5 font-mono text-xs text-[var(--text-muted)]">{st.roll_no}</td>
                  <td className="px-4 py-2.5 font-semibold">{st.name}</td>
                  <td className="px-4 py-2.5 text-center font-bold">{st.avg_score}%</td>
                  <td className="px-4 py-2.5 text-center">{st.attendance_pct}%</td>
                  <td className="px-5 py-2.5">
                    <span
                      className={`inline-block rounded-full px-3 py-0.5 text-xs font-semibold ${
                        st.learning_group.startsWith('Excelling')
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : st.learning_group.startsWith('Progressing')
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#FEE2E2] text-[#991B1B]'
                      }`}
                    >
                      {st.learning_group}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
