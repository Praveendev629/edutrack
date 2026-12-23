import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ImageRun,
  AlignmentType,
  BorderStyle,
} from 'docx';

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function fetchLogoBytes() {
  try {
    const res = await fetch('/logo.png');
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function fetchLogoDataUrl() {
  try {
    const res = await fetch('/logo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function exportToExcel(data) {
  const wb = XLSX.utils.book_new();
  const safeClass = (data.classInfo?.name || 'Class').replace(/[^\w\s-]/g, '');

  // Sheet 1: Header & Summary
  const summaryRows = [
    ['Institution', data.college?.name || 'Sri Shakthi Institute of Engineering and Technology'],
    ['Location', data.college?.location || 'Coimbatore'],
    ['Motto', data.college?.motto || 'Powering the Youth, Empowering the Nation'],
    ['Staff / Faculty Name', `${data.teacher?.name || 'Dr. T. Kumar'} (${data.teacher?.role || 'Teacher'})`],
    ['Department', data.teacher?.department || 'Computer Science & Engineering'],
    ['Class', data.classInfo?.name || ''],
    ['Batch', data.classInfo?.batch || ''],
    ['Generated On', new Date().toLocaleString()],
    [],
    ['Total Students', data.stats?.totalStudents ?? 0],
    ['Average Attendance %', `${data.stats?.avgAttendance ?? 0}%`],
    ['Average Performance %', `${data.stats?.avgPerformance ?? 0}%`],
    ['Students Needing Attention', data.stats?.needAttention ?? 0],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 28 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Institution & Summary');

  // Sheet 2: Student Performance & Attendance
  const studentHeader = [
    'Roll No',
    'Student Name',
    'Average Score (%)',
    'Exam Trend Delta (%)',
    'Attendance (%)',
    'Learning Category',
    'Needs Attention',
  ];
  const studentRows = (data.students || []).map((s) => [
    s.roll_no,
    s.name,
    s.avg_score,
    s.trend_delta,
    s.attendance_pct,
    s.learning_group,
    s.needs_attention ? 'Yes' : 'No',
  ]);
  const wsStudents = XLSX.utils.aoa_to_sheet([studentHeader, ...studentRows]);
  wsStudents['!cols'] = [
    { wch: 16 },
    { wch: 24 },
    { wch: 18 },
    { wch: 20 },
    { wch: 16 },
    { wch: 30 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsStudents, 'Student Performance');

  // Sheet 3: Subject & Topic Breakdown
  const topicHeader = ['Subject', 'Topic', 'Class Average (%)'];
  const topicRows = (data.topics || []).map((t) => [t.subject_name, t.topic_name, t.avg_pct]);
  const wsTopics = XLSX.utils.aoa_to_sheet([topicHeader, ...topicRows]);
  wsTopics['!cols'] = [{ wch: 22 }, { wch: 28 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsTopics, 'Topic Analytics');

  // Sheet 4: AI Recommendations
  const aiHeader = ['Category', 'Priority', 'Title', 'Recommendation', 'Status'];
  const aiRows = (data.recommendations || []).map((r) => [
    r.category,
    r.priority,
    r.title,
    r.recommendation_text,
    r.status,
  ]);
  const wsAi = XLSX.utils.aoa_to_sheet([aiHeader, ...aiRows]);
  wsAi['!cols'] = [{ wch: 16 }, { wch: 12 }, { wch: 32 }, { wch: 60 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsAi, 'AI Recommendations');

  XLSX.writeFile(wb, `EduTrack_Report_${safeClass.replace(/\s+/g, '_')}.xlsx`);
}

export async function exportToPdf(data) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoDataUrl = await fetchLogoDataUrl();
  const safeClass = (data.classInfo?.name || 'Class').replace(/\s+/g, '_');

  // Forest Green Header Banner
  doc.setFillColor(6, 69, 38);
  doc.rect(0, 0, 210, 38, 'F');

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', 12, 5, 26, 28);
  }

  doc.setTextColor(230, 184, 64);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(data.college?.name || 'Sri Shakthi Institute of Engineering and Technology', 44, 13);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${data.college?.location || 'Coimbatore'} • EduTrack AI Academic & Attendance Report`, 44, 20);
  doc.text(
    `Faculty: ${data.teacher?.name || 'Dr. T. Kumar'} (${data.teacher?.department || 'CSE'})`,
    44,
    26
  );
  doc.text(
    `Class: ${data.classInfo?.name || ''} | Batch: ${data.classInfo?.batch || ''} | Generated: ${new Date().toLocaleDateString()}`,
    44,
    32
  );

  // KPI Summary Line
  doc.setTextColor(36, 36, 36);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Total Students: ${data.stats?.totalStudents ?? 0}    |    Avg Attendance: ${data.stats?.avgAttendance ?? 0}%    |    Avg Performance: ${data.stats?.avgPerformance ?? 0}%    |    Need Attention: ${data.stats?.needAttention ?? 0}`,
    14,
    47
  );

  // Subject Summary Table
  autoTable(doc, {
    startY: 53,
    head: [['Subject Code', 'Subject Name', 'Class Average %']],
    body: (data.subjects || []).map((s) => [s.code, s.name, `${s.avg_pct}%`]),
    headStyles: { fillColor: [6, 69, 38], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [255, 248, 234] },
    styles: { fontSize: 9 },
  });

  // Student Performance Table
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [['Roll No', 'Student Name', 'Avg Score', 'Attendance', 'Learning Category']],
    body: (data.students || []).map((st) => [
      st.roll_no,
      st.name,
      `${st.avg_score}%`,
      `${st.attendance_pct}%`,
      st.learning_group,
    ]),
    headStyles: { fillColor: [22, 131, 74], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [255, 253, 245] },
    styles: { fontSize: 8.5 },
  });

  // AI Recommendations Table
  if ((data.recommendations || []).length > 0) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [['Priority', 'Title', 'AI Recommendation']],
      body: data.recommendations.slice(0, 12).map((r) => [r.priority, r.title, r.recommendation_text]),
      headStyles: { fillColor: [217, 165, 43], textColor: [30, 26, 16] },
      styles: { fontSize: 8.5 },
    });
  }

  doc.save(`EduTrack_Report_${safeClass}.pdf`);
}

function makeDocxTable(headers, rows, headerFill = '064526') {
  const headerRow = new TableRow({
    children: headers.map(
      (h) =>
        new TableCell({
          shading: { fill: headerFill },
          children: [
            new Paragraph({
              children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 20 })],
            }),
          ],
        })
    ),
  });

  const bodyRows = rows.map(
    (r) =>
      new TableRow({
        children: r.map(
          (cell) =>
            new TableCell({
              borders: {
                bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E5DEC9' },
              },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: String(cell ?? ''), size: 19 })],
                }),
              ],
            })
        ),
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  });
}

export async function exportToWord(data) {
  const logoBytes = await fetchLogoBytes();
  const safeClass = (data.classInfo?.name || 'Class').replace(/\s+/g, '_');

  const children = [];

  if (logoBytes) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new ImageRun({
            data: logoBytes,
            transformation: { width: 85, height: 92 },
            type: 'png',
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 60 },
      children: [
        new TextRun({
          text: data.college?.name || 'Sri Shakthi Institute of Engineering and Technology',
          bold: true,
          size: 30,
          color: '064526',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `${data.college?.location || 'Coimbatore'} • EduTrack AI Student Performance Report`,
          size: 20,
          color: '555555',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({ text: 'Faculty In-Charge: ', bold: true, size: 22 }),
        new TextRun({ text: `${data.teacher?.name || 'Dr. T. Kumar'} (${data.teacher?.department || 'CSE'})`, size: 22 }),
      ],
    }),
    new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({ text: 'Class & Batch: ', bold: true, size: 22 }),
        new TextRun({ text: `${data.classInfo?.name || ''} • ${data.classInfo?.batch || ''}`, size: 22 }),
      ],
    }),
    new Paragraph({
      spacing: { after: 240 },
      children: [
        new TextRun({
          text: `Summary: ${data.stats?.totalStudents ?? 0} Students | Avg Attendance: ${data.stats?.avgAttendance ?? 0}% | Avg Performance: ${data.stats?.avgPerformance ?? 0}% | Need Attention: ${data.stats?.needAttention ?? 0}`,
          bold: true,
          color: '16834A',
          size: 21,
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 160, after: 100 },
      children: [new TextRun({ text: 'Subject-wise Performance', bold: true, size: 24, color: '064526' })],
    }),
    makeDocxTable(
      ['Subject Code', 'Subject Name', 'Class Average'],
      (data.subjects || []).map((s) => [s.code, s.name, `${s.avg_pct}%`])
    ),
    new Paragraph({
      spacing: { before: 260, after: 100 },
      children: [new TextRun({ text: 'Student Performance & Attendance', bold: true, size: 24, color: '064526' })],
    }),
    makeDocxTable(
      ['Roll No', 'Student Name', 'Avg Score', 'Attendance', 'Learning Category'],
      (data.students || []).map((st) => [
        st.roll_no,
        st.name,
        `${st.avg_score}%`,
        `${st.attendance_pct}%`,
        st.learning_group,
      ]),
      '16834A'
    )
  );

  if ((data.recommendations || []).length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 260, after: 100 },
        children: [new TextRun({ text: 'AI Learning Recommendations', bold: true, size: 24, color: '064526' })],
      }),
      makeDocxTable(
        ['Priority', 'Title', 'Recommendation'],
        data.recommendations.slice(0, 12).map((r) => [r.priority, r.title, r.recommendation_text]),
        'D9A52B'
      )
    );
  }

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `EduTrack_Report_${safeClass}.docx`);
}
