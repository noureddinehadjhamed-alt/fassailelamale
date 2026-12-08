/* ==========================================================================
   تصدير وتنزيل ملف تحليل النتائج (Excel .xlsx / Word .doc / PDF طباعة)
   يدعم: تقرير المادة الواحدة + التقرير العام للقسم في كل المواد + بطاقة التلميذ
   ========================================================================== */

(function (global) {
  function fmt(n) {
    return global.Analyzer.formatNum(n);
  }

  function sanitizeFilename(name) {
    return String(name || 'تقرير')
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, '_');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function downloadWordHtml(html, filename) {
    const blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // 1. Single-Subject Excel Export (including Top / At-Risk / Struggling lists)
  function exportToExcel(report, teacher) {
    if (typeof XLSX === 'undefined') {
      throw new Error('مكتبة تصدير إكسل (SheetJS) غير متوفرة.');
    }

    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };

    const { meta, stats, categories, reading, levelInfo, totalStudents } = report;
    const maxG = meta.maxGrade;

    const summaryData = [
      ['تقرير تحليل نتائج التلاميذ والقراءة البيداغوجية'],
      [],
      ['المؤسسة التعليمية', teacher?.school || '—', 'الأستاذ(ة)', teacher?.name || '—'],
      ['المادة الدراسية', meta.subject || teacher?.subject || '—', 'القسم / الفوج', meta.className],
      ['الفصل الدراسي', meta.term, 'السنة الدراسية', meta.academicYear],
      ['عدد التلاميذ', totalStudents, 'تاريخ التحليل', new Date(report.createdAt).toLocaleDateString('ar-DZ')],
      ['المستوى العام للقسم', levelInfo.label, 'تجانس القسم', reading.homogeneityLabel],
      [],
      ['أولاً: إحصائيات المكونات ومعدل القسم في كل منها'],
      ['المكون', `معدل القسم (/${maxG})`, 'أعلى نقطة', 'أدنى نقطة', 'الوسيط', 'الانحراف المعياري', 'المتحصلون على المعدل', 'نسبة النجاح (%)'],
      ['التقويم المستمر', stats.continuous.average ?? '—', stats.continuous.max ?? '—', stats.continuous.min ?? '—', stats.continuous.median ?? '—', stats.continuous.stdDev ?? '—', stats.continuous.passCount, stats.continuous.passRate],
      ['الفروض', stats.tests.average ?? '—', stats.tests.max ?? '—', stats.tests.min ?? '—', stats.tests.median ?? '—', stats.tests.stdDev ?? '—', stats.tests.passCount, stats.tests.passRate],
      ['الاختبارات', stats.exam.average ?? '—', stats.exam.max ?? '—', stats.exam.min ?? '—', stats.exam.median ?? '—', stats.exam.stdDev ?? '—', stats.exam.passCount, stats.exam.passRate],
      ['المعدل العام للقسم', stats.overall.average ?? '—', stats.overall.max ?? '—', stats.overall.min ?? '—', stats.overall.median ?? '—', stats.overall.stdDev ?? '—', stats.overall.passCount, stats.overall.passRate],
      [],
      ['ثانياً: توزيع التلاميذ حسب فئات المعدل'],
      ['الفئة', 'عدد التلاميذ', 'النسبة المئوية (%)'],
      ...categories.map(c => [c.label, c.count, c.percentage]),
      [],
      ['ثالثاً: القراءة البيداغوجية في النتائج'],
      ...reading.blocks.map(b => [b.title, b.text]),
      [],
      ['رابعاً: التوصيات البيداغوجية وخطة المعالجة'],
      ...reading.recommendations.map((rec, i) => [`توصية ${i + 1}`, rec])
    ];

    if (report.teacherNotes && report.teacherNotes.trim()) {
      summaryData.push([], ['ملاحظات إضافية للأستاذ(ة)'], [report.teacherNotes.trim()]);
    }

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    wsSummary['!cols'] = [
      { wch: 30 }, { wch: 48 }, { wch: 16 }, { wch: 24 },
      { wch: 14 }, { wch: 18 }, { wch: 20 }, { wch: 16 }
    ];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'الملخص والقراءة');

    const studentsData = [
      ['الرتبة', 'الاسم واللقب', 'التقويم المستمر', 'الفروض', 'الاختبار', 'المعدل العام', 'التقدير', 'تصنيف المتابعة'],
      ...report.rankedStudents.map(s => [
        s.rank,
        s.name,
        s.continuous ?? '—',
        s.tests ?? '—',
        s.exam ?? '—',
        s.overall ?? '—',
        s.appreciation.label,
        s.riskStatus === 'top' ? 'متفوق' : s.riskStatus === 'at_risk' ? 'معرض للتعثر' : s.riskStatus === 'struggling' ? 'متعثر' : 'مستقر'
      ])
    ];
    const wsStudents = XLSX.utils.aoa_to_sheet(studentsData);
    wsStudents['!cols'] = [
      { wch: 10 }, { wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 18 }
    ];
    XLSX.utils.book_append_sheet(wb, wsStudents, 'نتائج التلاميذ');

    const atRiskList = report.atRiskStudents || [];
    const highlightsData = [
      ['أولاً: قائمة التلاميذ المتفوقين'],
      ['الرتبة', 'الاسم واللقب', 'المعدل العام', 'التقدير'],
      ...(report.topStudents.length > 0
        ? report.topStudents.map(s => [s.rank, s.name, s.overall, s.appreciation.label])
        : [['—', 'لا يوجد تلاميذ ضمن هذه الفئة', '—', '—']]),
      [],
      ['ثانياً: قائمة التلاميذ المعرضين للتعثر (متابعة وقائية)'],
      ['الرتبة', 'الاسم واللقب', 'الفرض', 'الاختبار', 'المعدل العام', 'سبب التنبيه'],
      ...(atRiskList.length > 0
        ? atRiskList.map(s => [s.rank, s.name, s.tests ?? '—', s.exam ?? '—', s.overall, s.riskReason || '—'])
        : [['—', 'لا يوجد تلاميذ معرضون للتعثر', '—', '—', '—', '—']]),
      [],
      [`ثالثاً: قائمة التلاميذ المتعثرين (أقل من ${meta.passMark}/${maxG})`],
      ['الرتبة', 'الاسم واللقب', 'التقويم المستمر', 'الفروض', 'الاختبار', 'المعدل العام'],
      ...(report.strugglingStudents.length > 0
        ? report.strugglingStudents.map(s => [s.rank, s.name, s.continuous ?? '—', s.tests ?? '—', s.exam ?? '—', s.overall])
        : [['—', 'لا يوجد تلاميذ متعثرون في هذا القسم', '—', '—', '—', '—']])
    ];
    const wsHighlights = XLSX.utils.aoa_to_sheet(highlightsData);
    wsHighlights['!cols'] = [
      { wch: 10 }, { wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 28 }
    ];
    XLSX.utils.book_append_sheet(wb, wsHighlights, 'قوائم المتابعة');

    const fileName = `تحليل_نتائج_${sanitizeFilename(meta.className)}_${sanitizeFilename(meta.term)}.xlsx`;
    XLSX.writeFile(wb, fileName);
  }

  // 2. Single-Subject Word Export
  function exportToWord(report, teacher) {
    const { meta, stats, categories, reading, levelInfo, totalStudents, rankedStudents } = report;
    const maxG = meta.maxGrade;
    const atRisk = report.atRiskStudents || [];

    const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <title>تقرير تحليل النتائج - ${escapeHtml(meta.className)}</title>
  <style>
    body { font-family: 'Arial', 'Tahoma', sans-serif; direction: rtl; color: #0f172a; line-height: 1.7; padding: 20px; }
    h1 { text-align: center; color: #1e3a8a; border-bottom: 2px solid #1e3a8a; padding-bottom: 8px; font-size: 20pt; }
    h2 { color: #1e40af; font-size: 14pt; margin-top: 20px; border-right: 4px solid #1e40af; padding-right: 10px; }
    .meta-table { width: 100%; border-collapse: collapse; margin: 14px 0; background: #f8fafc; }
    .meta-table td { border: 1px solid #cbd5e1; padding: 8px 12px; font-size: 11pt; }
    table.data { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 10.5pt; }
    table.data th { background: #1e3a8a; color: #fff; padding: 8px; border: 1px solid #1e3a8a; text-align: right; }
    table.data td { border: 1px solid #cbd5e1; padding: 7px 10px; }
    .reading-card { background: #f8fafc; border: 1px solid #cbd5e1; border-right: 4px solid #0f766e; padding: 10px 14px; margin: 10px 0; }
    .reading-card h3 { margin: 0 0 6px 0; font-size: 12pt; color: #0f172a; }
    .rec-box { background: #fffbeb; border: 1px solid #f59e0b; padding: 12px 16px; margin-top: 12px; }
    .signatures { width: 100%; margin-top: 36px; border: none; }
    .signatures td { border: none; text-align: center; font-weight: bold; padding-top: 20px; }
  </style>
</head>
<body>
  <h1>تقرير تحليل نتائج التلاميذ والقراءة البيداغوجية</h1>
  <table class="meta-table">
    <tr>
      <td><strong>المؤسسة التعليمية:</strong> ${escapeHtml(teacher?.school || '—')}</td>
      <td><strong>الأستاذ(ة):</strong> ${escapeHtml(teacher?.name || '—')}</td>
      <td><strong>المادة:</strong> ${escapeHtml(meta.subject || teacher?.subject || '—')}</td>
    </tr>
    <tr>
      <td><strong>القسم / الفوج:</strong> ${escapeHtml(meta.className)}</td>
      <td><strong>الفصل الدراسي:</strong> ${escapeHtml(meta.term)}</td>
      <td><strong>السنة الدراسية:</strong> ${escapeHtml(meta.academicYear)}</td>
    </tr>
    <tr>
      <td><strong>عدد التلاميذ:</strong> ${totalStudents}</td>
      <td><strong>المعدل العام للقسم:</strong> ${fmt(stats.overall.average)} / ${maxG}</td>
      <td><strong>نسبة النجاح:</strong> ${fmt(stats.overall.passRate)}% (${levelInfo.short})</td>
    </tr>
  </table>

  <h2>أولاً: نتائج تحليل المكونات ومعدل القسم في كل منها</h2>
  <table class="data">
    <thead>
      <tr>
        <th>المكون</th>
        <th>معدل القسم (/${maxG})</th>
        <th>أعلى نقطة</th>
        <th>أدنى نقطة</th>
        <th>الوسيط</th>
        <th>الانحراف المعياري</th>
        <th>عدد الناجحين</th>
        <th>نسبة النجاح</th>
      </tr>
    </thead>
    <tbody>
      <tr><td><strong>التقويم المستمر</strong></td><td>${fmt(stats.continuous.average)}</td><td>${fmt(stats.continuous.max)}</td><td>${fmt(stats.continuous.min)}</td><td>${fmt(stats.continuous.median)}</td><td>${fmt(stats.continuous.stdDev)}</td><td>${stats.continuous.passCount}</td><td>${fmt(stats.continuous.passRate)}%</td></tr>
      <tr><td><strong>الفروض</strong></td><td>${fmt(stats.tests.average)}</td><td>${fmt(stats.tests.max)}</td><td>${fmt(stats.tests.min)}</td><td>${fmt(stats.tests.median)}</td><td>${fmt(stats.tests.stdDev)}</td><td>${stats.tests.passCount}</td><td>${fmt(stats.tests.passRate)}%</td></tr>
      <tr><td><strong>الاختبارات</strong></td><td>${fmt(stats.exam.average)}</td><td>${fmt(stats.exam.max)}</td><td>${fmt(stats.exam.min)}</td><td>${fmt(stats.exam.median)}</td><td>${fmt(stats.exam.stdDev)}</td><td>${stats.exam.passCount}</td><td>${fmt(stats.exam.passRate)}%</td></tr>
      <tr style="background:#eff6ff;font-weight:bold;"><td>المعدل العام للقسم</td><td>${fmt(stats.overall.average)}</td><td>${fmt(stats.overall.max)}</td><td>${fmt(stats.overall.min)}</td><td>${fmt(stats.overall.median)}</td><td>${fmt(stats.overall.stdDev)}</td><td>${stats.overall.passCount}</td><td>${fmt(stats.overall.passRate)}%</td></tr>
    </tbody>
  </table>

  <h2>ثانياً: قوائم التلاميذ (المتفوقون / المعرضون للتعثر / المتعثرون)</h2>
  <p><strong>المتفوقون (${report.topStudents.length}):</strong> ${report.topStudents.map(s => `${escapeHtml(s.name)} (${fmt(s.overall)})`).join('، ') || 'لا يوجد'}</p>
  <p><strong>المعرضون للتعثر (${atRisk.length}):</strong> ${atRisk.map(s => `${escapeHtml(s.name)} (${fmt(s.overall)})`).join('، ') || 'لا يوجد'}</p>
  <p><strong>المتعثرون (${report.strugglingStudents.length}):</strong> ${report.strugglingStudents.map(s => `${escapeHtml(s.name)} (${fmt(s.overall)})`).join('، ') || 'لا يوجد'}</p>

  <h2>ثالثاً: القراءة البيداغوجية في النتائج</h2>
  ${reading.blocks.map(b => `<div class="reading-card"><h3>${escapeHtml(b.title)}</h3><p>${escapeHtml(b.text)}</p></div>`).join('')}

  <div class="rec-box">
    <h3 style="margin-top:0;color:#92400e;">التوصيات البيداغوجية وخطة المعالجة المقترحة</h3>
    <ul>${reading.recommendations.map(r => `<li>${escapeHtml(r)}</li>`).join('')}</ul>
  </div>

  ${report.teacherNotes && report.teacherNotes.trim() ? `<h2>ملاحظات إضافية للأستاذ(ة)</h2><p>${escapeHtml(report.teacherNotes.trim())}</p>` : ''}

  <h2>رابعاً: كشف نتائج التلاميذ المرتب</h2>
  <table class="data">
    <thead>
      <tr><th>الرتبة</th><th>الاسم واللقب</th><th>التقويم المستمر</th><th>الفروض</th><th>الاختبار</th><th>المعدل العام</th><th>التقدير</th></tr>
    </thead>
    <tbody>
      ${rankedStudents.map(s => `<tr><td>${s.rank}</td><td>${escapeHtml(s.name)}</td><td>${fmt(s.continuous)}</td><td>${fmt(s.tests)}</td><td>${fmt(s.exam)}</td><td><strong>${fmt(s.overall)}</strong></td><td>${escapeHtml(s.appreciation.label)}</td></tr>`).join('')}
    </tbody>
  </table>

  <table class="signatures">
    <tr>
      <td>إمضاء الأستاذ(ة)<br/><br/>${escapeHtml(teacher?.name || '')}</td>
      <td>إمضاء مدير المؤسسة<br/><br/>........................</td>
    </tr>
  </table>
</body>
</html>`;

    downloadWordHtml(html, `تقرير_تحليل_نتائج_${sanitizeFilename(meta.className)}_${sanitizeFilename(meta.term)}.doc`);
  }

  // 3. Multi-Subject All-Subjects Excel Export
  function exportMultiSubjectExcel(multiReport, teacher) {
    if (typeof XLSX === 'undefined') throw new Error('مكتبة إكسل غير محملة.');
    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };

    const { meta, overallStats, levelInfo, subjectStats, subjectNames, rankedStudents, reading } = multiReport;
    const maxG = meta.maxGrade;

    const overviewData = [
      ['التقرير العام لتحليل مستوى القسم في جميع المواد'],
      [],
      ['المؤسسة التعليمية', teacher?.school || '—', 'القسم / الفوج', meta.className],
      ['الفصل الدراسي', meta.term, 'السنة الدراسية', meta.academicYear],
      ['عدد التلاميذ', multiReport.totalStudents, 'عدد المواد', subjectNames.length],
      ['المعدل العام للقسم', `${fmt(overallStats.average)} / ${maxG}`, 'نسبة النجاح الإجمالية', `${fmt(overallStats.passRate)}%`],
      ['المستوى العام للقسم', levelInfo.label, 'المصدر', meta.source],
      [],
      ['أولاً: نتائج القسم حسب كل مادة'],
      ['المادة', `معدل القسم (/${maxG})`, 'نسبة النجاح (%)', 'أعلى نقطة', 'أدنى نقطة', 'الانحراف المعياري', 'التقييم'],
      ...subjectStats.map(s => [s.subject, s.average ?? '—', s.passRate, s.max ?? '—', s.min ?? '—', s.stdDev ?? '—', s.levelInfo.short]),
      [],
      ['ثانياً: القراءة العامة لنتائج القسم'],
      ...reading.blocks.map(b => [b.title, b.text]),
      [],
      ['ثالثاً: التوصيات العامة لمجلس القسم'],
      ...reading.recommendations.map((r, i) => [`توصية ${i + 1}`, r])
    ];
    const ws1 = XLSX.utils.aoa_to_sheet(overviewData);
    ws1['!cols'] = [{ wch: 28 }, { wch: 46 }, { wch: 18 }, { wch: 18 }, { wch: 14 }, { wch: 18 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, ws1, 'القراءة العامة والمواد');

    const matrixData = [
      ['الرتبة', 'الاسم واللقب', ...subjectNames, 'المعدل العام', 'التقدير', 'تصنيف المتابعة'],
      ...rankedStudents.map(s => [
        s.rank,
        s.name,
        ...subjectNames.map(sub => s.grades[sub] ?? '—'),
        s.overall,
        s.appreciation.label,
        s.riskStatus === 'top' ? 'متفوق' : s.riskStatus === 'at_risk' ? 'معرض للتعثر' : s.riskStatus === 'struggling' ? 'متعثر' : 'مستقر'
      ])
    ];
    const ws2 = XLSX.utils.aoa_to_sheet(matrixData);
    ws2['!cols'] = [{ wch: 8 }, { wch: 26 }, ...subjectNames.map(() => ({ wch: 14 })), { wch: 14 }, { wch: 14 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, ws2, 'كشف التلاميذ كل المواد');

    XLSX.writeFile(wb, `التقرير_العام_للقسم_${sanitizeFilename(meta.className)}_${sanitizeFilename(meta.term)}.xlsx`);
  }

  // 4. Student Follow-Up Card Word Export
  function exportStudentCardWord({ student, report, history, teacher }) {
    const maxG = report.meta.maxGrade;
    const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <title>بطاقة متابعة التلميذ - ${escapeHtml(student.name)}</title>
  <style>
    body { font-family: 'Arial', 'Tahoma', sans-serif; direction: rtl; color: #0f172a; line-height: 1.7; padding: 20px; }
    h1 { text-align: center; color: #1e3a8a; border-bottom: 2px solid #1e3a8a; padding-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; }
    th { background: #1e3a8a; color: #fff; padding: 8px; border: 1px solid #1e3a8a; text-align: right; }
    td { border: 1px solid #cbd5e1; padding: 8px 10px; }
  </style>
</head>
<body>
  <h1>بطاقة متابعة تلميذ</h1>
  <table>
    <tr>
      <td><strong>الاسم واللقب:</strong> ${escapeHtml(student.name)}</td>
      <td><strong>القسم:</strong> ${escapeHtml(report.meta.className)}</td>
      <td><strong>المؤسسة:</strong> ${escapeHtml(teacher?.school || '—')}</td>
    </tr>
    <tr>
      <td><strong>المعدل العام:</strong> ${fmt(student.overall)} / ${maxG}</td>
      <td><strong>الرتبة:</strong> ${student.rank} / ${report.totalStudents}</td>
      <td><strong>التقدير:</strong> ${escapeHtml(student.appreciation.label)}</td>
    </tr>
  </table>
  ${student.continuous !== undefined ? `
    <h3>تفصيل النقاط في التقرير الحالي (${escapeHtml(report.meta.subject || 'المادة')} - ${escapeHtml(report.meta.term)})</h3>
    <table>
      <tr><th>التقويم المستمر</th><th>الفرض 1</th><th>الفرض 2</th><th>معدل الفروض</th><th>الاختبار</th><th>المعدل العام</th></tr>
      <tr>
        <td>${fmt(student.continuous)}</td>
        <td>${fmt(student.test1)}</td>
        <td>${fmt(student.test2)}</td>
        <td>${fmt(student.tests)}</td>
        <td>${fmt(student.exam)}</td>
        <td><strong>${fmt(student.overall)}</strong></td>
      </tr>
    </table>
  ` : ''}
  ${history && history.length > 0 ? `
    <h3>سجل تطور النتائج عبر التقارير المحفوظة</h3>
    <table>
      <tr><th>المادة</th><th>الفصل</th><th>التقويم</th><th>الفروض</th><th>الاختبار</th><th>المعدل</th><th>معدل القسم</th></tr>
      ${history.map(h => `<tr><td>${escapeHtml(h.subject)}</td><td>${escapeHtml(h.term)}</td><td>${fmt(h.continuous)}</td><td>${fmt(h.tests)}</td><td>${fmt(h.exam)}</td><td><strong>${fmt(h.overall)}</strong></td><td>${fmt(h.classAverage)}</td></tr>`).join('')}
    </table>
  ` : ''}
</body>
</html>`;
    downloadWordHtml(html, `بطاقة_متابعة_${sanitizeFilename(student.name)}.doc`);
  }

  function exportToPDF() {
    window.print();
  }

  global.Exporter = {
    exportToExcel,
    exportToWord,
    exportMultiSubjectExcel,
    exportStudentCardWord,
    exportToPDF
  };
})(window);
