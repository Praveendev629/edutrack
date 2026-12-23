import React, { useEffect, useState } from 'react';
import { Sparkles, AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import { api } from '../api';

export default function AIRecommendationsView({ classes, initialClassId = '' }) {
  const [classId, setClassId] = useState(initialClassId || (classes[0]?.id ? String(classes[0].id) : '1'));
  const [data, setData] = useState(null);

  const load = async () => {
    if (!classId) return;
    const res = await api.getAiRecommendations(classId);
    setData(res);
  };

  useEffect(() => {
    load();
  }, [classId]);

  const handleToggleStatus = async (rec) => {
    const next = rec.status === 'Applied' ? 'Active' : 'Applied';
    await api.updateRecommendationStatus(rec.id, next);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-6 w-6 text-[#D9A52B]" />
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--text-main)]">
              AI Recommendations &amp; Early Warnings
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Dynamically generated from actual marks, topic mastery, and attendance trends
            </p>
          </div>
        </div>

        <select
          value={classId}
          onChange={(e) => setClassId(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-sm font-medium outline-none focus:border-[#D9A52B]"
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Dynamic Flexible Student Grouping */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {Object.entries(data?.groups || {}).map(([groupName, members]) => (
          <div key={groupName} className="card-surface rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold">{groupName}</span>
              <span className="rounded-full bg-[#064526] px-2.5 py-0.5 text-xs font-bold text-white dark:bg-[#D9A52B] dark:text-[#1E1A10]">
                {members.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Automatically updates as new assessment scores arrive
            </p>
          </div>
        ))}
      </div>

      {/* Recommendations & Practice Questions */}
      <div className="space-y-4">
        {(data?.recommendations || []).map((rec) => (
          <div key={rec.id} className="card-surface rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    rec.priority === 'High'
                      ? 'bg-[#FEE2E2] text-[#DC2626]'
                      : 'bg-[#FEF3C7] text-[#D9A52B]'
                  }`}
                >
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold">{rec.title}</h3>
                    <span className="rounded-full bg-[var(--bg-card-alt)] px-2.5 py-0.5 text-[11px] font-semibold">
                      {rec.category}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        rec.priority === 'High'
                          ? 'bg-[#FEE2E2] text-[#991B1B]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {rec.priority} Priority
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">{rec.recommendation_text}</p>
                </div>
              </div>

              <button
                onClick={() => handleToggleStatus(rec)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  rec.status === 'Applied'
                    ? 'bg-[#16834A] text-white'
                    : 'btn-gold'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {rec.status === 'Applied' ? 'Applied' : 'Mark Applied'}
              </button>
            </div>

            {rec.practice_questions?.length > 0 && (
              <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3.5">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#064526] dark:text-[#D9A52B]">
                  <HelpCircle className="h-3.5 w-3.5" />
                  Suggested Practice Questions &amp; Revision Prompts
                </p>
                <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--text-main)]">
                  {rec.practice_questions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
