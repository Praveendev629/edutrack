import express from 'express';
import { analyzeClassPerformance, syncAiRecommendationsToDb } from './aiEngine.js';

export function createApiRouter(db) {
  const router = express.Router();

  // Helper: compute class KPIs
  function getClassStats(classId) {
    const totalStudents = db
      .prepare('SELECT COUNT(*) as c FROM students WHERE class_id = ?')
      .get(classId).c;

    const att = db
      .prepare(
        `SELECT COUNT(*) as total,
                SUM(CASE WHEN status IN ('Present', 'On Duty') THEN 1 ELSE 0 END) as present
         FROM attendance_records WHERE class_id = ?`
      )
      .get(classId);
    const avgAttendance = att.total > 0 ? Math.round((att.present * 100) / att.total) : 100;

    const perf = db
      .prepare(
        `SELECT ROUND(AVG((m.marks_obtained * 100.0) / NULLIF(m.max_marks, 0)), 0) as avg_perf
         FROM marks m
         JOIN examinations e ON m.examination_id = e.id
         WHERE e.class_id = ?`
      )
      .get(classId);
    const avgPerformance = perf?.avg_perf ?? 0;

    const analysis = analyzeClassPerformance(db, classId);
    return {
      totalStudents,
      avgAttendance,
      avgPerformance,
      needAttention: analysis.need_attention_count,
    };
  }

  // GET /api/dashboard
  router.get('/dashboard', (req, res) => {
    try {
      const teacher = db.prepare('SELECT * FROM teachers LIMIT 1').get();
      const classes = db.prepare('SELECT * FROM classes ORDER BY year ASC, section ASC, id ASC').all();

      const enrichedClasses = classes.map((c) => {
        const stats = getClassStats(c.id);
        return { ...c, student_count: stats.totalStudents, ...stats };
      });

      // Real notifications from low attendance & early warnings
      const notifications = [];
      for (const c of enrichedClasses) {
        if (c.needAttention > 0) {
          notifications.push({
            id: `class-att-${c.id}`,
            title: `${c.needAttention} student${c.needAttention > 1 ? 's' : ''} need attention in ${c.name}`,
            type: 'warning',
            classId: c.id,
            time: 'Updated live',
          });
        }
      }

      res.json({ teacher, classes: enrichedClasses, notifications });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/search
  router.get('/search', (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q) return res.json({ classes: [], students: [] });
      const like = `%${q}%`;
      const classes = db
        .prepare('SELECT * FROM classes WHERE name LIKE ? OR department LIKE ? LIMIT 8')
        .all(like, like);
      const students = db
        .prepare(
          `SELECT s.*, c.name as class_name
           FROM students s
           JOIN classes c ON s.class_id = c.id
           WHERE s.name LIKE ? OR s.roll_no LIKE ? OR s.email LIKE ?
           LIMIT 12`
        )
        .all(like, like, like);
      res.json({ classes, students });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // CLASSES CRUD
  router.get('/classes', (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      let classes;
      if (q) {
        const like = `%${q}%`;
        classes = db
          .prepare('SELECT * FROM classes WHERE name LIKE ? OR department LIKE ? OR batch LIKE ? ORDER BY year, section')
          .all(like, like, like);
      } else {
        classes = db.prepare('SELECT * FROM classes ORDER BY year, section, id').all();
      }
      const result = classes.map((c) => ({
        ...c,
        student_count: db.prepare('SELECT COUNT(*) as c FROM students WHERE class_id = ?').get(c.id).c,
        ...getClassStats(c.id),
      }));
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/classes', (req, res) => {
    try {
      const { name, department = 'CSE', year = 1, section = 'A', batch = '2026 - 2030', semester = 'This Semester' } =
        req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ error: 'Class name is required.' });
      }
      const teacher = db.prepare('SELECT id FROM teachers LIMIT 1').get();
      const info = db
        .prepare(
          `INSERT INTO classes (name, department, year, section, batch, semester, teacher_id)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(name.trim(), department.trim(), Number(year), section.trim(), batch.trim(), semester.trim(), teacher.id);
      const created = db.prepare('SELECT * FROM classes WHERE id = ?').get(info.lastInsertRowid);
      res.status(201).json({ ...created, student_count: 0, totalStudents: 0, avgAttendance: 100, avgPerformance: 0, needAttention: 0 });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/classes/:id', (req, res) => {
    try {
      const { name, department, year, section, batch, semester } = req.body;
      if (!name || !name.trim()) return res.status(400).json({ error: 'Class name is required.' });
      db.prepare(
        `UPDATE classes SET name = ?, department = ?, year = ?, section = ?, batch = ?, semester = ? WHERE id = ?`
      ).run(name.trim(), department, Number(year), section, batch, semester || 'This Semester', req.params.id);
      const updated = db.prepare('SELECT * FROM classes WHERE id = ?').get(req.params.id);
      if (!updated) return res.status(404).json({ error: 'Class not found.' });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/classes/:id', (req, res) => {
    try {
      const info = db.prepare('DELETE FROM classes WHERE id = ?').run(req.params.id);
      if (info.changes === 0) return res.status(404).json({ error: 'Class not found.' });
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/classes/:id/summary', (req, res) => {
    try {
      const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(req.params.id);
      if (!cls) return res.status(404).json({ error: 'Class not found.' });
      const stats = getClassStats(cls.id);
      res.json({ class: cls, stats });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // STUDENTS CRUD
  router.get('/students', (req, res) => {
    try {
      const { classId, q } = req.query;
      let sql = `
        SELECT s.*, c.name as class_name
        FROM students s
        JOIN classes c ON s.class_id = c.id
        WHERE 1=1
      `;
      const params = [];
      if (classId) {
        sql += ' AND s.class_id = ?';
        params.push(Number(classId));
      }
      if (q && String(q).trim()) {
        const like = `%${String(q).trim()}%`;
        sql += ' AND (s.name LIKE ? OR s.roll_no LIKE ? OR s.email LIKE ?)';
        params.push(like, like, like);
      }
      sql += ' ORDER BY s.class_id ASC, s.id ASC';

      const students = db.prepare(sql).all(...params);
      const enriched = students.map((st) => {
        const att = db
          .prepare(
            `SELECT COUNT(*) as total,
                    SUM(CASE WHEN status IN ('Present', 'On Duty') THEN 1 ELSE 0 END) as present
             FROM attendance_records WHERE student_id = ?`
          )
          .get(st.id);
        const attPct = att.total > 0 ? Math.round((att.present * 100) / att.total) : 100;

        const perf = db
          .prepare(
            `SELECT ROUND(AVG((marks_obtained * 100.0) / NULLIF(max_marks, 0)), 1) as avg_score
             FROM marks WHERE student_id = ?`
          )
          .get(st.id);
        return {
          ...st,
          attendance_pct: attPct,
          avg_performance: perf?.avg_score ?? 0,
        };
      });

      res.json(enriched);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/students', (req, res) => {
    try {
      const { roll_no, name, email = '', phone = '', class_id } = req.body;
      if (!roll_no || !name || !class_id) {
        return res.status(400).json({ error: 'Roll number, student name, and class are required.' });
      }
      const info = db
        .prepare('INSERT INTO students (roll_no, name, email, phone, class_id) VALUES (?, ?, ?, ?, ?)')
        .run(roll_no.trim(), name.trim(), email.trim(), phone.trim(), Number(class_id));
      const created = db.prepare('SELECT * FROM students WHERE id = ?').get(info.lastInsertRowid);
      res.status(201).json(created);
    } catch (err) {
      if (err.message.includes('UNIQUE')) {
        return res.status(409).json({ error: 'A student with this roll number already exists in this class.' });
      }
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/students/:id', (req, res) => {
    try {
      const { roll_no, name, email = '', phone = '', class_id } = req.body;
      if (!roll_no || !name || !class_id) {
        return res.status(400).json({ error: 'Roll number, name, and class are required.' });
      }
      const info = db
        .prepare('UPDATE students SET roll_no = ?, name = ?, email = ?, phone = ?, class_id = ? WHERE id = ?')
        .run(roll_no.trim(), name.trim(), email.trim(), phone.trim(), Number(class_id), req.params.id);
      if (info.changes === 0) return res.status(404).json({ error: 'Student not found.' });
      const updated = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/students/:id', (req, res) => {
    try {
      const info = db.prepare('DELETE FROM students WHERE id = ?').run(req.params.id);
      if (info.changes === 0) return res.status(404).json({ error: 'Student not found.' });
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/students/:id/profile', (req, res) => {
    try {
      const student = db
        .prepare(
          `SELECT s.*, c.name as class_name
           FROM students s JOIN classes c ON s.class_id = c.id
           WHERE s.id = ?`
        )
        .get(req.params.id);
      if (!student) return res.status(404).json({ error: 'Student not found.' });

      const attendanceHistory = db
        .prepare('SELECT * FROM attendance_records WHERE student_id = ? ORDER BY date DESC')
        .all(student.id);

      const marks = db
        .prepare(
          `SELECT m.*, e.name as exam_name, e.date as exam_date, sub.name as subject_name, t.name as topic_name
           FROM marks m
           JOIN examinations e ON m.examination_id = e.id
           JOIN subjects sub ON m.subject_id = sub.id
           LEFT JOIN topics t ON m.topic_id = t.id
           WHERE m.student_id = ?
           ORDER BY e.date DESC, sub.id ASC`
        )
        .all(student.id);

      const analysis = analyzeClassPerformance(db, student.class_id, null, student.id);
      const insight = analysis.student_insights.find((i) => i.student_id === student.id) || null;

      res.json({
        student,
        attendanceHistory,
        marks,
        subjectPerformance: analysis.subjects,
        topicPerformance: analysis.topics,
        insight,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ATTENDANCE
  router.get('/attendance', (req, res) => {
    try {
      const classId = Number(req.query.classId);
      const month = String(req.query.month || '2026-12'); // YYYY-MM
      const date = req.query.date ? String(req.query.date) : null;
      const studentId = req.query.studentId ? Number(req.query.studentId) : null;

      if (!classId) return res.status(400).json({ error: 'classId is required.' });

      const monthPrefix = `${month}%`;
      const students = db
        .prepare('SELECT id, roll_no, name FROM students WHERE class_id = ? ORDER BY id ASC')
        .all(classId);

      const records = db
        .prepare(
          `SELECT * FROM attendance_records
           WHERE class_id = ? AND date LIKE ? ${studentId ? 'AND student_id = ?' : ''}
           ORDER BY date ASC`
        )
        .all(...(studentId ? [classId, monthPrefix, studentId] : [classId, monthPrefix]));

      let totalPresent = 0;
      let totalAbsent = 0;
      let totalOnDuty = 0;
      const dateBuckets = new Map();
      const studentBuckets = new Map();

      for (const r of records) {
        if (r.status === 'Present') totalPresent++;
        else if (r.status === 'Absent') totalAbsent++;
        else if (r.status === 'On Duty') totalOnDuty++;

        if (!dateBuckets.has(r.date)) {
          dateBuckets.set(r.date, { date: r.date, present: 0, absent: 0, onDuty: 0 });
        }
        const dbk = dateBuckets.get(r.date);
        if (r.status === 'Present') dbk.present++;
        else if (r.status === 'Absent') dbk.absent++;
        else dbk.onDuty++;

        if (!studentBuckets.has(r.student_id)) {
          studentBuckets.set(r.student_id, { present: 0, absent: 0, onDuty: 0, total: 0 });
        }
        const sbk = studentBuckets.get(r.student_id);
        sbk.total++;
        if (r.status === 'Present') sbk.present++;
        else if (r.status === 'Absent') sbk.absent++;
        else sbk.onDuty++;
      }

      const totalEntries = records.length;
      const classAttendancePct =
        totalEntries > 0 ? Math.round(((totalPresent + totalOnDuty) * 100) / totalEntries) : 100;

      // Distinct absent days & on duty days for summary
      const distinctDates = Array.from(dateBuckets.values());
      const absentDaysCount = distinctDates.filter((d) => d.absent > 0).length;
      const onDutyDaysCount = distinctDates.filter((d) => d.onDuty > 0).length;

      const studentRows = students.map((st) => {
        const b = studentBuckets.get(st.id) || { present: 0, absent: 0, onDuty: 0, total: 0 };
        const pct = b.total > 0 ? Math.round(((b.present + b.onDuty) * 100) / b.total) : 100;
        let status = 'Good';
        if (pct < 78) status = 'Needs Attention';
        else if (pct < 88) status = 'Average';
        return {
          student_id: st.id,
          roll_no: st.roll_no,
          name: st.name,
          present: b.present + b.onDuty,
          absent: b.absent,
          on_duty: b.onDuty,
          attendance_pct: pct,
          status,
        };
      });

      let dailyEntry = [];
      if (date) {
        const dayRecs = db
          .prepare('SELECT student_id, status, remarks FROM attendance_records WHERE class_id = ? AND date = ?')
          .all(classId, date);
        const dayMap = new Map(dayRecs.map((r) => [r.student_id, r]));
        dailyEntry = students.map((st) => ({
          student_id: st.id,
          roll_no: st.roll_no,
          name: st.name,
          status: dayMap.get(st.id)?.status || 'Present',
          remarks: dayMap.get(st.id)?.remarks || '',
        }));
      }

      res.json({
        month,
        classAttendancePct,
        totalPresent,
        totalAbsent,
        totalOnDuty,
        absentDaysCount,
        onDutyDaysCount,
        calendarDays: distinctDates,
        studentRows,
        dailyEntry,
        rawRecords: records,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/attendance/bulk', (req, res) => {
    try {
      const { class_id, date, entries } = req.body;
      if (!class_id || !date || !Array.isArray(entries)) {
        return res.status(400).json({ error: 'class_id, date, and entries array are required.' });
      }
      const upsert = db.prepare(
        `INSERT INTO attendance_records (student_id, class_id, date, status, remarks)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(student_id, date) DO UPDATE SET status = excluded.status, remarks = excluded.remarks`
      );
      db.exec('BEGIN TRANSACTION;');
      try {
        for (const item of entries) {
          if (!['Present', 'Absent', 'On Duty'].includes(item.status)) {
            throw new Error(`Invalid attendance status: ${item.status}`);
          }
          upsert.run(Number(item.student_id), Number(class_id), date, item.status, item.remarks || '');
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
      res.json({ saved: entries.length, date });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  router.get('/attendance/export', (req, res) => {
    try {
      const classId = Number(req.query.classId);
      const month = String(req.query.month || '2026-12');
      const cls = db.prepare('SELECT name FROM classes WHERE id = ?').get(classId);
      const students = db
        .prepare('SELECT id, roll_no, name FROM students WHERE class_id = ? ORDER BY id ASC')
        .all(classId);

      const records = db
        .prepare('SELECT * FROM attendance_records WHERE class_id = ? AND date LIKE ?')
        .all(classId, `${month}%`);

      const buckets = new Map();
      for (const r of records) {
        if (!buckets.has(r.student_id)) buckets.set(r.student_id, { present: 0, absent: 0, onDuty: 0, total: 0 });
        const b = buckets.get(r.student_id);
        b.total++;
        if (r.status === 'Present') b.present++;
        else if (r.status === 'Absent') b.absent++;
        else b.onDuty++;
      }

      const lines = ['Roll No,Student Name,Present,On Duty,Absent,Total Days,Attendance %,Status'];
      for (const st of students) {
        const b = buckets.get(st.id) || { present: 0, absent: 0, onDuty: 0, total: 0 };
        const pct = b.total > 0 ? Math.round(((b.present + b.onDuty) * 100) / b.total) : 100;
        const status = pct < 78 ? 'Needs Attention' : pct < 88 ? 'Average' : 'Good';
        lines.push(`"${st.roll_no}","${st.name}",${b.present},${b.onDuty},${b.absent},${b.total},${pct}%,${status}`);
      }

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="attendance_${(cls?.name || 'class').replace(/\s+/g, '_')}_${month}.csv"`
      );
      res.send(lines.join('\n'));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // SUBJECTS, TOPICS, EXAMS & MARKS
  router.get('/classes/:id/subjects', (req, res) => {
    try {
      const subjects = db.prepare('SELECT * FROM subjects WHERE class_id = ? ORDER BY id ASC').all(req.params.id);
      const result = subjects.map((s) => ({
        ...s,
        topics: db.prepare('SELECT * FROM topics WHERE subject_id = ? ORDER BY id ASC').all(s.id),
      }));
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/subjects', (req, res) => {
    try {
      const { code, name, class_id, topics = [] } = req.body;
      if (!code || !name || !class_id) {
        return res.status(400).json({ error: 'Subject code, name, and class_id are required.' });
      }
      const info = db
        .prepare('INSERT INTO subjects (code, name, class_id) VALUES (?, ?, ?)')
        .run(code.trim(), name.trim(), Number(class_id));
      const subjectId = Number(info.lastInsertRowid);
      for (const t of topics) {
        if (String(t).trim()) {
          db.prepare('INSERT INTO topics (name, subject_id) VALUES (?, ?)').run(String(t).trim(), subjectId);
        }
      }
      const created = db.prepare('SELECT * FROM subjects WHERE id = ?').get(subjectId);
      const topicRows = db.prepare('SELECT * FROM topics WHERE subject_id = ?').all(subjectId);
      res.status(201).json({ ...created, topics: topicRows });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/topics', (req, res) => {
    try {
      const { name, subject_id, description = '' } = req.body;
      if (!name || !subject_id) return res.status(400).json({ error: 'Topic name and subject_id are required.' });
      const info = db
        .prepare('INSERT INTO topics (name, subject_id, description) VALUES (?, ?, ?)')
        .run(name.trim(), Number(subject_id), description.trim());
      res.status(201).json(db.prepare('SELECT * FROM topics WHERE id = ?').get(info.lastInsertRowid));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/exams', (req, res) => {
    try {
      const { classId, subjectId } = req.query;
      let sql = `
        SELECT e.*, s.name as subject_name
        FROM examinations e
        JOIN subjects s ON e.subject_id = s.id
        WHERE 1=1
      `;
      const params = [];
      if (classId) {
        sql += ' AND e.class_id = ?';
        params.push(Number(classId));
      }
      if (subjectId) {
        sql += ' AND e.subject_id = ?';
        params.push(Number(subjectId));
      }
      sql += ' ORDER BY e.date DESC, e.id DESC';
      res.json(db.prepare(sql).all(...params));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/exams', (req, res) => {
    try {
      const { name, exam_type = 'Internal', date, max_marks = 100, class_id, subject_id } = req.body;
      if (!name || !date || !class_id || !subject_id) {
        return res.status(400).json({ error: 'Exam name, date, class_id, and subject_id are required.' });
      }
      const info = db
        .prepare(
          'INSERT INTO examinations (name, exam_type, date, max_marks, class_id, subject_id) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(name.trim(), exam_type, date, Number(max_marks), Number(class_id), Number(subject_id));
      res.status(201).json(db.prepare('SELECT * FROM examinations WHERE id = ?').get(info.lastInsertRowid));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/marks', (req, res) => {
    try {
      const { classId, subjectId, examId, studentId } = req.query;
      let sql = `
        SELECT m.*, st.name as student_name, st.roll_no, e.name as exam_name,
               sub.name as subject_name, t.name as topic_name
        FROM marks m
        JOIN students st ON m.student_id = st.id
        JOIN examinations e ON m.examination_id = e.id
        JOIN subjects sub ON m.subject_id = sub.id
        LEFT JOIN topics t ON m.topic_id = t.id
        WHERE 1=1
      `;
      const params = [];
      if (classId) {
        sql += ' AND e.class_id = ?';
        params.push(Number(classId));
      }
      if (subjectId) {
        sql += ' AND m.subject_id = ?';
        params.push(Number(subjectId));
      }
      if (examId) {
        sql += ' AND m.examination_id = ?';
        params.push(Number(examId));
      }
      if (studentId) {
        sql += ' AND m.student_id = ?';
        params.push(Number(studentId));
      }
      sql += ' ORDER BY m.recorded_at DESC, m.id DESC, st.id ASC LIMIT 1000';
      res.json(db.prepare(sql).all(...params));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/marks', (req, res) => {
    try {
      const { student_id, examination_id, subject_id, topic_id, marks_obtained, max_marks = 100 } = req.body;
      if (!student_id || !examination_id || !subject_id || marks_obtained === undefined) {
        return res.status(400).json({ error: 'student_id, examination_id, subject_id, and marks_obtained are required.' });
      }
      const mVal = Number(marks_obtained);
      const maxVal = Number(max_marks);
      if (Number.isNaN(mVal) || mVal < 0 || mVal > maxVal) {
        return res.status(400).json({ error: `Marks must be between 0 and ${maxVal}.` });
      }

      db.prepare(
        `INSERT INTO marks (student_id, examination_id, subject_id, topic_id, marks_obtained, max_marks, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(student_id, examination_id, topic_id) DO UPDATE SET
           marks_obtained = excluded.marks_obtained,
           max_marks = excluded.max_marks,
           recorded_at = datetime('now')`
      ).run(Number(student_id), Number(examination_id), Number(subject_id), topic_id ? Number(topic_id) : null, mVal, maxVal);

      const exam = db.prepare('SELECT class_id FROM examinations WHERE id = ?').get(examination_id);
      if (exam) {
        syncAiRecommendationsToDb(db, exam.class_id);
      }

      res.status(201).json({ saved: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/marks/:id', (req, res) => {
    try {
      const info = db.prepare('DELETE FROM marks WHERE id = ?').run(req.params.id);
      if (info.changes === 0) return res.status(404).json({ error: 'Mark record not found.' });
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // BULK IMPORT MARKS FROM EXCEL
  router.post('/marks/bulk-import', (req, res) => {
    try {
      const { class_id, subject_id, examination_id, max_marks = 100, entries = [] } = req.body;
      if (!class_id || !subject_id || !examination_id || !Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({ error: 'class_id, subject_id, examination_id, and entries are required.' });
      }

      const existingStudents = db
        .prepare('SELECT id, roll_no, name FROM students WHERE class_id = ?')
        .all(Number(class_id));
      const existingTopics = db
        .prepare('SELECT id, name FROM topics WHERE subject_id = ?')
        .all(Number(subject_id));

      const insertStudent = db.prepare(
        'INSERT INTO students (roll_no, name, email, phone, class_id) VALUES (?, ?, ?, ?, ?)'
      );
      const insertTopic = db.prepare(
        'INSERT INTO topics (name, subject_id, description) VALUES (?, ?, ?)'
      );
      const upsertMark = db.prepare(
        `INSERT INTO marks (student_id, examination_id, subject_id, topic_id, marks_obtained, max_marks, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(student_id, examination_id, topic_id) DO UPDATE SET
           marks_obtained = excluded.marks_obtained,
           max_marks = excluded.max_marks,
           recorded_at = datetime('now')`
      );

      let importedCount = 0;
      let createdStudents = 0;
      let createdTopics = 0;

      db.exec('BEGIN TRANSACTION;');
      try {
        for (const row of entries) {
          const rNo = String(row.roll_no || '').trim();
          const sName = String(row.student_name || '').trim();
          if (!sName && !rNo) continue;

          let student = existingStudents.find(
            (s) =>
              (rNo && s.roll_no.toLowerCase() === rNo.toLowerCase()) ||
              (sName && s.name.toLowerCase() === sName.toLowerCase())
          );

          if (!student) {
            const genRoll = rNo || `IMP${Date.now().toString().slice(-4)}${existingStudents.length + 1}`;
            const finalName = sName || genRoll;
            const info = insertStudent.run(genRoll, finalName, `${genRoll.toLowerCase()}@siet.ac.in`, '', Number(class_id));
            student = { id: Number(info.lastInsertRowid), roll_no: genRoll, name: finalName };
            existingStudents.push(student);
            createdStudents++;
          }

          const topicScores = row.topic_marks || {};
          for (const [tNameRaw, rawVal] of Object.entries(topicScores)) {
            if (rawVal === '' || rawVal === null || rawVal === undefined) continue;
            const score = Number(rawVal);
            const maxM = Number(row.max_marks || max_marks || 100);
            if (Number.isNaN(score) || score < 0 || score > maxM) continue;

            const tName = String(tNameRaw).trim();
            let topicId = null;
            if (tName && tName.toLowerCase() !== 'overall' && tName.toLowerCase() !== 'marks') {
              let topic = existingTopics.find((t) => t.name.toLowerCase() === tName.toLowerCase());
              if (!topic) {
                const tInfo = insertTopic.run(tName, Number(subject_id), `${tName} (imported from Excel)`);
                topic = { id: Number(tInfo.lastInsertRowid), name: tName };
                existingTopics.push(topic);
                createdTopics++;
              }
              topicId = topic.id;
            }

            upsertMark.run(student.id, Number(examination_id), Number(subject_id), topicId, score, maxM);
            importedCount++;
          }
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }

      syncAiRecommendationsToDb(db, Number(class_id));
      res.status(201).json({ importedCount, createdStudents, createdTopics });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // FULL REPORT DATA FOR PDF / WORD / EXCEL EXPORT
  router.get('/reports/full', (req, res) => {
    try {
      const classId = Number(req.query.classId || 1);
      const teacher = db.prepare('SELECT * FROM teachers LIMIT 1').get();
      const classInfo = db.prepare('SELECT * FROM classes WHERE id = ?').get(classId);
      if (!classInfo) return res.status(404).json({ error: 'Class not found.' });

      const stats = getClassStats(classId);
      const analysis = analyzeClassPerformance(db, classId);
      const recommendations = db
        .prepare('SELECT * FROM ai_recommendations WHERE class_id = ? ORDER BY id ASC')
        .all(classId);

      res.json({
        college: {
          name: 'Sri Shakthi Institute of Engineering and Technology',
          location: 'Coimbatore, Tamil Nadu',
          motto: 'Powering the Youth, Empowering the Nation',
        },
        teacher,
        classInfo,
        stats,
        subjects: analysis.subjects,
        topics: analysis.topics,
        students: analysis.student_insights,
        recommendations,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // ANALYTICS & AI RECOMMENDATIONS
  router.get('/analytics', (req, res) => {
    try {
      const classId = Number(req.query.classId);
      const subjectId = req.query.subjectId ? Number(req.query.subjectId) : null;
      const studentId = req.query.studentId ? Number(req.query.studentId) : null;
      if (!classId) return res.status(400).json({ error: 'classId is required.' });
      const data = analyzeClassPerformance(db, classId, subjectId, studentId);
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/ai-recommendations', (req, res) => {
    try {
      const classId = Number(req.query.classId || 1);
      const analysis = syncAiRecommendationsToDb(db, classId);
      const persisted = db
        .prepare('SELECT * FROM ai_recommendations WHERE class_id = ? ORDER BY id ASC')
        .all(classId)
        .map((r) => ({
          ...r,
          practice_questions: JSON.parse(r.practice_questions_json || '[]'),
        }));
      res.json({
        class_id: classId,
        groups: analysis.groups,
        weak_topics: analysis.weak_topics,
        weak_subjects: analysis.weak_subjects,
        recommendations: persisted,
        student_insights: analysis.student_insights,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.patch('/ai-recommendations/:id/status', (req, res) => {
    try {
      const { status } = req.body;
      if (!['Active', 'Applied', 'Dismissed'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status.' });
      }
      db.prepare('UPDATE ai_recommendations SET status = ? WHERE id = ?').run(status, req.params.id);
      res.json({ updated: true, status });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // REPORTS EXPORT
  router.get('/reports/export', (req, res) => {
    try {
      const classId = Number(req.query.classId || 1);
      const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(classId);
      const analysis = analyzeClassPerformance(db, classId);

      const lines = ['Roll No,Student Name,Avg Score %,Trend Delta,Attendance %,Learning Category,Needs Attention'];
      for (const st of analysis.student_insights) {
        lines.push(
          `"${st.roll_no}","${st.name}",${st.avg_score}%,${st.trend_delta}%,${st.attendance_pct}%,"${st.learning_group}",${st.needs_attention ? 'Yes' : 'No'}`
        );
      }

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="edutrack_report_${(cls?.name || 'class').replace(/\s+/g, '_')}.csv"`
      );
      res.send(lines.join('\n'));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
