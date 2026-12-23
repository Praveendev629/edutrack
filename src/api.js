const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err.error) msg = err.error;
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  getDashboard: () => request('/dashboard'),
  search: (q) => request(`/search?q=${encodeURIComponent(q)}`),

  getClasses: (q = '') => request(`/classes${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  createClass: (data) => request('/classes', { method: 'POST', body: JSON.stringify(data) }),
  updateClass: (id, data) => request(`/classes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteClass: (id) => request(`/classes/${id}`, { method: 'DELETE' }),
  getClassSummary: (id) => request(`/classes/${id}/summary`),

  getStudents: (classId = '', q = '') => {
    const p = new URLSearchParams();
    if (classId) p.set('classId', classId);
    if (q) p.set('q', q);
    return request(`/students?${p.toString()}`);
  },
  createStudent: (data) => request('/students', { method: 'POST', body: JSON.stringify(data) }),
  updateStudent: (id, data) => request(`/students/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteStudent: (id) => request(`/students/${id}`, { method: 'DELETE' }),
  getStudentProfile: (id) => request(`/students/${id}/profile`),

  getAttendance: (classId, month, date = '', studentId = '') => {
    const p = new URLSearchParams({ classId, month });
    if (date) p.set('date', date);
    if (studentId) p.set('studentId', studentId);
    return request(`/attendance?${p.toString()}`);
  },
  saveAttendanceBulk: (data) => request('/attendance/bulk', { method: 'POST', body: JSON.stringify(data) }),
  getAttendanceExportUrl: (classId, month) => `${BASE}/attendance/export?classId=${classId}&month=${month}`,

  getSubjects: (classId) => request(`/classes/${classId}/subjects`),
  createSubject: (data) => request('/subjects', { method: 'POST', body: JSON.stringify(data) }),
  createTopic: (data) => request('/topics', { method: 'POST', body: JSON.stringify(data) }),
  getExams: (classId, subjectId = '') => {
    const p = new URLSearchParams({ classId });
    if (subjectId) p.set('subjectId', subjectId);
    return request(`/exams?${p.toString()}`);
  },
  createExam: (data) => request('/exams', { method: 'POST', body: JSON.stringify(data) }),
  getMarks: (params) => {
    const p = new URLSearchParams(params);
    return request(`/marks?${p.toString()}`);
  },
  saveMark: (data) => request('/marks', { method: 'POST', body: JSON.stringify(data) }),
  bulkImportMarks: (data) => request('/marks/bulk-import', { method: 'POST', body: JSON.stringify(data) }),
  deleteMark: (id) => request(`/marks/${id}`, { method: 'DELETE' }),

  getAnalytics: (classId, subjectId = '', studentId = '') => {
    const p = new URLSearchParams({ classId });
    if (subjectId) p.set('subjectId', subjectId);
    if (studentId) p.set('studentId', studentId);
    return request(`/analytics?${p.toString()}`);
  },
  getAiRecommendations: (classId) => request(`/ai-recommendations?classId=${classId}`),
  updateRecommendationStatus: (id, status) =>
    request(`/ai-recommendations/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  getReportExportUrl: (classId) => `${BASE}/reports/export?classId=${classId}`,
  getFullReportData: (classId) => request(`/reports/full?classId=${classId}`),
};
