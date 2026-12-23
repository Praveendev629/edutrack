import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.VERCEL
  ? path.join('/tmp', 'edutrack.db')
  : path.join(__dirname, '..', 'edutrack.db');

let dbInstance = null;

export function getDb(customPath = DB_PATH) {
  if (dbInstance && customPath === DB_PATH) {
    return dbInstance;
  }
  const db = new DatabaseSync(customPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  initSchema(db);
  if (customPath === DB_PATH) {
    dbInstance = db;
  }
  return db;
}

export function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teachers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Teacher',
      department TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      avatar_initials TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT 'CSE',
      year INTEGER NOT NULL DEFAULT 1,
      section TEXT NOT NULL DEFAULT 'A',
      batch TEXT NOT NULL DEFAULT '2026 - 2030',
      semester TEXT NOT NULL DEFAULT 'This Semester',
      teacher_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roll_no TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      class_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(roll_no, class_id),
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      class_id INTEGER NOT NULL,
      semester TEXT NOT NULL DEFAULT 'This Semester',
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS topics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      subject_id INTEGER NOT NULL,
      description TEXT DEFAULT '',
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      class_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Present', 'Absent', 'On Duty')),
      remarks TEXT DEFAULT '',
      UNIQUE(student_id, date),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS examinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      exam_type TEXT NOT NULL DEFAULT 'Internal',
      date TEXT NOT NULL,
      max_marks REAL NOT NULL DEFAULT 100,
      class_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS marks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      examination_id INTEGER NOT NULL,
      subject_id INTEGER NOT NULL,
      topic_id INTEGER,
      marks_obtained REAL NOT NULL,
      max_marks REAL NOT NULL DEFAULT 100,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(student_id, examination_id, topic_id),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
      FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS ai_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      class_id INTEGER NOT NULL,
      subject_id INTEGER,
      topic_id INTEGER,
      category TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'Medium',
      title TEXT NOT NULL,
      recommendation_text TEXT NOT NULL,
      practice_questions_json TEXT DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'Active',
      generated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
      FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE SET NULL
    );
  `);
}

export function seedIfEmpty(db) {
  const count = db.prepare('SELECT COUNT(*) as c FROM teachers').get().c;
  if (count > 0) return;

  db.exec('BEGIN TRANSACTION;');
  try {
    const teacherRes = db
      .prepare(
        `INSERT INTO teachers (name, role, department, email, avatar_initials)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run('Dr. T. Kumar', 'Teacher', 'Computer Science & Engineering', 'tkumar@siet.ac.in', 'T');
    const teacherId = Number(teacherRes.lastInsertRowid);

    const classDefs = [
      { name: 'CSE - Year 1 Section A', dept: 'CSE', year: 1, section: 'A', batch: '2026 - 2030', count: 28 },
      { name: 'CSE - Year 1 Section B', dept: 'CSE', year: 1, section: 'B', batch: '2026 - 2030', count: 30 },
      { name: 'CSE - Year 2 Section A', dept: 'CSE', year: 2, section: 'A', batch: '2025 - 2029', count: 27 },
      { name: 'CSE - Year 2 Section B', dept: 'CSE', year: 2, section: 'B', batch: '2025 - 2029', count: 26 },
    ];

    const firstNamesPool = [
      'Nithish T', 'Vignesh K', 'Sanjay R', 'Aarav S', 'Divya M', 'Karthik P', 'Priya N',
      'Harish V', 'Keerthana R', 'Arjun B', 'Sneha L', 'Pranav D', 'Meera G', 'Rohan K',
      'Ananya C', 'Surya M', 'Deepika S', 'Vikram A', 'Swathi P', 'Gokul N', 'Nandhini R',
      'Dinesh T', 'Lavanya V', 'Bala S', 'Ishwarya K', 'Manoj R', 'Pooja M', 'Kishore B',
      'Shruti A', 'Yogesh P'
    ];

    const insertClass = db.prepare(
      `INSERT INTO classes (name, department, year, section, batch, semester, teacher_id)
       VALUES (?, ?, ?, ?, ?, 'This Semester', ?)`
    );
    const insertStudent = db.prepare(
      `INSERT INTO students (roll_no, name, email, phone, class_id) VALUES (?, ?, ?, ?, ?)`
    );
    const insertSubject = db.prepare(
      `INSERT INTO subjects (code, name, class_id, semester) VALUES (?, ?, ?, 'This Semester')`
    );
    const insertTopic = db.prepare(
      `INSERT INTO topics (name, subject_id, description) VALUES (?, ?, ?)`
    );
    const insertAttendance = db.prepare(
      `INSERT INTO attendance_records (student_id, class_id, date, status, remarks) VALUES (?, ?, ?, ?, ?)`
    );
    const insertExam = db.prepare(
      `INSERT INTO examinations (name, exam_type, date, max_marks, class_id, subject_id) VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insertMark = db.prepare(
      `INSERT INTO marks (student_id, examination_id, subject_id, topic_id, marks_obtained, max_marks) VALUES (?, ?, ?, ?, ?, ?)`
    );

    const subjectTemplatesY1 = [
      {
        code: 'MA101',
        name: 'Mathematics',
        topics: [
          { name: 'Differentiation', targetAvg: 90 },
          { name: 'Integration', targetAvg: 45 },
          { name: 'Matrices', targetAvg: 80 },
          { name: 'Differential Equations', targetAvg: 40 },
        ],
        targetAvg: 68,
      },
      {
        code: 'PH101',
        name: 'Physics',
        topics: [
          { name: 'Quantum Mechanics', targetAvg: 80 },
          { name: 'Optics & Lasers', targetAvg: 86 },
          { name: 'Semiconductor Physics', targetAvg: 84 },
          { name: 'Crystal Structure', targetAvg: 78 },
        ],
        targetAvg: 82,
      },
      {
        code: 'CS101',
        name: 'Java',
        topics: [
          { name: 'OOP Concepts', targetAvg: 94 },
          { name: 'Inheritance & Polymorphism', targetAvg: 90 },
          { name: 'Exception Handling', targetAvg: 88 },
          { name: 'Collections Framework', targetAvg: 88 },
        ],
        targetAvg: 90,
      },
      {
        code: 'EN101',
        name: 'English',
        topics: [
          { name: 'Technical Writing', targetAvg: 78 },
          { name: 'Comprehension', targetAvg: 76 },
          { name: 'Grammar & Syntax', targetAvg: 72 },
          { name: 'Presentation Skills', targetAvg: 74 },
        ],
        targetAvg: 75,
      },
    ];

    const subjectTemplatesY2 = [
      {
        code: 'CS201',
        name: 'Data Structures',
        topics: [
          { name: 'Trees & Graphs', targetAvg: 76 },
          { name: 'Dynamic Programming', targetAvg: 52 },
          { name: 'Sorting & Searching', targetAvg: 88 },
          { name: 'Hashing', targetAvg: 82 },
        ],
        targetAvg: 75,
      },
      {
        code: 'CS202',
        name: 'DBMS',
        topics: [
          { name: 'ER Modeling', targetAvg: 86 },
          { name: 'SQL Queries', targetAvg: 84 },
          { name: 'Normalization', targetAvg: 62 },
          { name: 'Transactions & Concurrency', targetAvg: 58 },
        ],
        targetAvg: 73,
      },
      {
        code: 'CS203',
        name: 'Operating Systems',
        topics: [
          { name: 'CPU Scheduling', targetAvg: 85 },
          { name: 'Deadlocks', targetAvg: 79 },
          { name: 'Memory Management', targetAvg: 64 },
          { name: 'File Systems', targetAvg: 76 },
        ],
        targetAvg: 76,
      },
      {
        code: 'MA201',
        name: 'Discrete Mathematics',
        topics: [
          { name: 'Propositional Logic', targetAvg: 88 },
          { name: 'Graph Theory', targetAvg: 70 },
          { name: 'Combinatorics', targetAvg: 55 },
          { name: 'Recurrence Relations', targetAvg: 59 },
        ],
        targetAvg: 68,
      },
    ];

    // Working days in Dec 2026 (up to Dec 23)
    const decDates = [
      '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04',
      '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11',
      '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18',
      '2026-12-21', '2026-12-22', '2026-12-23'
    ];

    classDefs.forEach((cls, cIdx) => {
      const cRes = insertClass.run(cls.name, cls.dept, cls.year, cls.section, cls.batch, teacherId);
      const classId = Number(cRes.lastInsertRowid);

      const studentIds = [];
      for (let i = 0; i < cls.count; i++) {
        const baseName = firstNamesPool[i % firstNamesPool.length];
        const name = cIdx === 0 ? baseName : `${baseName.split(' ')[0]} ${String.fromCharCode(65 + ((i + cIdx * 3) % 26))}`;
        const roll = `26CSE${cls.year}${cls.section}${String(i + 1).padStart(2, '0')}`;
        const email = `${roll.toLowerCase()}@siet.ac.in`;
        const phone = `9840${String(100000 + cIdx * 1000 + i * 37).slice(0, 6)}`;
        const sRes = insertStudent.run(roll, name, email, phone, classId);
        studentIds.push({ id: Number(sRes.lastInsertRowid), idx: i, name });
      }

      // Seed attendance for Dec 2026
      studentIds.forEach((st) => {
        decDates.forEach((date, dIdx) => {
          let status = 'Present';
          let remarks = '';
          if (st.idx === 0) {
            // Nithish T: 96% (16/17 present or 1 absent)
            if (dIdx === 4) status = 'Absent';
          } else if (st.idx === 1) {
            // Vignesh K: ~82-85%
            if (dIdx === 2 || dIdx === 8 || dIdx === 13) status = 'Absent';
          } else if (st.idx === 2) {
            // Sanjay R: ~76% (needs attention)
            if (dIdx === 1 || dIdx === 5 || dIdx === 9 || dIdx === 14) status = 'Absent';
          } else if (st.idx === 5 || st.idx === 11) {
            // A couple more low attendance students
            if (dIdx % 4 === 1) status = 'Absent';
          } else if ((st.idx + dIdx) % 19 === 0) {
            status = 'On Duty';
            remarks = 'Symposium / Hackathon';
          } else if ((st.idx * 7 + dIdx * 3) % 23 === 0) {
            status = 'Absent';
          }
          insertAttendance.run(st.id, classId, date, status, remarks);
        });
      });

      const templates = cls.year === 1 ? subjectTemplatesY1 : subjectTemplatesY2;
      templates.forEach((sub) => {
        const subRes = insertSubject.run(sub.code, sub.name, classId);
        const subjectId = Number(subRes.lastInsertRowid);

        const topicRows = sub.topics.map((t) => {
          const tRes = insertTopic.run(t.name, subjectId, `${t.name} fundamentals and problem solving`);
          return { id: Number(tRes.lastInsertRowid), ...t };
        });

        const ia1 = Number(
          insertExam.run('Internal Assessment 1', 'Internal', '2026-10-15', 100, classId, subjectId).lastInsertRowid
        );
        const ia2 = Number(
          insertExam.run('Internal Assessment 2', 'Internal', '2026-11-28', 100, classId, subjectId).lastInsertRowid
        );

        studentIds.forEach((st) => {
          // Student ability offset: some high performers, some needing support, some declining
          let abilityOffset = ((st.idx * 13) % 21) - 10; // -10 to +10
          if (st.idx === 0) abilityOffset = 12; // Nithish T strong
          if (st.idx === 2) abilityOffset = -18; // Sanjay R needs attention
          if (st.idx === 6) abilityOffset = -14; // Needs attention

          topicRows.forEach((tp, tIdx) => {
            const base = tp.targetAvg + abilityOffset + ((st.idx + tIdx) % 5) - 2;
            // IA1 score
            const m1 = Math.max(18, Math.min(99, Math.round(base + (st.idx === 2 ? 8 : -2))));
            // IA2 score (Sanjay R declines in IA2 to trigger early warning)
            const trend = st.idx === 2 || st.idx === 6 ? -10 : 3;
            const m2 = Math.max(15, Math.min(100, Math.round(base + trend)));

            insertMark.run(st.id, ia1, subjectId, tp.id, m1, 100);
            insertMark.run(st.id, ia2, subjectId, tp.id, m2, 100);
          });
        });
      });
    });

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
