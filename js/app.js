/* ==========================================================================
   التحكم الرئيسي في تطبيق تحليل نتائج التلاميذ
   (حسابات الأساتذة + المشرف العام + بطاقة متابعة التلميذ + تحليل كل المواد)
   ========================================================================== */

(function () {
  const state = {
    teacher: null,
    activeTab: 'new', // 'new' | 'multisubject' | 'history' | 'admin'
    parsedFile: null,
    currentReport: null,
    currentMultiReport: null,
    activeStudentCard: null, // { student, report, history, mode }
    studentFilter: 'all', // 'all' | 'top' | 'at_risk' | 'fail' | 'pass'
    studentSearch: '',
    charts: {
      components: null,
      distribution: null,
      multiSubjects: null,
      studentProgress: null
    }
  };

  const $ = id => document.getElementById(id);

  function showToast(message, type = 'info') {
    const container = $('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    const icons = { success: '✅', error: '⚠️', warning: '⚡', info: 'ℹ️' };
    el.innerHTML = `<span>${icons[type] || ''}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(10px)';
      el.style.transition = 'all 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3800);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(n) {
    return window.Analyzer.formatNum(n);
  }

  /* ========================================================================
     1. Authentication & Role Management
     ======================================================================== */
  async function initAuth() {
    await window.AuthService.ensureDefaultAccounts();
    const existing = window.AuthService.getCurrentTeacher();
    if (existing) {
      enterApp(existing);
    } else {
      showAuthView();
    }

    $('tab-login').addEventListener('click', () => switchAuthTab('login'));
    $('tab-register').addEventListener('click', () => switchAuthTab('register'));

    $('login-form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const teacher = await window.AuthService.login($('login-email').value, $('login-password').value);
        showToast(`مرحباً بك، ${teacher.name}`, 'success');
        enterApp(teacher);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('btn-admin-login').addEventListener('click', async () => {
      try {
        const admin = await window.AuthService.login(window.AuthService.ADMIN_EMAIL, 'admin123');
        showToast(`تم الدخول بصلاحية المشرف العام: ${admin.name}`, 'success');
        enterApp(admin);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('btn-demo-login').addEventListener('click', async () => {
      try {
        const teacher = await window.AuthService.login('ostad@school.dz', '123456');
        showToast(`تم الدخول بالحساب التجريبي: ${teacher.name}`, 'success');
        enterApp(teacher);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('register-form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const result = await window.AuthService.register({
          name: $('reg-name').value,
          email: $('reg-email').value,
          password: $('reg-password').value,
          subject: $('reg-subject').value,
          school: $('reg-school').value,
          level: $('reg-level').value
        });
        if (result.pendingApproval) {
          showToast(
            `تم إرسال طلب التسجيل بنجاح! حسابك بانتظار موافقة المشرف العام (${window.AuthService.ADMIN_EMAIL}).`,
            'warning'
          );
          $('register-form').reset();
          switchAuthTab('login');
        } else {
          showToast(`تم إنشاء حسابك بنجاح! مرحباً ${result.teacher.name}`, 'success');
          enterApp(result.teacher);
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('btn-logout').addEventListener('click', () => {
      window.AuthService.logout();
      state.teacher = null;
      state.currentReport = null;
      state.currentMultiReport = null;
      state.parsedFile = null;
      showAuthView();
      showToast('تم تسجيل الخروج بنجاح.', 'info');
    });
  }

  function switchAuthTab(mode) {
    const isLogin = mode === 'login';
    $('tab-login').classList.toggle('active', isLogin);
    $('tab-register').classList.toggle('active', !isLogin);
    $('login-form').classList.toggle('hidden', !isLogin);
    $('register-form').classList.toggle('hidden', isLogin);
  }

  function showAuthView() {
    $('auth-view').classList.remove('hidden');
    $('app-view').classList.add('hidden');
  }

  function enterApp(teacher) {
    state.teacher = teacher;
    const isAdmin = window.AuthService.isAdmin(teacher);

    $('auth-view').classList.add('hidden');
    $('app-view').classList.remove('hidden');

    $('topbar-teacher-name').textContent = teacher.name;
    $('topbar-teacher-sub').textContent = isAdmin
      ? '🛡️ المشرف العام • صلاحية كاملة'
      : `${teacher.subject} • ${teacher.school}`;
    const initials = teacher.name.replace(/^أ\.\s*/, '').trim().slice(0, 2);
    $('topbar-avatar').textContent = isAdmin ? '🛡️' : (initials || 'أس');

    // Toggle Admin Nav Tab
    $('nav-admin').classList.toggle('hidden', !isAdmin);

    if ($('cfg-subject') && !($('cfg-subject').value)) {
      $('cfg-subject').value = isAdmin ? '' : (teacher.subject || '');
    }

    updateBadges();
    switchMainTab('new');
  }

  function updateBadges() {
    if (!state.teacher) return;
    const accessible = window.AuthService.getAccessibleReports(state.teacher);
    $('history-count').textContent = accessible.length;

    if (window.AuthService.isAdmin(state.teacher)) {
      const teachers = window.AuthService.getAllTeachers(state.teacher);
      const pending = teachers.filter(t => t.status === 'pending').length;
      const badge = $('admin-pending-count');
      badge.textContent = pending;
      badge.style.background = pending > 0 ? 'var(--danger)' : 'var(--success)';
    }
  }

  /* ========================================================================
     2. Navigation
     ======================================================================== */
  function initNavigation() {
    $('nav-new').addEventListener('click', () => switchMainTab('new'));
    $('nav-multisubject').addEventListener('click', () => switchMainTab('multisubject'));
    $('nav-history').addEventListener('click', () => switchMainTab('history'));
    $('nav-admin').addEventListener('click', () => switchMainTab('admin'));

    $('btn-new-analysis-top').addEventListener('click', () => {
      resetUploadState();
      switchMainTab('new');
    });
  }

  function switchMainTab(tab) {
    state.activeTab = tab;
    ['new', 'multisubject', 'history', 'admin'].forEach(t => {
      const btn = $(`nav-${t}`);
      if (btn) btn.classList.toggle('active', tab === t);
    });

    $('upload-section').classList.add('hidden');
    $('results-section').classList.add('hidden');
    $('multisubject-view').classList.add('hidden');
    $('history-view').classList.add('hidden');
    $('admin-view').classList.add('hidden');

    if (tab === 'new') {
      if (state.currentReport) {
        $('results-section').classList.remove('hidden');
      } else {
        $('upload-section').classList.remove('hidden');
      }
    } else if (tab === 'multisubject') {
      $('multisubject-view').classList.remove('hidden');
      populateSavedClassesDropdown();
    } else if (tab === 'history') {
      $('history-view').classList.remove('hidden');
      renderHistory();
    } else if (tab === 'admin') {
      if (!window.AuthService.isAdmin(state.teacher)) {
        showToast('هذه اللوحة مخصصة للمشرف العام فقط.', 'error');
        return switchMainTab('new');
      }
      $('admin-view').classList.remove('hidden');
      renderAdminPanel();
    }
  }

  function resetUploadState() {
    state.currentReport = null;
    state.parsedFile = null;
    $('excel-file-input').value = '';
    $('file-selected-banner').classList.add('hidden');
    $('mapping-card').classList.add('hidden');
    $('upload-section').classList.remove('hidden');
    $('results-section').classList.add('hidden');
  }

  /* ========================================================================
     3. Single-Subject Excel Upload & Mapping
     ======================================================================== */
  function initUploadHandlers() {
    const dropzone = $('dropzone');
    const fileInput = $('excel-file-input');

    dropzone.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      fileInput.click();
    });
    $('btn-pick-file').addEventListener('click', e => {
      e.stopPropagation();
      fileInput.click();
    });
    dropzone.addEventListener('dragover', e => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', e => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files[0]) handleUploadedFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', e => {
      if (e.target.files[0]) handleUploadedFile(e.target.files[0]);
    });

    $('btn-download-template').addEventListener('click', e => {
      e.stopPropagation();
      try {
        window.Analyzer.downloadSampleTemplate();
        showToast('تم تنزيل نموذج ملف إكسل الجاهز.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('btn-load-demo').addEventListener('click', e => {
      e.stopPropagation();
      const demo = window.Analyzer.getDemoDataset();
      state.parsedFile = { ...demo, fileName: 'نقاط_قسم_4_متوسط_1_تجريبي.xlsx' };
      if (!$('cfg-class').value) $('cfg-class').value = '4 متوسط 1';
      if (!$('cfg-subject').value) $('cfg-subject').value = 'الرياضيات';
      showMappingStep(state.parsedFile);
      showToast('تم تحميل بيانات قسم افتراضي (30 تلميذاً). اضغط "بدء التحليل الآلي".', 'info');
    });

    $('btn-clear-file').addEventListener('click', resetUploadState);
    $('btn-run-analysis').addEventListener('click', runAnalysis);
  }

  function handleUploadedFile(file) {
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      showToast('يرجى اختيار ملف إكسل بصيغة .xlsx أو .xls أو .csv', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const parsed = window.Analyzer.parseExcelFile(ev.target.result);
        state.parsedFile = { ...parsed, fileName: file.name };
        if (!$('cfg-class').value) {
          $('cfg-class').value = parsed.sheetName || file.name.replace(/\.[^.]+$/, '');
        }
        showMappingStep(state.parsedFile);
        showToast(`تمت قراءة الملف "${file.name}" بنجاح (${parsed.rows.length} صف).`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function showMappingStep(parsed) {
    $('file-selected-name').textContent = `📄 ${parsed.fileName} (${parsed.rows.length} صف)`;
    $('file-selected-banner').classList.remove('hidden');
    $('mapping-card').classList.remove('hidden');

    const detected = window.Analyzer.detectColumns(parsed.headers);
    const selects = [
      { id: 'map-name', val: detected.nameIdx, allowNone: false },
      { id: 'map-second-name', val: detected.secondNameIdx, allowNone: true },
      { id: 'map-continuous', val: detected.continuousIdx, allowNone: true },
      { id: 'map-test1', val: detected.test1Idx, allowNone: true },
      { id: 'map-test2', val: detected.test2Idx, allowNone: true },
      { id: 'map-exam', val: detected.examIdx, allowNone: true },
      { id: 'map-overall', val: detected.overallIdx, allowNone: true }
    ];

    selects.forEach(s => {
      const el = $(s.id);
      el.innerHTML = '';
      if (s.allowNone) {
        const optNone = document.createElement('option');
        optNone.value = '-1';
        optNone.textContent = '— غير متوفر / تلقائي —';
        el.appendChild(optNone);
      }
      parsed.headers.forEach((h, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = `${h} (عمود ${idx + 1})`;
        el.appendChild(opt);
      });
      el.value = String(s.val >= 0 ? s.val : (s.allowNone ? -1 : 0));
    });

    $('preview-thead').innerHTML = `<tr>${parsed.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>`;
    $('preview-tbody').innerHTML = parsed.rows.slice(0, 5).map(row =>
      `<tr>${parsed.headers.map((_, i) => `<td>${escapeHtml(row[i] ?? '')}</td>`).join('')}</tr>`
    ).join('');

    $('mapping-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function runAnalysis() {
    if (!state.parsedFile) {
      showToast('يرجى تحميل ملف إكسل أولاً.', 'warning');
      return;
    }

    const mapping = {
      nameIdx: Number($('map-name').value),
      secondNameIdx: Number($('map-second-name').value),
      continuousIdx: Number($('map-continuous').value),
      test1Idx: Number($('map-test1').value),
      test2Idx: Number($('map-test2').value),
      examIdx: Number($('map-exam').value),
      overallIdx: Number($('map-overall').value)
    };

    const config = {
      className: $('cfg-class').value.trim() || 'قسم 1',
      term: $('cfg-term').value,
      academicYear: $('cfg-year').value.trim() || '2026/2025',
      subject: $('cfg-subject').value.trim() || state.teacher?.subject || 'المادة',
      maxGrade: Number($('cfg-max-grade').value) || 20,
      formula: $('cfg-formula').value,
      fileName: state.parsedFile.fileName
    };

    try {
      const report = window.Analyzer.analyzeDataset({
        rows: state.parsedFile.rows,
        mapping,
        config
      });

      state.currentReport = report;
      if (state.teacher) {
        window.AuthService.saveTeacherReport(state.teacher.id, report);
        updateBadges();
      }
      renderReportDashboard(report);
      showToast('تم تحليل النتائج وتصنيف القوائم وتوليد القراءة البيداغوجية بنجاح!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  /* ========================================================================
     4. Single-Subject Dashboard & 3 Categorized Lists
     ======================================================================== */
  function renderReportDashboard(report) {
    $('upload-section').classList.add('hidden');
    $('multisubject-view').classList.add('hidden');
    $('history-view').classList.add('hidden');
    $('admin-view').classList.add('hidden');
    $('results-section').classList.remove('hidden');

    const { meta, stats, reading, levelInfo, totalStudents } = report;
    const maxG = meta.maxGrade;

    // Ensure backward compatibility for older saved reports without atRiskStudents
    const atRiskList = report.atRiskStudents || [];

    $('report-title').textContent = `تحليل نتائج قسم: ${meta.className}`;
    $('report-subtitle').textContent = `${meta.subject || state.teacher?.subject || ''} • ${meta.term} • السنة الدراسية ${meta.academicYear} • (${totalStudents} تلميذاً)`;

    $('print-school').textContent = `المؤسسة: ${state.teacher?.school || '—'}`;
    $('print-year').textContent = `السنة الدراسية: ${meta.academicYear}`;
    $('print-meta').innerHTML = `
      <span><strong>الأستاذ(ة):</strong> ${escapeHtml(report.ownerName || state.teacher?.name || '—')}</span>
      <span><strong>المادة:</strong> ${escapeHtml(meta.subject || state.teacher?.subject || '—')}</span>
      <span><strong>القسم:</strong> ${escapeHtml(meta.className)}</span>
      <span><strong>الفصل:</strong> ${escapeHtml(meta.term)}</span>
      <span><strong>التاريخ:</strong> ${new Date(report.createdAt).toLocaleDateString('ar-DZ')}</span>
    `;
    $('print-teacher-sign').textContent = report.ownerName || state.teacher?.name || '';

    const kpiTone = levelInfo.tone === 'success' ? 'kpi-success' : (levelInfo.tone === 'danger' ? 'kpi-danger' : 'kpi-warning');
    $('kpi-grid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">عدد التلاميذ</div>
        <div class="kpi-value">${totalStudents}</div>
        <div class="kpi-sub">ناجح: ${stats.overall.passCount} • متعثر: ${stats.overall.failCount}</div>
      </div>
      <div class="kpi-card ${kpiTone}">
        <div class="kpi-label">المعدل العام للقسم</div>
        <div class="kpi-value">${fmt(stats.overall.average)} <small style="font-size:0.85rem;color:var(--text-muted)">/${maxG}</small></div>
        <div class="kpi-sub">المستوى: <strong>${escapeHtml(levelInfo.short)}</strong></div>
      </div>
      <div class="kpi-card ${stats.overall.passRate >= 70 ? 'kpi-success' : stats.overall.passRate >= 50 ? 'kpi-warning' : 'kpi-danger'}">
        <div class="kpi-label">نسبة النجاح (≥ ${meta.passMark})</div>
        <div class="kpi-value">${fmt(stats.overall.passRate)}%</div>
        <div class="kpi-sub">${stats.overall.passCount} من أصل ${stats.overall.count} تلميذاً</div>
      </div>
      <div class="kpi-card kpi-purple">
        <div class="kpi-label">أعلى / أدنى معدل</div>
        <div class="kpi-value">${fmt(stats.overall.max)} <small style="font-size:0.85rem;color:var(--danger)">/ ${fmt(stats.overall.min)}</small></div>
        <div class="kpi-sub">الوسيط: ${fmt(stats.overall.median)}/${maxG}</div>
      </div>
      <div class="kpi-card kpi-accent">
        <div class="kpi-label">الانحراف المعياري والتجانس</div>
        <div class="kpi-value">${fmt(stats.overall.stdDev)}</div>
        <div class="kpi-sub">${escapeHtml(reading.homogeneityLabel)}</div>
      </div>
    `;

    const compDefs = [
      { key: 'continuous', title: 'نقاط التقويم المستمر', color: '#0284c7', icon: '📝' },
      { key: 'tests', title: 'نقاط الفروض', color: '#7c3aed', icon: '📄' },
      { key: 'exam', title: 'نقاط الاختبارات', color: '#0f766e', icon: '🎓' },
      { key: 'overall', title: 'المعدل العام للقسم', color: '#1e40af', icon: '🏆' }
    ];

    $('components-grid').innerHTML = compDefs.map(c => {
      const st = stats[c.key];
      const pct = st.average !== null ? Math.min(100, Math.round((st.average / maxG) * 100)) : 0;
      return `
        <div class="comp-card">
          <div class="comp-header"><span class="comp-title">${c.icon} ${c.title}</span></div>
          <div style="display:flex;align-items:baseline;justify-content:space-between;">
            <div>
              <div style="font-size:0.75rem;color:var(--text-muted);font-weight:700;">معدل القسم</div>
              <div class="comp-avg" style="color:${c.color}">${fmt(st.average)} <small style="font-size:0.82rem;color:var(--text-muted)">/${maxG}</small></div>
            </div>
            <span class="badge ${st.passRate >= 60 ? 'badge-good' : st.passRate >= 45 ? 'badge-average' : 'badge-weak'}">نجاح ${fmt(st.passRate)}%</span>
          </div>
          <div class="progress-bar-bg"><div class="progress-bar-fill" style="width:${pct}%;background:${c.color}"></div></div>
          <div class="comp-metrics">
            <div class="comp-metric-item"><span>أعلى نقطة</span><strong>${fmt(st.max)}</strong></div>
            <div class="comp-metric-item"><span>أدنى نقطة</span><strong>${fmt(st.min)}</strong></div>
            <div class="comp-metric-item"><span>الوسيط</span><strong>${fmt(st.median)}</strong></div>
            <div class="comp-metric-item"><span>الانحراف المعياري</span><strong>${fmt(st.stdDev)}</strong></div>
          </div>
        </div>
      `;
    }).join('');

    renderCharts(report);

    $('reading-grid').innerHTML = reading.blocks.map(b => `
      <div class="reading-block tone-${b.tone}">
        <h4><span>${b.icon}</span><span>${escapeHtml(b.title)}</span></h4>
        <p>${escapeHtml(b.text)}</p>
      </div>
    `).join('');

    $('recommendations-list').innerHTML = reading.recommendations.map(r => `<li>${escapeHtml(r)}</li>`).join('');
    $('teacher-notes-input').value = report.teacherNotes || '';

    // Render the 3 categorized student lists
    $('count-top-badge').textContent = report.topStudents.length;
    $('count-atrisk-badge').textContent = atRiskList.length;
    $('count-struggling-badge').textContent = report.strugglingStudents.length;

    renderMiniStudentList('top-students-list', report.topStudents, maxG, 'grade-pass', 'لا يوجد تلاميذ متفوقون (≥ 70%) حالياً.', report, 'single');
    renderMiniStudentList('atrisk-students-list', atRiskList, maxG, '', '🎉 لا يوجد تلاميذ معرضون للتعثر.', report, 'single', true);
    renderMiniStudentList('struggling-students-list', report.strugglingStudents, maxG, 'grade-fail', '🎉 لا يوجد تلاميذ متعثرون في هذا القسم!', report, 'single');

    state.studentFilter = 'all';
    state.studentSearch = '';
    $('student-search').value = '';
    document.querySelectorAll('.filter-pill').forEach(p => p.classList.toggle('active', p.dataset.filter === 'all'));
    renderStudentsTable();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderMiniStudentList(containerId, list, maxG, gradeClass, emptyMsg, reportObj, mode, showReason = false) {
    const el = $(containerId);
    if (!list || list.length === 0) {
      el.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:0.86rem;font-weight:700;">${emptyMsg}</div>`;
      return;
    }

    el.innerHTML = list.slice(0, 8).map(s => `
      <div class="mini-student-row" data-student-name="${escapeHtml(s.name)}">
        <div>
          <strong>${escapeHtml(s.name)}</strong>
          ${showReason && s.riskReason ? `<div style="font-size:0.74rem;color:var(--warning);font-weight:600;">${escapeHtml(s.riskReason)}</div>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <strong class="${gradeClass}">${fmt(s.overall)}/${maxG}</strong>
          <span style="font-size:0.78rem;color:var(--primary);">🪪</span>
        </div>
      </div>
    `).join('') + (list.length > 8
      ? `<div style="text-align:center;font-size:0.78rem;color:var(--text-muted);margin-top:6px;">+ ${list.length - 8} تلاميذ آخرين في الجدول</div>`
      : '');

    el.querySelectorAll('.mini-student-row').forEach(row => {
      row.addEventListener('click', () => {
        const name = row.dataset.studentName;
        const st = reportObj.rankedStudents.find(x => x.name === name);
        if (st) openStudentCard(st, reportObj, mode);
      });
    });
  }

  function renderCharts(report) {
    if (typeof Chart === 'undefined') return;
    if (state.charts.components) state.charts.components.destroy();
    if (state.charts.distribution) state.charts.distribution.destroy();

    const { stats, categories, meta } = report;
    const maxG = meta.maxGrade;
    Chart.defaults.font.family = "'Cairo', 'Tajawal', 'Segoe UI', Tahoma, sans-serif";

    state.charts.components = new Chart($('chart-components').getContext('2d'), {
      type: 'bar',
      data: {
        labels: ['التقويم المستمر', 'الفروض', 'الاختبارات', 'المعدل العام للقسم'],
        datasets: [{
          label: `معدل القسم (من ${maxG})`,
          data: [stats.continuous.average ?? 0, stats.tests.average ?? 0, stats.exam.average ?? 0, stats.overall.average ?? 0],
          backgroundColor: ['#0284c7', '#7c3aed', '#0f766e', '#1e40af'],
          borderRadius: 8,
          maxBarThickness: 56
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { rtl: true, callbacks: { label: ctx => ` معدل القسم: ${ctx.parsed.y.toFixed(2)} / ${maxG}` } }
        },
        scales: { y: { beginAtZero: true, max: maxG, grid: { color: '#e2e8f0' } }, x: { grid: { display: false } } }
      }
    });

    state.charts.distribution = new Chart($('chart-distribution').getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: categories.map(c => `${c.short} (${c.count})`),
        datasets: [{ data: categories.map(c => c.count), backgroundColor: categories.map(c => c.color), borderWidth: 2, borderColor: '#fff' }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '58%',
        plugins: {
          legend: { position: 'bottom', rtl: true, labels: { padding: 14, usePointStyle: true } },
          tooltip: { rtl: true, callbacks: { label: ctx => ` ${categories[ctx.dataIndex].label}: ${categories[ctx.dataIndex].count} (${categories[ctx.dataIndex].percentage}%)` } }
        }
      }
    });
  }

  function renderStudentsTable() {
    const report = state.currentReport;
    if (!report) return;
    const passMark = report.meta.passMark;
    const query = state.studentSearch.trim().toLowerCase();

    const filtered = report.rankedStudents.filter(s => {
      if (query && !s.name.toLowerCase().includes(query)) return false;
      if (state.studentFilter === 'top') return s.riskStatus === 'top';
      if (state.studentFilter === 'at_risk') return s.riskStatus === 'at_risk';
      if (state.studentFilter === 'fail') return s.riskStatus === 'struggling' || (s.overall !== null && s.overall < passMark);
      if (state.studentFilter === 'pass') return s.overall !== null && s.overall >= passMark;
      return true;
    });

    $('students-count-badge').textContent = `${filtered.length} تلميذ`;

    const tbody = $('students-tbody');
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-muted);">لا توجد نتائج مطابقة للبحث أو التصفية.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(s => {
      const cls = s.overall !== null && s.overall >= passMark ? 'grade-pass' : 'grade-fail';
      return `
        <tr>
          <td><strong>${s.rank}</strong></td>
          <td><strong class="clickable-student-name" data-open-card="${escapeHtml(s.name)}">${escapeHtml(s.name)}</strong></td>
          <td>${fmt(s.continuous)}</td>
          <td>${fmt(s.tests)}</td>
          <td>${fmt(s.exam)}</td>
          <td class="${cls}">${fmt(s.overall)}</td>
          <td><span class="badge ${s.appreciation.badgeClass}">${escapeHtml(s.appreciation.label)}</span></td>
          <td class="no-print">
            <button type="button" class="btn btn-outline btn-sm" data-open-card="${escapeHtml(s.name)}">🪪 بطاقة المتابعة</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-open-card]').forEach(el => {
      el.addEventListener('click', () => {
        const st = report.rankedStudents.find(x => x.name === el.dataset.openCard);
        if (st) openStudentCard(st, report, 'single');
      });
    });
  }

  /* ========================================================================
     5. Student Follow-Up Card Modal (بطاقة متابعة التلميذ)
     ======================================================================== */
  function openStudentCard(student, report, mode = 'single') {
    const history = state.teacher ? window.AuthService.getStudentHistory(state.teacher, student.name) : [];
    state.activeStudentCard = { student, report, history, mode };

    const maxG = report.meta.maxGrade;
    const classAvg = mode === 'single' ? report.stats.overall.average : report.overallStats.average;
    const diff = student.overall !== null && classAvg !== null ? window.Analyzer.round2(student.overall - classAvg) : null;

    const riskLabels = {
      top: { text: '🏆 متفوق', cls: 'badge-good' },
      at_risk: { text: '⚠️ معرض للتعثر', cls: 'badge-average' },
      struggling: { text: '🎯 متعثر', cls: 'badge-weak' },
      stable: { text: '✅ مستقر', cls: 'badge-fair' }
    };
    const rInfo = riskLabels[student.riskStatus] || riskLabels.stable;

    $('sc-name').textContent = `🪪 بطاقة متابعة التلميذ: ${student.name}`;
    $('sc-subtitle').textContent = mode === 'single'
      ? `القسم: ${report.meta.className} • المادة: ${report.meta.subject || '—'} • ${report.meta.term}`
      : `القسم: ${report.meta.className} • جميع المواد (${report.subjectNames.length}) • ${report.meta.term}`;

    $('sc-kpi-row').innerHTML = `
      <div class="student-kpi-box">
        <span>المعدل العام</span>
        <strong>${fmt(student.overall)} / ${maxG}</strong>
      </div>
      <div class="student-kpi-box">
        <span>الرتبة في القسم</span>
        <strong>#${student.rank} <small style="font-size:0.78rem;color:var(--text-muted)">من ${report.totalStudents}</small></strong>
      </div>
      <div class="student-kpi-box">
        <span>الفارق عن معدل القسم</span>
        <strong style="color:${diff >= 0 ? 'var(--success)' : 'var(--danger)'}">${diff !== null ? (diff >= 0 ? '+' : '') + fmt(diff) : '—'}</strong>
      </div>
      <div class="student-kpi-box">
        <span>تصنيف المتابعة</span>
        <div style="margin-top:4px;"><span class="badge ${rInfo.cls}">${rInfo.text}</span></div>
      </div>
    `;

    // Build Progression Chart
    if (state.charts.studentProgress) state.charts.studentProgress.destroy();
    const ctx = $('chart-student-progress').getContext('2d');

    let labels = [];
    let values = [];
    let compareValues = [];
    let chartLabel = 'نقاط التلميذ';

    if (mode === 'multi' && student.grades) {
      labels = report.subjectNames;
      values = labels.map(sub => student.grades[sub] ?? null);
      compareValues = report.subjectStats.map(s => s.average ?? null);
      chartLabel = 'نقطة التلميذ في المادة';
    } else {
      // Single-subject checkpoint progression: التقويم -> الفرض 1 -> الفرض 2 -> الاختبار -> المعدل العام
      if (student.continuous !== null && student.continuous !== undefined) {
        labels.push('التقويم المستمر');
        values.push(student.continuous);
        compareValues.push(report.stats.continuous.average);
      }
      if (student.test1 !== null && student.test1 !== undefined) {
        labels.push(student.test2 !== null && student.test2 !== undefined ? 'الفرض 1' : 'الفرض');
        values.push(student.test1);
        compareValues.push(report.stats.tests.average);
      }
      if (student.test2 !== null && student.test2 !== undefined) {
        labels.push('الفرض 2');
        values.push(student.test2);
        compareValues.push(report.stats.tests.average);
      } else if ((student.test1 === null || student.test1 === undefined) && student.tests !== null && student.tests !== undefined) {
        labels.push('الفروض');
        values.push(student.tests);
        compareValues.push(report.stats.tests.average);
      }
      if (student.exam !== null && student.exam !== undefined) {
        labels.push('الاختبار');
        values.push(student.exam);
        compareValues.push(report.stats.exam.average);
      }
      labels.push('المعدل العام');
      values.push(student.overall);
      compareValues.push(report.stats.overall.average);
    }

    state.charts.studentProgress = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: chartLabel,
            data: values,
            borderColor: '#1e40af',
            backgroundColor: 'rgba(30, 64, 175, 0.12)',
            fill: true,
            tension: 0.3,
            pointRadius: 5,
            pointBackgroundColor: '#1e40af'
          },
          {
            label: 'معدل القسم',
            data: compareValues,
            borderColor: '#0f766e',
            borderDash: [6, 4],
            fill: false,
            tension: 0.3,
            pointRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', rtl: true } },
        scales: { y: { beginAtZero: true, max: maxG } }
      }
    });

    // Individual Pedagogical Note
    let noteText = '';
    if (student.riskStatus === 'top') {
      noteText = `يتميز التلميذ(ة) ${student.name} بأداء متفوق ومعدل (${fmt(student.overall)}/${maxG}) يفوق معدل القسم بمقدار +${fmt(Math.max(0, diff || 0))} نقطة. يُنصح بتشجيعه بتمارين إثرائية وإشراكه في أنشطة التعلم بالأقران.`;
    } else if (student.riskStatus === 'at_risk') {
      noteText = `التلميذ(ة) ${student.name} ضمن فئة "المعرضين للتعثر" (${student.riskReason || 'معدل قريب من عتبة التعثر'}). يُوصى بمتابعته وقائياً في الفروض القادمة ومعالجة نقاط الضعف قبل تفاقمها.`;
    } else if (student.riskStatus === 'struggling') {
      noteText = `يعاني التلميذ(ة) ${student.name} من تعثر دراسي بمعدل (${fmt(student.overall)}/${maxG}). يحتاج إلى إدراج فوري في حصص المعالجة البيداغوجية وتواصل منتظم مع ولي أمره.`;
    } else {
      noteText = `أداء التلميذ(ة) ${student.name} مستقر بمعدل (${fmt(student.overall)}/${maxG}). يمكنه الانتقال إلى فئة التفوق عبر تعزيز التدريب على التمارين التوليفية قبل الاختبارات.`;
    }

    $('sc-pedagogical-note').innerHTML = `
      <h4>📝 القراءة الفردية والتوجيه البيداغوجي</h4>
      <p>${escapeHtml(noteText)}</p>
    `;

    // History table across saved reports
    const tbody = $('sc-history-tbody');
    if (history.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:14px;">لا توجد تقارير محفوظة سابقة أخرى لهذا التلميذ بعد.</td></tr>`;
    } else {
      tbody.innerHTML = history.map(h => `
        <tr>
          <td><strong>${escapeHtml(h.subject)}</strong></td>
          <td>${escapeHtml(h.term)} (${escapeHtml(h.className)})</td>
          <td>${fmt(h.continuous)}</td>
          <td>${fmt(h.tests)}</td>
          <td>${fmt(h.exam)}</td>
          <td class="${h.overall >= h.maxGrade / 2 ? 'grade-pass' : 'grade-fail'}">${fmt(h.overall)}</td>
          <td>${fmt(h.classAverage)}</td>
        </tr>
      `).join('');
    }

    $('student-card-modal').classList.remove('hidden');
  }

  function initStudentModal() {
    $('btn-sc-close').addEventListener('click', () => $('student-card-modal').classList.add('hidden'));
    $('student-card-modal').addEventListener('click', e => {
      if (e.target === $('student-card-modal')) $('student-card-modal').classList.add('hidden');
    });
    $('btn-sc-export-word').addEventListener('click', () => {
      if (!state.activeStudentCard) return;
      window.Exporter.exportStudentCardWord({
        ...state.activeStudentCard,
        teacher: state.teacher
      });
      showToast('تم تنزيل بطاقة متابعة التلميذ بصيغة Word (.doc)', 'success');
    });
  }

  /* ========================================================================
     6. Multi-Subject Class Overall Analysis (تحليل القسم في كل المواد)
     ======================================================================== */
  function initMultiSubjectHandlers() {
    $('btn-multi-pick').addEventListener('click', () => $('multi-excel-input').click());
    $('btn-multi-template').addEventListener('click', () => {
      try {
        window.Analyzer.downloadMultiSubjectTemplate();
        showToast('تم تنزيل نموذج إكسل نتائج القسم في كل المواد.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('btn-multi-demo').addEventListener('click', () => {
      try {
        const demo = window.Analyzer.getMultiSubjectDemoDataset();
        const multiReport = window.Analyzer.analyzeMultiSubjectFromExcel({
          headers: demo.headers,
          rows: demo.rows,
          config: {
            className: $('multi-class-name').value.trim() || '4 متوسط 1',
            term: $('multi-term').value,
            academicYear: '2026/2025',
            maxGrade: 20,
            source: 'بيانات تجريبية شاملة (6 مواد)'
          }
        });
        state.currentMultiReport = multiReport;
        renderMultiSubjectDashboard(multiReport);
        showToast('تم تحليل المستوى العام للقسم في 6 مواد بنجاح!', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('multi-excel-input').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const parsed = window.Analyzer.parseExcelFile(ev.target.result);
          const multiReport = window.Analyzer.analyzeMultiSubjectFromExcel({
            headers: parsed.headers,
            rows: parsed.rows,
            config: {
              className: $('multi-class-name').value.trim() || parsed.sheetName,
              term: $('multi-term').value,
              academicYear: '2026/2025',
              maxGrade: 20,
              source: file.name
            }
          });
          state.currentMultiReport = multiReport;
          renderMultiSubjectDashboard(multiReport);
          showToast(`تم تحليل ملف "${file.name}" (${multiReport.subjectNames.length} مواد) بنجاح!`, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
      reader.readAsArrayBuffer(file);
    });

    $('btn-multi-aggregate').addEventListener('click', () => {
      const selectedClass = $('multi-saved-class-select').value;
      if (!selectedClass) {
        showToast('لا توجد أقسام محفوظة للدمج بعد. يمكنك استخدام "تجربة قسم في 6 مواد" أو رفع ملف إكسل.', 'warning');
        return;
      }
      const accessible = window.AuthService.getAccessibleReports(state.teacher);
      const matching = accessible.filter(r => (r.meta?.className || '') === selectedClass);
      try {
        const multiReport = window.Analyzer.analyzeMultiSubjectFromSavedReports(matching, {
          className: selectedClass,
          term: matching[0]?.meta?.term || 'الفصل الأول',
          academicYear: matching[0]?.meta?.academicYear || '2026/2025'
        });
        state.currentMultiReport = multiReport;
        renderMultiSubjectDashboard(multiReport);
        showToast(`تم دمج ${matching.length} تقارير محفوظة لقسم "${selectedClass}" بنجاح!`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    $('btn-multi-export-excel').addEventListener('click', () => {
      if (!state.currentMultiReport) return;
      window.Exporter.exportMultiSubjectExcel(state.currentMultiReport, state.teacher);
      showToast('تم تنزيل التقرير العام للقسم (كل المواد) بصيغة إكسل.', 'success');
    });

    $('btn-multi-export-pdf').addEventListener('click', () => window.Exporter.exportToPDF());
  }

  function populateSavedClassesDropdown() {
    const select = $('multi-saved-class-select');
    const accessible = window.AuthService.getAccessibleReports(state.teacher);
    const classCounts = new Map();
    accessible.forEach(r => {
      const cls = r.meta?.className || 'قسم غير محدد';
      classCounts.set(cls, (classCounts.get(cls) || 0) + 1);
    });

    select.innerHTML = '';
    if (classCounts.size === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '— لا توجد تقارير محفوظة بعد —';
      select.appendChild(opt);
      return;
    }

    classCounts.forEach((count, cls) => {
      const opt = document.createElement('option');
      opt.value = cls;
      opt.textContent = `${cls} (${count} تقارير محفوظة)`;
      select.appendChild(opt);
    });
  }

  function renderMultiSubjectDashboard(multi) {
    $('multi-results-area').classList.remove('hidden');
    const { meta, overallStats, levelInfo, subjectStats, subjectNames, strongestSubject, weakestSubject, reading } = multi;
    const maxG = meta.maxGrade;

    $('multi-report-title').textContent = `🏫 التقرير العام لقسم: ${meta.className} (${subjectNames.length} مواد)`;
    $('multi-report-sub').textContent = `${meta.term} • ${meta.academicYear} • المصدر: ${meta.source}`;

    $('multi-kpi-grid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">عدد التلاميذ / المواد</div>
        <div class="kpi-value">${multi.totalStudents} <small style="font-size:0.85rem;color:var(--text-muted)">/ ${subjectNames.length} مواد</small></div>
        <div class="kpi-sub">ناجح: ${overallStats.passCount} • متعثر: ${overallStats.failCount}</div>
      </div>
      <div class="kpi-card ${levelInfo.tone === 'success' ? 'kpi-success' : levelInfo.tone === 'danger' ? 'kpi-danger' : 'kpi-warning'}">
        <div class="kpi-label">المعدل العام للقسم</div>
        <div class="kpi-value">${fmt(overallStats.average)} <small style="font-size:0.85rem;color:var(--text-muted)">/${maxG}</small></div>
        <div class="kpi-sub">المستوى: <strong>${escapeHtml(levelInfo.short)}</strong></div>
      </div>
      <div class="kpi-card kpi-success">
        <div class="kpi-label">نسبة النجاح الإجمالية</div>
        <div class="kpi-value">${fmt(overallStats.passRate)}%</div>
        <div class="kpi-sub">أعلى: ${fmt(overallStats.max)} • أدنى: ${fmt(overallStats.min)}</div>
      </div>
      <div class="kpi-card kpi-purple">
        <div class="kpi-label">أقوى مادة في القسم</div>
        <div class="kpi-value" style="font-size:1.15rem;">${escapeHtml(strongestSubject?.subject || '—')}</div>
        <div class="kpi-sub">معدل: <strong>${fmt(strongestSubject?.average)}/${maxG}</strong></div>
      </div>
      <div class="kpi-card kpi-danger">
        <div class="kpi-label">أضعف مادة في القسم</div>
        <div class="kpi-value" style="font-size:1.15rem;">${escapeHtml(weakestSubject?.subject || '—')}</div>
        <div class="kpi-sub">معدل: <strong>${fmt(weakestSubject?.average)}/${maxG}</strong></div>
      </div>
    `;

    // Bar chart across all subjects
    if (state.charts.multiSubjects) state.charts.multiSubjects.destroy();
    const ctx = $('chart-multi-subjects').getContext('2d');
    state.charts.multiSubjects = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: subjectStats.map(s => s.subject),
        datasets: [{
          label: `معدل القسم (/${maxG})`,
          data: subjectStats.map(s => s.average ?? 0),
          backgroundColor: subjectStats.map(s => (s.average ?? 0) >= meta.passMark ? '#1e40af' : '#dc2626'),
          borderRadius: 8,
          maxBarThickness: 54
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, max: maxG } }
      }
    });

    // Per-subject table
    $('multi-subjects-tbody').innerHTML = subjectStats.map(s => `
      <tr>
        <td><strong>${escapeHtml(s.subject)}</strong></td>
        <td class="${(s.average ?? 0) >= meta.passMark ? 'grade-pass' : 'grade-fail'}">${fmt(s.average)}/${maxG}</td>
        <td>${fmt(s.passRate)}%</td>
        <td>${fmt(s.max)}</td>
        <td>${fmt(s.min)}</td>
        <td>${fmt(s.stdDev)}</td>
        <td><span class="badge ${s.levelInfo.tone === 'success' ? 'badge-good' : s.levelInfo.tone === 'danger' ? 'badge-weak' : 'badge-average'}">${escapeHtml(s.levelInfo.short)}</span></td>
      </tr>
    `).join('');

    // General pedagogical reading
    $('multi-reading-grid').innerHTML = reading.blocks.map(b => `
      <div class="reading-block tone-${b.tone}">
        <h4><span>${b.icon}</span><span>${escapeHtml(b.title)}</span></h4>
        <p>${escapeHtml(b.text)}</p>
      </div>
    `).join('');
    $('multi-recommendations-list').innerHTML = reading.recommendations.map(r => `<li>${escapeHtml(r)}</li>`).join('');

    // 3 lists
    $('multi-top-count').textContent = multi.topStudents.length;
    $('multi-atrisk-count').textContent = multi.atRiskStudents.length;
    $('multi-struggling-count').textContent = multi.strugglingStudents.length;

    renderMiniStudentList('multi-top-list', multi.topStudents, maxG, 'grade-pass', 'لا يوجد متفوقون.', multi, 'multi');
    renderMiniStudentList('multi-atrisk-list', multi.atRiskStudents, maxG, '', 'لا يوجد تلاميذ معرضون للتعثر.', multi, 'multi', true);
    renderMiniStudentList('multi-struggling-list', multi.strugglingStudents, maxG, 'grade-fail', '🎉 لا يوجد متعثرون!', multi, 'multi');

    // Full matrix table
    $('multi-students-thead').innerHTML = `
      <tr>
        <th>الرتبة</th>
        <th>الاسم واللقب</th>
        ${subjectNames.map(sub => `<th>${escapeHtml(sub)}</th>`).join('')}
        <th>المعدل العام</th>
        <th>التقدير</th>
      </tr>
    `;

    $('multi-students-tbody').innerHTML = multi.rankedStudents.map(s => `
      <tr>
        <td><strong>${s.rank}</strong></td>
        <td><strong class="clickable-student-name" data-multi-student="${escapeHtml(s.name)}">${escapeHtml(s.name)}</strong></td>
        ${subjectNames.map(sub => `<td>${fmt(s.grades[sub])}</td>`).join('')}
        <td class="${s.overall >= meta.passMark ? 'grade-pass' : 'grade-fail'}">${fmt(s.overall)}</td>
        <td><span class="badge ${s.appreciation.badgeClass}">${escapeHtml(s.appreciation.label)}</span></td>
      </tr>
    `).join('');

    $('multi-students-tbody').querySelectorAll('[data-multi-student]').forEach(el => {
      el.addEventListener('click', () => {
        const st = multi.rankedStudents.find(x => x.name === el.dataset.multiStudent);
        if (st) openStudentCard(st, multi, 'multi');
      });
    });

    $('multi-results-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ========================================================================
     7. Saved Reports History
     ======================================================================== */
  function renderHistory() {
    if (!state.teacher) return;
    const isAdmin = window.AuthService.isAdmin(state.teacher);
    const reports = window.AuthService.getAccessibleReports(state.teacher);

    $('history-heading').textContent = isAdmin
      ? '📂 جميع التحليلات المحفوظة (كل حسابات الأساتذة)'
      : '📂 التحليلات المحفوظة في حسابك';
    $('history-subheading').textContent = isAdmin
      ? 'بصفتك المشرف العام، يمكنك استعراض تقارير جميع الأساتذة المسجلين في المنصة.'
      : 'يمكنك استعراض أي تقرير سابق أو إعادة تنزيله بصيغة Excel أو Word أو PDF.';

    const container = $('history-list');
    if (reports.length === 0) {
      container.innerHTML = `
        <div class="card empty-state">
          <div class="empty-state-icon">📂</div>
          <h3>لا توجد تحليلات محفوظة بعد</h3>
          <p style="margin:8px 0 18px;">عند قيامك بتحليل أي ملف إكسل، سيتم حفظ التقرير تلقائياً هنا.</p>
          <button class="btn btn-primary" id="btn-empty-new">بدء أول تحليل الآن</button>
        </div>
      `;
      const btn = $('btn-empty-new');
      if (btn) btn.addEventListener('click', () => { resetUploadState(); switchMainTab('new'); });
      return;
    }

    container.innerHTML = `<div class="history-grid">${reports.map(r => `
      <div class="history-card">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
            <h3 style="font-size:1.05rem;font-weight:800;">${escapeHtml(r.meta.className)} — ${escapeHtml(r.meta.subject || r.ownerSubject || '')}</h3>
            <span class="badge ${r.stats.overall.passRate >= 60 ? 'badge-good' : 'badge-average'}">نجاح ${fmt(r.stats.overall.passRate)}%</span>
          </div>
          <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:10px;">
            ${escapeHtml(r.meta.term)} • ${escapeHtml(r.meta.academicYear)} • ${r.totalStudents} تلميذاً
            ${isAdmin ? `<br/><strong>الأستاذ(ة):</strong> ${escapeHtml(r.ownerName)}` : ''}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;background:var(--bg-muted);padding:10px;border-radius:8px;font-size:0.82rem;">
            <div>المعدل العام: <strong>${fmt(r.stats.overall.average)}/${r.meta.maxGrade}</strong></div>
            <div>التقويم: <strong>${fmt(r.stats.continuous.average)}</strong></div>
            <div>الفروض: <strong>${fmt(r.stats.tests.average)}</strong></div>
            <div>الاختبار: <strong>${fmt(r.stats.exam.average)}</strong></div>
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:space-between;padding-top:10px;border-top:1px solid var(--border);">
          <button class="btn btn-primary btn-sm" data-open-report="${r.id}" data-owner-id="${r.ownerId}">عرض التقرير</button>
          <button class="btn btn-danger-outline btn-sm" data-delete-report="${r.id}" data-owner-id="${r.ownerId}">حذف</button>
        </div>
      </div>
    `).join('')}</div>`;

    container.querySelectorAll('[data-open-report]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rep = reports.find(r => r.id === btn.dataset.openReport);
        if (rep) {
          state.currentReport = rep;
          switchMainTab('new');
          renderReportDashboard(rep);
        }
      });
    });

    container.querySelectorAll('[data-delete-report]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.AuthService.deleteTeacherReport(btn.dataset.ownerId, btn.dataset.deleteReport);
        if (state.currentReport && state.currentReport.id === btn.dataset.deleteReport) {
          state.currentReport = null;
        }
        updateBadges();
        renderHistory();
        showToast('تم حذف التقرير من السجل.', 'info');
      });
    });
  }

  /* ========================================================================
     8. Admin Panel (لوحة المشرف العام - noureddinehadjhamed@gmail.com)
     ======================================================================== */
  function renderAdminPanel() {
    if (!window.AuthService.isAdmin(state.teacher)) return;

    const teachers = window.AuthService.getAllTeachers(state.teacher);
    const pending = teachers.filter(t => t.status === 'pending');
    const approved = teachers.filter(t => t.status === 'approved');
    const totalReports = teachers.reduce((sum, t) => sum + t.reportsCount, 0);

    $('admin-kpi-grid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">إجمالي الحسابات المسجلة</div>
        <div class="kpi-value">${teachers.length}</div>
        <div class="kpi-sub">بما فيها حساب المشرف العام</div>
      </div>
      <div class="kpi-card kpi-warning">
        <div class="kpi-label">طلبات بانتظار القبول</div>
        <div class="kpi-value">${pending.length}</div>
        <div class="kpi-sub">تتطلب موافقتك للتفعيل</div>
      </div>
      <div class="kpi-card kpi-success">
        <div class="kpi-label">الحسابات المفعّلة</div>
        <div class="kpi-value">${approved.length}</div>
        <div class="kpi-sub">أساتذة نشطون</div>
      </div>
      <div class="kpi-card kpi-purple">
        <div class="kpi-label">مجموع التقارير المحفوظة</div>
        <div class="kpi-value">${totalReports}</div>
        <div class="kpi-sub">عبر جميع حسابات الأساتذة</div>
      </div>
    `;

    // Pending List
    const pendingContainer = $('admin-pending-list');
    if (pending.length === 0) {
      pendingContainer.innerHTML = `<div style="padding:18px;text-align:center;color:var(--success);font-weight:700;">✅ لا توجد طلبات تسجيل معلّقة حالياً.</div>`;
    } else {
      pendingContainer.innerHTML = pending.map(t => `
        <div class="admin-pending-banner">
          <div>
            <strong style="font-size:1rem;">${escapeHtml(t.name)}</strong>
            <div style="font-size:0.84rem;color:var(--text-secondary);">
              ${escapeHtml(t.email)} • ${escapeHtml(t.subject)} • ${escapeHtml(t.school)} (${escapeHtml(t.level)})
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-success btn-sm" data-admin-approve="${t.id}">✅ قبول الحساب</button>
            <button type="button" class="btn btn-danger-outline btn-sm" data-admin-reject="${t.id}">❌ رفض</button>
          </div>
        </div>
      `).join('');
    }

    // All Teachers Table
    const statusMap = {
      approved: '<span class="badge badge-approved">مقبول ومفعّل</span>',
      pending: '<span class="badge badge-pending">قيد المراجعة</span>',
      rejected: '<span class="badge badge-rejected">مرفوض / معلّق</span>'
    };

    $('admin-teachers-tbody').innerHTML = teachers.map(t => {
      const isOwner = t.email === window.AuthService.ADMIN_EMAIL;
      return `
        <tr>
          <td>
            <strong>${escapeHtml(t.name)}</strong>
            ${isOwner ? ' <span class="badge badge-admin">مشرف عام</span>' : ''}
          </td>
          <td>${escapeHtml(t.email)}</td>
          <td>${escapeHtml(t.subject)}<div style="font-size:0.76rem;color:var(--text-muted);">${escapeHtml(t.school)}</div></td>
          <td>${statusMap[t.status] || statusMap.approved}</td>
          <td><strong>${t.reportsCount}</strong> تقرير</td>
          <td>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" data-admin-view-reports="${t.id}">📂 التقارير</button>
              ${!isOwner && t.status !== 'approved' ? `<button type="button" class="btn btn-success btn-sm" data-admin-approve="${t.id}">قبول</button>` : ''}
              ${!isOwner && t.status === 'approved' ? `<button type="button" class="btn btn-outline btn-sm" data-admin-reject="${t.id}">تعليق</button>` : ''}
              ${!isOwner ? `<button type="button" class="btn btn-danger-outline btn-sm" data-admin-delete="${t.id}">حذف</button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Wire Admin Action Buttons
    $('admin-view').querySelectorAll('[data-admin-approve]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.AuthService.updateTeacherStatus(state.teacher, btn.dataset.adminApprove, 'approved');
        showToast('تم قبول وتفعيل حساب الأستاذ بنجاح.', 'success');
        updateBadges();
        renderAdminPanel();
      });
    });

    $('admin-view').querySelectorAll('[data-admin-reject]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.AuthService.updateTeacherStatus(state.teacher, btn.dataset.adminReject, 'rejected');
        showToast('تم تعليق / رفض الحساب.', 'warning');
        updateBadges();
        renderAdminPanel();
      });
    });

    $('admin-view').querySelectorAll('[data-admin-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        window.AuthService.deleteTeacherAccount(state.teacher, btn.dataset.adminDelete);
        showToast('تم حذف حساب الأستاذ وتقاريره.', 'info');
        updateBadges();
        renderAdminPanel();
      });
    });

    $('admin-view').querySelectorAll('[data-admin-view-reports]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = teachers.find(x => x.id === btn.dataset.adminViewReports);
        if (!target) return;
        const reps = window.AuthService.getTeacherReports(target.id);
        $('admin-selected-teacher-title').textContent = `📂 تقارير الأستاذ(ة): ${target.name} (${reps.length} تقارير)`;
        $('admin-teacher-reports-card').classList.remove('hidden');

        const box = $('admin-selected-teacher-reports');
        if (reps.length === 0) {
          box.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);">لم يقم هذا الأستاذ بحفظ أي تقارير بعد.</div>`;
        } else {
          box.innerHTML = `<div class="history-grid">${reps.map(r => `
            <div class="history-card">
              <div>
                <strong>${escapeHtml(r.meta.className)} — ${escapeHtml(r.meta.subject || target.subject)}</strong>
                <div style="font-size:0.82rem;color:var(--text-muted);margin:6px 0;">
                  ${escapeHtml(r.meta.term)} • معدل القسم: <strong>${fmt(r.stats.overall.average)}/${r.meta.maxGrade}</strong> • نجاح: <strong>${fmt(r.stats.overall.passRate)}%</strong>
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-admin-open-rep="${r.id}">فتح التقرير الكامل</button>
            </div>
          `).join('')}</div>`;

          box.querySelectorAll('[data-admin-open-rep]').forEach(openBtn => {
            openBtn.addEventListener('click', () => {
              const rep = reps.find(x => x.id === openBtn.dataset.adminOpenRep);
              if (rep) {
                state.currentReport = { ...rep, ownerName: target.name };
                switchMainTab('new');
                renderReportDashboard(state.currentReport);
              }
            });
          });
        }
        $('admin-teacher-reports-card').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  /* ========================================================================
     9. Dashboard Controls & Exports
     ======================================================================== */
  function initDashboardControls() {
    document.querySelectorAll('.filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.studentFilter = btn.dataset.filter;
        renderStudentsTable();
      });
    });

    $('student-search').addEventListener('input', e => {
      state.studentSearch = e.target.value;
      renderStudentsTable();
    });

    $('teacher-notes-input').addEventListener('input', e => {
      if (!state.currentReport) return;
      state.currentReport.teacherNotes = e.target.value;
      if (state.teacher) {
        const ownerId = state.currentReport.ownerId || state.teacher.id;
        window.AuthService.saveTeacherReport(ownerId, state.currentReport);
      }
    });

    $('btn-export-excel').addEventListener('click', () => {
      if (!state.currentReport) return;
      window.Exporter.exportToExcel(state.currentReport, state.teacher);
      showToast('تم تنزيل ملف تحليل النتائج بصيغة إكسل (.xlsx)', 'success');
    });

    $('btn-export-word').addEventListener('click', () => {
      if (!state.currentReport) return;
      window.Exporter.exportToWord(state.currentReport, state.teacher);
      showToast('تم تنزيل تقرير التحليل بصيغة وورد (.doc)', 'success');
    });

    $('btn-export-pdf').addEventListener('click', () => {
      if (!state.currentReport) return;
      window.Exporter.exportToPDF();
    });

    $('btn-back-upload').addEventListener('click', resetUploadState);
    $('btn-close-teacher-reports').addEventListener('click', () => $('admin-teacher-reports-card').classList.add('hidden'));
  }

  document.addEventListener('DOMContentLoaded', () => {
    initAuth();
    initNavigation();
    initUploadHandlers();
    initDashboardControls();
    initStudentModal();
    initMultiSubjectHandlers();
  });
})();
