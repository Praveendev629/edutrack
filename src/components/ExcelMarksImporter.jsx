import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, Upload, Download, Check, Trash2, Plus, X } from 'lucide-react';
import { api } from '../api';

export default function ExcelMarksImporter({
  selectedClass,
  subject,
  exams,
  students,
  onImported,
  onClose,
}) {
  const [examId, setExamId] = useState(exams[0]?.id ? String(exams[0].id) : '');

  useEffect(() => {
    if (exams.length > 0 && (!examId || !exams.some((e) => String(e.id) === String(examId)))) {
      setExamId(String(exams[0].id));
    }
  }, [exams]);
  const [maxMarks, setMaxMarks] = useState(100);
  const [topicColumns, setTopicColumns] = useState(
    subject?.topics?.length > 0 ? subject.topics.map((t) => t.name) : ['Overall']
  );
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleDownloadTemplate = () => {
    const cols = ['Roll No', 'Student Name', ...topicColumns];
    const dataRows = (students || []).map((st) => [
      st.roll_no,
      st.name,
      ...topicColumns.map(() => ''),
    ]);
    const ws = XLSX.utils.aoa_to_sheet([cols, ...dataRows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, subject?.name || 'Marks');
    XLSX.writeFile(wb, `${(selectedClass?.name || 'Class').replace(/\s+/g, '_')}_${subject?.name || 'Marks'}_Template.xlsx`);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setStatusMsg('');

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

      if (json.length === 0) {
        setStatusMsg('The uploaded Excel sheet is empty.');
        return;
      }

      const headers = Object.keys(json[0]);
      const rollKey =
        headers.find((h) => /roll|reg|id/i.test(h)) || headers[0];
      const nameKey =
        headers.find((h) => /name|student/i.test(h) && h !== rollKey) || headers[1] || headers[0];

      const detectedTopics = headers.filter((h) => h !== rollKey && h !== nameKey && !/max/i.test(h));
      const finalTopics = detectedTopics.length > 0 ? detectedTopics : ['Overall'];
      setTopicColumns(finalTopics);

      const parsedRows = json.map((item, idx) => {
        const topic_marks = {};
        for (const tp of finalTopics) {
          topic_marks[tp] = item[tp] !== undefined ? String(item[tp]) : '';
        }
        return {
          id: `row-${idx}-${Date.now()}`,
          roll_no: String(item[rollKey] ?? '').trim(),
          student_name: String(item[nameKey] ?? '').trim(),
          topic_marks,
        };
      });

      setRows(parsedRows);
      setStatusMsg(`Extracted ${parsedRows.length} student rows and ${finalTopics.length} mark column(s). You can edit any cell below before saving.`);
    } catch (err) {
      setStatusMsg(`Failed to parse Excel file: ${err.message}`);
    }
  };

  const handleCellChange = (rowId, field, value, topicName = null) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        if (topicName !== null) {
          return { ...r, topic_marks: { ...r.topic_marks, [topicName]: value } };
        }
        return { ...r, [field]: value };
      })
    );
  };

  const handleAddRow = () => {
    const emptyMarks = {};
    topicColumns.forEach((t) => (emptyMarks[t] = ''));
    setRows((prev) => [
      ...prev,
      { id: `row-new-${Date.now()}`, roll_no: '', student_name: '', topic_marks: emptyMarks },
    ]);
  };

  const handleSaveToDb = async () => {
    if (!examId) {
      setStatusMsg('Please select an examination first.');
      return;
    }
    if (rows.length === 0) {
      setStatusMsg('No rows to import.');
      return;
    }
    setSaving(true);
    setStatusMsg('');
    try {
      const res = await api.bulkImportMarks({
        class_id: selectedClass.id,
        subject_id: subject.id,
        examination_id: Number(examId),
        max_marks: Number(maxMarks),
        entries: rows,
      });
      setStatusMsg(
        `Saved ${res.importedCount} mark entries (${res.createdStudents} new students, ${res.createdTopics} new topics added)!`
      );
      onImported && (await onImported());
    } catch (err) {
      setStatusMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card-surface page-enter rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="h-5 w-5 text-[#16834A]" />
          <div>
            <h3 className="font-display text-lg font-bold">
              Excel Marks Upload &amp; Editor — {subject?.name}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Upload an Excel/CSV sheet to extract student names &amp; marks, edit cells inline, and save to database.
            </p>
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-black/5">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">Target Examination</label>
          <select
            value={examId}
            onChange={(e) => setExamId(e.target.value)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-sm outline-none"
          >
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">Max Marks</label>
          <input
            type="number"
            min="1"
            value={maxMarks}
            onChange={(e) => setMaxMarks(e.target.value)}
            className="w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-sm outline-none"
          />
        </div>

        <label className="btn-gold inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm shadow-xs">
          <Upload className="h-4 w-4" />
          <span>{fileName ? `Loaded: ${fileName}` : 'Upload Excel (.xlsx / .csv)'}</span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold hover:border-[#D9A52B]"
        >
          <Download className="h-3.5 w-3.5" />
          Download Sample Template
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#16834A]/30 bg-[#16834A]/10 px-4 py-2.5 text-sm font-medium text-[#064526] dark:text-[#4ADE80]">
          {statusMsg}
        </div>
      )}

      {/* Editable Extracted Table */}
      {rows.length > 0 && (
        <div className="space-y-3">
          <div className="max-h-96 overflow-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-[var(--bg-card-alt)] text-xs uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="px-3 py-2.5">Roll No</th>
                  <th className="px-3 py-2.5">Student Name</th>
                  {topicColumns.map((tp) => (
                    <th key={tp} className="px-3 py-2.5 text-center">
                      {tp}
                    </th>
                  ))}
                  <th className="px-3 py-2.5 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#D9A52B]/5">
                    <td className="px-2 py-1.5">
                      <input
                        value={row.roll_no}
                        onChange={(e) => handleCellChange(row.id, 'roll_no', e.target.value)}
                        className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-main)] px-2 py-1 text-xs font-mono outline-none focus:border-[#D9A52B]"
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <input
                        value={row.student_name}
                        onChange={(e) => handleCellChange(row.id, 'student_name', e.target.value)}
                        className="w-40 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-main)] px-2 py-1 text-xs font-semibold outline-none focus:border-[#D9A52B]"
                      />
                    </td>
                    {topicColumns.map((tp) => (
                      <td key={tp} className="px-2 py-1.5 text-center">
                        <input
                          type="number"
                          min="0"
                          max={maxMarks}
                          value={row.topic_marks[tp] ?? ''}
                          onChange={(e) => handleCellChange(row.id, null, e.target.value, tp)}
                          className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-main)] px-2 py-1 text-center text-xs font-bold outline-none focus:border-[#D9A52B]"
                        />
                      </td>
                    ))}
                    <td className="px-3 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                        className="rounded-lg p-1 text-[#DC2626] hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleAddRow}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-semibold hover:border-[#D9A52B]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Row
            </button>

            <button
              type="button"
              onClick={handleSaveToDb}
              disabled={saving}
              className="btn-forest inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm shadow-sm"
            >
              <Check className="h-4 w-4" />
              {saving ? 'Saving Marks...' : 'Save Extracted Marks to Database'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
