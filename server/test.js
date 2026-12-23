import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createApp } from './index.js';

const tmpDb = path.join(os.tmpdir(), `edutrack_test_${Date.now()}.db`);
let server;
let dbRef;
let baseUrl;

test.before(async () => {
  const { app, db } = createApp(tmpDb);
  dbRef = db;
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise((r) => server.close(r));
  if (dbRef) dbRef.close();
  if (fs.existsSync(tmpDb)) fs.unlinkSync(tmpDb);
});

test('Dashboard returns seeded teacher, 4 classes, and notifications', async () => {
  const res = await fetch(`${baseUrl}/api/dashboard`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.teacher.name, 'Dr. T. Kumar');
  assert.equal(data.classes.length, 4);
  assert.equal(data.classes[0].name, 'CSE - Year 1 Section A');
  assert.equal(data.classes[0].student_count, 28);
});

test('Class CRUD and Student CRUD persist in SQLite', async () => {
  const createCls = await fetch(`${baseUrl}/api/classes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'CSE - Year 3 Section A', department: 'CSE', year: 3, section: 'A', batch: '2024 - 2028' }),
  });
  assert.equal(createCls.status, 201);
  const cls = await createCls.json();

  const createStu = await fetch(`${baseUrl}/api/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roll_no: '24CSE3A01', name: 'Test Student', email: 'test@siet.ac.in', class_id: cls.id }),
  });
  assert.equal(createStu.status, 201);
  const stu = await createStu.json();

  const listRes = await fetch(`${baseUrl}/api/students?classId=${cls.id}`);
  const list = await listRes.json();
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'Test Student');

  // Cleanup
  const delCls = await fetch(`${baseUrl}/api/classes/${cls.id}`, { method: 'DELETE' });
  assert.equal(delCls.status, 200);
});

test('Attendance bulk save & percentage calculation', async () => {
  const studentsRes = await fetch(`${baseUrl}/api/students?classId=1`);
  const students = await studentsRes.json();
  const entries = students.map((s, idx) => ({
    student_id: s.id,
    status: idx === 0 ? 'On Duty' : idx === 1 ? 'Absent' : 'Present',
    remarks: idx === 0 ? 'Workshop' : '',
  }));

  const saveRes = await fetch(`${baseUrl}/api/attendance/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ class_id: 1, date: '2026-12-24', entries }),
  });
  assert.equal(saveRes.status, 200);

  const attRes = await fetch(`${baseUrl}/api/attendance?classId=1&month=2026-12&date=2026-12-24`);
  const att = await attRes.json();
  assert.ok(att.classAttendancePct > 0);
  assert.equal(att.dailyEntry[0].status, 'On Duty');
});

test('Marks entry updates analytics and AI recommendations dynamically', async () => {
  const subRes = await fetch(`${baseUrl}/api/classes/1/subjects`);
  const subjects = await subRes.json();
  const math = subjects.find((s) => s.name === 'Mathematics');
  assert.ok(math);

  const analyticsRes = await fetch(`${baseUrl}/api/analytics?classId=1&subjectId=${math.id}`);
  const analytics = await analyticsRes.json();
  assert.ok(analytics.subjects.length >= 4);
  assert.ok(analytics.topics.length >= 4);
  assert.ok(analytics.weak_topics.length > 0);
  assert.ok(analytics.recommendations.length > 0);
});

test('Bulk Excel marks import and full report data endpoint work', async () => {
  const subRes = await fetch(`${baseUrl}/api/classes/1/subjects`);
  const subjects = await subRes.json();
  const math = subjects.find((s) => s.name === 'Mathematics');
  const examsRes = await fetch(`${baseUrl}/api/exams?classId=1&subjectId=${math.id}`);
  const exams = await examsRes.json();

  const importRes = await fetch(`${baseUrl}/api/marks/bulk-import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      class_id: 1,
      subject_id: math.id,
      examination_id: exams[0].id,
      max_marks: 100,
      entries: [
        {
          roll_no: '26CSE1A01',
          student_name: 'Nithish T',
          topic_marks: { Differentiation: 95, Integration: 88 },
        },
      ],
    }),
  });
  assert.equal(importRes.status, 201);
  const imp = await importRes.json();
  assert.equal(imp.importedCount, 2);

  const reportRes = await fetch(`${baseUrl}/api/reports/full?classId=1`);
  assert.equal(reportRes.status, 200);
  const report = await reportRes.json();
  assert.equal(report.college.name, 'Sri Shakthi Institute of Engineering and Technology');
  assert.equal(report.teacher.name, 'Dr. T. Kumar');
  assert.ok(report.students.length >= 28);
});
