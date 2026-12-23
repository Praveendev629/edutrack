// Real data-driven AI analytics & personalized recommendation engine

const TOPIC_PRACTICE_BANK = {
  Integration: [
    'Evaluate ∫ (3x² + 2x - 5) dx using basic power rules.',
    'Solve ∫ x · e^x dx using integration by parts.',
    'Compute the definite integral ∫₀¹ (1 / (1 + x²)) dx.',
  ],
  'Differential Equations': [
    'Find the general solution of dy/dx + 2y = e^(-x).',
    'Solve the homogeneous differential equation (x² + y²)dx - 2xy dy = 0.',
    'Determine the particular solution of y" - 5y\' + 6y = 0 given y(0)=1, y\'(0)=2.',
  ],
  Differentiation: [
    'Find dy/dx for y = ln(sin(x² + 1)) using the chain rule.',
    'Determine local maxima and minima of f(x) = x³ - 6x² + 9x + 1.',
  ],
  Matrices: [
    'Find the eigenvalues and eigenvectors of A = [[4, 1], [2, 3]].',
    'Solve the linear system using Gauss-Jordan elimination.',
  ],
  'Dynamic Programming': [
    'Trace the 0/1 Knapsack DP table for weights [2, 3, 4] and values [3, 4, 5] with capacity 5.',
    'Write the recurrence relation for Longest Common Subsequence (LCS).',
  ],
  Normalization: [
    'Decompose a relation R(A, B, C, D) with FDs {A->B, B->C} into 3NF and BCNF.',
    'Identify transitive dependencies in a student-course enrollment schema.',
  ],
  'Memory Management': [
    'Compare LRU and Optimal page replacement for reference string 7,0,1,2,0,3,0,4 with 3 frames.',
    'Calculate effective access time given TLB hit ratio 85%, TLB time 10ns, memory time 100ns.',
  ],
};

function getQuestionsForTopic(topicName, subjectName) {
  if (TOPIC_PRACTICE_BANK[topicName]) {
    return TOPIC_PRACTICE_BANK[topicName];
  }
  return [
    `Review core concepts and worked examples in ${topicName} (${subjectName}).`,
    `Solve 5 graded practice problems on ${topicName} focusing on step-by-step derivations.`,
    `Attempt a timed 15-minute self-quiz on ${topicName} fundamentals.`,
  ];
}

export function analyzeClassPerformance(db, classId, subjectId = null, studentId = null) {
  const params = [classId];
  let studentFilter = '';
  if (studentId) {
    studentFilter = ' AND m.student_id = ? ';
    params.push(studentId);
  }

  // 1. Subject-wise averages
  const subjectRows = db
    .prepare(
      `SELECT s.id as subject_id, s.code, s.name,
              ROUND(AVG((m.marks_obtained * 100.0) / NULLIF(m.max_marks, 0)), 1) as avg_pct,
              COUNT(m.id) as entries
       FROM subjects s
       LEFT JOIN marks m ON m.subject_id = s.id ${studentId ? 'AND m.student_id = ?' : ''}
       WHERE s.class_id = ?
       GROUP BY s.id
       ORDER BY s.id ASC`
    )
    .all(...(studentId ? [studentId, classId] : [classId]));

  // 2. Topic-wise averages (for selected subject or all subjects in class)
  const topicParams = [classId];
  let topicSubjectClause = '';
  if (subjectId) {
    topicSubjectClause = ' AND s.id = ? ';
    topicParams.push(subjectId);
  }
  const topicRows = db
    .prepare(
      `SELECT t.id as topic_id, t.name as topic_name, s.id as subject_id, s.name as subject_name,
              ROUND(AVG((m.marks_obtained * 100.0) / NULLIF(m.max_marks, 0)), 1) as avg_pct,
              COUNT(m.id) as entries
       FROM topics t
       JOIN subjects s ON t.subject_id = s.id
       LEFT JOIN marks m ON m.topic_id = t.id ${studentId ? 'AND m.student_id = ?' : ''}
       WHERE s.class_id = ? ${topicSubjectClause}
       GROUP BY t.id
       ORDER BY t.id ASC`
    )
    .all(...(studentId ? [studentId, ...topicParams] : topicParams));

  // 3. Per-student overall performance & exam trend (early warning)
  const students = db
    .prepare(`SELECT id, roll_no, name, email FROM students WHERE class_id = ? ORDER BY id ASC`)
    .all(classId);

  const studentExamTrends = db
    .prepare(
      `SELECT m.student_id, e.name as exam_name, MIN(e.date) as exam_date,
              ROUND(AVG((m.marks_obtained * 100.0) / NULLIF(m.max_marks, 0)), 1) as exam_pct
       FROM marks m
       JOIN examinations e ON m.examination_id = e.id
       WHERE e.class_id = ?
       GROUP BY m.student_id, e.name
       ORDER BY exam_date ASC`
    )
    .all(classId);

  const trendsByStudent = new Map();
  for (const row of studentExamTrends) {
    if (!trendsByStudent.has(row.student_id)) trendsByStudent.set(row.student_id, []);
    trendsByStudent.get(row.student_id).push(row);
  }

  // Attendance per student
  const attRows = db
    .prepare(
      `SELECT student_id,
              COUNT(*) as total_days,
              SUM(CASE WHEN status IN ('Present', 'On Duty') THEN 1 ELSE 0 END) as attended_days,
              SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) as absent_days
       FROM attendance_records
       WHERE class_id = ?
       GROUP BY student_id`
    )
    .all(classId);
  const attMap = new Map(attRows.map((r) => [r.student_id, r]));

  const studentInsights = students.map((st) => {
    const exams = trendsByStudent.get(st.id) || [];
    const avgScore =
      exams.length > 0
        ? Math.round((exams.reduce((a, b) => a + (b.exam_pct || 0), 0) / exams.length) * 10) / 10
        : 0;
    let delta = 0;
    let declining = false;
    if (exams.length >= 2) {
      const prev = exams[exams.length - 2].exam_pct || 0;
      const latest = exams[exams.length - 1].exam_pct || 0;
      delta = Math.round((latest - prev) * 10) / 10;
      if (delta <= -8) declining = true;
    }

    const att = attMap.get(st.id);
    const attPct = att && att.total_days > 0 ? Math.round((att.attended_days * 100) / att.total_days) : 100;

    // Flexible, non-permanent dynamic learning category
    let learningGroup = 'Progressing Steadily';
    if (avgScore >= 80 && !declining) {
      learningGroup = 'Excelling & Ready for Enrichment';
    } else if (avgScore < 60 || declining || attPct < 75) {
      learningGroup = 'Targeted Support Recommended';
    }

    return {
      student_id: st.id,
      roll_no: st.roll_no,
      name: st.name,
      avg_score: avgScore,
      trend_delta: delta,
      declining,
      attendance_pct: attPct,
      learning_group: learningGroup,
      needs_attention: avgScore < 60 || declining || attPct < 78,
    };
  });

  // 4. Identify weak topics (< 65%) and weak subjects (< 70%)
  const weakTopics = topicRows.filter((t) => t.avg_pct !== null && t.avg_pct < 65);
  const strongTopics = topicRows.filter((t) => t.avg_pct !== null && t.avg_pct >= 75);
  const weakSubjects = subjectRows.filter((s) => s.avg_pct !== null && s.avg_pct < 70);

  // 5. Generate dynamic recommendations from real data
  const recommendations = [];

  for (const wt of weakTopics) {
    recommendations.push({
      id: `topic-${wt.topic_id}`,
      type: 'Topic Gap',
      priority: wt.avg_pct < 50 ? 'High' : 'Medium',
      subject_id: wt.subject_id,
      subject_name: wt.subject_name,
      topic_id: wt.topic_id,
      topic_name: wt.topic_name,
      title: `Focus on ${wt.topic_name} (${wt.subject_name})`,
      description: `Class average in ${wt.topic_name} is ${wt.avg_pct}%, below the 65% mastery benchmark. Provide guided practice questions and revision notes.`,
      practice_questions: getQuestionsForTopic(wt.topic_name, wt.subject_name),
    });
  }

  for (const st of studentInsights.filter((s) => s.declining || s.avg_score < 60 || s.attendance_pct < 78)) {
    const reasons = [];
    if (st.declining) reasons.push(`score dropped by ${Math.abs(st.trend_delta)}% in recent exam`);
    if (st.avg_score < 60) reasons.push(`current average is ${st.avg_score}%`);
    if (st.attendance_pct < 78) reasons.push(`attendance is ${st.attendance_pct}%`);

    recommendations.push({
      id: `student-${st.student_id}`,
      type: 'Early Warning',
      priority: st.declining || st.attendance_pct < 75 ? 'High' : 'Medium',
      student_id: st.student_id,
      student_name: st.name,
      roll_no: st.roll_no,
      title: `Personalized Check-in: ${st.name}`,
      description: `Flagged for supportive mentoring because ${reasons.join(' and ')}. Assign targeted revision sheets and 1-on-1 doubt clearing.`,
      practice_questions:
        weakTopics.length > 0
          ? getQuestionsForTopic(weakTopics[0].topic_name, weakTopics[0].subject_name)
          : ['Schedule a 15-minute concept review session and assign foundational practice problems.'],
    });
  }

  // Group counts
  const groups = {
    'Excelling & Ready for Enrichment': studentInsights.filter(
      (s) => s.learning_group === 'Excelling & Ready for Enrichment'
    ),
    'Progressing Steadily': studentInsights.filter((s) => s.learning_group === 'Progressing Steadily'),
    'Targeted Support Recommended': studentInsights.filter(
      (s) => s.learning_group === 'Targeted Support Recommended'
    ),
  };

  return {
    subjects: subjectRows.map((s) => ({ ...s, avg_pct: s.avg_pct ?? 0 })),
    topics: topicRows.map((t) => ({ ...t, avg_pct: t.avg_pct ?? 0 })),
    weak_topics: weakTopics,
    strong_topics: strongTopics,
    weak_subjects: weakSubjects,
    student_insights: studentInsights,
    groups,
    recommendations,
    need_attention_count: studentInsights.filter((s) => s.needs_attention).length,
  };
}

export function syncAiRecommendationsToDb(db, classId) {
  const analysis = analyzeClassPerformance(db, classId);
  db.prepare('DELETE FROM ai_recommendations WHERE class_id = ?').run(classId);

  const insertRec = db.prepare(
    `INSERT INTO ai_recommendations
      (student_id, class_id, subject_id, topic_id, category, priority, title, recommendation_text, practice_questions_json, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')`
  );

  for (const rec of analysis.recommendations) {
    insertRec.run(
      rec.student_id || null,
      classId,
      rec.subject_id || null,
      rec.topic_id || null,
      rec.type,
      rec.priority,
      rec.title,
      rec.description,
      JSON.stringify(rec.practice_questions || [])
    );
  }
  return analysis;
}
