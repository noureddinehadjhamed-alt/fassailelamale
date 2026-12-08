/* ==========================================================================
   محرك قراءة ملفات إكسل وتحليل نتائج التلاميذ وتوليد القراءة البيداغوجية
   (يدعم التحليل لمادة واحدة + التحليل الشامل للقسم في كل المواد + تصنيف الفئات)
   ========================================================================== */

(function (global) {
  function parseGrade(val, maxGrade = 20) {
    if (val === null || val === undefined) return null;
    if (typeof val === 'number') {
      if (isNaN(val)) return null;
      return Math.max(0, Math.min(maxGrade, val));
    }
    let str = String(val).trim();
    if (!str || str === '-' || str === '/' || /^(غ|غائب|abs|absent|n\/a)$/i.test(str)) {
      return null;
    }
    str = str.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    str = str.replace(/[٫,]/g, '.');
    const match = str.match(/-?\d+(\.\d+)?/);
    if (!match) return null;
    const num = parseFloat(match[0]);
    if (isNaN(num)) return null;
    return Math.max(0, Math.min(maxGrade, num));
  }

  function round2(n) {
    if (n === null || n === undefined || isNaN(n)) return null;
    return Math.round(n * 100) / 100;
  }

  function formatNum(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return Number(n).toFixed(2);
  }

  function arStudents(n) {
    if (n === 0) return '0 تلميذ';
    if (n === 1) return 'تلميذ واحد';
    if (n === 2) return 'تلميذان';
    if (n >= 3 && n <= 10) return `${n} تلاميذ`;
    return `${n} تلميذاً`;
  }

  function normalizeName(name) {
    return String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/\s+/g, ' ');
  }

  function parseExcelFile(arrayBuffer) {
    if (typeof XLSX === 'undefined') {
      throw new Error('مكتبة قراءة ملفات إكسل (SheetJS) غير محملة.');
    }
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('الملف لا يحتوي على أي ورقة عمل.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

    const nonEmpty = matrix.filter(row =>
      Array.isArray(row) && row.some(cell => String(cell).trim() !== '')
    );

    if (nonEmpty.length < 2) {
      throw new Error('الملف فارغ أو لا يحتوي على بيانات كافية للتحليل (يجب توفر صف العناوين وصف واحد على الأقل للتلاميذ).');
    }

    let headerRowIdx = 0;
    let bestScore = -1;
    const maxScan = Math.min(10, nonEmpty.length - 1);
    const headerKeywords = [
      'الاسم', 'اللقب', 'التلميذ', 'الطالب', 'المتعلم', 'nom', 'prenom', 'name',
      'التقويم', 'المستمر', 'الفرض', 'الفروض', 'الاختبار', 'الامتحان', 'المعدل',
      'الرياضيات', 'العربية', 'الفرنسية', 'الانجليزية', 'الفيزياء', 'العلوم',
      'devoir', 'examen', 'composition', 'moyenne', 'evaluation', 'cc'
    ];

    for (let i = 0; i < maxScan; i++) {
      const row = nonEmpty[i];
      const filledCells = row.filter(c => String(c).trim() !== '').length;
      if (filledCells < 2) continue;
      let score = filledCells;
      for (const cell of row) {
        const txt = String(cell).toLowerCase();
        if (headerKeywords.some(k => txt.includes(k))) {
          score += 5;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        headerRowIdx = i;
      }
    }

    const rawHeaders = nonEmpty[headerRowIdx];
    const headers = rawHeaders.map((h, idx) => {
      const clean = String(h || '').trim();
      return clean || `عمود ${idx + 1}`;
    });

    const dataRows = nonEmpty.slice(headerRowIdx + 1).filter(row => {
      const joined = row.map(c => String(c).trim()).join(' ');
      if (!joined) return false;
      if (/^(المجموع|المعدل العام|معدل القسم|المتوسط|total|moyenne générale)/i.test(joined)) {
        return false;
      }
      return true;
    });

    return {
      sheetName: firstSheetName,
      headers,
      rows: dataRows
    };
  }

  function detectColumns(headers) {
    const norm = headers.map(h =>
      String(h).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').trim()
    );

    const findIdx = (patterns, exclude = []) => {
      for (const pat of patterns) {
        const idx = norm.findIndex((h, i) => !exclude.includes(i) && pat.test(h));
        if (idx >= 0) return idx;
      }
      return -1;
    };

    const used = [];
    const nameIdx = findIdx([
      /الاسم\s*واللقب|اللقب\s*والاسم|اسم\s*التلميذ|التلميذ|المتعلم|الطالب/,
      /^اللقب$|^nom$/,
      /^الاسم$|^name$|student/
    ]);
    if (nameIdx >= 0) used.push(nameIdx);

    let secondNameIdx = -1;
    if (nameIdx >= 0 && /^(اللقب|nom)$/i.test(norm[nameIdx])) {
      secondNameIdx = findIdx([/^الاسم$|^prenom$|^prénom$/], used);
      if (secondNameIdx >= 0) used.push(secondNameIdx);
    }

    const continuousIdx = findIdx([
      /تقويم\s*مستمر|التقويم|المراقبه\s*المستمره|النشاط|المشاركه|evaluation|cc|activite/
    ], used);
    if (continuousIdx >= 0) used.push(continuousIdx);

    const test1Idx = findIdx([
      /الفرض\s*1|الفرض\s*الاول|فرض\s*1|معدل\s*الفروض|الفروض|الفرض|devoir\s*1|devoir/
    ], used);
    if (test1Idx >= 0) used.push(test1Idx);

    const test2Idx = findIdx([
      /الفرض\s*2|الفرض\s*الثاني|فرض\s*2|devoir\s*2/
    ], used);
    if (test2Idx >= 0) used.push(test2Idx);

    const examIdx = findIdx([
      /الاختبار|اختبار|الامتحان|امتحان|التاليف|examen|composition|compo|exam/
    ], used);
    if (examIdx >= 0) used.push(examIdx);

    const overallIdx = findIdx([
      /المعدل\s*الفصلي|المعدل\s*العام|المعدل|moyenne|average/
    ], used);

    return {
      nameIdx: nameIdx >= 0 ? nameIdx : 0,
      secondNameIdx,
      continuousIdx,
      test1Idx,
      test2Idx,
      examIdx,
      overallIdx
    };
  }

  function computeStats(values, maxGrade = 20) {
    const valid = values.filter(v => v !== null && v !== undefined && !isNaN(v));
    const passMark = maxGrade / 2;
    if (valid.length === 0) {
      return {
        count: 0,
        average: null,
        min: null,
        max: null,
        median: null,
        stdDev: null,
        passCount: 0,
        failCount: 0,
        passRate: 0
      };
    }

    const sorted = [...valid].sort((a, b) => a - b);
    const sum = valid.reduce((acc, v) => acc + v, 0);
    const average = sum / valid.length;
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    const mid = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];

    const variance = valid.reduce((acc, v) => acc + Math.pow(v - average, 2), 0) / valid.length;
    const stdDev = Math.sqrt(variance);

    const passCount = valid.filter(v => v >= passMark).length;
    const failCount = valid.length - passCount;
    const passRate = (passCount / valid.length) * 100;

    return {
      count: valid.length,
      average: round2(average),
      min: round2(min),
      max: round2(max),
      median: round2(median),
      stdDev: round2(stdDev),
      passCount,
      failCount,
      passRate: round2(passRate)
    };
  }

  function getAppreciation(grade, maxGrade = 20) {
    if (grade === null || grade === undefined) {
      return { label: 'غائب', key: 'absent', badgeClass: 'badge-weak' };
    }
    const pct = (grade / maxGrade) * 100;
    if (pct >= 80) return { label: 'ممتاز', key: 'excellent', badgeClass: 'badge-excellent' };
    if (pct >= 70) return { label: 'جيد', key: 'good', badgeClass: 'badge-good' };
    if (pct >= 60) return { label: 'مستحسن', key: 'fair', badgeClass: 'badge-fair' };
    if (pct >= 50) return { label: 'متوسط', key: 'average', badgeClass: 'badge-average' };
    return { label: 'دون المتوسط', key: 'weak', badgeClass: 'badge-weak' };
  }

  function getOverallLevelClassification(avg, passRate, maxGrade = 20) {
    const pct = (avg / maxGrade) * 100;
    if (pct >= 72 && passRate >= 85) {
      return { label: 'ممتاز ومرتفع جداً', short: 'ممتاز', tone: 'success' };
    }
    if (pct >= 60 && passRate >= 70) {
      return { label: 'جيد ومستقر', short: 'جيد', tone: 'success' };
    }
    if (pct >= 50 && passRate >= 55) {
      return { label: 'مقبول / متوسط', short: 'متوسط', tone: 'warning' };
    }
    if (pct >= 42 || passRate >= 40) {
      return { label: 'دون المتوسط (يحتاج دعماً)', short: 'دون المتوسط', tone: 'warning' };
    }
    return { label: 'ضعيف (يتطلب معالجة مستعجلة)', short: 'ضعيف', tone: 'danger' };
  }

  // Classify student risk tier: 'top' | 'at_risk' | 'struggling' | 'stable'
  function classifyStudentRisk(student, maxGrade = 20) {
    const passMark = maxGrade / 2;
    const topMark = maxGrade * 0.7;      // 14/20
    const atRiskUpper = maxGrade * 0.6;  // 12/20

    if (student.overall === null || student.overall === undefined) {
      return { status: 'struggling', reason: 'غياب أو نقص في النقاط' };
    }
    if (student.overall >= topMark) {
      return { status: 'top', reason: 'تفوق مستمر' };
    }
    if (student.overall < passMark) {
      return { status: 'struggling', reason: `معدل أقل من ${passMark}` };
    }

    // Passing (>= 10), check if At-Risk (معرض للتعثر)
    const reasons = [];
    if (student.overall < atRiskUpper) {
      reasons.push(`قريب من عتبة التعثر (${formatNum(student.overall)})`);
    }
    if (student.exam !== null && student.exam !== undefined && student.exam < passMark) {
      reasons.push(`أخفق في الاختبار (${formatNum(student.exam)})`);
    }
    if (
      student.tests !== null && student.tests !== undefined &&
      student.exam !== null && student.exam !== undefined &&
      (student.tests - student.exam) >= maxGrade * 0.125
    ) {
      reasons.push('تراجع ملحوظ في الاختبار مقارنة بالفرض');
    }

    if (reasons.length > 0) {
      return { status: 'at_risk', reason: reasons[0] };
    }
    return { status: 'stable', reason: 'مستقر' };
  }

  // Main single-subject analysis pipeline
  function analyzeDataset({ rows, mapping, config }) {
    const maxGrade = Number(config.maxGrade) || 20;
    const passMark = maxGrade / 2;
    const formula = config.formula || 'maghreb_2';

    const students = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      let name = String(row[mapping.nameIdx] || '').trim();
      if (mapping.secondNameIdx >= 0) {
        const second = String(row[mapping.secondNameIdx] || '').trim();
        name = `${name} ${second}`.trim();
      }
      if (!name) continue;

      const continuous = mapping.continuousIdx >= 0 ? parseGrade(row[mapping.continuousIdx], maxGrade) : null;
      const test1 = mapping.test1Idx >= 0 ? parseGrade(row[mapping.test1Idx], maxGrade) : null;
      const test2 = mapping.test2Idx >= 0 ? parseGrade(row[mapping.test2Idx], maxGrade) : null;

      let tests = null;
      if (test1 !== null && test2 !== null) {
        tests = round2((test1 + test2) / 2);
      } else if (test1 !== null) {
        tests = round2(test1);
      } else if (test2 !== null) {
        tests = round2(test2);
      }

      const exam = mapping.examIdx >= 0 ? parseGrade(row[mapping.examIdx], maxGrade) : null;
      const fileOverall = mapping.overallIdx >= 0 ? parseGrade(row[mapping.overallIdx], maxGrade) : null;

      let overall = null;
      if (formula === 'from_file' && fileOverall !== null) {
        overall = round2(fileOverall);
      } else {
        const cVal = continuous;
        const tVal = tests;
        const eVal = exam;

        if (cVal !== null && tVal !== null && eVal !== null) {
          if (formula === 'maghreb_3') {
            overall = round2((cVal + tVal + eVal * 3) / 5);
          } else if (formula === 'simple') {
            overall = round2((cVal + tVal + eVal) / 3);
          } else {
            overall = round2((cVal + tVal + eVal * 2) / 4);
          }
        } else if (fileOverall !== null) {
          overall = round2(fileOverall);
        } else {
          const parts = [];
          if (cVal !== null) parts.push({ v: cVal, w: 1 });
          if (tVal !== null) parts.push({ v: tVal, w: 1 });
          if (eVal !== null) parts.push({ v: eVal, w: formula === 'simple' ? 1 : (formula === 'maghreb_3' ? 3 : 2) });
          if (parts.length > 0) {
            const wSum = parts.reduce((a, p) => a + p.w, 0);
            const total = parts.reduce((a, p) => a + p.v * p.w, 0);
            overall = round2(total / wSum);
          }
        }
      }

      if (continuous === null && tests === null && exam === null && overall === null) {
        continue;
      }

      const st = {
        index: students.length + 1,
        name,
        continuous,
        test1,
        test2,
        tests,
        exam,
        overall,
        appreciation: getAppreciation(overall, maxGrade)
      };
      const risk = classifyStudentRisk(st, maxGrade);
      st.riskStatus = risk.status;
      st.riskReason = risk.reason;
      students.push(st);
    }

    if (students.length === 0) {
      throw new Error('لم يتم العثور على أي نقاط صالحة في الأعمدة المختارة. يرجى التحقق من ربط الأعمدة.');
    }

    const rankedOrder = [...students].sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1));
    rankedOrder.forEach((st, idx) => {
      if (idx > 0 && st.overall === rankedOrder[idx - 1].overall) {
        st.rank = rankedOrder[idx - 1].rank;
      } else {
        st.rank = idx + 1;
      }
    });

    const stats = {
      continuous: computeStats(students.map(s => s.continuous), maxGrade),
      tests: computeStats(students.map(s => s.tests), maxGrade),
      exam: computeStats(students.map(s => s.exam), maxGrade),
      overall: computeStats(students.map(s => s.overall), maxGrade)
    };

    const categories = [
      { key: 'excellent', label: `ممتاز (${round2(maxGrade * 0.8)} - ${maxGrade})`, short: 'ممتاز', color: '#7c3aed', count: 0 },
      { key: 'good', label: `جيد (${round2(maxGrade * 0.7)} - ${round2(maxGrade * 0.8 - 0.01)})`, short: 'جيد', color: '#059669', count: 0 },
      { key: 'fair', label: `مستحسن (${round2(maxGrade * 0.6)} - ${round2(maxGrade * 0.7 - 0.01)})`, short: 'مستحسن', color: '#0284c7', count: 0 },
      { key: 'average', label: `متوسط (${round2(maxGrade * 0.5)} - ${round2(maxGrade * 0.6 - 0.01)})`, short: 'متوسط', color: '#d97706', count: 0 },
      { key: 'weak', label: `متعثر (أقل من ${passMark})`, short: 'متعثر', color: '#dc2626', count: 0 }
    ];

    const validOverallCount = students.filter(s => s.overall !== null).length || 1;
    students.forEach(s => {
      const cat = categories.find(c => c.key === s.appreciation.key);
      if (cat) cat.count++;
    });
    categories.forEach(c => {
      c.percentage = round2((c.count / validOverallCount) * 100);
    });

    // Three explicit lists: Top / At-Risk / Struggling
    const topStudents = rankedOrder.filter(s => s.riskStatus === 'top');
    const atRiskStudents = rankedOrder.filter(s => s.riskStatus === 'at_risk');
    const strugglingStudents = [...rankedOrder]
      .filter(s => s.riskStatus === 'struggling')
      .reverse();

    const levelInfo = getOverallLevelClassification(
      stats.overall.average ?? 0,
      stats.overall.passRate ?? 0,
      maxGrade
    );

    const reading = generatePedagogicalReading({
      stats,
      categories,
      students,
      topStudents,
      atRiskStudents,
      strugglingStudents,
      levelInfo,
      maxGrade,
      config
    });

    return {
      id: 'rep_' + Date.now(),
      createdAt: new Date().toISOString(),
      meta: {
        className: config.className || 'قسم غير محدد',
        term: config.term || 'الفصل الأول',
        academicYear: config.academicYear || '2026/2025',
        subject: config.subject || '',
        maxGrade,
        passMark,
        formula,
        fileName: config.fileName || 'بيانات افتراضية'
      },
      totalStudents: students.length,
      levelInfo,
      stats,
      categories,
      students,
      rankedStudents: rankedOrder,
      topStudents,
      atRiskStudents,
      strugglingStudents,
      reading,
      teacherNotes: ''
    };
  }

  function generatePedagogicalReading({ stats, categories, students, topStudents, atRiskStudents, strugglingStudents, levelInfo, maxGrade, config }) {
    const ov = stats.overall;
    const cc = stats.continuous;
    const ts = stats.tests;
    const ex = stats.exam;
    const passMark = maxGrade / 2;

    let overallText = `سجّل قسم "${config.className || 'المعني'}" خلال ${config.term || 'الفصل الدراسي'} معدلاً عاماً قدره ${formatNum(ov.average)}/${maxGrade} بنسبة نجاح بلغت ${formatNum(ov.passRate)}% (${arStudents(ov.passCount)} متحصلاً على المعدل من أصل ${arStudents(ov.count)})، وهو ما يصنّف المستوى العام للقسم ضمن خانة "${levelInfo.label}". `;
    overallText += `تراوحت المعدلات الفردية بين أدنى معدل (${formatNum(ov.min)}/${maxGrade}) وأعلى معدل (${formatNum(ov.max)}/${maxGrade})، بوسيط حسابي قدره ${formatNum(ov.median)}/${maxGrade}.`;

    const compParts = [];
    if (cc.average !== null) compParts.push(`بلغ معدل القسم في التقويم المستمر ${formatNum(cc.average)}/${maxGrade} (نسبة النجاح ${formatNum(cc.passRate)}%)`);
    if (ts.average !== null) compParts.push(`وفي الفروض ${formatNum(ts.average)}/${maxGrade} (نسبة النجاح ${formatNum(ts.passRate)}%)`);
    if (ex.average !== null) compParts.push(`وفي الاختبارات ${formatNum(ex.average)}/${maxGrade} (نسبة النجاح ${formatNum(ex.passRate)}%)`);

    let componentsText = compParts.length > 0 ? compParts.join('، ') + '. ' : 'لا تتوفر بيانات كافية لمقارنة المكونات. ';
    let componentsTone = 'primary';

    if (cc.average !== null && ex.average !== null) {
      const gapCCEx = round2(cc.average - ex.average);
      const thresholdBig = maxGrade * 0.125;
      if (gapCCEx >= thresholdBig) {
        componentsText += `يُلاحظ فارق معتبر (+${formatNum(gapCCEx)} نقطة) لصالح التقويم المستمر مقارنة بالاختبار، مما يشير إما إلى تضخيم نسبي لنقاط التقويم المستمر أو إلى صعوبة استرجاع المكتسبات أثناء الاختبارات الكتابية الشاملة.`;
        componentsTone = 'warning';
      } else if (gapCCEx <= -thresholdBig) {
        componentsText += `تفوّق أداء التلاميذ في الاختبار مقارنة بالتقويم المستمر بفارق ${formatNum(Math.abs(gapCCEx))} نقطة، ما يعكس جدية التحضير للاختبار النهائي أو صرامة معايير التقويم المستمر.`;
        componentsTone = 'accent';
      } else {
        componentsText += `يوجد تقارب وانسجام جيد بين نقاط التقويم المستمر ونتائج الاختبار (فارق ${formatNum(Math.abs(gapCCEx))} نقطة)، مما يؤكد مصداقية التقويم وتوازن الأداء.`;
        componentsTone = 'success';
      }
    }

    if (ts.average !== null && ex.average !== null) {
      const diffExTs = round2(ex.average - ts.average);
      if (diffExTs >= maxGrade * 0.04) {
        componentsText += ` كما سُجّل تحسّن إيجابي في الاختبار مقارنة بالفروض بمقدار +${formatNum(diffExTs)} نقطة.`;
      } else if (diffExTs <= -(maxGrade * 0.05)) {
        componentsText += ` في المقابل، تراجع الأداء في الاختبار مقارنة بالفروض بمقدار ${formatNum(Math.abs(diffExTs))} نقطة، ما يستدعي مراجعة مدى ملاءمة مواضيع الاختبار وطولها الزمني.`;
      }
    }

    const sd = ov.stdDev ?? 0;
    const sdRatio = sd / maxGrade;
    let homogeneityLabel = '';
    let homogeneityTone = 'accent';
    let homogeneityText = '';

    if (sdRatio <= 0.11) {
      homogeneityLabel = 'قسم متجانس جداً';
      homogeneityTone = 'success';
      homogeneityText = `بلغ الانحراف المعياري للمعدلات ${formatNum(sd)}، وهو مؤشر منخفض يدل على أن القسم "${homogeneityLabel}" ومتقارب المستويات، مما يسهّل تسيير وتيرة الدرس وتنفيذ الأنشطة الجماعية.`;
    } else if (sdRatio <= 0.175) {
      homogeneityLabel = 'قسم متوسط التجانس';
      homogeneityTone = 'accent';
      homogeneityText = `بلغ الانحراف المعياري للمعدلات ${formatNum(sd)}، ما يصنّف القسم ضمن خانة "${homogeneityLabel}"؛ حيث توجد نواة متقاربة في المستوى مع وجود بعض الفوارق الفردية الطبيعية التي تستدعي التنويع في الأنشطة.`;
    } else {
      homogeneityLabel = 'قسم متباين المستويات (غير متجانس)';
      homogeneityTone = 'warning';
      homogeneityText = `سُجّل انحراف معياري مرتفع نسبياً (${formatNum(sd)}) ومدى واسع بين أعلى وأدنى معدل (${formatNum((ov.max ?? 0) - (ov.min ?? 0))} نقطة)، مما يدل على أن القسم "${homogeneityLabel}"؛ ويتطلب ذلك اعتماد البيداغوجيا الفارقية وتفويج التلاميذ حسب مستوياتهم.`;
    }

    const excCount = topStudents.length;
    const excPct = round2((excCount / (students.length || 1)) * 100);
    const riskCount = atRiskStudents.length;
    const riskPct = round2((riskCount / (students.length || 1)) * 100);
    const weakCount = strugglingStudents.length;
    const weakPct = round2((weakCount / (students.length || 1)) * 100);

    let categoriesText = `تنقسم فئات الدعم والمتابعة في القسم إلى: المتفوقين (≥ ${round2(maxGrade * 0.7)}) بنسبة ${excPct}% (${arStudents(excCount)})، والمعرضين للتعثر (معدل هش بين ${passMark} و${round2(maxGrade * 0.6)} أو إخفاق في الاختبار) بنسبة ${riskPct}% (${arStudents(riskCount)})، والمتعثرين (أقل من ${passMark}) بنسبة ${weakPct}% (${arStudents(weakCount)}). `;
    if (weakCount === 0 && riskCount === 0) {
      categoriesText += `نُشيد بمستوى القسم الممتاز وخلوّه من حالات التعثر أو الهشاشة الدراسية.`;
    } else if (weakPct >= 35) {
      categoriesText += `نسبة التعثر مرتفعة وتستوجب برمجة حصص معالجة بيداغوجية مركزة وتشخيص النقائص القاعدية لكل تلميذ متعثر.`;
    } else {
      categoriesText += `الوقاية المبكرة مع فئة المعرضين للتعثر (${arStudents(riskCount)}) ستمنع تراجعهم في الفصل القادم وتدعم استقرار نسبة النجاح.`;
    }

    const recommendations = [];
    if (weakCount > 0) {
      recommendations.push(`إعداد خطة معالجة بيداغوجية موجهة لفئة المتعثرين (${arStudents(weakCount)}) تركز على استدراك الموارد الأساسية وبناء تمارين متدرجة الصعوبة.`);
    }
    if (riskCount > 0) {
      recommendations.push(`تفعيل متابعة وقائية لفئة المعرضين للتعثر (${arStudents(riskCount)}) عبر تكليفات قصيرة وتقييمات تكوينية دورية لمنع انحدار معدلاتهم دون عتبة النجاح.`);
    }
    if (ex.average !== null && cc.average !== null && cc.average - ex.average >= maxGrade * 0.125) {
      recommendations.push(`مراجعة شبكة تنقيط التقويم المستمر ليعكس بشكل أدق الكفاءات الكتابية للتلاميذ، مع تدريبهم على نماذج اختبارات شاملة ضمن الوقت المحدد.`);
    }
    if (ex.average !== null && ts.average !== null && ex.average < ts.average - maxGrade * 0.05) {
      recommendations.push(`تخصيص حصص للمراجعة التوليفية قبل الاختبارات لربط دروس الوحدة ببعضها البعض ومعالجة رهبة الاختبار.`);
    }
    if (sdRatio > 0.175) {
      recommendations.push(`تطبيق البيداغوجيا الفارقية داخل القسم وتشكيل أفواج عمل متكاملة (التعلم بالأقران) لتقليص الفجوة بين المتفوقين والمتعثرين.`);
    }
    if (excCount > 0) {
      recommendations.push(`تحفيز فئة المتفوقين (${arStudents(excCount)}) بتمارين إثرائية ومهام تحدٍ للحفاظ على وتيرة تميزهم وإشراكهم في مساعدة زملائهم.`);
    }

    return {
      homogeneityLabel,
      blocks: [
        { title: '1. تقييم المستوى العام للقسم', icon: '📊', tone: levelInfo.tone, text: overallText },
        { title: '2. مقارنة التقويم المستمر والفروض والاختبارات', icon: '⚖️', tone: componentsTone, text: componentsText },
        { title: '3. تحليل تجانس القسم وتشتت النقاط', icon: '🎯', tone: homogeneityTone, text: homogeneityText },
        { title: '4. قراءة في فئات التلاميذ (متفوقون / معرضون للتعثر / متعثرون)', icon: '👥', tone: weakPct >= 35 ? 'danger' : 'primary', text: categoriesText }
      ],
      recommendations
    };
  }

  /* ========================================================================
     Multi-Subject Class Overall Analysis (تحليل المستوى العام للقسم في كل المواد)
     ======================================================================== */
  function analyzeMultiSubjectClass({ subjectNames, studentMap, config }) {
    const maxGrade = Number(config.maxGrade) || 20;
    const passMark = maxGrade / 2;

    if (!subjectNames || subjectNames.length === 0) {
      throw new Error('لم يتم تحديد أي مواد للتحليل العام للقسم.');
    }

    const students = [];
    studentMap.forEach(entry => {
      const gradesArr = [];
      subjectNames.forEach(sub => {
        const g = entry.grades[sub];
        if (g !== null && g !== undefined && !isNaN(g)) {
          gradesArr.push(g);
        }
      });
      if (gradesArr.length === 0) return;
      const overall = round2(gradesArr.reduce((a, b) => a + b, 0) / gradesArr.length);
      const failedSubjects = subjectNames.filter(sub => entry.grades[sub] !== null && entry.grades[sub] !== undefined && entry.grades[sub] < passMark);

      const st = {
        name: entry.name,
        grades: entry.grades,
        overall,
        failedSubjectsCount: failedSubjects.length,
        failedSubjects,
        appreciation: getAppreciation(overall, maxGrade)
      };

      // Risk classification across all subjects
      if (overall >= maxGrade * 0.7) {
        st.riskStatus = 'top';
        st.riskReason = 'تفوق عام في معظم المواد';
      } else if (overall < passMark) {
        st.riskStatus = 'struggling';
        st.riskReason = `تعثر عام (أخفق في ${failedSubjects.length} مادة)`;
      } else if (overall < maxGrade * 0.6 || failedSubjects.length >= Math.ceil(subjectNames.length * 0.4)) {
        st.riskStatus = 'at_risk';
        st.riskReason = overall < maxGrade * 0.6
          ? `معدل عام هش (${formatNum(overall)})`
          : `إخفاق في ${failedSubjects.length} مواد رغم النجاح العام`;
      } else {
        st.riskStatus = 'stable';
        st.riskReason = 'مستقر';
      }

      students.push(st);
    });

    if (students.length === 0) {
      throw new Error('لا توجد بيانات تلاميذ صالحة لحساب المستوى العام للقسم.');
    }

    const rankedStudents = [...students].sort((a, b) => b.overall - a.overall);
    rankedStudents.forEach((st, idx) => {
      st.rank = (idx > 0 && st.overall === rankedStudents[idx - 1].overall)
        ? rankedStudents[idx - 1].rank
        : idx + 1;
    });

    // Per-subject stats
    const subjectStats = subjectNames.map(sub => {
      const vals = students.map(s => s.grades[sub]).filter(v => v !== null && v !== undefined);
      const st = computeStats(vals, maxGrade);
      const lvl = getOverallLevelClassification(st.average ?? 0, st.passRate ?? 0, maxGrade);
      return {
        subject: sub,
        ...st,
        levelInfo: lvl
      };
    });

    const overallStats = computeStats(students.map(s => s.overall), maxGrade);
    const levelInfo = getOverallLevelClassification(overallStats.average ?? 0, overallStats.passRate ?? 0, maxGrade);

    const sortedByAvg = [...subjectStats].filter(s => s.average !== null).sort((a, b) => b.average - a.average);
    const strongestSubject = sortedByAvg[0] || null;
    const weakestSubject = sortedByAvg[sortedByAvg.length - 1] || null;
    const weakSubjects = sortedByAvg.filter(s => s.average < passMark);

    const topStudents = rankedStudents.filter(s => s.riskStatus === 'top');
    const atRiskStudents = rankedStudents.filter(s => s.riskStatus === 'at_risk');
    const strugglingStudents = [...rankedStudents].filter(s => s.riskStatus === 'struggling').reverse();

    // General Pedagogical Reading across ALL subjects
    const blocks = [
      {
        title: '1. القراءة العامة للمستوى الإجمالي للقسم',
        icon: '🏫',
        tone: levelInfo.tone,
        text: `حقق قسم "${config.className || 'المعني'}" في مجموع ${subjectNames.length} مواد خلال ${config.term || 'الفصل الدراسي'} معدلاً عاماً قدره ${formatNum(overallStats.average)}/${maxGrade} بنسبة نجاح إجمالية بلغت ${formatNum(overallStats.passRate)}% (${arStudents(overallStats.passCount)} من أصل ${arStudents(overallStats.count)})، ما يضع القسم في مستوى "${levelInfo.label}".`
      },
      {
        title: '2. مقارنة الأداء بين المواد (نقاط القوة والضعف)',
        icon: '📚',
        tone: weakSubjects.length > 0 ? 'warning' : 'success',
        text: strongestSubject && weakestSubject
          ? `سُجّل أعلى أداء للقسم في مادة "${strongestSubject.subject}" بمعدل ${formatNum(strongestSubject.average)}/${maxGrade} (نسبة نجاح ${formatNum(strongestSubject.passRate)}%)، بينما سُجّل أدنى أداء في مادة "${weakestSubject.subject}" بمعدل ${formatNum(weakestSubject.average)}/${maxGrade} (نسبة نجاح ${formatNum(weakestSubject.passRate)}%) بفارق ${formatNum(strongestSubject.average - weakestSubject.average)} نقطة بين أقوى وأضعف مادة.` +
            (weakSubjects.length > 0 ? ` وتُعد المواد التالية دون المعدل العام وتحتاج لدعم جماعي: ${weakSubjects.map(w => w.subject).join('، ')}.` : ' كما حقق القسم معدل النجاح في جميع المواد المدرجة.')
          : 'تتوفر مادة واحدة فقط في هذا التقرير.'
      },
      {
        title: '3. خريطة التلاميذ في مجلس القسم',
        icon: '👥',
        tone: strugglingStudents.length / students.length >= 0.35 ? 'danger' : 'accent',
        text: `يضم القسم ${arStudents(topStudents.length)} في قائمة المتفوقين (≥ ${round2(maxGrade * 0.7)})، و${arStudents(atRiskStudents.length)} في قائمة المعرضين للتعثر (معدل هش أو إخفاق في عدة مواد)، و${arStudents(strugglingStudents.length)} في قائمة المتعثرين (معدل عام أقل من ${passMark}).`
      }
    ];

    const recommendations = [];
    if (weakSubjects.length > 0) {
      recommendations.push(`تنسيق عمل مشترك في مجلس القسم لدعم المواد ذات المعدلات المتدنية (${weakSubjects.map(w => w.subject).join('، ')}) عبر برمجة حصص دعم واستدراك موجهة.`);
    }
    if (strugglingStudents.length > 0) {
      recommendations.push(`مرافقة فردية واستدعاء أولياء أمور التلاميذ المتعثرين (${arStudents(strugglingStudents.length)}) لوضع خطة متابعة منزلية ومدرسية مشتركة.`);
    }
    if (atRiskStudents.length > 0) {
      recommendations.push(`مراقبة التلاميذ المعرضين للتعثر (${arStudents(atRiskStudents.length)}) خاصة الذين أخفقوا في أكثر من مادتين لتفادي تراجع معدلهم العام.`);
    }
    if (topStudents.length > 0) {
      recommendations.push(`تكريم المتفوقين (${arStudents(topStudents.length)}) وتشجيعهم بلوحات الشرف والتهنئة في مجلس القسم للحفاظ على روح التنافس الإيجابي.`);
    }

    return {
      id: 'multi_' + Date.now(),
      createdAt: new Date().toISOString(),
      meta: {
        className: config.className || 'قسم غير محدد',
        term: config.term || 'الفصل الأول',
        academicYear: config.academicYear || '2026/2025',
        maxGrade,
        passMark,
        source: config.source || 'ملف شامل لكل المواد'
      },
      totalStudents: students.length,
      subjectNames,
      subjectStats,
      overallStats,
      levelInfo,
      strongestSubject,
      weakestSubject,
      rankedStudents,
      topStudents,
      atRiskStudents,
      strugglingStudents,
      reading: { blocks, recommendations }
    };
  }

  function analyzeMultiSubjectFromExcel({ headers, rows, config }) {
    const maxGrade = Number(config.maxGrade) || 20;
    const normHeaders = headers.map(h => normalizeName(h));
    let nameIdx = normHeaders.findIndex(h => /الاسم|اللقب|التلميذ|المتعلم|nom|name/.test(h));
    if (nameIdx < 0) nameIdx = 0;

    // All other columns with numeric data (excluding total/average/rank columns)
    const subjectCols = [];
    headers.forEach((h, idx) => {
      if (idx === nameIdx) return;
      if (/^(الرقم|الرتبه|المعدل العام|المعدل|المجموع|التقدير|الملاحظه|rank|moyenne|total)/i.test(normHeaders[idx])) return;
      const hasNum = rows.some(r => parseGrade(r[idx], maxGrade) !== null);
      if (hasNum) {
        subjectCols.push({ idx, name: h });
      }
    });

    if (subjectCols.length === 0) {
      throw new Error('لم يتم العثور على أعمدة مواد تحتوي على نقاط صالحة في الملف.');
    }

    const studentMap = new Map();
    rows.forEach(row => {
      const name = String(row[nameIdx] || '').trim();
      if (!name) return;
      const key = normalizeName(name);
      const grades = {};
      subjectCols.forEach(col => {
        grades[col.name] = parseGrade(row[col.idx], maxGrade);
      });
      studentMap.set(key, { name, grades });
    });

    return analyzeMultiSubjectClass({
      subjectNames: subjectCols.map(c => c.name),
      studentMap,
      config
    });
  }

  function analyzeMultiSubjectFromSavedReports(reports, config) {
    if (!reports || reports.length === 0) {
      throw new Error('لا توجد تقارير محفوظة لهذا القسم لدمجها.');
    }
    const maxGrade = reports[0].meta?.maxGrade || 20;
    const subjectNames = [];
    const studentMap = new Map();

    reports.forEach(rep => {
      const subName = rep.meta?.subject || rep.ownerSubject || `مادة ${subjectNames.length + 1}`;
      if (!subjectNames.includes(subName)) {
        subjectNames.push(subName);
      }
      const list = rep.rankedStudents || rep.students || [];
      list.forEach(st => {
        const key = normalizeName(st.name);
        if (!studentMap.has(key)) {
          studentMap.set(key, { name: st.name, grades: {} });
        }
        studentMap.get(key).grades[subName] = st.overall;
      });
    });

    return analyzeMultiSubjectClass({
      subjectNames,
      studentMap,
      config: {
        ...config,
        maxGrade,
        source: `دمج تلقائي من ${reports.length} تقارير محفوظة`
      }
    });
  }

  // Templates & Demo Datasets
  function downloadSampleTemplate() {
    if (typeof XLSX === 'undefined') throw new Error('مكتبة إكسل غير محملة.');
    const sampleRows = [
      ['الاسم واللقب', 'التقويم المستمر', 'الفرض 1', 'الفرض 2', 'الاختبار'],
      ['بن علي أمين', 16.5, 15.0, 16.0, 15.5],
      ['بوزيد سارة', 18.0, 17.5, 18.5, 18.0],
      ['مرابطي يوسف', 13.0, 11.5, 12.0, 10.5],
      ['قاسمي مريم', 15.0, 14.0, 14.5, 13.5],
      ['شريف أيمن', 10.5, 8.5, 9.0, 7.5],
      ['حداد نسرين', 14.5, 13.0, 14.0, 12.5],
      ['زروقي كريم', 11.0, 9.5, 10.0, 8.5],
      ['بن عمر ياسمين', 17.0, 16.0, 17.0, 16.5],
      ['دحماني وليد', 9.5, 7.0, 8.0, 6.5],
      ['سليماني رانيا', 15.5, 14.5, 15.0, 14.0]
    ];
    const ws = XLSX.utils.aoa_to_sheet(sampleRows);
    ws['!cols'] = [{ wch: 24 }, { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 14 }];
    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };
    XLSX.utils.book_append_sheet(wb, ws, 'نقاط التلاميذ');
    XLSX.writeFile(wb, 'نموذج_نقاط_التلاميذ.xlsx');
  }

  function downloadMultiSubjectTemplate() {
    if (typeof XLSX === 'undefined') throw new Error('مكتبة إكسل غير محملة.');
    const demo = getMultiSubjectDemoDataset();
    const ws = XLSX.utils.aoa_to_sheet([demo.headers, ...demo.rows.slice(0, 10)]);
    ws['!cols'] = [{ wch: 24 }, ...demo.headers.slice(1).map(() => ({ wch: 16 }))];
    const wb = XLSX.utils.book_new();
    wb.Workbook = { Views: [{ RTL: true }] };
    XLSX.utils.book_append_sheet(wb, ws, 'نتائج كل المواد');
    XLSX.writeFile(wb, 'نموذج_نتائج_القسم_كل_المواد.xlsx');
  }

  function getDemoDataset() {
    const headers = ['الاسم واللقب', 'التقويم المستمر', 'الفرض 1', 'الفرض 2', 'الاختبار'];
    const rows = [
      ['بوزيد سارة', 18.5, 18.0, 18.5, 17.5],
      ['بن عمر ياسمين', 17.5, 16.5, 17.0, 16.5],
      ['بن علي أمين', 16.5, 15.5, 16.0, 15.0],
      ['منصوري آدم', 17.0, 16.0, 15.5, 16.0],
      ['طاهري ملاك', 16.0, 15.0, 15.5, 14.5],
      ['سليماني رانيا', 15.5, 14.5, 15.0, 14.0],
      ['قاسمي مريم', 15.0, 14.0, 14.5, 13.5],
      ['لعربي إسلام', 15.0, 13.5, 14.0, 13.0],
      ['حداد نسرين', 14.5, 13.0, 14.0, 12.5],
      ['بلقاسم محمد', 14.0, 13.0, 12.5, 12.0],
      ['عيساوي آية', 14.5, 12.5, 13.5, 12.0],
      ['براهيمي ريان', 13.5, 12.0, 12.5, 11.5],
      ['مرابطي يوسف', 13.0, 11.5, 12.0, 11.0],
      ['حسيني لينا', 13.5, 11.5, 12.0, 10.5],
      ['بوعلام أنس', 12.5, 11.0, 11.5, 10.5],
      ['خلفاوي هبة', 13.0, 10.5, 11.5, 10.0],
      ['رحماني سيف الدين', 12.0, 10.5, 11.0, 10.0],
      ['مختاري نور الهدى', 12.5, 10.0, 11.0, 9.5],
      ['بن يوسف عبد الرحمن', 12.0, 10.0, 10.5, 9.5],
      ['زروقي كريم', 11.5, 9.5, 10.0, 8.5],
      ['عماري شيماء', 11.5, 9.0, 10.0, 9.0],
      ['شريف أيمن', 10.5, 8.5, 9.0, 7.5],
      ['صالح إلياس', 11.0, 8.5, 9.5, 8.0],
      ['بن سعيد مروة', 10.0, 8.0, 8.5, 7.5],
      ['دحماني وليد', 9.5, 7.0, 8.0, 6.5],
      ['كريمي بلال', 9.0, 6.5, 7.5, 6.0],
      ['مسعودي إيناس', 16.5, 15.0, 16.0, 15.5],
      ['جباري زكرياء', 13.0, 12.5, 12.0, 11.5],
      ['بن سالم تقى', 14.5, 14.0, 13.5, 13.0],
      ['لعماري مهدي', 10.5, 9.0, 8.5, 8.0]
    ];
    return { sheetName: '4 متوسط 1', headers, rows };
  }

  function getMultiSubjectDemoDataset() {
    const headers = ['الاسم واللقب', 'الرياضيات', 'اللغة العربية', 'العلوم الفيزيائية', 'علوم الطبيعة', 'اللغة الفرنسية', 'التاريخ والجغرافيا'];
    const rows = [
      ['بوزيد سارة', 17.9, 16.5, 17.0, 16.8, 15.5, 16.0],
      ['بن عمر ياسمين', 16.8, 17.0, 15.5, 16.5, 16.0, 15.8],
      ['منصوري آدم', 16.2, 14.5, 16.0, 15.0, 13.5, 14.0],
      ['بن علي أمين', 15.6, 15.0, 14.8, 15.2, 14.0, 15.5],
      ['مسعودي إيناس', 15.8, 16.0, 14.5, 15.5, 15.0, 15.0],
      ['طاهري ملاك', 15.1, 15.5, 13.5, 14.8, 14.5, 14.2],
      ['سليماني رانيا', 14.6, 14.8, 13.0, 14.0, 13.5, 14.0],
      ['قاسمي مريم', 14.1, 14.2, 12.5, 13.8, 12.8, 13.5],
      ['بن سالم تقى', 13.6, 14.0, 12.0, 13.5, 12.5, 13.2],
      ['لعربي إسلام', 13.7, 13.0, 12.5, 12.8, 11.0, 12.5],
      ['حداد نسرين', 13.3, 13.5, 11.5, 13.0, 12.0, 12.8],
      ['عيساوي آية', 12.9, 13.2, 11.0, 12.5, 11.5, 12.0],
      ['بلقاسم محمد', 12.7, 12.0, 11.2, 11.8, 10.5, 11.5],
      ['جباري زكرياء', 12.1, 11.8, 10.5, 11.5, 9.5, 11.0],
      ['براهيمي ريان', 12.2, 11.5, 10.0, 11.0, 9.8, 11.2],
      ['مرابطي يوسف', 11.7, 11.2, 9.8, 10.8, 9.0, 10.8],
      ['حسيني لينا', 11.6, 12.0, 9.5, 11.2, 10.2, 11.0],
      ['بوعلام أنس', 11.2, 10.8, 9.2, 10.5, 8.8, 10.5],
      ['خلفاوي هبة', 11.0, 11.5, 9.0, 10.8, 9.5, 10.5],
      ['رحماني سيف الدين', 10.7, 10.5, 8.8, 10.2, 8.5, 10.0],
      ['مختاري نور الهدى', 10.5, 11.0, 8.5, 10.0, 9.0, 10.2],
      ['بن يوسف عبد الرحمن', 10.3, 10.0, 8.5, 9.8, 8.0, 9.5],
      ['عماري شيماء', 9.8, 10.5, 8.0, 9.5, 8.5, 9.8],
      ['زروقي كريم', 9.6, 9.5, 7.8, 9.2, 7.5, 9.0],
      ['صالح إلياس', 9.0, 9.2, 7.5, 8.8, 7.0, 8.5],
      ['لعماري مهدي', 8.8, 9.0, 7.2, 8.5, 7.0, 8.2],
      ['شريف أيمن', 8.6, 8.8, 7.0, 8.2, 6.8, 8.0],
      ['بن سعيد مروة', 8.3, 9.0, 6.8, 8.0, 7.2, 8.5],
      ['دحماني وليد', 7.5, 8.0, 6.2, 7.5, 6.0, 7.5],
      ['كريمي بلال', 7.0, 7.5, 5.8, 7.0, 5.5, 7.0]
    ];
    return { sheetName: '4 متوسط 1 - كل المواد', headers, rows };
  }

  global.Analyzer = {
    parseExcelFile,
    detectColumns,
    analyzeDataset,
    analyzeMultiSubjectClass,
    analyzeMultiSubjectFromExcel,
    analyzeMultiSubjectFromSavedReports,
    downloadSampleTemplate,
    downloadMultiSubjectTemplate,
    getDemoDataset,
    getMultiSubjectDemoDataset,
    formatNum,
    round2,
    arStudents
  };
})(window);
