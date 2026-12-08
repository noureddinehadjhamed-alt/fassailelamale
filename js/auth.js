/* ==========================================================================
   إدارة حسابات الأساتذة والمصادقة وصلاحيات المشرف العام
   ========================================================================== */

(function (global) {
  const TEACHERS_KEY = 'tahlil_teachers_v1';
  const SESSION_KEY = 'tahlil_session_v1';
  const ADMIN_EMAIL = 'noureddinehadjhamed@gmail.com';

  function fallbackHash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }

  async function hashPassword(password, salt) {
    const salted = `${salt}::${password}::tahlil_v1`;
    if (global.crypto && global.crypto.subtle) {
      try {
        const encoder = new TextEncoder();
        const data = encoder.encode(salted);
        const hashBuffer = await global.crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return 'sha256:' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      } catch (e) {
        return 'fb:' + fallbackHash(salted);
      }
    }
    return 'fb:' + fallbackHash(salted);
  }

  function getTeachersRaw() {
    try {
      const raw = localStorage.getItem(TEACHERS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      // Ensure backward compatibility for status & role fields
      return list.map(t => ({
        ...t,
        role: t.email === ADMIN_EMAIL ? 'admin' : (t.role || 'teacher'),
        status: t.email === ADMIN_EMAIL ? 'approved' : (t.status || 'approved')
      }));
    } catch {
      return [];
    }
  }

  function saveTeachers(teachers) {
    localStorage.setItem(TEACHERS_KEY, JSON.stringify(teachers));
  }

  async function ensureDefaultAccounts() {
    const teachers = getTeachersRaw();
    let changed = false;

    // 1. Ensure Admin account (noureddinehadjhamed@gmail.com)
    if (!teachers.some(t => t.email === ADMIN_EMAIL)) {
      const salt = 'admin_salt_2026';
      const passwordHash = await hashPassword('admin123', salt);
      teachers.unshift({
        id: 'admin_noureddine_01',
        name: 'أ. نور الدين حاج حامد (المشرف العام)',
        email: ADMIN_EMAIL,
        subject: 'الإدارة والتنسيق البيداغوجي',
        school: 'المؤسسة التعليمية',
        level: 'جميع الأطوار',
        role: 'admin',
        status: 'approved',
        salt,
        passwordHash,
        createdAt: new Date().toISOString()
      });
      changed = true;
    }

    // 2. Ensure Demo Teacher account
    if (!teachers.some(t => t.email === 'ostad@school.dz')) {
      const salt = 'demo_salt_2026';
      const passwordHash = await hashPassword('123456', salt);
      teachers.push({
        id: 'teacher_demo_01',
        name: 'أ. محمد بن عبد الله',
        email: 'ostad@school.dz',
        subject: 'الرياضيات',
        school: 'متوسطة الشهيد العربي بن مهيدي',
        level: 'التعليم المتوسط',
        role: 'teacher',
        status: 'approved',
        salt,
        passwordHash,
        createdAt: new Date().toISOString()
      });
      changed = true;
    }

    if (changed) {
      saveTeachers(teachers);
    }
  }

  function sanitizeTeacher(t) {
    return {
      id: t.id,
      name: t.name,
      email: t.email,
      subject: t.subject,
      school: t.school,
      level: t.level,
      role: t.email === ADMIN_EMAIL ? 'admin' : (t.role || 'teacher'),
      status: t.email === ADMIN_EMAIL ? 'approved' : (t.status || 'approved'),
      createdAt: t.createdAt
    };
  }

  function isAdmin(teacher) {
    if (!teacher) return false;
    return teacher.email === ADMIN_EMAIL || teacher.role === 'admin';
  }

  async function register({ name, email, password, subject, school, level }) {
    await ensureDefaultAccounts();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();
    if (!cleanName || !cleanEmail || !password) {
      throw new Error('يرجى ملء جميع الحقول المطلوبة.');
    }
    if (password.length < 6) {
      throw new Error('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
    }

    const teachers = getTeachersRaw();
    if (teachers.some(t => t.email === cleanEmail)) {
      throw new Error('هذا البريد الإلكتروني أو اسم المستخدم مسجل مسبقاً.');
    }

    const isOwnerAdmin = cleanEmail === ADMIN_EMAIL;
    const salt = 's_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    const passwordHash = await hashPassword(password, salt);

    const newTeacher = {
      id: 'teacher_' + Date.now(),
      name: cleanName,
      email: cleanEmail,
      subject: (subject || 'غير محددة').trim(),
      school: (school || 'المؤسسة التعليمية').trim(),
      level: level || 'التعليم المتوسط',
      role: isOwnerAdmin ? 'admin' : 'teacher',
      status: isOwnerAdmin ? 'approved' : 'pending',
      salt,
      passwordHash,
      createdAt: new Date().toISOString()
    };

    teachers.push(newTeacher);
    saveTeachers(teachers);

    if (newTeacher.status === 'approved') {
      setSession(newTeacher);
      return { teacher: sanitizeTeacher(newTeacher), pendingApproval: false };
    }
    return { teacher: sanitizeTeacher(newTeacher), pendingApproval: true };
  }

  async function login(email, password) {
    await ensureDefaultAccounts();
    const cleanEmail = (email || '').trim().toLowerCase();
    const teachers = getTeachersRaw();
    const teacher = teachers.find(t => t.email === cleanEmail);
    if (!teacher) {
      throw new Error('بيانات الدخول غير صحيحة. يرجى التحقق من البريد الإلكتروني أو إنشاء حساب جديد.');
    }
    const candidateHash = await hashPassword(password || '', teacher.salt);
    if (candidateHash !== teacher.passwordHash) {
      throw new Error('كلمة المرور غير صحيحة.');
    }
    if (teacher.status === 'pending') {
      throw new Error(`حسابك قيد المراجعة بانتظار موافقة المشرف العام (${ADMIN_EMAIL}).`);
    }
    if (teacher.status === 'rejected') {
      throw new Error(`تم رفض أو تعليق هذا الحساب. يرجى التواصل مع المشرف العام (${ADMIN_EMAIL}).`);
    }
    setSession(teacher);
    return sanitizeTeacher(teacher);
  }

  function setSession(teacher) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(sanitizeTeacher(teacher)));
  }

  function getCurrentTeacher() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const sessionUser = JSON.parse(raw);
      // Sync with latest status from store
      const latest = getTeachersRaw().find(t => t.id === sessionUser.id || t.email === sessionUser.email);
      if (!latest || latest.status !== 'approved') {
        logout();
        return null;
      }
      return sanitizeTeacher(latest);
    } catch {
      return null;
    }
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  // Admin management APIs (strictly checked)
  function assertAdmin(currentUser) {
    if (!isAdmin(currentUser)) {
      throw new Error('هذه الصلاحية مخصصة للمشرف العام فقط.');
    }
  }

  function getAllTeachers(currentUser) {
    assertAdmin(currentUser);
    return getTeachersRaw().map(t => {
      const safe = sanitizeTeacher(t);
      const reports = getTeacherReports(t.id);
      return { ...safe, reportsCount: reports.length };
    });
  }

  function updateTeacherStatus(currentUser, teacherId, newStatus) {
    assertAdmin(currentUser);
    const teachers = getTeachersRaw();
    const target = teachers.find(t => t.id === teacherId);
    if (!target) throw new Error('الحساب غير موجود.');
    if (target.email === ADMIN_EMAIL) throw new Error('لا يمكن تعديل حالة حساب المشرف العام.');
    target.status = newStatus;
    saveTeachers(teachers);
    return sanitizeTeacher(target);
  }

  function deleteTeacherAccount(currentUser, teacherId) {
    assertAdmin(currentUser);
    const teachers = getTeachersRaw();
    const target = teachers.find(t => t.id === teacherId);
    if (!target) throw new Error('الحساب غير موجود.');
    if (target.email === ADMIN_EMAIL) throw new Error('لا يمكن حذف حساب المشرف العام.');
    const filtered = teachers.filter(t => t.id !== teacherId);
    saveTeachers(filtered);
    localStorage.removeItem(getReportsKey(teacherId));
  }

  // Per-teacher saved reports
  function getReportsKey(teacherId) {
    return `tahlil_reports_${teacherId}`;
  }

  function getTeacherReports(teacherId) {
    try {
      const raw = localStorage.getItem(getReportsKey(teacherId));
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveTeacherReport(teacherId, report) {
    const reports = getTeacherReports(teacherId);
    const idx = reports.findIndex(r => r.id === report.id);
    if (idx >= 0) {
      reports[idx] = report;
    } else {
      reports.unshift(report);
    }
    const trimmed = reports.slice(0, 50);
    localStorage.setItem(getReportsKey(teacherId), JSON.stringify(trimmed));
    return trimmed;
  }

  function deleteTeacherReport(teacherId, reportId) {
    const reports = getTeacherReports(teacherId).filter(r => r.id !== reportId);
    localStorage.setItem(getReportsKey(teacherId), JSON.stringify(reports));
    return reports;
  }

  // Gather all reports visible to the user (Admin sees ALL teachers' reports; teacher sees own)
  function getAccessibleReports(currentUser) {
    if (!currentUser) return [];
    if (isAdmin(currentUser)) {
      const teachers = getTeachersRaw();
      const all = [];
      teachers.forEach(t => {
        const reps = getTeacherReports(t.id);
        reps.forEach(r => {
          all.push({
            ...r,
            ownerId: t.id,
            ownerName: t.name,
            ownerEmail: t.email,
            ownerSubject: t.subject
          });
        });
      });
      return all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }
    return getTeacherReports(currentUser.id).map(r => ({
      ...r,
      ownerId: currentUser.id,
      ownerName: currentUser.name,
      ownerEmail: currentUser.email,
      ownerSubject: currentUser.subject
    }));
  }

  // Find a student's grade history across accessible saved reports
  function getStudentHistory(currentUser, studentName) {
    const normTarget = normalizeArabicName(studentName);
    if (!normTarget) return [];
    const reports = getAccessibleReports(currentUser);
    const history = [];

    reports.forEach(rep => {
      const list = rep.rankedStudents || rep.students || [];
      const match = list.find(s => normalizeArabicName(s.name) === normTarget);
      if (match) {
        history.push({
          reportId: rep.id,
          createdAt: rep.createdAt,
          className: rep.meta?.className || '—',
          subject: rep.meta?.subject || rep.ownerSubject || '—',
          term: rep.meta?.term || '—',
          academicYear: rep.meta?.academicYear || '—',
          maxGrade: rep.meta?.maxGrade || 20,
          classAverage: rep.stats?.overall?.average ?? null,
          continuous: match.continuous,
          tests: match.tests,
          exam: match.exam,
          overall: match.overall,
          rank: match.rank,
          totalStudents: rep.totalStudents
        });
      }
    });

    // Sort oldest -> newest for chronological progression
    return history.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }

  function normalizeArabicName(name) {
    return String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/\s+/g, ' ');
  }

  global.AuthService = {
    ADMIN_EMAIL,
    ensureDemoAccount: ensureDefaultAccounts,
    ensureDefaultAccounts,
    isAdmin,
    register,
    login,
    getCurrentTeacher,
    logout,
    getAllTeachers,
    updateTeacherStatus,
    deleteTeacherAccount,
    getTeacherReports,
    saveTeacherReport,
    deleteTeacherReport,
    getAccessibleReports,
    getStudentHistory,
    normalizeArabicName
  };
})(window);
