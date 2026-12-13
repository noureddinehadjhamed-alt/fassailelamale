/* ==========================================================================
   منصة تحليل نتائج التلاميذ — الإصدار الشامل (بطاقات المتابعة + كل المواد + لوحة الإدارة)
   ========================================================================== */

(() => {
  "use strict";

  // ---------------------- Constants & Storage Keys ----------------------
  const ADMIN_EMAIL = "noureddinehadjhamed@gmail.com";
  const STORAGE_USERS = "sra_teachers_v1";
  const STORAGE_SESSION = "sra_session_v1";
  const STORAGE_HISTORY_PREFIX = "sra_history_v1_";
  const STORAGE_RUBRICS_PREFIX = "sra_rubrics_v1_";
  const STORAGE_PROFILES_PREFIX = "sra_student_profile_v1_";

  const RATING_LEVELS = [
    { val: 4, label: "ممتاز", cls: "pill-success" },
    { val: 3, label: "جيد", cls: "pill-info" },
    { val: 2, label: "متوسط", cls: "pill-warning" },
    { val: 1, label: "يحتاج دعماً", cls: "pill-danger" },
  ];

  const PERFORMANCE_CRITERIA = [
    {
      id: "cognitive",
      shortTitle: "المعرفية والأكاديمية",
      title: "1. المعايير المعرفية والأكاديمية",
      color: "#1d4ed8",
      subs: [
        { id: "cog_1", label: "استيعاب المفاهيم والدروس الأساسية" },
        { id: "cog_2", label: "القدرة على التطبيق وحل التمارين والوضعيات الإدماجية" },
        { id: "cog_3", label: "دقة الإجابات وسلامة التعبير (الشفهي والكتابي)" },
        { id: "cog_4", label: "الفهم القرائي / التحليل المنطقي وحل المشكلات" },
        { id: "cog_5", label: "توظيف المكتسبات القبلية والربط المتناسق بين الوحدات" },
        { id: "cog_6", label: "مستوى التطور والتحسن مقارنة بالفترة السابقة" },
      ],
    },
    {
      id: "methodological",
      shortTitle: "المنهجية والتنظيمية",
      title: "2. المعايير المنهجية والتنظيمية",
      color: "#0f766e",
      subs: [
        { id: "meth_1", label: "تنظيم الكراس، نظافته، ووضوح الخط والملاحظات" },
        { id: "meth_2", label: "إحضار الأدوات المدرسية، الدفاتر، والكتب بانتظام" },
        { id: "meth_3", label: "إنجاز الواجبات والمهام المنزلية في وقتها بإتقان" },
        { id: "meth_4", label: "حسن إدارة واستثمار الوقت خلال الحصة وأثناء الاختبارات" },
        { id: "meth_5", label: "القدرة على العمل الفردي المستقل والمبادرة الشخصية" },
      ],
    },
    {
      id: "behavioral",
      shortTitle: "السلوكية والانضباطية",
      title: "3. المعايير السلوكية والانضباطية",
      color: "#4f46e5",
      subs: [
        { id: "beh_1", label: "المواظبة والالتزام التام بتوقيت الدخول للحصة" },
        { id: "beh_2", label: "الانضباط داخل حجرة الدراسة واحترام النظام الداخلي" },
        { id: "beh_3", label: "حسن الإصغاء للشرح والتعامل اللائق مع الأستاذ(ة)" },
        { id: "beh_4", label: "التعامل الإيجابي مع الزملاء وتجنب أي نوع من التشويش" },
        { id: "beh_5", label: "المحافظة على التجهيزات، الوسائل التعليمية، ونظافة الحجرة" },
      ],
    },
    {
      id: "personal",
      shortTitle: "الشخصية والوجدانية",
      title: "4. المعايير الشخصية والوجدانية",
      color: "#d97706",
      subs: [
        { id: "per_1", label: "الثقة بالنفس والجرأة الإيجابية في المشاركة وطرح الأسئلة" },
        { id: "per_2", label: "الدافعية نحو التعلم والرغبة الحقيقية في تحسين المستوى" },
        { id: "per_3", label: "تقبل الملاحظات والتوجيهات التقويمية بروح بناءة" },
        { id: "per_4", label: "الصبر والمثابرة والتركيز أمام التحديات والتمارين الصعبة" },
        { id: "per_5", label: "التوازن الانفعالي والهدوء في مواقف الضغط والامتحانات" },
      ],
    },
    {
      id: "social",
      shortTitle: "الاجتماعية والتواصلية",
      title: "5. المعايير الاجتماعية والتواصلية",
      color: "#15803d",
      subs: [
        { id: "soc_1", label: "الاندماج الفعّال والتعاون المثمر ضمن العمل الجماعي" },
        { id: "soc_2", label: "وضوح التعبير وأدب الحوار مع الأستاذ والزملاء" },
        { id: "soc_3", label: "المبادرة بمساعدة الأقران وتحمل روح المسؤولية المشتركة" },
      ],
    },
  ];

  const SUB_CRITERION_SOLUTIONS = {
    cog_1: { title: "تعزيز استيعاب المفاهيم الأساسية", text: "تبسيط المفاهيم عبر خرائط ذهنية وأمثلة ملموسة، وتقديم ملخصات مركزة في نهاية كل درس مع مراجعة فورية قبل الانتقال للدرس الموالي." },
    cog_2: { title: "تطوير مهارة التطبيق وحل الوضعيات الإدماجية", text: "التدرج من التمارين البسيطة إلى الوضعيات الإدماجية المركبة مع تدريبه على تفكيك نص الوضعية واستخراج المعطيات والمطلوب." },
    cog_3: { title: "تحسين دقة الإجابات وسلامة التعبير", text: "إلزامه بصياغة إجابات كاملة ومنهجية، وتوظيف المصطلحات العلمية السليمة مع تصحيح فوري وبنّاء للأخطاء الشفهية والكتابية." },
    cog_4: { title: "تنمية الفهم القرائي والتحليل المنطقي", text: "تدريبه على القراءة المتأنية للسندات وتسطير الكلمات المفتاحية واستخدام خطوات حل المشكلات (الفهم، التخطيط، التنفيذ، التحقق)." },
    cog_5: { title: "الربط بالمكتسبات القبلية بين الوحدات", text: "إجراء تقويم تشخيصي سريع في بداية كل وحدة وربط التعلمات الجديدة بمكتسباته السابقة عبر أسئلة تمهيدية موجهة." },
    cog_6: { title: "تحفيز وتيرة التطور والتحسن", text: "تحديد أهداف قصيرة المدى قابلة للقياس وتثمين كل تقدم يحرزه التلميذ لتعزيز ثقته واستمرارية تحسنه." },
    meth_1: { title: "تنظيم الكراس ووضوح الخط والملاحظات", text: "مراقبة الكراس أسبوعياً وتقديم نموذج منظم لتدوين الدروس واستعمال الألوان لتمييز العناوين والخواص والخلاصات." },
    meth_2: { title: "الانتظام في إحضار الأدوات والكتب", text: "التنسيق مع ولي الأمر لاعتماد قائمة تحقق يومية لتجهيز المحفظة مساءً وفق جدول التوقيت." },
    meth_3: { title: "الالتزام بإنجاز الواجبات المنزلية بإتقان", text: "تقسيم الواجبات إلى مهام قصيرة محددة الأجل ومتابعتها بانتظام مع تعزيز إيجابي عند الإنجاز المتقن." },
    meth_4: { title: "إدارة واستثمار الوقت في الحصة والاختبارات", text: "تدريبه على تمارين مؤقتة داخل القسم وتوزيع الوقت بشكل متوازن بين قراءة الموضوع، الحل، والمراجعة النهائية." },
    meth_5: { title: "تعزيز العمل الفردي المستقل والمبادرة", text: "تكليفه بمهام فردية متدرجة الصعوبة مع تقليص التوجيه تدريجياً لتقوية استقلاليته في التفكير والحل." },
    beh_1: { title: "المواظبة والالتزام بتوقيت الدخول", text: "متابعة سجل التأخرات والغيابات بدقة والتواصل السريع مع الأولياء لمعالجة أسباب عدم الالتزام بالتوقيت." },
    beh_2: { title: "تعزيز الانضباط واحترام النظام الداخلي", text: "إشراكه في صياغة ميثاق القسم وتكليفه بدور تنظيمي مسؤول داخل الحجرة لتعزيز التزامه الذاتي." },
    beh_3: { title: "تحسين حسن الإصغاء والتركيز أثناء الشرح", text: "إجلاسه في الصفوف الأمامية وتوجيه أسئلة تفاعلية قصيرة له خلال الشرح للحفاظ على انتباهه وتفاعله." },
    beh_4: { title: "توجيه التعامل الإيجابي وتجنب التشويش", text: "إبعاده عن مصادر التشتيت وتحديد قواعد واضحة للتفاعل الصفي مع تثمين سلوكاته الهادئة والإيجابية فوراً." },
    beh_5: { title: "المحافظة على التجهيزات ونظافة الحجرة", text: "إسناد مسؤولية دورية له في تنظيم الوسائل أو متابعة نظافة محيطه لترسيخ حس المسؤولية." },
    per_1: { title: "بناء الثقة بالنفس والجرأة الإيجابية", text: "طرح أسئلة ميسّرة له في البداية وتشجيع محاولاته ولو كانت جزئية مع تجنب النقد المحرج أمام الزملاء." },
    per_2: { title: "رفع الدافعية نحو التعلم", text: "ربط محتوى المادة بواقع التلميذ واهتماماته وتوظيف أنشطة تعلم نشط وأهداف تحفيزية قصيرة." },
    per_3: { title: "تقبل الملاحظات التقويمية بروح بناءة", text: "اعتماد أسلوب التغذية الراجعة الإيجابية (ذكر نقطة قوة قبل التوجيه) وتقديم الملاحظات الحساسة على انفراد." },
    per_4: { title: "تنمية الصبر والمثابرة أمام التحديات", text: "تجزئة التمارين الصعبة إلى خطوات متتالية وتدريبه على التعامل مع الخطأ كفرصة للتعلم وليس كفشل." },
    per_5: { title: "تعزيز التوازن الانفعالي والهدوء في الامتحانات", text: "تدريبه على تقنيات الهدوء وإجراء اختبارات تجريبية قصيرة لكسر رهبة الامتحان وتحويل التوتر إلى تركيز." },
    soc_1: { title: "تفعيل الاندماج والتعاون في العمل الجماعي", text: "دمجه في أفواج صغيرة متجانسة مع تحديد دور واضح ومحدد لكل عضو لضمان مشاركته الفعلية." },
    soc_2: { title: "تطوير وضوح التعبير وأدب الحوار", text: "تدريبه على قواعد النقاش المنظم والإنصات للآخرين وإتاحة فرص عروض شفهية قصيرة داخل القسم." },
    soc_3: { title: "تشجيع مساعدة الأقران والمسؤولية المشتركة", text: "إشراكه في أنشطة التعلم بالقرين وتكليفه بمهام تعاونية تُبرز قيمته ودوره داخل الجماعة." },
  };

  // ---------------------- App State ----------------------
  const state = {
    currentUser: null,
    workbook: null,
    fileName: "",
    fileType: "EXCEL",
    showAllPreview: false,
    headers: [],
    dataRows: [],
    currentReport: null,
    currentMultiReport: null,
    activeStudentCard: null,
    charts: {
      components: null,
      distribution: null,
      msSubjects: null,
      msPassRates: null,
      studentProgress: null,
      studentRadar: null,
    },
  };

  if (typeof window !== "undefined" && window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  // ---------------------- DOM Helpers ----------------------
  const $ = (id) => document.getElementById(id);

  function showToast(message, type = "info") {
    const container = $("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3400);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isAdmin(user) {
    return Boolean(user && user.email && user.email.toLowerCase() === ADMIN_EMAIL);
  }

  // ---------------------- Password Hashing ----------------------
  async function hashPassword(password) {
    try {
      if (window.crypto && window.crypto.subtle) {
        const enc = new TextEncoder().encode(password + "::sra_salt_2026");
        const buf = await window.crypto.subtle.digest("SHA-256", enc);
        return Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      }
    } catch (_) {
      // Fallback for file:// origins
    }
    let hash = 5381;
    const str = password + "::sra_salt_2026";
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 33) ^ str.charCodeAt(i);
    }
    return "fb_" + (hash >>> 0).toString(16);
  }

  // ---------------------- Users & History Storage ----------------------
  function getUsers() {
    try {
      const list = JSON.parse(localStorage.getItem(STORAGE_USERS) || "[]");
      // Backwards compatibility: ensure status & role exist
      return list.map((u) => ({
        ...u,
        role: u.email.toLowerCase() === ADMIN_EMAIL ? "admin" : u.role || "teacher",
        status: u.email.toLowerCase() === ADMIN_EMAIL ? "approved" : u.status || "approved",
      }));
    } catch {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
  }

  function getHistoryKey(userId) {
    return STORAGE_HISTORY_PREFIX + userId;
  }

  function getUserHistoryById(userId) {
    try {
      return JSON.parse(localStorage.getItem(getHistoryKey(userId)) || "[]");
    } catch {
      return [];
    }
  }

  function getTeacherHistory() {
    if (!state.currentUser) return [];
    return getUserHistoryById(state.currentUser.id);
  }

  function saveTeacherHistory(list) {
    if (!state.currentUser) return;
    localStorage.setItem(getHistoryKey(state.currentUser.id), JSON.stringify(list));
    updateHeaderBadges();
  }

  function getAllSystemReports() {
    const users = getUsers();
    const all = [];
    users.forEach((u) => {
      const hist = getUserHistoryById(u.id);
      hist.forEach((rep) => {
        all.push({
          ...rep,
          ownerId: u.id,
          ownerName: u.name,
          ownerEmail: u.email,
        });
      });
    });
    return all;
  }

  function updateHeaderBadges() {
    $("history-count").textContent = String(getTeacherHistory().length);
    if (isAdmin(state.currentUser)) {
      const pending = getUsers().filter((u) => u.status === "pending").length;
      const badge = $("admin-pending-count");
      badge.textContent = String(pending);
      badge.classList.toggle("hidden", pending === 0);
    }
  }

  // ---------------------- Seed Default Admin & Demo Accounts ----------------------
  async function ensureSeedAccounts() {
    const users = getUsers();
    let changed = false;

    if (!users.some((u) => u.email.toLowerCase() === ADMIN_EMAIL)) {
      users.push({
        id: "admin_master",
        name: "المدير العام (نور الدين حاج حامد)",
        subject: "الإدارة التربوية",
        school: "المؤسسة التربوية",
        year: "2026 / 2027",
        email: ADMIN_EMAIL,
        role: "admin",
        status: "approved",
        passwordHash: await hashPassword("admin1234"),
      });
      changed = true;
    }

    if (!users.some((u) => u.email.toLowerCase() === "teacher@school.dz")) {
      users.push({
        id: "demo_teacher_1",
        name: "الأستاذ كريم بن علي",
        subject: "الرياضيات",
        school: "متوسطة الشهيد العربي بن مهيدي",
        year: "2026 / 2027",
        email: "teacher@school.dz",
        role: "teacher",
        status: "approved",
        passwordHash: await hashPassword("1234"),
      });
      changed = true;
    }

    if (changed) saveUsers(users);
  }

  // ---------------------- Auth Flow ----------------------
  async function loginUser(user) {
    state.currentUser = user;
    localStorage.setItem(STORAGE_SESSION, user.id);
    $("auth-view").classList.add("hidden");
    $("app-view").classList.remove("hidden");

    const adminFlag = isAdmin(user);
    $("admin-role-badge").classList.toggle("hidden", !adminFlag);
    $("nav-admin-btn").classList.toggle("hidden", !adminFlag);

    const metaParts = [user.name];
    if (user.subject) metaParts.push(user.subject);
    if (user.school) metaParts.push(user.school);
    $("header-teacher-meta").textContent = metaParts.join(" • ");

    $("meta-subject").value = adminFlag ? "الرياضيات" : user.subject || "";
    updateHeaderBadges();
    switchSection(adminFlag ? "admin" : "upload");
  }

  function logoutUser() {
    state.currentUser = null;
    state.currentReport = null;
    localStorage.removeItem(STORAGE_SESSION);
    $("app-view").classList.add("hidden");
    $("auth-view").classList.remove("hidden");
    $("nav-results-btn").disabled = true;
    showToast("تم تسجيل الخروج بنجاح");
  }

  function initAuthEvents() {
    document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.authTab;
        document.querySelectorAll("[data-auth-tab]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        $("login-form").classList.toggle("hidden", target !== "login");
        $("register-form").classList.toggle("hidden", target !== "register");
      });
    });

    $("login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      await ensureSeedAccounts();
      const email = $("login-email").value.trim().toLowerCase();
      const password = $("login-password").value;
      const users = getUsers();
      const user = users.find((u) => u.email.toLowerCase() === email);
      if (!user) {
        showToast("الحساب غير موجود. يرجى التحقق من البريد أو إنشاء حساب جديد.", "error");
        return;
      }
      const hashed = await hashPassword(password);
      if (user.passwordHash !== hashed) {
        showToast("كلمة المرور غير صحيحة.", "error");
        return;
      }
      if (!isAdmin(user)) {
        if (user.status === "pending") {
          showToast(`حسابك قيد انتظار موافقة المدير العام (${ADMIN_EMAIL}).`, "error");
          return;
        }
        if (user.status === "rejected") {
          showToast("تم رفض أو تعليق هذا الحساب من طرف المدير العام.", "error");
          return;
        }
      }
      await loginUser(user);
      showToast(`مرحباً بك، ${user.name}`, "success");
    });

    $("register-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      await ensureSeedAccounts();
      const name = $("reg-name").value.trim();
      const subject = $("reg-subject").value.trim();
      const school = $("reg-school").value.trim();
      const year = $("reg-year").value.trim() || "2026 / 2027";
      const email = $("reg-email").value.trim().toLowerCase();
      const password = $("reg-password").value;
      const confirm = $("reg-password-confirm").value;

      if (password !== confirm) {
        showToast("كلمتا المرور غير متطابقتين.", "error");
        return;
      }

      const users = getUsers();
      const existing = users.find((u) => u.email.toLowerCase() === email);
      if (existing) {
        // Allow Admin to reset/claim their own password on first registration if desired
        if (email === ADMIN_EMAIL) {
          existing.name = name || existing.name;
          existing.school = school || existing.school;
          existing.year = year;
          existing.passwordHash = await hashPassword(password);
          saveUsers(users);
          await loginUser(existing);
          showToast("تم تحديث بيانات المدير العام وتسجيل الدخول بنجاح!", "success");
          return;
        }
        showToast("هذا البريد الإلكتروني مسجل مسبقاً.", "error");
        return;
      }

      const isMaster = email === ADMIN_EMAIL;
      const newUser = {
        id: "t_" + Date.now(),
        name,
        subject,
        school,
        year,
        email,
        role: isMaster ? "admin" : "teacher",
        status: isMaster ? "approved" : "pending",
        createdAt: new Date().toLocaleDateString("ar-DZ"),
        passwordHash: await hashPassword(password),
      };
      users.push(newUser);
      saveUsers(users);

      if (isMaster) {
        await loginUser(newUser);
        showToast("تم تفعيل حساب المدير العام بنجاح!", "success");
      } else {
        $("register-form").reset();
        $("tab-login").click();
        showToast(`تم إرسال طلب إنشاء الحساب بنجاح! بانتظار قبول المدير (${ADMIN_EMAIL}).`, "success");
      }
    });

    $("btn-demo-login").addEventListener("click", async () => {
      await ensureSeedAccounts();
      const demo = getUsers().find((u) => u.email.toLowerCase() === "teacher@school.dz");
      if (demo) {
        await loginUser(demo);
        showToast("تم الدخول بحساب الأستاذ التجريبي", "success");
      }
    });

    $("btn-admin-quick").addEventListener("click", async () => {
      await ensureSeedAccounts();
      const admin = getUsers().find((u) => u.email.toLowerCase() === ADMIN_EMAIL);
      if (admin) {
        await loginUser(admin);
        showToast("مرحباً بك في لوحة المدير العام", "success");
      }
    });

    $("btn-logout").addEventListener("click", logoutUser);
  }

  // ---------------------- Navigation ----------------------
  function switchSection(viewName) {
    document.querySelectorAll(".nav-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === viewName);
    });
    $("section-upload").classList.toggle("hidden", viewName !== "upload");
    $("section-results").classList.toggle("hidden", viewName !== "results");
    $("section-multisubject").classList.toggle("hidden", viewName !== "multisubject");
    $("section-history").classList.toggle("hidden", viewName !== "history");
    $("section-admin").classList.toggle("hidden", viewName !== "admin");

    if (viewName === "history") renderHistoryList();
    if (viewName === "admin" && isAdmin(state.currentUser)) renderAdminPanel();
  }

  function initNavEvents() {
    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!btn.disabled) switchSection(btn.dataset.view);
      });
    });
  }

  // ---------------------- Number & Text Parsing ----------------------
  function normalizeArabicDigits(str) {
    const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
    return String(str).replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)));
  }

  function parseGrade(value, maxGrade) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") {
      if (Number.isNaN(value) || value < 0 || value > maxGrade) return null;
      return Math.round(value * 100) / 100;
    }
    const cleaned = normalizeArabicDigits(String(value))
      .trim()
      .replace(/,/g, ".")
      .replace(/\s+/g, "");
    if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
    const num = parseFloat(cleaned);
    if (Number.isNaN(num) || num < 0 || num > maxGrade) return null;
    return Math.round(num * 100) / 100;
  }

  function fmt(num, digits = 2) {
    if (num === null || num === undefined || Number.isNaN(num)) return "—";
    return Number(num).toFixed(digits);
  }

  // ---------------------- Sample Data (Single & Multi-Subject) ----------------------
  const SAMPLE_STUDENTS = [
    ["بن عبد الله أمين", 17.5, 16.0, 15.5, 15.0],
    ["بوزيد سارة", 18.5, 18.0, 17.5, 18.0],
    ["شريف محمد ياسين", 13.0, 10.5, 11.0, 9.5],
    ["دحماني إيمان", 16.0, 15.0, 14.5, 14.0],
    ["قاسمي أيمن", 11.5, 8.5, 9.0, 7.5],
    ["حداد مريم", 19.0, 18.5, 19.0, 18.5],
    ["عمارة وليد", 12.0, 9.5, 8.5, 8.0],
    ["بلقاسم رانيا", 15.5, 14.0, 13.5, 12.5],
    ["سليماني أنس", 14.0, 12.5, 12.0, 11.5],
    ["منصوري شيماء", 16.5, 15.5, 16.0, 15.0],
    ["زروقي عبد الرحمان", 10.5, 7.0, 7.5, 6.0],
    ["لعريبي لينة", 17.0, 16.5, 16.0, 16.5],
    ["خليفي إسلام", 13.5, 11.0, 10.5, 9.0],
    ["تومي نسرين", 15.0, 13.5, 14.0, 13.0],
    ["بن يوسف آدم", 14.5, 12.0, 11.5, 10.5],
    ["مرابط آية", 18.0, 17.0, 17.5, 17.0],
    ["سعيدي رفيق", 11.0, 8.0, 7.5, 6.5],
    ["عيساوي ملاك", 16.0, 14.5, 15.0, 14.5],
    ["بوعلام مهدي", 12.5, 10.0, 9.5, 8.5],
    ["رحماني خديجة", 15.5, 13.0, 13.5, 12.0],
    ["بن سالم زكرياء", 13.0, 11.5, 10.0, 10.0],
    ["شعباني كنزة", 17.5, 16.0, 16.5, 15.5],
    ["موساوي أسامة", 10.0, 6.5, 7.0, 5.5],
    ["براهيمي ياسمين", 14.5, 13.0, 12.5, 12.0],
    ["حميدي طارق", 13.5, 10.5, 11.0, 9.5],
    ["بن شريف نور الهدى", 16.5, 15.0, 15.5, 14.5],
    ["قدوري إلياس", 12.0, 9.0, 9.5, 8.0],
    ["زهواني سلسبيل", 15.0, 14.0, 13.0, 13.5],
  ];

  const MULTI_SUBJECT_HEADERS = [
    "الاسم واللقب",
    "الرياضيات",
    "اللغة العربية",
    "العلوم الفيزيائية",
    "علوم الطبيعة",
    "اللغة الفرنسية",
    "اللغة الإنجليزية",
    "التاريخ والجغرافيا",
  ];

  function buildMultiSubjectSampleAoa() {
    const offsets = [0, 1.4, -0.6, 0.9, -1.2, 0.3, 1.8];
    const rows = [MULTI_SUBJECT_HEADERS];
    SAMPLE_STUDENTS.forEach((s, idx) => {
      const base = (s[1] + (s[2] + s[3]) / 2 + s[4] * 2) / 4;
      const grades = offsets.map((off, mIdx) => {
        const jitter = (((idx * 7 + mIdx * 3) % 5) - 2) * 0.45;
        const val = Math.max(4, Math.min(19.5, base + off + jitter));
        return Math.round(val * 100) / 100;
      });
      rows.push([s[0], ...grades]);
    });
    return rows;
  }

  function downloadSampleTemplate() {
    if (typeof XLSX === "undefined") {
      showToast("مكتبة Excel غير متاحة حالياً.", "error");
      return;
    }
    const rows = [["الاسم واللقب", "التقويم المستمر", "الفرض 1", "الفرض 2", "الاختبار"], ...SAMPLE_STUDENTS];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [{ wch: 24 }, { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
    ws["!views"] = [{ rightToLeft: true }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "نقاط القسم");
    XLSX.writeFile(wb, "نموذج_نتائج_التلاميذ.xlsx");
    showToast("تم تحميل ملف إكسل النموذجي بنجاح", "success");
  }

  function loadBuiltInSampleData() {
    state.fileName = "بيانات_قسم_تجريبية.xlsx";
    state.fileType = "EXCEL";
    state.showAllPreview = false;
    state.workbook = null;
    $("sheet-picker-wrap").classList.add("hidden");
    $("media-preview-box").classList.add("hidden");
    const aoa = [["الاسم واللقب", "التقويم المستمر", "الفرض 1", "الفرض 2", "الاختبار"], ...SAMPLE_STUDENTS];
    processSheetMatrix(aoa);
    showToast("تم تحميل بيانات قسم تجريبية (28 تلميذاً). يمكنك تشغيل التحليل الآن.", "success");
  }

  // ---------------------- PDF & Image Extraction Engine ----------------------
  function setImportProgress(prefix, visible, pct = 0, label = "") {
    const wrap = $(`${prefix}import-progress-wrap`);
    if (!wrap) return;
    wrap.classList.toggle("hidden", !visible);
    if (visible) {
      $(`${prefix}import-progress-pct`).textContent = `${Math.round(pct)}%`;
      $(`${prefix}import-progress-fill`).style.width = `${Math.min(100, Math.max(0, pct))}%`;
      if (label) $(`${prefix}import-progress-label`).textContent = label;
    }
  }

  function detectFileKind(file) {
    const name = (file.name || "").toLowerCase();
    const type = (file.type || "").toLowerCase();
    if (type === "application/pdf" || name.endsWith(".pdf")) return "PDF";
    if (type.startsWith("image/") || /\.(png|jpe?g|webp|bmp|gif)$/.test(name)) return "IMAGE";
    return "EXCEL";
  }

  function parseOcrTextToMatrix(rawText) {
    const lines = String(rawText || "")
      .split(/\r?\n/)
      .map((l) =>
        normalizeArabicDigits(l)
          .replace(/[|_~`•]+/g, " ")
          .replace(/(\d),(\d)/g, "$1.$2")
          .replace(/\s+/g, " ")
          .trim()
      )
      .filter((l) => l.length >= 2);

    const parsedRows = [];
    let maxNumericCols = 0;

    lines.forEach((line) => {
      // Extract numeric tokens (grades like 14, 15.5, 08.75, 100)
      const numMatches = line.match(/\b\d{1,3}(?:\.\d{1,2})?\b/g) || [];
      // Filter plausible grades (0..100) and drop leading row index if present
      let nums = numMatches.map((n) => parseFloat(n)).filter((n) => !Number.isNaN(n) && n >= 0 && n <= 100);
      if (nums.length === 0) return;

      // Remove numbers and symbols to get the student name
      const textPart = line
        .replace(/\b\d{1,3}(?:\.\d{1,2})?\b/g, " ")
        .replace(/[^\u0600-\u06FFa-zA-Z\s'-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      if (textPart.length < 2) return;
      // If first number looks like a serial index (1, 2, 3...) and there are >= 3 numbers, check if line started with that number
      if (nums.length >= 3 && /^\d{1,2}\b/.test(line.trim()) && Number.isInteger(nums[0]) && nums[0] <= 60) {
        nums = nums.slice(1);
      }

      if (nums.length > maxNumericCols) maxNumericCols = nums.length;
      parsedRows.push([textPart, ...nums]);
    });

    if (parsedRows.length === 0) return [];

    // Build smart Arabic headers matching the number of detected numeric columns
    let headers = ["الاسم واللقب"];
    if (maxNumericCols === 1) headers.push("المعدل");
    else if (maxNumericCols === 2) headers.push("التقويم المستمر", "الاختبار");
    else if (maxNumericCols === 3) headers.push("التقويم المستمر", "الفرض 1", "الاختبار");
    else if (maxNumericCols === 4) headers.push("التقويم المستمر", "الفرض 1", "الفرض 2", "الاختبار");
    else if (maxNumericCols === 5) headers.push("التقويم المستمر", "الفرض 1", "الفرض 2", "الاختبار", "المعدل");
    else {
      for (let i = 1; i <= maxNumericCols; i++) headers.push(`المادة / العمود ${i}`);
    }

    // Pad rows to uniform column length
    const normalizedRows = parsedRows.map((r) => {
      const padded = [...r];
      while (padded.length < headers.length) padded.push("");
      return padded.slice(0, headers.length);
    });

    return [headers, ...normalizedRows];
  }

  async function runOcrOnSource(source, onProgress) {
    if (typeof window.Tesseract === "undefined") {
      throw new Error("مكتبة التعرف الضوئي على النصوص (OCR) غير متاحة. يرجى التحقق من الاتصال بالإنترنت.");
    }
    const result = await window.Tesseract.recognize(source, "ara+eng", {
      logger: (m) => {
        if (m.status === "recognizing text" && typeof m.progress === "number") {
          onProgress(20 + m.progress * 75, "جاري قراءة الأسماء والنقاط من الصورة (OCR)...");
        } else if (m.status === "loading language traineddata") {
          onProgress(15, "جاري تحميل نموذج اللغة العربية...");
        }
      },
    });
    return result?.data?.text || "";
  }

  async function extractMatrixFromImageFile(file, onProgress, previewContainer) {
    onProgress(5, "جاري تجهيز الصورة...");
    if (previewContainer) {
      const url = URL.createObjectURL(file);
      previewContainer.innerHTML = `<img src="${url}" alt="معاينة الصورة المرفوعة" />`;
    }
    const text = await runOcrOnSource(file, onProgress);
    onProgress(98, "جاري تنظيم جدول النقاط...");
    const aoa = parseOcrTextToMatrix(text);
    onProgress(100, "تم الاستخراج بنجاح");
    return aoa;
  }

  async function extractMatrixFromPDF(file, onProgress, previewContainer) {
    if (typeof window.pdfjsLib === "undefined") {
      throw new Error("مكتبة قراءة ملفات PDF غير متاحة. يرجى التحقق من الاتصال بالإنترنت.");
    }
    onProgress(10, "جاري فتح ملف PDF...");
    const buffer = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
    const totalPages = Math.min(pdf.numPages, 15);

    // Render Page 1 preview
    if (previewContainer) {
      try {
        const p1 = await pdf.getPage(1);
        const vp = p1.getViewport({ scale: 1.15 });
        const canvas = document.createElement("canvas");
        canvas.width = vp.width;
        canvas.height = vp.height;
        await p1.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
        previewContainer.innerHTML = "";
        previewContainer.appendChild(canvas);
      } catch (_) {
        // Non-fatal preview error
      }
    }

    // Attempt direct structured text extraction with (x, y) table reconstruction
    const allRows = [];
    for (let p = 1; p <= totalPages; p++) {
      onProgress(15 + (p / totalPages) * 45, `جاري استخراج النصوص من الصفحة ${p} من ${totalPages}...`);
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      const items = tc.items
        .map((it) => ({
          str: normalizeArabicDigits(it.str || "").trim(),
          x: it.transform[4],
          y: it.transform[5],
          w: it.width || 0,
        }))
        .filter((it) => it.str.length > 0);

      if (!items.length) continue;

      // Group items into horizontal rows (y tolerance = 5px)
      items.sort((a, b) => b.y - a.y);
      const rowGroups = [];
      items.forEach((it) => {
        const last = rowGroups[rowGroups.length - 1];
        if (last && Math.abs(last.y - it.y) <= 5.5) {
          last.items.push(it);
        } else {
          rowGroups.push({ y: it.y, items: [it] });
        }
      });

      // Detect if Arabic dominates (RTL)
      const fullStr = items.map((i) => i.str).join(" ");
      const isRtl = /[\u0600-\u06FF]/.test(fullStr);

      rowGroups.forEach((rg) => {
        rg.items.sort((a, b) => (isRtl ? b.x - a.x : a.x - b.x));
        const cells = [];
        rg.items.forEach((it) => {
          const prev = cells[cells.length - 1];
          const isNum = /^\d{1,3}([.,]\d{1,2})?$/.test(it.str);
          const prevIsNum = prev ? /^\d{1,3}([.,]\d{1,2})?$/.test(prev.text) : false;
          // Merge adjacent Arabic/text words that are close horizontally and neither is a standalone number
          if (prev && !isNum && !prevIsNum) {
            const gap = isRtl ? prev.minX - (it.x + it.w) : it.x - prev.maxX;
            if (gap < 18) {
              prev.text = `${prev.text} ${it.str}`.trim();
              prev.minX = Math.min(prev.minX, it.x);
              prev.maxX = Math.max(prev.maxX, it.x + it.w);
              return;
            }
          }
          cells.push({ text: it.str, minX: it.x, maxX: it.x + it.w });
        });
        const rowTexts = cells.map((c) => c.text.replace(/(\d),(\d)/g, "$1.$2"));
        if (rowTexts.length >= 2) allRows.push(rowTexts);
      });
    }

    // Check if extracted rows actually contain numeric student data
    const numericRowsCount = allRows.filter((r) => r.some((c) => /^\d{1,3}(\.\d{1,2})?$/.test(c))).length;
    if (numericRowsCount >= 2) {
      onProgress(100, "تم استخراج الجدول من ملف PDF بنجاح");
      return allRows;
    }

    // Fallback: Scanned / image-only PDF -> render up to 3 pages and run OCR
    onProgress(50, "ملف PDF ممسوح ضوئياً — جاري تشغيل التعرف الضوئي (OCR)...");
    const ocrPages = Math.min(pdf.numPages, 3);
    let combinedText = "";
    for (let p = 1; p <= ocrPages; p++) {
      const page = await pdf.getPage(p);
      const vp = page.getViewport({ scale: 2.0 });
      const offCanvas = document.createElement("canvas");
      offCanvas.width = vp.width;
      offCanvas.height = vp.height;
      await page.render({ canvasContext: offCanvas.getContext("2d"), viewport: vp }).promise;
      const pageText = await runOcrOnSource(offCanvas, (pct, lbl) => {
        onProgress(50 + ((p - 1 + pct / 100) / ocrPages) * 48, `${lbl} (صفحة ${p}/${ocrPages})`);
      });
      combinedText += "\n" + pageText;
    }
    onProgress(100, "تم استخراج البيانات من ملف PDF الممسوح ضوئياً");
    return parseOcrTextToMatrix(combinedText);
  }

  // ---------------------- Single-Subject File Handling (Excel / PDF / Image) ----------------------
  async function handleFileSelected(file) {
    if (!file) return;
    state.fileName = file.name;
    const kind = detectFileKind(file);
    state.fileType = kind;
    state.workbook = null;
    $("sheet-picker-wrap").classList.add("hidden");

    const previewBox = $("media-preview-box");
    const previewContent = $("media-preview-content");
    previewBox.classList.add("hidden");
    previewContent.innerHTML = "";

    if (kind === "EXCEL") {
      if (typeof XLSX === "undefined") {
        showToast("مكتبة قراءة ملفات Excel غير متاحة حالياً.", "error");
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const wb = XLSX.read(data, { type: "array" });
          state.workbook = wb;
          const sheetSelect = $("sheet-select");
          sheetSelect.innerHTML = "";
          wb.SheetNames.forEach((name) => {
            const opt = document.createElement("option");
            opt.value = name;
            opt.textContent = name;
            sheetSelect.appendChild(opt);
          });
          $("sheet-picker-wrap").classList.toggle("hidden", wb.SheetNames.length <= 1);
          loadSheetByName(wb.SheetNames[0]);
          showToast("تم تحميل ملف إكسل بنجاح", "success");
        } catch (err) {
          console.error(err);
          showToast("تعذر قراءة الملف. تأكد أنه ملف Excel أو CSV صالح.", "error");
        }
      };
      reader.readAsArrayBuffer(file);
      return;
    }

    // PDF or Image flow
    try {
      setImportProgress("", true, 5, kind === "PDF" ? "جاري معالجة ملف PDF..." : "جاري قراءة الصورة...");
      previewBox.classList.remove("hidden");
      previewContent.classList.remove("hidden");

      const aoa =
        kind === "PDF"
          ? await extractMatrixFromPDF(file, (p, l) => setImportProgress("", true, p, l), previewContent)
          : await extractMatrixFromImageFile(file, (p, l) => setImportProgress("", true, p, l), previewContent);

      setImportProgress("", false);
      if (!aoa || aoa.length < 2) {
        showToast("لم يتم العثور على جدول نقاط واضح في الملف. تأكد من وضوح الصورة أو الملف.", "error");
        return;
      }
      state.showAllPreview = true;
      processSheetMatrix(aoa);
      showToast(
        kind === "PDF"
          ? "تم استخراج البيانات من ملف PDF بنجاح! يمكنك مراجعتها وتعديل أي خلية قبل التحليل."
          : "تم استخراج البيانات من الصورة بنجاح! يرجى مراجعة النقاط وتعديل أي خلية عند الحاجة.",
        "success"
      );
    } catch (err) {
      console.error(err);
      setImportProgress("", false);
      showToast(err.message || "حدث خطأ أثناء قراءة الملف.", "error");
    }
  }

  function loadSheetByName(sheetName) {
    if (!state.workbook) return;
    const ws = state.workbook.Sheets[sheetName];
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
    processSheetMatrix(aoa);
  }

  function detectHeaderRowIndex(aoa) {
    const keywords = [
      "الاسم", "اللقب", "تلميذ", "تقويم", "فرض", "اختبار", "امتحان", "معدل",
      "nom", "prenom", "eval", "devoir", "comp", "exam", "moy", "name", "student",
    ];
    let bestIdx = 0;
    let bestScore = -1;
    const limit = Math.min(aoa.length, 15);
    for (let i = 0; i < limit; i++) {
      const row = aoa[i] || [];
      let score = 0;
      let nonEmptyStrings = 0;
      row.forEach((cell) => {
        const s = String(cell || "").trim().toLowerCase();
        if (!s) return;
        if (isNaN(Number(s.replace(",", ".")))) nonEmptyStrings++;
        if (keywords.some((k) => s.includes(k))) score += 5;
      });
      score += nonEmptyStrings;
      if (score > bestScore && nonEmptyStrings >= 2) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function processSheetMatrix(aoa) {
    const cleaned = aoa.filter((r) => Array.isArray(r) && r.some((c) => String(c || "").trim() !== ""));
    if (cleaned.length < 2) {
      showToast("الملف لا يحتوي على بيانات كافية للتحليل.", "error");
      return;
    }

    const headerIdx = detectHeaderRowIndex(cleaned);
    const rawHeaders = cleaned[headerIdx];
    const maxCols = Math.max(...cleaned.slice(headerIdx).map((r) => r.length));
    const headers = [];
    for (let c = 0; c < maxCols; c++) {
      const h = String(rawHeaders[c] || "").trim();
      headers.push(h || `العمود ${c + 1}`);
    }

    const dataRows = cleaned.slice(headerIdx + 1).filter((r) => {
      const nonEmpty = r.filter((c) => String(c || "").trim() !== "").length;
      return nonEmpty >= 2;
    });

    state.headers = headers;
    state.dataRows = dataRows;

    $("file-info-bar").classList.remove("hidden");
    const badgeEl = $("loaded-file-badge");
    if (badgeEl) {
      badgeEl.textContent = state.fileType === "PDF" ? "PDF" : state.fileType === "IMAGE" ? "صورة" : "EXCEL";
    }
    $("loaded-file-name").textContent = state.fileName;
    $("loaded-file-stats").textContent = ` — ${dataRows.length} سطر بيانات، ${headers.length} أعمدة`;
    $("detected-rows-pill").textContent = `${dataRows.length} تلميذ`;
    $("mapping-card").classList.remove("hidden");

    populateColumnSelectors(headers);
    renderPreviewTable();
  }

  function matchColumnIndex(headers, patterns, excludeIndices = []) {
    for (const pattern of patterns) {
      const idx = headers.findIndex((h, i) => {
        if (excludeIndices.includes(i)) return false;
        const norm = h.toLowerCase().replace(/[إأآ]/g, "ا");
        return pattern.test(norm);
      });
      if (idx !== -1) return idx;
    }
    return -1;
  }

  function populateColumnSelectors(headers) {
    const selectIds = ["col-name", "col-firstname", "col-continuous", "col-assignment", "col-assignment2", "col-exam", "col-average"];
    selectIds.forEach((id) => {
      const sel = $(id);
      if (!sel) return;
      sel.innerHTML = "";
      if (id !== "col-name") {
        const noneOpt = document.createElement("option");
        noneOpt.value = "-1";
        noneOpt.textContent = "— غير متوفر / تجاهل —";
        sel.appendChild(noneOpt);
      }
      headers.forEach((h, i) => {
        const opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = `${h} (عمود ${i + 1})`;
        sel.appendChild(opt);
      });
    });

    const used = [];
    // If separate اللقب (last name) and الاسم (first name) columns exist, map both automatically
    const lastIdx = matchColumnIndex(headers, [/اللقب|لقب|nom\b|last/i], used);
    const fullNameIdx = matchColumnIndex(headers, [/الاسم.*اللقب|اللقب.*الاسم|تلميذ|eleve|student|name/i], used);
    const nameIdx = fullNameIdx !== -1 ? fullNameIdx : lastIdx !== -1 ? lastIdx : matchColumnIndex(headers, [/الاسم|اسم|prenom/i], used);
    $("col-name").value = String(nameIdx !== -1 ? nameIdx : 0);
    used.push(Number($("col-name").value));

    if (fullNameIdx === -1) {
      const firstIdx = matchColumnIndex(headers, [/الاسم|اسم|prenom|first/i], used);
      if (firstIdx !== -1) {
        $("col-firstname").value = String(firstIdx);
        used.push(firstIdx);
      }
    }

    const contIdx = matchColumnIndex(headers, [/تقويم|مستمر|مراقب|نشاط|eval|continu|cc\b/i], used);
    if (contIdx !== -1) { $("col-continuous").value = String(contIdx); used.push(contIdx); }

    const dev1Idx = matchColumnIndex(headers, [/فرض\s*1|الفرض\s*الاول|فرض|فروض|devoir\s*1|devoir|dv1|dv/i], used);
    if (dev1Idx !== -1) { $("col-assignment").value = String(dev1Idx); used.push(dev1Idx); }

    const dev2Idx = matchColumnIndex(headers, [/فرض\s*2|الفرض\s*الثاني|devoir\s*2|dv2/i], used);
    if (dev2Idx !== -1) { $("col-assignment2").value = String(dev2Idx); used.push(dev2Idx); }

    const examIdx = matchColumnIndex(headers, [/اختبار|امتحان|composition|comp|exam/i], used);
    if (examIdx !== -1) { $("col-exam").value = String(examIdx); used.push(examIdx); }

    const avgIdx = matchColumnIndex(headers, [/معدل|moyenne|moy|average|avg/i], used);
    if (avgIdx !== -1) { $("col-average").value = String(avgIdx); used.push(avgIdx); }
  }

  function renderPreviewTable() {
    const table = $("preview-table");
    const thead = table.querySelector("thead");
    const tbody = table.querySelector("tbody");
    thead.innerHTML = "";
    tbody.innerHTML = "";

    const trHead = document.createElement("tr");
    state.headers.forEach((h) => {
      const th = document.createElement("th");
      th.textContent = h;
      trHead.appendChild(th);
    });
    thead.appendChild(trHead);

    const toggleBtn = $("btn-toggle-all-preview");
    if (toggleBtn) {
      toggleBtn.classList.toggle("hidden", state.dataRows.length <= 5);
      toggleBtn.textContent = state.showAllPreview
        ? "عرض أول 5 أسطر فقط"
        : `عرض جميع الأسطر (${state.dataRows.length})`;
    }

    const rowsToShow = state.showAllPreview ? state.dataRows : state.dataRows.slice(0, 5);
    rowsToShow.forEach((row, rIdx) => {
      const tr = document.createElement("tr");
      state.headers.forEach((_, cIdx) => {
        const td = document.createElement("td");
        td.contentEditable = "true";
        td.textContent = row[cIdx] !== undefined && row[cIdx] !== "" ? row[cIdx] : "";
        td.addEventListener("blur", () => {
          state.dataRows[rIdx][cIdx] = td.textContent.trim();
        });
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  // ---------------------- Statistical Engine & 3-Tier Classification ----------------------
  function getAppreciation(score, maxGrade) {
    if (score === null || score === undefined) return { label: "—", cls: "pill-info" };
    const ratio = (score / maxGrade) * 20;
    if (ratio >= 18) return { label: "ممتاز", cls: "pill-success" };
    if (ratio >= 16) return { label: "جيد جداً", cls: "pill-success" };
    if (ratio >= 14) return { label: "جيد", cls: "pill-success" };
    if (ratio >= 12) return { label: "قريب من الجيد", cls: "pill-info" };
    if (ratio >= 10) return { label: "متوسط", cls: "pill-warning" };
    if (ratio >= 8) return { label: "دون المتوسط", cls: "pill-danger" };
    return { label: "ضعيف", cls: "pill-danger" };
  }

  function classifyStudent(student, maxGrade) {
    const scale = maxGrade / 20;
    const passMark = maxGrade / 2;
    const avg = student.average;
    if (avg === null || avg === undefined) return { tier: "normal", label: "—", cls: "pill-info", reason: "" };

    if (avg < passMark) {
      return { tier: "struggling", label: "متعثر", cls: "pill-danger", reason: student.weakest || "دون المعدل" };
    }
    if (avg >= 14 * scale) {
      return { tier: "top", label: "متفوق", cls: "pill-success", reason: "نتائج متميزة" };
    }

    // At-risk detection: close to pass mark (10-11.99), OR failed the exam, OR sharp drop (>=3 pts) from continuous to exam
    const reasons = [];
    if (avg < 12 * scale) reasons.push("معدل قريب من العتبة");
    if (student.exam !== null && student.exam !== undefined && student.exam < passMark) reasons.push("تعثر في الاختبار");
    if (
      student.continuous !== null &&
      student.continuous !== undefined &&
      student.exam !== null &&
      student.exam !== undefined &&
      student.continuous - student.exam >= 3 * scale
    ) {
      reasons.push("تراجع ملحوظ في الاختبار");
    }

    if (reasons.length > 0) {
      return { tier: "atrisk", label: "معرض للتعثر", cls: "pill-warning", reason: reasons[0] };
    }
    return { tier: "normal", label: "مستقر", cls: "pill-info", reason: "أداء مستقر" };
  }

  function computeComponentStats(values, maxGrade) {
    const valid = values.filter((v) => v !== null && !Number.isNaN(v));
    if (valid.length === 0) {
      return { available: false, count: 0, avg: null, min: null, max: null, passCount: 0, passRate: null, stdDev: null };
    }
    const passMark = maxGrade / 2;
    const sum = valid.reduce((a, b) => a + b, 0);
    const avg = sum / valid.length;
    const min = Math.min(...valid);
    const max = Math.max(...valid);
    const passCount = valid.filter((v) => v >= passMark).length;
    const passRate = (passCount / valid.length) * 100;
    const variance = valid.reduce((acc, v) => acc + Math.pow(v - avg, 2), 0) / valid.length;
    const stdDev = Math.sqrt(variance);
    return { available: true, count: valid.length, avg, min, max, passCount, passRate, stdDev };
  }

  function computeDistribution(averages, maxGrade) {
    const scale = maxGrade / 20;
    const bands = [
      { key: "excellent", label: "ممتاز", min: 18 * scale, max: 20.01 * scale, rangeText: `${fmt(18 * scale, 0)} – ${fmt(20 * scale, 0)}`, color: "#15803d" },
      { key: "very_good", label: "جيد جداً", min: 16 * scale, max: 18 * scale, rangeText: `${fmt(16 * scale, 0)} – ${fmt(17.99 * scale, 2)}`, color: "#16a34a" },
      { key: "good", label: "جيد", min: 14 * scale, max: 16 * scale, rangeText: `${fmt(14 * scale, 0)} – ${fmt(15.99 * scale, 2)}`, color: "#0f766e" },
      { key: "fairly_good", label: "قريب من الجيد", min: 12 * scale, max: 14 * scale, rangeText: `${fmt(12 * scale, 0)} – ${fmt(13.99 * scale, 2)}`, color: "#1d4ed8" },
      { key: "average", label: "متوسط", min: 10 * scale, max: 12 * scale, rangeText: `${fmt(10 * scale, 0)} – ${fmt(11.99 * scale, 2)}`, color: "#d97706" },
      { key: "below_avg", label: "دون المتوسط", min: 8 * scale, max: 10 * scale, rangeText: `${fmt(8 * scale, 0)} – ${fmt(9.99 * scale, 2)}`, color: "#ea580c" },
      { key: "weak", label: "ضعيف", min: 0, max: 8 * scale, rangeText: `أقل من ${fmt(8 * scale, 0)}`, color: "#b91c1c" },
    ];
    const valid = averages.filter((v) => v !== null);
    const total = valid.length || 1;
    return bands.map((b) => {
      const count = valid.filter((v) => v >= b.min && v < b.max).length;
      return { ...b, count, percent: (count / total) * 100 };
    });
  }

  function runAnalysis() {
    if (!state.dataRows.length) {
      showToast("يرجى تحميل ملف إكسل أولاً.", "error");
      return;
    }

    const maxGrade = Number($("meta-max-grade").value) || 20;
    const passMark = maxGrade / 2;
    const formula = $("avg-formula").value;

    const idxName = Number($("col-name").value);
    const idxFirstName = $("col-firstname") ? Number($("col-firstname").value) : -1;
    const idxCont = Number($("col-continuous").value);
    const idxAss1 = Number($("col-assignment").value);
    const idxAss2 = Number($("col-assignment2").value);
    const idxExam = Number($("col-exam").value);
    const idxAvg = Number($("col-average").value);

    const students = [];

    state.dataRows.forEach((row) => {
      const part1 = String(row[idxName] || "").trim();
      const part2 = idxFirstName >= 0 && idxFirstName !== idxName ? String(row[idxFirstName] || "").trim() : "";
      const rawName = [part1, part2].filter(Boolean).join(" ").trim();
      if (!rawName || /^(المعدل|معدل القسم|المجموع|moyenne|total)/i.test(rawName)) return;

      const continuous = idxCont >= 0 ? parseGrade(row[idxCont], maxGrade) : null;
      const ass1 = idxAss1 >= 0 ? parseGrade(row[idxAss1], maxGrade) : null;
      const ass2 = idxAss2 >= 0 ? parseGrade(row[idxAss2], maxGrade) : null;
      const exam = idxExam >= 0 ? parseGrade(row[idxExam], maxGrade) : null;
      const providedAvg = idxAvg >= 0 ? parseGrade(row[idxAvg], maxGrade) : null;

      let assignment = null;
      if (ass1 !== null && ass2 !== null) assignment = Math.round(((ass1 + ass2) / 2) * 100) / 100;
      else if (ass1 !== null) assignment = ass1;
      else if (ass2 !== null) assignment = ass2;

      let finalAvg = null;
      if (formula === "auto" && providedAvg !== null) {
        finalAvg = providedAvg;
      } else if (formula === "algeria_standard" || formula === "auto" || formula === "algeria_3") {
        let weightedSum = 0;
        let weights = 0;
        if (continuous !== null) { weightedSum += continuous * 1; weights += 1; }
        if (assignment !== null) { weightedSum += assignment * 1; weights += 1; }
        if (exam !== null) { weightedSum += exam * 2; weights += 2; }
        if (weights > 0) finalAvg = weightedSum / weights;
        else if (providedAvg !== null) finalAvg = providedAvg;
      } else {
        const parts = [continuous, assignment, exam].filter((v) => v !== null);
        if (parts.length > 0) finalAvg = parts.reduce((a, b) => a + b, 0) / parts.length;
        else if (providedAvg !== null) finalAvg = providedAvg;
      }

      if (finalAvg === null && continuous === null && assignment === null && exam === null) return;
      if (finalAvg !== null) finalAvg = Math.round(finalAvg * 100) / 100;

      const compMap = [
        { label: "التقويم المستمر", val: continuous },
        { label: "الفروض", val: assignment },
        { label: "الاختبار", val: exam },
      ].filter((c) => c.val !== null);
      let weakest = "المعدل العام";
      if (compMap.length) {
        compMap.sort((a, b) => a.val - b.val);
        weakest = `${compMap[0].label} (${fmt(compMap[0].val)})`;
      }

      const studentObj = {
        name: rawName,
        continuous,
        ass1,
        ass2,
        assignment,
        exam,
        average: finalAvg,
        passed: finalAvg !== null ? finalAvg >= passMark : false,
        weakest,
      };
      studentObj.classification = classifyStudent(studentObj, maxGrade);
      students.push(studentObj);
    });

    if (students.length === 0) {
      showToast("لم يتم العثور على نقاط صالحة في الأعمدة المختارة.", "error");
      return;
    }

    const stats = {
      continuous: computeComponentStats(students.map((s) => s.continuous), maxGrade),
      assignment: computeComponentStats(students.map((s) => s.assignment), maxGrade),
      exam: computeComponentStats(students.map((s) => s.exam), maxGrade),
      overall: computeComponentStats(students.map((s) => s.average), maxGrade),
    };

    const distribution = computeDistribution(students.map((s) => s.average), maxGrade);

    const meta = {
      teacher: state.currentUser.name,
      school: state.currentUser.school || "—",
      year: state.currentUser.year || "2026 / 2027",
      subject: $("meta-subject").value.trim() || state.currentUser.subject || "—",
      className: $("meta-class").value.trim() || "قسم غير محدد",
      term: $("meta-term").value,
      maxGrade,
      passMark,
      date: new Date().toLocaleDateString("ar-DZ", { year: "numeric", month: "long", day: "numeric" }),
      fileName: state.fileName,
    };

    const readingObj = generatePedagogicalReading(meta, stats, distribution, students);

    state.currentReport = {
      id: "rep_" + Date.now(),
      meta,
      stats,
      distribution,
      students,
      highlights: readingObj.highlights,
      readingText: readingObj.text,
    };

    $("nav-results-btn").disabled = false;
    renderReport(state.currentReport);
    switchSection("results");
    showToast(`تم تحليل نتائج ${students.length} تلميذاً بنجاح!`, "success");
  }

  // ---------------------- Pedagogical Reading (Single Subject) ----------------------
  function generatePedagogicalReading(meta, stats, distribution, students) {
    const scale = meta.maxGrade / 20;
    const ov = stats.overall;
    const cont = stats.continuous;
    const ass = stats.assignment;
    const ex = stats.exam;

    const avg20 = ov.available ? (ov.avg / meta.maxGrade) * 20 : 0;
    const passRate = ov.available ? ov.passRate : 0;
    const topCount = students.filter((s) => s.classification.tier === "top").length;
    const atRiskCount = students.filter((s) => s.classification.tier === "atrisk").length;
    const strugglingCount = students.filter((s) => s.classification.tier === "struggling").length;

    let levelPhrase = "متوسط";
    let levelTone = "warn";
    if (avg20 >= 14 && passRate >= 75) {
      levelPhrase = "جيد إلى ممتاز ويعكس تحكماً واضحاً في الكفاءات المستهدفة";
      levelTone = "good";
    } else if (avg20 >= 11.5 && passRate >= 60) {
      levelPhrase = "مقبول إلى جيد مع قابلية كبيرة للارتقاء بمستوى الفئة المتوسطة";
      levelTone = "good";
    } else if (avg20 >= 10 && passRate >= 50) {
      levelPhrase = "متوسط نسبياً ويستدعي تعزيز الفهم لدى الفئة المعرضة للتعثر";
      levelTone = "warn";
    } else {
      levelPhrase = "دون المستوى المأمول ويستوجب تدخلاً بيداغوجياً وخطة معالجة مستعجلة";
      levelTone = "alert";
    }

    let homoPhrase = "";
    if (ov.available) {
      const normStd = ov.stdDev / scale;
      if (normStd < 2.2) homoPhrase = `كما يظهر القسم تجانساً عالياً (الانحراف المعياري ${fmt(ov.stdDev)}).`;
      else if (normStd <= 3.5) homoPhrase = `ويُسجل تباين معتدل بين المستويات (الانحراف المعياري ${fmt(ov.stdDev)}).`;
      else homoPhrase = `ويُلاحظ تباين واسع بين المتفوقين والمتعثرين (الانحراف المعياري ${fmt(ov.stdDev)}) يستدعي البيداغوجيا الفارقية.`;
    }

    const compLines = [];
    if (cont.available) compLines.push(`• التقويم المستمر: معدل القسم ${fmt(cont.avg)}/${meta.maxGrade} (نسبة النجاح ${fmt(cont.passRate, 1)}%).`);
    if (ass.available) compLines.push(`• الفروض المحروسة: معدل القسم ${fmt(ass.avg)}/${meta.maxGrade} (نسبة النجاح ${fmt(ass.passRate, 1)}%).`);
    if (ex.available) compLines.push(`• الاختبارات الفصلية: معدل القسم ${fmt(ex.avg)}/${meta.maxGrade} (نسبة النجاح ${fmt(ex.passRate, 1)}%).`);

    let gapAnalysis = "";
    let gapHighlight = { title: "توازن مكونات التقييم", desc: "النتائج متقاربة ومنسجمة بين التقويم والفروض والاختبارات.", tone: "good" };
    if (cont.available && ex.available) {
      const gap = (cont.avg - ex.avg) / scale;
      if (gap >= 2.5) {
        gapAnalysis = `تُسجل فجوة ملحوظة قدرها ${fmt(cont.avg - ex.avg)} نقطة بين التقويم المستمر (${fmt(cont.avg)}) والاختبار (${fmt(ex.avg)})، مما يؤشر على صعوبة توظيف المكتسبات في الوضعيات الكتابية الشاملة.`;
        gapHighlight = { title: "فجوة بين التقويم والاختبار", desc: `فارق ${fmt(cont.avg - ex.avg)} نقطة لصالح التقويم المستمر مقابل الاختبار.`, tone: "warn" };
      } else {
        gapAnalysis = `يظهر انسجام وموضوعية جيدة بين نقاط التقويم المستمر (${fmt(cont.avg)}) ونتائج الاختبارات (${fmt(ex.avg)}).`;
      }
    }

    const recs = [];
    if (strugglingCount > 0) recs.push(`برمجة حصص معالجة بيداغوجية موجهة لفئة المتعثرين (${strugglingCount} تلميذاً دون المعدل).`);
    if (atRiskCount > 0) recs.push(`مرافقة وتنبيه فئة التلاميذ المعرضين للتعثر (${atRiskCount} تلميذاً) لتفادي تراجعهم في الفصل القادم.`);
    if (topCount > 0) recs.push(`تثمين مجهودات التلاميذ المتفوقين (${topCount} تلميذاً) وإشراكهم في تمارين إثرائية.`);
    recs.push("استغلال بطاقات المتابعة الفردية لمتابعة تطور كل تلميذ والتواصل الدوري مع الأولياء.");

    const text = [
      `أولاً — المستوى العام للقسم (${meta.className} - ${meta.term}):`,
      `بلغ المعدل العام للقسم في مادة ${meta.subject} (${ov.count} تلميذاً) ${fmt(ov.avg)}/${meta.maxGrade} بنسبة نجاح ${fmt(passRate, 1)}%، وتراوحت المعدلات بين ${fmt(ov.min)} و ${fmt(ov.max)}. يُصنّف المستوى العام للقسم بأنه ${levelPhrase}. ${homoPhrase}`,
      "",
      "ثانياً — قراءة في مكونات التقييم (التقويم المستمر، الفروض، والاختبارات):",
      ...compLines,
      gapAnalysis,
      "",
      "ثالثاً — تصنيف التلاميذ (المتفوقون، المعرضون للتعثر، والمتعثرون):",
      `• المتفوقون (≥ ${fmt(14 * scale, 0)}): ${topCount} تلميذاً (${fmt((topCount / students.length) * 100, 1)}%).`,
      `• المعرضون للتعثر (مراقبة وقائية): ${atRiskCount} تلميذاً (${fmt((atRiskCount / students.length) * 100, 1)}%).`,
      `• المتعثرون (دون المعدل): ${strugglingCount} تلميذاً (${fmt((strugglingCount / students.length) * 100, 1)}%).`,
      "",
      "رابعاً — التوصيات البيداغوجية وخطة العمل:",
      ...recs.map((r, i) => `${i + 1}. ${r}`),
    ]
      .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
      .join("\n");

    const highlights = [
      { title: "المستوى العام للقسم", desc: `المعدل ${fmt(ov.avg)}/${meta.maxGrade} — نسبة النجاح ${fmt(passRate, 1)}%`, tone: levelTone },
      gapHighlight,
      {
        title: "توزيع الفئات الحساسة",
        desc: `${topCount} متفوق • ${atRiskCount} معرض للتعثر • ${strugglingCount} متعثر`,
        tone: strugglingCount === 0 ? "good" : strugglingCount > students.length * 0.3 ? "alert" : "warn",
      },
    ];

    return { text, highlights };
  }

  // ---------------------- Render Single-Subject Report ----------------------
  function renderReport(report) {
    // Ensure backwards compatibility if loading old history reports
    report.students.forEach((s) => {
      if (!s.classification) s.classification = classifyStudent(s, report.meta.maxGrade);
    });

    const { meta, stats, distribution, students, highlights, readingText } = report;

    $("report-toolbar-subtitle").textContent = `${meta.className} • ${meta.subject} • ${meta.term} (${meta.year})`;
    $("rep-school").textContent = meta.school;
    $("rep-teacher").textContent = meta.teacher;
    $("rep-subject").textContent = meta.subject;
    $("rep-term-year").textContent = `${meta.term} — السنة الدراسية ${meta.year}`;
    $("rep-class").textContent = meta.className;
    $("rep-count").textContent = `${students.length} تلميذ`;
    $("rep-date").textContent = meta.date;

    const kpiItems = [
      { label: "المعدل العام للقسم", value: stats.overall.available ? `${fmt(stats.overall.avg)} / ${meta.maxGrade}` : "—", sub: getAppreciation(stats.overall.avg, meta.maxGrade).label, cls: "kpi-indigo" },
      { label: "نسبة النجاح العامة", value: stats.overall.available ? `${fmt(stats.overall.passRate, 1)}%` : "—", sub: `${stats.overall.passCount} ناجح من ${stats.overall.count}`, cls: stats.overall.passRate >= 60 ? "kpi-green" : "kpi-red" },
      { label: "معدل التقويم المستمر", value: stats.continuous.available ? `${fmt(stats.continuous.avg)} / ${meta.maxGrade}` : "—", sub: stats.continuous.available ? `نجاح: ${fmt(stats.continuous.passRate, 1)}%` : "غير مدرج", cls: "kpi-teal" },
      { label: "معدل الفروض", value: stats.assignment.available ? `${fmt(stats.assignment.avg)} / ${meta.maxGrade}` : "—", sub: stats.assignment.available ? `نجاح: ${fmt(stats.assignment.passRate, 1)}%` : "غير مدرج", cls: "kpi-amber" },
      { label: "معدل الاختبارات", value: stats.exam.available ? `${fmt(stats.exam.avg)} / ${meta.maxGrade}` : "—", sub: stats.exam.available ? `نجاح: ${fmt(stats.exam.passRate, 1)}%` : "غير مدرج", cls: "kpi-primary" },
    ];
    $("kpi-grid").innerHTML = kpiItems
      .map((k) => `<div class="kpi-card ${k.cls}"><div class="kpi-label">${k.label}</div><div class="kpi-value">${k.value}</div><div class="kpi-sub">${k.sub}</div></div>`)
      .join("");

    // Components table
    const compRows = [
      { name: "التقويم المستمر", st: stats.continuous },
      { name: "الفروض المحروسة", st: stats.assignment },
      { name: "الاختبارات الفصلية", st: stats.exam },
      { name: "المعدل العام للقسم", st: stats.overall, bold: true },
    ];
    $("components-table").querySelector("tbody").innerHTML = compRows
      .map((row) => {
        const s = row.st;
        if (!s.available) return `<tr><td>${row.name}</td><td colspan="6" class="muted">غير متوفر</td></tr>`;
        const app = getAppreciation(s.avg, meta.maxGrade);
        const style = row.bold ? 'style="font-weight:700;background:#f8fafc;"' : "";
        return `<tr ${style}><td>${row.name}</td><td><strong>${fmt(s.avg)}</strong> / ${meta.maxGrade}</td><td>${fmt(s.max)}</td><td>${fmt(s.min)}</td><td>${fmt(s.passRate, 1)}% (${s.passCount}/${s.count})</td><td>${fmt(s.stdDev)}</td><td><span class="pill ${app.cls}">${app.label}</span></td></tr>`;
      })
      .join("");

    // Distribution table
    $("distribution-table").querySelector("tbody").innerHTML = distribution
      .map((d) => `<tr><td><strong>${d.label}</strong></td><td>${d.rangeText}</td><td>${d.count}</td><td>${fmt(d.percent, 1)}%</td><td><div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, d.percent)}%;background:${d.color};"></div></div></td></tr>`)
      .join("");

    // Pedagogical Reading
    $("pedagogical-highlights").innerHTML = highlights
      .map((h) => `<div class="highlight-box ${h.tone}"><strong>${h.title}</strong><span>${h.desc}</span></div>`)
      .join("");
    $("pedagogical-text").value = readingText;
    $("pedagogical-print-text").textContent = readingText;

    // 3 Lists: Top / At-Risk / Struggling
    const topList = students.filter((s) => s.classification.tier === "top").sort((a, b) => b.average - a.average);
    const atRiskList = students.filter((s) => s.classification.tier === "atrisk").sort((a, b) => a.average - b.average);
    const strugglingList = students.filter((s) => s.classification.tier === "struggling").sort((a, b) => a.average - b.average);

    $("count-top-pill").textContent = String(topList.length);
    $("count-atrisk-pill").textContent = String(atRiskList.length);
    $("count-struggling-pill").textContent = String(strugglingList.length);

    $("top-students-table").querySelector("tbody").innerHTML = topList.length
      ? topList
          .map((s, i) => {
            const app = getAppreciation(s.average, meta.maxGrade);
            return `<tr><td>${i + 1}</td><td><a href="#" class="student-link" data-track-single="${escapeHtml(s.name)}"><strong>${escapeHtml(s.name)}</strong></a></td><td><strong>${fmt(s.average)}</strong></td><td><span class="pill ${app.cls}">${app.label}</span></td></tr>`;
          })
          .join("")
      : `<tr><td colspan="4" class="muted">لا يوجد تلاميذ في هذه الفئة</td></tr>`;

    $("atrisk-students-table").querySelector("tbody").innerHTML = atRiskList.length
      ? atRiskList
          .map((s, i) => `<tr><td>${i + 1}</td><td><a href="#" class="student-link" data-track-single="${escapeHtml(s.name)}"><strong>${escapeHtml(s.name)}</strong></a></td><td class="text-warning"><strong>${fmt(s.average)}</strong></td><td>${escapeHtml(s.classification.reason)}</td></tr>`)
          .join("")
      : `<tr><td colspan="4" class="muted">لا يوجد تلاميذ معرضون للتعثر</td></tr>`;

    $("support-students-table").querySelector("tbody").innerHTML = strugglingList.length
      ? strugglingList
          .map((s, i) => `<tr><td>${i + 1}</td><td><a href="#" class="student-link" data-track-single="${escapeHtml(s.name)}"><strong>${escapeHtml(s.name)}</strong></a></td><td class="text-danger"><strong>${fmt(s.average)}</strong></td><td>${escapeHtml(s.weakest)}</td></tr>`)
          .join("")
      : `<tr><td colspan="4" class="muted">ممتاز! لا يوجد تلاميذ دون المعدل</td></tr>`;

    // Bind clickable student links in the 3 cards
    document.querySelectorAll("[data-track-single]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        const st = report.students.find((x) => x.name === el.dataset.trackSingle);
        if (st) openStudentTrackingCardSingle(st, report);
      });
    });

    $("student-search").value = "";
    $("student-filter").value = "all";
    renderAllStudentsTable();
    renderCharts(report);
  }

  function renderAllStudentsTable() {
    if (!state.currentReport) return;
    const { students } = state.currentReport;
    const q = $("student-search").value.trim().toLowerCase();
    const filter = $("student-filter").value;

    const filtered = students.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q)) return false;
      if (filter === "top" && s.classification.tier !== "top") return false;
      if (filter === "atrisk" && s.classification.tier !== "atrisk") return false;
      if (filter === "struggling" && s.classification.tier !== "struggling") return false;
      if (filter === "pass" && !s.passed) return false;
      return true;
    });

    const tbody = $("all-students-table").querySelector("tbody");
    tbody.innerHTML = filtered
      .map((s, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td>${fmt(s.continuous)}</td>
          <td>${fmt(s.assignment)}</td>
          <td>${fmt(s.exam)}</td>
          <td><strong>${fmt(s.average)}</strong></td>
          <td><span class="pill ${s.classification.cls}">${s.classification.label}</span></td>
          <td class="no-print">
            <button type="button" class="btn btn-outline btn-sm" data-open-card="${escapeHtml(s.name)}">
              بطاقة المتابعة
            </button>
          </td>
        </tr>`)
      .join("");

    tbody.querySelectorAll("[data-open-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const st = state.currentReport.students.find((x) => x.name === btn.dataset.openCard);
        if (st) openStudentTrackingCardSingle(st, state.currentReport);
      });
    });
  }

  function renderCharts(report) {
    if (typeof Chart === "undefined") return;
    Chart.defaults.font.family = "'Cairo', sans-serif";
    if (state.charts.components) state.charts.components.destroy();
    if (state.charts.distribution) state.charts.distribution.destroy();

    const { stats, distribution, meta } = report;
    const compLabels = [];
    const compValues = [];
    const compColors = [];
    if (stats.continuous.available) { compLabels.push("التقويم المستمر"); compValues.push(Number(stats.continuous.avg.toFixed(2))); compColors.push("#0f766e"); }
    if (stats.assignment.available) { compLabels.push("الفروض"); compValues.push(Number(stats.assignment.avg.toFixed(2))); compColors.push("#d97706"); }
    if (stats.exam.available) { compLabels.push("الاختبارات"); compValues.push(Number(stats.exam.avg.toFixed(2))); compColors.push("#1d4ed8"); }
    if (stats.overall.available) { compLabels.push("المعدل العام"); compValues.push(Number(stats.overall.avg.toFixed(2))); compColors.push("#4f46e5"); }

    state.charts.components = new Chart($("chart-components"), {
      type: "bar",
      data: {
        labels: compLabels,
        datasets: [{ label: `معدل القسم (من ${meta.maxGrade})`, data: compValues, backgroundColor: compColors, borderRadius: 8, maxBarThickness: 54 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, max: meta.maxGrade, grid: { color: "#e2e8f0" } }, x: { grid: { display: false } } },
      },
    });

    state.charts.distribution = new Chart($("chart-distribution"), {
      type: "bar",
      data: {
        labels: distribution.map((d) => d.label),
        datasets: [{ label: "عدد التلاميذ", data: distribution.map((d) => d.count), backgroundColor: distribution.map((d) => d.color), borderRadius: 7, maxBarThickness: 44 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 }, grid: { color: "#e2e8f0" } }, x: { grid: { display: false } } },
      },
    });
  }

  // ---------------------- STUDENT TRACKING CARD (بطاقة متابعة التلميذ) ----------------------
  function openStudentTrackingCardSingle(student, report) {
    const { meta, stats } = report;
    const rank = [...report.students].sort((a, b) => (b.average || 0) - (a.average || 0)).findIndex((s) => s.name === student.name) + 1;

    $("sc-modal-title").textContent = "بطاقة متابعة التلميذ الفردية";
    $("sc-modal-sub").textContent = `${meta.className} • ${meta.subject} • ${meta.term}`;
    $("sc-name").textContent = student.name;
    $("sc-meta-line").textContent = `القسم: ${meta.className} | المادة: ${meta.subject} | ${meta.term} (${meta.year}) | الترتيب: ${rank} من ${report.students.length}`;
    $("sc-status-badge").innerHTML = `<span class="pill ${student.classification.cls}" style="font-size:0.9rem;padding:6px 14px;">${student.classification.label}</span>`;

    const diffFromClass = student.average !== null && stats.overall.available ? student.average - stats.overall.avg : null;
    $("sc-kpi-grid").innerHTML = [
      { label: "معدل التلميذ", value: `${fmt(student.average)} / ${meta.maxGrade}`, sub: getAppreciation(student.average, meta.maxGrade).label, cls: "kpi-indigo" },
      { label: "مقارنة بمعدل القسم", value: diffFromClass !== null ? `${diffFromClass >= 0 ? "+" : ""}${fmt(diffFromClass)}` : "—", sub: `معدل القسم: ${fmt(stats.overall.avg)}`, cls: diffFromClass >= 0 ? "kpi-green" : "kpi-red" },
      { label: "الترتيب في القسم", value: `${rank} / ${report.students.length}`, sub: student.passed ? "ناجح" : "دون المعدل", cls: "kpi-teal" },
      { label: "نقطة الاختبار", value: `${fmt(student.exam)} / ${meta.maxGrade}`, sub: `الفروض: ${fmt(student.assignment)}`, cls: "kpi-amber" },
    ]
      .map((k) => `<div class="kpi-card ${k.cls}"><div class="kpi-label">${k.label}</div><div class="kpi-value">${k.value}</div><div class="kpi-sub">${k.sub}</div></div>`)
      .join("");

    // Progression points within the term
    const labels = [];
    const studentSeries = [];
    const classSeries = [];
    if (student.continuous !== null) { labels.push("التقويم المستمر"); studentSeries.push(student.continuous); classSeries.push(stats.continuous.available ? Number(stats.continuous.avg.toFixed(2)) : null); }
    if (student.ass1 !== null && student.ass1 !== undefined) { labels.push("الفرض 1"); studentSeries.push(student.ass1); classSeries.push(stats.assignment.available ? Number(stats.assignment.avg.toFixed(2)) : null); }
    if (student.ass2 !== null && student.ass2 !== undefined) { labels.push("الفرض 2"); studentSeries.push(student.ass2); classSeries.push(stats.assignment.available ? Number(stats.assignment.avg.toFixed(2)) : null); }
    else if (student.ass1 === undefined && student.assignment !== null) { labels.push("الفروض"); studentSeries.push(student.assignment); classSeries.push(stats.assignment.available ? Number(stats.assignment.avg.toFixed(2)) : null); }
    if (student.exam !== null) { labels.push("الاختبار"); studentSeries.push(student.exam); classSeries.push(stats.exam.available ? Number(stats.exam.avg.toFixed(2)) : null); }
    if (student.average !== null) { labels.push("المعدل العام"); studentSeries.push(student.average); classSeries.push(stats.overall.available ? Number(stats.overall.avg.toFixed(2)) : null); }

    $("sc-chart-title").textContent = `منحنى تطور نقاط ${student.name} خلال ${meta.term} مقارنة بمعدل القسم`;
    renderStudentProgressChart(labels, studentSeries, classSeries, meta.maxGrade);

    // Cross-term / saved history table for this student
    const allSaved = isAdmin(state.currentUser) ? getAllSystemReports() : getTeacherHistory();
    const matches = [];
    allSaved.forEach((rep) => {
      const found = rep.students.find((x) => x.name.trim() === student.name.trim());
      if (found) {
        matches.push({
          term: rep.meta.term,
          subject: rep.meta.subject,
          continuous: found.continuous,
          assignment: found.assignment,
          exam: found.exam,
          average: found.average,
          classAvg: rep.stats.overall.avg,
        });
      }
    });
    if (!matches.length) {
      matches.push({
        term: meta.term,
        subject: meta.subject,
        continuous: student.continuous,
        assignment: student.assignment,
        exam: student.exam,
        average: student.average,
        classAvg: stats.overall.avg,
      });
    }

    $("sc-history-table").querySelector("thead").innerHTML =
      "<tr><th>الفصل</th><th>المادة</th><th>التقويم المستمر</th><th>الفروض</th><th>الاختبار</th><th>معدل التلميذ</th><th>معدل القسم</th></tr>";
    $("sc-history-table").querySelector("tbody").innerHTML = matches
      .map((m) => `<tr><td>${escapeHtml(m.term)}</td><td>${escapeHtml(m.subject)}</td><td>${fmt(m.continuous)}</td><td>${fmt(m.assignment)}</td><td>${fmt(m.exam)}</td><td><strong>${fmt(m.average)}</strong></td><td>${fmt(m.classAvg)}</td></tr>`)
      .join("");

    // Personalized pedagogical note
    let note = "";
    if (student.classification.tier === "top") {
      note = `يُظهر التلميذ(ة) ${student.name} تفوقاً ملحوظاً بمعدل ${fmt(student.average)}/${meta.maxGrade} (الترتيب ${rank} في القسم)، وهو يتجاوز معدل القسم بفارق +${fmt(diffFromClass)} نقطة. يُنصح بتشجيعه وتكليفه بأنشطة إثرائية للحفاظ على هذا التميز.`;
    } else if (student.classification.tier === "atrisk") {
      note = `التلميذ(ة) ${student.name} مُصنّف ضمن فئة «المعرضين للتعثر» بمعدل ${fmt(student.average)}/${meta.maxGrade} (${student.classification.reason}). رغم تحصله على المعدل، إلا أن استقراره الدراسي يتطلب متابعة وقائية ومراجعة دورية لتفادي هبوط مستواه في الاختبارات القادمة.`;
    } else if (student.classification.tier === "struggling") {
      note = `التلميذ(ة) ${student.name} يواجه صعوبات تحصيلية بمعدل ${fmt(student.average)}/${meta.maxGrade}، وتتمثل أبرز نقطة ضعف لديه في: ${student.weakest}. يُوصى بإدراجه فوراً في حصص الدعم والمعالجة البيداغوجية مع إشعار ولي أمره لمتابعة المراجعة المنزلية.`;
    } else {
      note = `يُقدم التلميذ(ة) ${student.name} أداءً مستقراً بمعدل ${fmt(student.average)}/${meta.maxGrade}. لديه مؤهلات جيدة للارتقاء إلى فئة المتفوقين بمزيد من التركيز في التحضير للاختبارات.`;
    }
    $("sc-pedagogical-note").textContent = note;

    initStudentRubricSection({
      name: student.name,
      className: meta.className,
      term: meta.term,
      subject: meta.subject,
      maxGrade: meta.maxGrade,
      average: student.average,
      baseNote: note,
    });

    $("student-card-modal").classList.remove("hidden");
  }

  function openStudentTrackingCardMulti(student, msReport) {
    const { meta, subjects } = msReport;
    const rank = [...msReport.students].sort((a, b) => b.average - a.average).findIndex((s) => s.name === student.name) + 1;

    $("sc-modal-title").textContent = "بطاقة متابعة التلميذ الشاملة (كل المواد)";
    $("sc-modal-sub").textContent = `${meta.className} • ${meta.term} (${subjects.length} مواد)`;
    $("sc-name").textContent = student.name;
    $("sc-meta-line").textContent = `القسم: ${meta.className} | ${meta.term} | الترتيب العام: ${rank} من ${msReport.students.length}`;
    $("sc-status-badge").innerHTML = `<span class="pill ${student.classification.cls}" style="font-size:0.9rem;padding:6px 14px;">${student.classification.label}</span>`;

    const subjEntries = subjects
      .map((sub) => ({ name: sub.name, score: student.grades[sub.name], classAvg: sub.stats.avg }))
      .filter((x) => x.score !== null);
    const bestSub = [...subjEntries].sort((a, b) => b.score - a.score)[0];
    const worstSub = [...subjEntries].sort((a, b) => a.score - b.score)[0];

    $("sc-kpi-grid").innerHTML = [
      { label: "المعدل العام (كل المواد)", value: `${fmt(student.average)} / ${meta.maxGrade}`, sub: getAppreciation(student.average, meta.maxGrade).label, cls: "kpi-indigo" },
      { label: "الترتيب العام", value: `${rank} / ${msReport.students.length}`, sub: `معدل القسم: ${fmt(msReport.overallStats.avg)}`, cls: "kpi-teal" },
      { label: "أقوى مادة", value: bestSub ? fmt(bestSub.score) : "—", sub: bestSub ? bestSub.name : "—", cls: "kpi-green" },
      { label: "أضعف مادة", value: worstSub ? fmt(worstSub.score) : "—", sub: worstSub ? worstSub.name : "—", cls: "kpi-red" },
    ]
      .map((k) => `<div class="kpi-card ${k.cls}"><div class="kpi-label">${k.label}</div><div class="kpi-value">${k.value}</div><div class="kpi-sub">${k.sub}</div></div>`)
      .join("");

    $("sc-chart-title").textContent = `مقارنة نتائج ${student.name} في جميع المواد مع معدل القسم`;
    renderStudentProgressChart(
      subjEntries.map((x) => x.name),
      subjEntries.map((x) => x.score),
      subjEntries.map((x) => Number(x.classAvg.toFixed(2))),
      meta.maxGrade
    );

    $("sc-history-table").querySelector("thead").innerHTML =
      "<tr><th>المادة الدراسية</th><th>نقطة التلميذ</th><th>معدل القسم</th><th>الفارق</th><th>التقدير</th></tr>";
    $("sc-history-table").querySelector("tbody").innerHTML = subjEntries
      .map((x) => {
        const diff = x.score - x.classAvg;
        const app = getAppreciation(x.score, meta.maxGrade);
        return `<tr><td><strong>${escapeHtml(x.name)}</strong></td><td><strong>${fmt(x.score)}</strong></td><td>${fmt(x.classAvg)}</td><td class="${diff >= 0 ? "text-success" : "text-danger"}">${diff >= 0 ? "+" : ""}${fmt(diff)}</td><td><span class="pill ${app.cls}">${app.label}</span></td></tr>`;
      })
      .join("");

    const weakList = subjEntries.filter((x) => x.score < meta.passMark).map((x) => x.name);
    const multiNote =
      `تحصل التلميذ(ة) ${student.name} على معدل عام ${fmt(student.average)}/${meta.maxGrade} عبر ${subjEntries.length} مواد (${student.classification.label}). ` +
      (bestSub ? `أظهر تميزاً خاصاً في مادة ${bestSub.name} (${fmt(bestSub.score)}). ` : "") +
      (weakList.length
        ? `يحتاج إلى دعم ومراجعة مركزة في المواد التالية التي جاءت دون المعدل: ${weakList.join("، ")}.`
        : "نجح التلميذ في جميع المواد الدراسية، وهو مؤشر إيجابي على توازن تحصيله الدراسي.");
    $("sc-pedagogical-note").textContent = multiNote;

    initStudentRubricSection({
      name: student.name,
      className: meta.className,
      term: meta.term,
      subject: "كل المواد",
      maxGrade: meta.maxGrade,
      average: student.average,
      baseNote: multiNote,
    });

    $("student-card-modal").classList.remove("hidden");
  }

  function renderStudentProgressChart(labels, studentData, classData, maxGrade) {
    if (typeof Chart === "undefined") return;
    if (state.charts.studentProgress) state.charts.studentProgress.destroy();

    state.charts.studentProgress = new Chart($("chart-student-progress"), {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "نقاط التلميذ",
            data: studentData,
            borderColor: "#1d4ed8",
            backgroundColor: "rgba(29, 78, 216, 0.14)",
            borderWidth: 3,
            pointRadius: 5,
            pointBackgroundColor: "#1d4ed8",
            fill: true,
            tension: 0.25,
          },
          {
            label: "معدل القسم",
            data: classData,
            borderColor: "#0f766e",
            borderDash: [6, 5],
            borderWidth: 2,
            pointRadius: 4,
            pointBackgroundColor: "#0f766e",
            fill: false,
            tension: 0.25,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, max: maxGrade, grid: { color: "#e2e8f0" } },
          x: { grid: { display: false } },
        },
      },
    });
  }

  // ---------------------- 5-DOMAIN STUDENT PERFORMANCE RUBRIC ----------------------
  function getRubricStorageKey(ctx) {
    const owner = state.currentUser ? state.currentUser.id : "guest";
    return `${STORAGE_RUBRICS_PREFIX}${owner}::${ctx.className}::${ctx.name}`;
  }

  function loadStudentRubric(ctx) {
    try {
      return JSON.parse(localStorage.getItem(getRubricStorageKey(ctx)) || "{}");
    } catch {
      return {};
    }
  }

  function saveStudentRubric(ctx, scores) {
    localStorage.setItem(getRubricStorageKey(ctx), JSON.stringify(scores));
  }

  function getRatingMeta(val) {
    return RATING_LEVELS.find((r) => r.val === Number(val)) || null;
  }

  function computeRubricStats(scores) {
    const domainStats = PERFORMANCE_CRITERIA.map((dom) => {
      const rated = dom.subs.map((s) => Number(scores[s.id] || 0)).filter((v) => v > 0);
      const pct = rated.length ? (rated.reduce((a, b) => a + b, 0) / (rated.length * 4)) * 100 : 0;
      return {
        id: dom.id,
        shortTitle: dom.shortTitle,
        title: dom.title,
        color: dom.color,
        ratedCount: rated.length,
        totalCount: dom.subs.length,
        pct,
      };
    });

    const allRated = domainStats.reduce((a, d) => a + d.ratedCount, 0);
    const allTotal = domainStats.reduce((a, d) => a + d.totalCount, 0);
    const ratedDomains = domainStats.filter((d) => d.ratedCount > 0);
    const overallPct = ratedDomains.length
      ? ratedDomains.reduce((a, d) => a + d.pct, 0) / ratedDomains.length
      : 0;

    return { domainStats, allRated, allTotal, overallPct };
  }

  function initStudentRubricSection(ctx) {
    const scores = loadStudentRubric(ctx);
    state.activeStudentCard = { ...ctx, scores };

    const container = $("sc-rubric-domains");
    container.innerHTML = PERFORMANCE_CRITERIA.map((dom, domIdx) => {
      const collapsedCls = domIdx === 0 ? "" : "collapsed";
      const subRows = dom.subs
        .map((sub) => {
          const curVal = Number(scores[sub.id] || 0);
          const meta = getRatingMeta(curVal);
          const btns = RATING_LEVELS.map(
            (r) =>
              `<button type="button" class="rate-btn ${curVal === r.val ? "active" : ""}" data-sub-id="${sub.id}" data-val="${r.val}">${r.label}</button>`
          ).join("");
          return `
            <div class="rubric-sub-row">
              <span class="rubric-sub-label">${escapeHtml(sub.label)}</span>
              <div class="rubric-rating-group">${btns}</div>
              <span class="pill ${meta ? meta.cls : "pill-info"} rubric-print-badge" id="rbadge-${sub.id}">
                ${meta ? meta.label : "غير مقيّم"}
              </span>
            </div>`;
        })
        .join("");

      return `
        <div class="rubric-domain-card ${collapsedCls}" data-domain-card="${dom.id}">
          <div class="rubric-domain-header" data-toggle-domain="${dom.id}">
            <span class="rubric-domain-title">${escapeHtml(dom.title)}</span>
            <span class="pill pill-info" id="dom-pill-${dom.id}">0 / ${dom.subs.length}</span>
          </div>
          <div class="rubric-domain-body">${subRows}</div>
        </div>`;
    }).join("");

    // Bind accordion toggles
    container.querySelectorAll("[data-toggle-domain]").forEach((hdr) => {
      hdr.addEventListener("click", () => {
        const card = container.querySelector(`[data-domain-card="${hdr.dataset.toggleDomain}"]`);
        if (card) card.classList.toggle("collapsed");
      });
    });

    // Bind rating buttons
    container.querySelectorAll(".rate-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const subId = btn.dataset.subId;
        const val = Number(btn.dataset.val);
        state.activeStudentCard.scores[subId] = val;

        // Toggle active class in sibling buttons
        btn.parentElement.querySelectorAll(".rate-btn").forEach((b) => {
          b.classList.toggle("active", Number(b.dataset.val) === val);
        });

        // Update print badge
        const rMeta = getRatingMeta(val);
        const badge = $(`rbadge-${subId}`);
        if (badge && rMeta) {
          badge.className = `pill ${rMeta.cls} rubric-print-badge`;
          badge.textContent = rMeta.label;
        }

        // Auto-save & refresh analytics
        saveStudentRubric(state.activeStudentCard, state.activeStudentCard.scores);
        updateRubricAnalyticsAndChart(true);
      });
    });

    updateRubricAnalyticsAndChart(false);
  }

  function updateRubricAnalyticsAndChart(forceRegenerate = false) {
    const ctx = state.activeStudentCard;
    if (!ctx) return;
    const { domainStats, allRated, allTotal, overallPct } = computeRubricStats(ctx.scores);

    // Update each domain header badge
    domainStats.forEach((d) => {
      const pill = $(`dom-pill-${d.id}`);
      if (!pill) return;
      if (d.ratedCount === 0) {
        pill.className = "pill pill-info";
        pill.textContent = `غير مقيّم (0/${d.totalCount})`;
      } else {
        const cls = d.pct >= 80 ? "pill-success" : d.pct >= 60 ? "pill-info" : d.pct >= 45 ? "pill-warning" : "pill-danger";
        pill.className = `pill ${cls}`;
        pill.textContent = `${Math.round(d.pct)}% (${d.ratedCount}/${d.totalCount})`;
      }
    });

    // Render summary panel
    const overallLabel =
      allRated === 0
        ? "لم يُقيّم بعد"
        : overallPct >= 85
        ? "أداء متميز جداً"
        : overallPct >= 70
        ? "أداء جيد"
        : overallPct >= 50
        ? "أداء متوسط"
        : "يحتاج مرافقة ودعماً";
    const overallCls =
      allRated === 0 ? "pill-info" : overallPct >= 70 ? "pill-success" : overallPct >= 50 ? "pill-warning" : "pill-danger";

    $("sc-rubric-summary").innerHTML = `
      <div class="rubric-overall-box">
        <div>
          <div class="muted">المؤشر العام للمعايير الخمسة (${allRated}/${allTotal} معيار فرعي)</div>
          <strong style="font-size:1.35rem;">${allRated ? Math.round(overallPct) + "%" : "—"}</strong>
        </div>
        <span class="pill ${overallCls}">${overallLabel}</span>
      </div>
      ${domainStats
        .map(
          (d) => `
        <div class="rubric-domain-bar-item">
          <div class="rubric-domain-bar-head">
            <span>${escapeHtml(d.shortTitle)}</span>
            <span>${d.ratedCount ? Math.round(d.pct) + "%" : "—"}</span>
          </div>
          <div class="progress-track" style="height:8px;">
            <div class="progress-fill" style="width:${d.pct}%;background:${d.color};"></div>
          </div>
        </div>`
        )
        .join("")}`;

    // Render 5-Axis Radar Chart
    if (typeof Chart !== "undefined") {
      if (state.charts.studentRadar) state.charts.studentRadar.destroy();
      state.charts.studentRadar = new Chart($("chart-student-radar"), {
        type: "radar",
        data: {
          labels: domainStats.map((d) => d.shortTitle),
          datasets: [
            {
              label: "نسبة التحكم (%)",
              data: domainStats.map((d) => Math.round(d.pct)),
              backgroundColor: "rgba(29, 78, 216, 0.18)",
              borderColor: "#1d4ed8",
              borderWidth: 2.5,
              pointBackgroundColor: "#0f766e",
              pointRadius: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            r: {
              min: 0,
              max: 100,
              ticks: { stepSize: 25, backdropColor: "transparent" },
              pointLabels: { font: { family: "'Cairo', sans-serif", size: 11, weight: "700" } },
            },
          },
        },
      });
    }

    // Generate precision automatic description & tailored solutions
    renderPrecisionStudentDescription(ctx, domainStats, allRated, overallPct, forceRegenerate);
  }

  function generatePrecisionStudentProfile(ctx, domainStats, allRated, overallPct) {
    const scores = ctx.scores || {};
    const domById = {};
    domainStats.forEach((d) => { domById[d.id] = d; });

    // Collect rated sub-criteria grouped by level
    const strengths = [];
    const developing = [];
    const urgent = [];

    PERFORMANCE_CRITERIA.forEach((dom) => {
      dom.subs.forEach((sub) => {
        const v = Number(scores[sub.id] || 0);
        if (v === 4) strengths.push({ dom: dom.shortTitle, ...sub });
        else if (v === 2) developing.push({ dom: dom.shortTitle, ...sub });
        else if (v === 1) urgent.push({ dom: dom.shortTitle, ...sub });
      });
    });

    // Determine holistic student profile pattern
    let patternLabel = "قيد التقييم الشامل";
    let patternTone = "info";
    if (allRated > 0) {
      const cog = domById.cognitive?.pct || 0;
      const meth = domById.methodological?.pct || 0;
      const beh = domById.behavioral?.pct || 0;
      const per = domById.personal?.pct || 0;

      if (overallPct >= 82 && cog >= 75) {
        patternLabel = "تلميذ متفوق ومتوازن";
        patternTone = "good";
      } else if (cog >= 70 && (beh < 60 || meth < 60)) {
        patternLabel = "قدرات معرفية جيدة بحاجة لتنظيم وانضباط";
        patternTone = "warn";
      } else if (cog < 60 && beh >= 70) {
        patternLabel = "منضبط سلوكياً ويحتاج دعماً معرفياً";
        patternTone = "warn";
      } else if (per < 60 && (Number(scores.per_5 || 0) <= 2 || Number(scores.per_1 || 0) <= 2)) {
        patternLabel = "يتأثر بالضغط ويحتاج تعزيز الثقة";
        patternTone = "warn";
      } else if (overallPct < 55) {
        patternLabel = "يحتاج خطة مرافقة ومعالجة شاملة";
        patternTone = "alert";
      } else {
        patternLabel = "أداء مستقر وقابل للتطوير";
        patternTone = "good";
      }
    }

    // Build accurate multi-part Arabic description
    const paragraphs = [];
    paragraphs.push(`أولاً — التوصيف العام للتلميذ(ة) ${ctx.name}:`);
    paragraphs.push(ctx.baseNote);

    if (allRated > 0) {
      const ratedDoms = domainStats.filter((d) => d.ratedCount > 0);
      const sortedDoms = [...ratedDoms].sort((a, b) => b.pct - a.pct);
      const domSummary = ratedDoms.map((d) => `${d.shortTitle} (${Math.round(d.pct)}%)`).join("، ");
      paragraphs.push(
        `\nثانياً — القراءة التشخيصية للمعايير الخمسة (المؤشر العام: ${Math.round(overallPct)}% — النمط: ${patternLabel}):\n` +
        `بناءً على تقييم ${allRated} معياراً فرعياً، توزّع أداء التلميذ كالتالي: ${domSummary}. ` +
        `وتبرز أقوى مؤهلات التلميذ في مجال «${sortedDoms[0].shortTitle}» بنسبة ${Math.round(sortedDoms[0].pct)}%` +
        (sortedDoms.length > 1
          ? `، بينما يُسجل أدنى مؤشر في مجال «${sortedDoms[sortedDoms.length - 1].shortTitle}» بنسبة ${Math.round(sortedDoms[sortedDoms.length - 1].pct)}%.`
          : ".")
      );

      if (strengths.length > 0) {
        const topNames = strengths.slice(0, 5).map((s) => s.label).join("؛ ");
        paragraphs.push(
          `\nثالثاً — نقاط القوة والتميز المسجلة (${strengths.length} معياراً بدرجة ممتاز):\n` +
          `يتميز التلميذ بشكل واضح في: ${topNames}${strengths.length > 5 ? " وغيرها من المؤشرات الإيجابية." : "."}`
        );
      }

      if (urgent.length > 0 || developing.length > 0) {
        const parts = [];
        if (urgent.length > 0) {
          parts.push(`جوانب ذات أولوية عاجلة للدعم (${urgent.length}): ${urgent.map((u) => u.label).join("؛ ")}.`);
        }
        if (developing.length > 0) {
          parts.push(`جوانب في طور التطور وتحتاج متابعة (${developing.length}): ${developing.slice(0, 5).map((d) => d.label).join("؛ ")}${developing.length > 5 ? "..." : "."}`);
        }
        paragraphs.push(`\nرابعاً — الجوانب التي تحتاج إلى تطوير ومعالجة:\n${parts.join("\n")}`);
      }
    } else {
      paragraphs.push(
        "\nملاحظة: قم بتقييم التلميذ في المعايير الخمسة أعلاه (أو انقر «تعبئة أولية حسب المعدل») لتوليد الوصف التشخيصي الدقيق ومقترحات الحلول العملية تلقائياً."
      );
    }

    // Build concrete, prioritized solutions list
    const solutions = [];

    // 1. Urgent solutions (rated 1)
    urgent.forEach((item) => {
      const sol = SUB_CRITERION_SOLUTIONS[item.id];
      if (sol) {
        solutions.push({
          priority: "urgent",
          badge: "أولوية عاجلة",
          title: `${sol.title} (${item.dom})`,
          text: sol.text,
        });
      }
    });

    // 2. Developing solutions (rated 2) — up to 6 items to keep plan focused & actionable
    developing.slice(0, 6).forEach((item) => {
      const sol = SUB_CRITERION_SOLUTIONS[item.id];
      if (sol) {
        solutions.push({
          priority: "warn",
          badge: "تحسين ومرافقة",
          title: `${sol.title} (${item.dom})`,
          text: sol.text,
        });
      }
    });

    // 3. If no weak/developing items (excelling student!), provide enrichment & leadership plan
    if (allRated > 0 && urgent.length === 0 && developing.length === 0) {
      solutions.push({
        priority: "enrich",
        badge: "خطة إثراء وتميز",
        title: "أنشطة إثرائية وتحديات معرفية متقدمة",
        text: "توجيه التلميذ نحو تمارين التحدي والمسائل المفتوحة والمشاريع البحثية لتنمية مهارات التفكير العليا والحفاظ على شغفه بالتعلم.",
      });
      solutions.push({
        priority: "enrich",
        badge: "دور قيادي",
        title: "تثمين التميز وإشراكه في التعلم بالقرين",
        text: "إسناد دور منسّق فوج أو مساعد أقران له لتعزيز مهاراته القيادية والتواصلية مع تقديم شهادة تشجيعية وتنويه لولي أمره.",
      });
    } else if (allRated === 0) {
      solutions.push({
        priority: "warn",
        badge: "بانتظار التقييم",
        title: "تقييم المعايير الخمسة لتوليد الحلول المخصصة",
        text: "بمجرد تقييم المعايير الفرعية أعلاه، ستظهر هنا خطة حلول عملية ومحددة لكل جانب يحتاج إلى دعم أو تطوير.",
      });
    }

    // 4. Always add a tailored Parent Collaboration recommendation when rated
    if (allRated > 0) {
      solutions.push({
        priority: urgent.length > 0 ? "urgent" : "enrich",
        badge: "التنسيق مع الأولياء",
        title: "خطة التواصل والمتابعة المنزلية",
        text:
          urgent.length > 0
            ? `مشاركة بطاقة المتابعة مع ولي الأمر وتحديد لقاء لوضع جدول مراجعة منزلي يومي يركز على الجوانب العاجلة (${urgent.slice(0, 2).map((u) => u.label).join(" و ")}).`
            : "إطلاع ولي الأمر على تطور التلميذ وتشجيعه على الاستمرار في توفير بيئة دراسية محفّزة ومنظمة في المنزل.",
      });
    }

    return {
      patternLabel,
      patternTone,
      strengthsCount: strengths.length,
      needsSupportCount: urgent.length + developing.length,
      descriptionText: paragraphs.join("\n"),
      solutions,
    };
  }

  function getProfileStorageKey(ctx) {
    const owner = state.currentUser ? state.currentUser.id : "guest";
    return `${STORAGE_PROFILES_PREFIX}${owner}::${ctx.className}::${ctx.name}`;
  }

  function loadSavedStudentProfile(ctx) {
    try {
      return JSON.parse(localStorage.getItem(getProfileStorageKey(ctx)) || "null");
    } catch {
      return null;
    }
  }

  function saveCurrentStudentProfile(ctx) {
    if (!ctx || !ctx.generatedProfile) return;
    const payload = {
      descriptionText: ctx.generatedProfile.descriptionText,
      solutions: ctx.generatedProfile.solutions,
    };
    localStorage.setItem(getProfileStorageKey(ctx), JSON.stringify(payload));
  }

  function renderEditableSolutionsList(ctx) {
    const listEl = $("sc-solutions-list");
    const sols = ctx.generatedProfile?.solutions || [];

    if (!sols.length) {
      listEl.innerHTML = `<li class="muted" style="padding:10px;">لا توجد مقترحات حلول حالياً. انقر على «+ إضافة مقترح حل» لإضافة خطة مخصصة.</li>`;
      return;
    }

    listEl.innerHTML = sols
      .map(
        (sol, idx) => `
      <li class="sc-solution-item sol-${sol.priority || "warn"}" data-sol-idx="${idx}">
        <div class="sol-item-head no-print">
          <input type="text" class="sol-edit-title" data-sol-title="${idx}" value="${escapeHtml(sol.title)}" placeholder="عنوان الحل المقترح..." />
          <button type="button" class="sol-del-btn" data-sol-del="${idx}" title="حذف هذا المقترح">&times;</button>
        </div>
        <textarea class="sol-edit-text no-print" data-sol-text="${idx}" rows="2" placeholder="تفاصيل الحل وخطة المرافقة...">${escapeHtml(sol.text)}</textarea>
        <div class="sol-print-only">
          <strong>${escapeHtml(sol.title)}</strong>
          <span>${escapeHtml(sol.text)}</span>
        </div>
      </li>`
      )
      .join("");

    listEl.querySelectorAll("[data-sol-title]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const i = Number(inp.dataset.solTitle);
        ctx.generatedProfile.solutions[i].title = inp.value;
        const printStrong = inp.closest("li")?.querySelector(".sol-print-only strong");
        if (printStrong) printStrong.textContent = inp.value;
        saveCurrentStudentProfile(ctx);
      });
    });

    listEl.querySelectorAll("[data-sol-text]").forEach((ta) => {
      ta.addEventListener("input", () => {
        const i = Number(ta.dataset.solText);
        ctx.generatedProfile.solutions[i].text = ta.value;
        const printSpan = ta.closest("li")?.querySelector(".sol-print-only span");
        if (printSpan) printSpan.textContent = ta.value;
        saveCurrentStudentProfile(ctx);
      });
    });

    listEl.querySelectorAll("[data-sol-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.solDel);
        ctx.generatedProfile.solutions.splice(i, 1);
        saveCurrentStudentProfile(ctx);
        renderEditableSolutionsList(ctx);
      });
    });
  }

  function renderPrecisionStudentDescription(ctx, domainStats, allRated, overallPct, forceRegenerate = false) {
    const autoProfile = generatePrecisionStudentProfile(ctx, domainStats, allRated, overallPct);
    const saved = !forceRegenerate ? loadSavedStudentProfile(ctx) : null;

    const profile = {
      ...autoProfile,
      descriptionText: saved && typeof saved.descriptionText === "string" ? saved.descriptionText : autoProfile.descriptionText,
      solutions: saved && Array.isArray(saved.solutions) ? saved.solutions : autoProfile.solutions,
    };
    ctx.generatedProfile = profile;
    if (forceRegenerate) saveCurrentStudentProfile(ctx);

    $("sc-profile-badges").innerHTML = `
      <div class="highlight-box ${profile.patternTone}">
        <strong>نمط أداء التلميذ</strong>
        <span>${escapeHtml(profile.patternLabel)}</span>
      </div>
      <div class="highlight-box good">
        <strong>نقاط التميز (درجة ممتاز)</strong>
        <span>${profile.strengthsCount} معيار فرعي متميز</span>
      </div>
      <div class="highlight-box ${profile.needsSupportCount > 0 ? "warn" : "good"}">
        <strong>أولويات التطوير والمعالجة</strong>
        <span>${profile.needsSupportCount > 0 ? `${profile.needsSupportCount} معيار يحتاج دعماً أو تطويراً` : "لا توجد نقاط ضعف مسجلة"}</span>
      </div>`;

    $("sc-pedagogical-note").value = profile.descriptionText;
    $("sc-pedagogical-print").textContent = profile.descriptionText;
    renderEditableSolutionsList(ctx);
  }

  function autofillStudentRubric() {
    const ctx = state.activeStudentCard;
    if (!ctx) return;
    const ratio = ctx.average !== null && ctx.maxGrade ? (ctx.average / ctx.maxGrade) * 20 : 12;
    const baseLevel = ratio >= 15.5 ? 4 : ratio >= 12 ? 3 : ratio >= 9.5 ? 2 : 1;

    const newScores = {};
    PERFORMANCE_CRITERIA.forEach((dom) => {
      dom.subs.forEach((sub) => {
        // Behavioral/social default slightly higher when academic is struggling unless manually adjusted
        if ((dom.id === "behavioral" || dom.id === "social") && baseLevel < 3) {
          newScores[sub.id] = 3;
        } else {
          newScores[sub.id] = baseLevel;
        }
      });
    });

    saveStudentRubric(ctx, newScores);
    localStorage.removeItem(getProfileStorageKey(ctx));
    initStudentRubricSection(ctx);
    showToast("تمت التعبئة الأولية للمعايير الخمسة — يمكنك تعديل أي معيار فرعي بدقة.", "success");
  }

  function exportStudentCardExcel() {
    const ctx = state.activeStudentCard;
    if (!ctx || typeof XLSX === "undefined") return;
    const { domainStats, overallPct, allRated, allTotal } = computeRubricStats(ctx.scores);

    const aoa = [
      ["بطاقة متابعة وتقييم أداء التلميذ وفق المعايير الخمسة"],
      ["اسم التلميذ", ctx.name, "القسم", ctx.className],
      ["المادة", ctx.subject, "الفصل", ctx.term],
      ["المعدل العددي", `${fmt(ctx.average)} / ${ctx.maxGrade}`, "المؤشر العام للمعايير", allRated ? `${Math.round(overallPct)}% (${allRated}/${allTotal})` : "غير مقيّم"],
      [],
      ["ملخص المعايير الأساسية الخمسة"],
      ["المعيار الأساسي", "النسبة (%)", "عدد المعايير المقيّمة"],
      ...domainStats.map((d) => [d.title, d.ratedCount ? Math.round(d.pct) : "—", `${d.ratedCount} / ${d.totalCount}`]),
      [],
      ["التفصيل الكامل للمعايير الفرعية (24 معياراً)"],
      ["المعيار الأساسي", "المعيار الفرعي", "التقدير", "الدرجة (من 4)"],
    ];

    PERFORMANCE_CRITERIA.forEach((dom) => {
      dom.subs.forEach((sub) => {
        const val = Number(ctx.scores[sub.id] || 0);
        const meta = getRatingMeta(val);
        aoa.push([dom.shortTitle, sub.label, meta ? meta.label : "غير مقيّم", val || "—"]);
      });
    });

    const descText = $("sc-pedagogical-note").value || "";
    aoa.push([], ["الوصف الآلي الدقيق للتلميذ"], ...descText.split("\n").map((l) => [l]));
    if (ctx.generatedProfile && ctx.generatedProfile.solutions.length) {
      aoa.push([], ["مقترحات الحلول وخطة المرافقة البيداغوجية"], ["الأولوية", "محور الحل", "الحل العملي المقترح"]);
      ctx.generatedProfile.solutions.forEach((s) => {
        aoa.push([s.badge, s.title, s.text]);
      });
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 24 }, { wch: 52 }, { wch: 16 }, { wch: 14 }];
    ws["!views"] = [{ rightToLeft: true }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "بطاقة متابعة التلميذ");
    const safeName = ctx.name.replace(/[\\/:*?"<>|]/g, "_");
    XLSX.writeFile(wb, `بطاقة_متابعة_${safeName}.xlsx`);
    showToast("تم تصدير بطاقة متابعة التلميذ (Excel) بنجاح!", "success");
  }

  // ---------------------- MULTI-SUBJECT CLASS ANALYSIS (كل المواد) ----------------------
  function analyzeMultiSubjectMatrix(aoa, sourceLabel) {
    const cleaned = aoa.filter((r) => Array.isArray(r) && r.some((c) => String(c || "").trim() !== ""));
    if (cleaned.length < 2 || cleaned[0].length < 2) {
      showToast("الملف لا يحتوي على جدول صالح للمواد (يجب أن يكون العمود الأول للاسم وبقية الأعمدة للمواد).", "error");
      return;
    }

    const maxGrade = Number($("ms-max-grade").value) || 20;
    const passMark = maxGrade / 2;
    const headers = cleaned[0].map((h, i) => String(h || "").trim() || `مادة ${i}`);

    // Auto-detect separate اللقب (col 0) and الاسم (col 1)
    const hasSeparateFirstName =
      headers.length >= 3 &&
      /الاسم|اسم|prenom|first/i.test(headers[1].replace(/[إأآ]/g, "ا")) &&
      cleaned.slice(1, 6).every((r) => parseGrade(r[1], maxGrade) === null);
    const subjectStartCol = hasSeparateFirstName ? 2 : 1;

    const subjectNames = headers.slice(subjectStartCol).filter((h) => !/^(المعدل|المجموع|moyenne|total)/i.test(h));
    const subjectCols = subjectNames.map((name) => headers.indexOf(name));

    const students = [];
    cleaned.slice(1).forEach((row) => {
      const name = hasSeparateFirstName
        ? [String(row[0] || "").trim(), String(row[1] || "").trim()].filter(Boolean).join(" ")
        : String(row[0] || "").trim();
      if (!name || /^(المعدل|معدل القسم|المجموع)/i.test(name)) return;
      const grades = {};
      const validScores = [];
      subjectNames.forEach((subName, i) => {
        const val = parseGrade(row[subjectCols[i]], maxGrade);
        grades[subName] = val;
        if (val !== null) validScores.push(val);
      });
      if (!validScores.length) return;
      const avg = Math.round((validScores.reduce((a, b) => a + b, 0) / validScores.length) * 100) / 100;
      const st = { name, grades, average: avg, passed: avg >= passMark };
      st.classification = classifyStudent(st, maxGrade);
      students.push(st);
    });

    if (!students.length) {
      showToast("لم يتم العثور على نقاط صالحة في الملف.", "error");
      return;
    }

    const subjects = subjectNames.map((subName) => ({
      name: subName,
      stats: computeComponentStats(students.map((s) => s.grades[subName]), maxGrade),
    })).filter((s) => s.stats.available);

    const overallStats = computeComponentStats(students.map((s) => s.average), maxGrade);
    const meta = {
      className: $("ms-class").value.trim() || "قسم غير محدد",
      term: $("ms-term").value,
      maxGrade,
      passMark,
      school: state.currentUser.school || "—",
      author: state.currentUser.name,
      sourceLabel,
      date: new Date().toLocaleDateString("ar-DZ", { year: "numeric", month: "long", day: "numeric" }),
    };

    const reading = generateMultiSubjectReading(meta, subjects, overallStats, students);

    state.currentMultiReport = { meta, subjects, overallStats, students, highlights: reading.highlights, readingText: reading.text };
    renderMultiSubjectReport(state.currentMultiReport);
    showToast(`تم تحليل نتائج القسم في ${subjects.length} مواد (${students.length} تلميذاً)!`, "success");
  }

  function aggregateFromSavedReports() {
    const targetClass = $("ms-class").value.trim();
    const targetTerm = $("ms-term").value;
    const pool = isAdmin(state.currentUser) ? getAllSystemReports() : getTeacherHistory();
    const matched = pool.filter(
      (r) => r.meta.className.trim() === targetClass && r.meta.term === targetTerm
    );

    if (matched.length < 1) {
      showToast(`لا توجد تقارير محفوظة للقسم «${targetClass}» في «${targetTerm}». يمكنك حفظ تقارير المواد أولاً أو تجربة البيانات الجاهزة.`, "error");
      return;
    }

    const subjectNames = [...new Set(matched.map((r) => r.meta.subject))];
    const studentMap = new Map();
    matched.forEach((rep) => {
      rep.students.forEach((s) => {
        if (!studentMap.has(s.name)) studentMap.set(s.name, {});
        studentMap.get(s.name)[rep.meta.subject] = s.average;
      });
    });

    const aoa = [["الاسم واللقب", ...subjectNames]];
    studentMap.forEach((gradesObj, name) => {
      aoa.push([name, ...subjectNames.map((sub) => (gradesObj[sub] !== undefined ? gradesObj[sub] : ""))]);
    });

    analyzeMultiSubjectMatrix(aoa, `تجميع تلقائي من ${matched.length} تقرير محفوظ`);
  }

  function generateMultiSubjectReading(meta, subjects, overallStats, students) {
    const sortedSubs = [...subjects].sort((a, b) => b.stats.avg - a.stats.avg);
    const strongest = sortedSubs[0];
    const weakest = sortedSubs[sortedSubs.length - 1];
    const weakSubs = sortedSubs.filter((s) => s.stats.avg < meta.passMark || s.stats.passRate < 55);

    const topCount = students.filter((s) => s.classification.tier === "top").length;
    const atRiskCount = students.filter((s) => s.classification.tier === "atrisk").length;
    const strugglingCount = students.filter((s) => s.classification.tier === "struggling").length;

    const avg20 = (overallStats.avg / meta.maxGrade) * 20;
    const levelLabel = avg20 >= 14 ? "ممتاز وجيد جداً" : avg20 >= 12 ? "جيد ومستقر" : avg20 >= 10 ? "متوسط ويحتاج لدعم نوعي" : "ضعيف يستدعي خطة إنقاذ جماعية";

    const text = [
      `أولاً — القراءة العامة للمستوى العام للقسم (${meta.className} - ${meta.term}):`,
      `شمل التحليل الشامل ${subjects.length} مواد دراسية لـ ${students.length} تلميذاً. بلغ المعدل العام للقسم في كل المواد ${fmt(overallStats.avg)}/${meta.maxGrade} بنسبة نجاح إجمالية قدرها ${fmt(overallStats.passRate, 1)}% (${overallStats.passCount} تلميذاً متحصلاً على المعدل)، وبذلك يُقيّم المستوى العام للقسم بأنه ${levelLabel}.`,
      "",
      "ثانياً — مقارنة الأداء بين المواد الدراسية:",
      `• أقوى مادة في القسم: ${strongest.name} بمعدل ${fmt(strongest.stats.avg)}/${meta.maxGrade} ونسبة نجاح ${fmt(strongest.stats.passRate, 1)}%.`,
      `• أضعف مادة في القسم: ${weakest.name} بمعدل ${fmt(weakest.stats.avg)}/${meta.maxGrade} ونسبة نجاح ${fmt(weakest.stats.passRate, 1)}%.`,
      weakSubs.length
        ? `• المواد التي تتطلب تدخلاً ودعماً مشتركاً: ${weakSubs.map((s) => `${s.name} (${fmt(s.stats.avg)})`).join("، ")}.`
        : "• حقق القسم نتائج إيجابية متوازنة في جميع المواد دون تسجيل مادة متعثرة بشكل حاد.",
      "",
      "ثالثاً — الخريطة التربوية لتلاميذ القسم:",
      `• فئة المتفوقين: ${topCount} تلميذاً (${fmt((topCount / students.length) * 100, 1)}%).`,
      `• فئة المعرضين للتعثر: ${atRiskCount} تلميذاً (${fmt((atRiskCount / students.length) * 100, 1)}%).`,
      `• فئة المتعثرين: ${strugglingCount} تلميذاً (${fmt((strugglingCount / students.length) * 100, 1)}%).`,
      "",
      "رابعاً — التوصيات التربوية لمجلس القسم:",
      `1. تنسيق جهود أساتذة المواد خاصة في مادة ${weakest.name} لتشخيص أسباب التعثر وبناء حصص معالجة مشتركة.`,
      `2. تكريم وتحفيز التلاميذ المتفوقين (${topCount} تلميذاً) ومتابعة التلاميذ المعرضين للتعثر (${atRiskCount} تلميذاً) قبل انحدار معدلاتهم.`,
      "3. استثمار بطاقات المتابعة الفردية خلال استقبال الأولياء لتحديد المواد التي يحتاج فيها كل تلميذ لمرافقة خاصة.",
    ].join("\n");

    const highlights = [
      { title: "المعدل العام لكل المواد", desc: `${fmt(overallStats.avg)}/${meta.maxGrade} — نسبة النجاح ${fmt(overallStats.passRate, 1)}%`, tone: overallStats.passRate >= 65 ? "good" : "warn" },
      { title: "أقوى مادة مقابل أضعف مادة", desc: `الأقوى: ${strongest.name} (${fmt(strongest.stats.avg)}) • الأضعف: ${weakest.name} (${fmt(weakest.stats.avg)})`, tone: "warn" },
      { title: "توزيع التلاميذ", desc: `${topCount} متفوق • ${atRiskCount} معرض للتعثر • ${strugglingCount} متعثر`, tone: strugglingCount === 0 ? "good" : "alert" },
    ];

    return { text, highlights };
  }

  function renderMultiSubjectReport(rep) {
    const { meta, subjects, overallStats, students, highlights, readingText } = rep;
    $("ms-report-container").classList.remove("hidden");
    $("ms-toolbar-sub").textContent = `${meta.className} • ${meta.term} • ${meta.sourceLabel}`;
    $("ms-rep-school").textContent = meta.school;
    $("ms-rep-author").textContent = meta.author;
    $("ms-rep-term").textContent = `${meta.term} — ${meta.date}`;
    $("ms-rep-class").textContent = meta.className;
    $("ms-rep-counts").textContent = `${subjects.length} مواد / ${students.length} تلميذ`;

    const sortedSubs = [...subjects].sort((a, b) => b.stats.avg - a.stats.avg);
    $("ms-kpi-grid").innerHTML = [
      { label: "المعدل العام للقسم", value: `${fmt(overallStats.avg)} / ${meta.maxGrade}`, sub: getAppreciation(overallStats.avg, meta.maxGrade).label, cls: "kpi-indigo" },
      { label: "نسبة النجاح العامة", value: `${fmt(overallStats.passRate, 1)}%`, sub: `${overallStats.passCount} من ${students.length}`, cls: overallStats.passRate >= 60 ? "kpi-green" : "kpi-red" },
      { label: "أقوى مادة", value: fmt(sortedSubs[0].stats.avg), sub: sortedSubs[0].name, cls: "kpi-teal" },
      { label: "أضعف مادة", value: fmt(sortedSubs[sortedSubs.length - 1].stats.avg), sub: sortedSubs[sortedSubs.length - 1].name, cls: "kpi-amber" },
      { label: "أعلى / أدنى معدل", value: `${fmt(overallStats.max)} / ${fmt(overallStats.min)}`, sub: `الانحراف: ${fmt(overallStats.stdDev)}`, cls: "kpi-primary" },
    ]
      .map((k) => `<div class="kpi-card ${k.cls}"><div class="kpi-label">${k.label}</div><div class="kpi-value">${k.value}</div><div class="kpi-sub">${k.sub}</div></div>`)
      .join("");

    // Subjects table
    $("ms-subjects-table").querySelector("tbody").innerHTML = subjects
      .map((sub) => {
        const s = sub.stats;
        const app = getAppreciation(s.avg, meta.maxGrade);
        return `<tr><td><strong>${escapeHtml(sub.name)}</strong></td><td><strong>${fmt(s.avg)}</strong> / ${meta.maxGrade}</td><td>${fmt(s.max)}</td><td>${fmt(s.min)}</td><td>${fmt(s.passRate, 1)}%</td><td>${fmt(s.stdDev)}</td><td><span class="pill ${app.cls}">${app.label}</span></td></tr>`;
      })
      .join("");

    // Reading
    $("ms-highlights").innerHTML = highlights
      .map((h) => `<div class="highlight-box ${h.tone}"><strong>${h.title}</strong><span>${h.desc}</span></div>`)
      .join("");
    $("ms-reading-text").value = readingText;
    $("ms-reading-print").textContent = readingText;

    // 3 Lists
    const topList = students.filter((s) => s.classification.tier === "top").sort((a, b) => b.average - a.average);
    const atRiskList = students.filter((s) => s.classification.tier === "atrisk").sort((a, b) => a.average - b.average);
    const strugglingList = students.filter((s) => s.classification.tier === "struggling").sort((a, b) => a.average - b.average);

    $("ms-top-count").textContent = String(topList.length);
    $("ms-atrisk-count").textContent = String(atRiskList.length);
    $("ms-struggling-count").textContent = String(strugglingList.length);

    const renderMini = (list, tblId) => {
      $(tblId).querySelector("tbody").innerHTML = list.length
        ? list.map((s, i) => `<tr><td>${i + 1}</td><td><strong>${escapeHtml(s.name)}</strong></td><td><strong>${fmt(s.average)}</strong></td></tr>`).join("")
        : `<tr><td colspan="3" class="muted">لا يوجد تلاميذ</td></tr>`;
    };
    renderMini(topList, "ms-top-table");
    renderMini(atRiskList, "ms-atrisk-table");
    renderMini(strugglingList, "ms-struggling-table");

    // Full multi-subject students table
    const thead = $("ms-students-table").querySelector("thead");
    const tbody = $("ms-students-table").querySelector("tbody");
    thead.innerHTML = `<tr><th>#</th><th>الاسم واللقب</th>${subjects.map((s) => `<th>${escapeHtml(s.name)}</th>`).join("")}<th>المعدل العام</th><th>التصنيف</th><th class="no-print">المتابعة</th></tr>`;
    tbody.innerHTML = students
      .map(
        (st, i) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${escapeHtml(st.name)}</strong></td>
          ${subjects.map((sub) => `<td>${fmt(st.grades[sub.name])}</td>`).join("")}
          <td><strong>${fmt(st.average)}</strong></td>
          <td><span class="pill ${st.classification.cls}">${st.classification.label}</span></td>
          <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-ms-card="${escapeHtml(st.name)}">بطاقة المتابعة</button></td>
        </tr>`
      )
      .join("");

    tbody.querySelectorAll("[data-ms-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const st = rep.students.find((x) => x.name === btn.dataset.msCard);
        if (st) openStudentTrackingCardMulti(st, rep);
      });
    });

    // Charts
    if (typeof Chart !== "undefined") {
      if (state.charts.msSubjects) state.charts.msSubjects.destroy();
      if (state.charts.msPassRates) state.charts.msPassRates.destroy();

      state.charts.msSubjects = new Chart($("chart-ms-subjects"), {
        type: "bar",
        data: {
          labels: subjects.map((s) => s.name),
          datasets: [{ label: "معدل القسم", data: subjects.map((s) => Number(s.stats.avg.toFixed(2))), backgroundColor: "#1d4ed8", borderRadius: 7 }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, max: meta.maxGrade } },
        },
      });

      state.charts.msPassRates = new Chart($("chart-ms-passrates"), {
        type: "bar",
        data: {
          labels: subjects.map((s) => s.name),
          datasets: [{ label: "نسبة النجاح (%)", data: subjects.map((s) => Number(s.stats.passRate.toFixed(1))), backgroundColor: "#0f766e", borderRadius: 7 }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, max: 100 } },
        },
      });
    }
  }

  function exportMultiSubjectExcel() {
    const rep = state.currentMultiReport;
    if (!rep || typeof XLSX === "undefined") return;
    rep.readingText = $("ms-reading-text").value;

    const wb = XLSX.utils.book_new();
    const sumAoa = [
      ["التحليل العام لنتائج القسم في كل المواد"],
      ["القسم", rep.meta.className, "الفصل", rep.meta.term],
      ["المعدل العام للقسم", Number(rep.overallStats.avg.toFixed(2)), "نسبة النجاح (%)", Number(rep.overallStats.passRate.toFixed(1))],
      [],
      ["المادة", "معدل القسم", "أعلى نقطة", "أدنى نقطة", "نسبة النجاح (%)", "الانحراف المعياري"],
      ...rep.subjects.map((s) => [s.name, Number(s.stats.avg.toFixed(2)), Number(s.stats.max.toFixed(2)), Number(s.stats.min.toFixed(2)), Number(s.stats.passRate.toFixed(1)), Number(s.stats.stdDev.toFixed(2))]),
      [],
      ["القراءة العامة لنتائج القسم"],
      ...rep.readingText.split("\n").map((l) => [l]),
    ];
    const ws1 = XLSX.utils.aoa_to_sheet(sumAoa);
    ws1["!views"] = [{ rightToLeft: true }];
    XLSX.utils.book_append_sheet(wb, ws1, "التحليل العام والقراءة");

    const stuAoa = [
      ["الرقم", "الاسم واللقب", ...rep.subjects.map((s) => s.name), "المعدل العام", "التصنيف"],
      ...rep.students.map((st, i) => [i + 1, st.name, ...rep.subjects.map((s) => st.grades[s.name] ?? "—"), st.average, st.classification.label]),
    ];
    const ws2 = XLSX.utils.aoa_to_sheet(stuAoa);
    ws2["!views"] = [{ rightToLeft: true }];
    XLSX.utils.book_append_sheet(wb, ws2, "كشف كل المواد");

    XLSX.writeFile(wb, `تحليل_كل_المواد_${rep.meta.className}.xlsx`);
    showToast("تم تنزيل ملف Excel الشامل بنجاح!", "success");
  }

  // ---------------------- ADMIN PANEL (noureddinehadjhamed@gmail.com) ----------------------
  function renderAdminPanel() {
    if (!isAdmin(state.currentUser)) return;
    const users = getUsers();
    const teachers = users.filter((u) => u.email.toLowerCase() !== ADMIN_EMAIL);
    const pendingCount = teachers.filter((u) => u.status === "pending").length;
    const approvedCount = teachers.filter((u) => u.status === "approved").length;
    const allReports = getAllSystemReports();

    $("admin-kpi-grid").innerHTML = [
      { label: "إجمالي حسابات الأساتذة", value: String(teachers.length), sub: "المسجلون في المنصة", cls: "kpi-indigo" },
      { label: "طلبات بانتظار القبول", value: String(pendingCount), sub: "تحتاج مراجعتك", cls: pendingCount > 0 ? "kpi-red" : "kpi-green" },
      { label: "الحسابات المفعّلة", value: String(approvedCount), sub: "أساتذة نشطون", cls: "kpi-teal" },
      { label: "إجمالي تقارير التحليل", value: String(allReports.length), sub: "محفوظة لدى كل الأساتذة", cls: "kpi-amber" },
    ]
      .map((k) => `<div class="kpi-card ${k.cls}"><div class="kpi-label">${k.label}</div><div class="kpi-value">${k.value}</div><div class="kpi-sub">${k.sub}</div></div>`)
      .join("");

    renderAdminUsersTable(teachers);
    renderAdminReportsSection(users, allReports);
    updateHeaderBadges();
  }

  function renderAdminUsersTable(teachers) {
    const filter = $("admin-user-filter").value;
    const filtered = teachers.filter((u) => filter === "all" || u.status === filter);
    const tbody = $("admin-users-table").querySelector("tbody");

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="muted" style="text-align:center;padding:24px;">لا توجد حسابات ضمن هذا التصنيف.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((u) => {
        const repCount = getUserHistoryById(u.id).length;
        const stPill =
          u.status === "approved"
            ? '<span class="pill pill-success">مقبول ومفعّل</span>'
            : u.status === "pending"
            ? '<span class="pill pill-warning">قيد الانتظار</span>'
            : '<span class="pill pill-danger">مرفوض / معلق</span>';
        return `
          <tr>
            <td><strong>${escapeHtml(u.name)}</strong></td>
            <td><code>${escapeHtml(u.email)}</code></td>
            <td>${escapeHtml(u.subject || "—")}</td>
            <td>${escapeHtml(u.school || "—")}</td>
            <td>${repCount}</td>
            <td>${stPill}</td>
            <td>
              <div class="action-btn-group">
                ${u.status !== "approved" ? `<button type="button" class="btn btn-primary btn-sm" data-admin-approve="${u.id}">قبول</button>` : ""}
                ${u.status !== "rejected" ? `<button type="button" class="btn btn-outline btn-sm" data-admin-reject="${u.id}">تعليق</button>` : ""}
                <button type="button" class="btn btn-danger-outline btn-sm" data-admin-delete="${u.id}">حذف</button>
              </div>
            </td>
          </tr>`;
      })
      .join("");

    tbody.querySelectorAll("[data-admin-approve]").forEach((btn) => {
      btn.addEventListener("click", () => updateTeacherStatus(btn.dataset.adminApprove, "approved"));
    });
    tbody.querySelectorAll("[data-admin-reject]").forEach((btn) => {
      btn.addEventListener("click", () => updateTeacherStatus(btn.dataset.adminReject, "rejected"));
    });
    tbody.querySelectorAll("[data-admin-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteTeacherAccount(btn.dataset.adminDelete));
    });
  }

  function updateTeacherStatus(userId, newStatus) {
    const users = getUsers();
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    target.status = newStatus;
    saveUsers(users);
    renderAdminPanel();
    showToast(newStatus === "approved" ? `تم قبول وتفعيل حساب ${target.name}` : `تم تعليق حساب ${target.name}`, "success");
  }

  function deleteTeacherAccount(userId) {
    const users = getUsers().filter((u) => u.id !== userId);
    saveUsers(users);
    localStorage.removeItem(getHistoryKey(userId));
    renderAdminPanel();
    showToast("تم حذف الحساب وسجلاته بنجاح");
  }

  function renderAdminReportsSection(users, allReports) {
    const select = $("admin-reports-teacher-filter");
    const prevVal = select.value || "all";
    select.innerHTML = '<option value="all">كل الأساتذة</option>';
    users.forEach((u) => {
      const opt = document.createElement("option");
      opt.value = u.id;
      opt.textContent = `${u.name} (${u.subject || "—"})`;
      select.appendChild(opt);
    });
    select.value = prevVal;

    const filtered = prevVal === "all" ? allReports : allReports.filter((r) => r.ownerId === prevVal);
    const container = $("admin-all-reports-list");
    if (!filtered.length) {
      container.innerHTML = `<div class="muted" style="grid-column:1/-1;padding:18px;text-align:center;">لا توجد تقارير محفوظة من الأساتذة بعد.</div>`;
      return;
    }

    container.innerHTML = filtered
      .map(
        (rep) => `
      <div class="history-card">
        <div class="history-card-top">
          <div>
            <h3>${escapeHtml(rep.meta.className)} — ${escapeHtml(rep.meta.subject)}</h3>
            <p class="muted">الأستاذ(ة): ${escapeHtml(rep.ownerName)} • ${escapeHtml(rep.meta.term)}</p>
          </div>
          <span class="pill ${getAppreciation(rep.stats.overall.avg, rep.meta.maxGrade).cls}">
            ${getAppreciation(rep.stats.overall.avg, rep.meta.maxGrade).label}
          </span>
        </div>
        <div class="history-metrics">
          <div><span>المعدل</span><strong>${fmt(rep.stats.overall.avg)}</strong></div>
          <div><span>النجاح</span><strong>${fmt(rep.stats.overall.passRate, 1)}%</strong></div>
          <div><span>التلاميذ</span><strong>${rep.students.length}</strong></div>
        </div>
        <div class="history-actions">
          <button type="button" class="btn btn-primary btn-sm" data-admin-open-rep="${rep.id}">عرض التقرير الكامل</button>
        </div>
      </div>`
      )
      .join("");

    container.querySelectorAll("[data-admin-open-rep]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rep = allReports.find((r) => r.id === btn.dataset.adminOpenRep);
        if (rep) {
          state.currentReport = rep;
          $("nav-results-btn").disabled = false;
          renderReport(rep);
          switchSection("results");
        }
      });
    });
  }

  // ---------------------- Single-Subject PDF & Excel Export ----------------------
  function exportPDF() {
    if (!state.currentReport) return;
    const text = $("pedagogical-text").value;
    state.currentReport.readingText = text;
    $("pedagogical-print-text").textContent = text;
    window.print();
  }

  function exportExcelReport() {
    if (!state.currentReport || typeof XLSX === "undefined") return;
    const rep = state.currentReport;
    rep.readingText = $("pedagogical-text").value;
    const { meta, stats, distribution, students } = rep;

    const wb = XLSX.utils.book_new();
    const summaryAoa = [
      ["تقرير تحليل نتائج التلاميذ"],
      ["المؤسسة", meta.school, "الأستاذ(ة)", meta.teacher],
      ["القسم", meta.className, "المادة", meta.subject],
      ["الفصل الدراسي", meta.term, "السنة الدراسية", meta.year],
      [],
      ["1. تحليل مكونات التقييم ومعدل القسم"],
      ["المكون", "معدل القسم", "أعلى نقطة", "أدنى نقطة", "نسبة النجاح (%)", "الانحراف المعياري", "التقدير"],
    ];
    const addComp = (lbl, s) =>
      summaryAoa.push(
        s.available
          ? [lbl, Number(s.avg.toFixed(2)), Number(s.max.toFixed(2)), Number(s.min.toFixed(2)), Number(s.passRate.toFixed(1)), Number(s.stdDev.toFixed(2)), getAppreciation(s.avg, meta.maxGrade).label]
          : [lbl, "غير متوفر", "—", "—", "—", "—", "—"]
      );
    addComp("التقويم المستمر", stats.continuous);
    addComp("الفروض المحروسة", stats.assignment);
    addComp("الاختبارات الفصلية", stats.exam);
    addComp("المعدل العام للقسم", stats.overall);
    summaryAoa.push([], ["2. التوزيع التقديري"], ["الفئة", "المجال", "العدد", "النسبة (%)"]);
    distribution.forEach((d) => summaryAoa.push([d.label, d.rangeText, d.count, Number(d.percent.toFixed(1))]));
    summaryAoa.push([], ["3. القراءة البيداغوجية"], ...rep.readingText.split("\n").map((l) => [l]));

    const ws1 = XLSX.utils.aoa_to_sheet(summaryAoa);
    ws1["!views"] = [{ rightToLeft: true }];
    XLSX.utils.book_append_sheet(wb, ws1, "ملخص التحليل والقراءة");

    const detailsAoa = [
      ["الرقم", "الاسم واللقب", "التقويم المستمر", "الفروض", "الاختبار", "المعدل العام", "التصنيف", "التقدير"],
      ...students.map((s, i) => [i + 1, s.name, s.continuous ?? "—", s.assignment ?? "—", s.exam ?? "—", s.average ?? "—", s.classification.label, getAppreciation(s.average, meta.maxGrade).label]),
    ];
    const ws2 = XLSX.utils.aoa_to_sheet(detailsAoa);
    ws2["!views"] = [{ rightToLeft: true }];
    XLSX.utils.book_append_sheet(wb, ws2, "نتائج التلاميذ المفصلة");

    const top = students.filter((s) => s.classification.tier === "top");
    const atRisk = students.filter((s) => s.classification.tier === "atrisk");
    const struggling = students.filter((s) => s.classification.tier === "struggling");
    const listsAoa = [
      ["قائمة المتفوقين"],
      ["الرقم", "الاسم واللقب", "المعدل العام"],
      ...top.map((s, i) => [i + 1, s.name, s.average]),
      [],
      ["قائمة المعرضين للتعثر"],
      ["الرقم", "الاسم واللقب", "المعدل العام", "سبب التنبيه"],
      ...atRisk.map((s, i) => [i + 1, s.name, s.average, s.classification.reason]),
      [],
      ["قائمة المتعثرين (دون المعدل)"],
      ["الرقم", "الاسم واللقب", "المعدل العام", "أبرز نقطة ضعف"],
      ...struggling.map((s, i) => [i + 1, s.name, s.average, s.weakest]),
    ];
    const ws3 = XLSX.utils.aoa_to_sheet(listsAoa);
    ws3["!views"] = [{ rightToLeft: true }];
    XLSX.utils.book_append_sheet(wb, ws3, "قوائم التصنيف الثلاث");

    XLSX.writeFile(wb, `تحليل_نتائج_${meta.className}_${meta.term}.xlsx`);
    showToast("تم تنزيل ملف تحليل النتائج (Excel) بنجاح!", "success");
  }

  // ---------------------- History Management ----------------------
  function saveCurrentToHistory() {
    if (!state.currentReport) return;
    state.currentReport.readingText = $("pedagogical-text").value;
    const list = getTeacherHistory();
    const idx = list.findIndex((r) => r.id === state.currentReport.id);
    if (idx >= 0) list[idx] = state.currentReport;
    else list.unshift(state.currentReport);
    saveTeacherHistory(list);
    showToast("تم حفظ التقرير في سجل تحليلاتك بنجاح", "success");
  }

  function renderHistoryList() {
    const list = getTeacherHistory();
    const container = $("history-list");
    if (!list.length) {
      container.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;padding:40px;"><p class="muted">لا توجد تحليلات محفوظة بعد.</p></div>`;
      return;
    }
    container.innerHTML = list
      .map(
        (rep) => `
      <div class="history-card">
        <div class="history-card-top">
          <div>
            <h3>${escapeHtml(rep.meta.className)} — ${escapeHtml(rep.meta.subject)}</h3>
            <p class="muted">${escapeHtml(rep.meta.term)} • ${escapeHtml(rep.meta.date)}</p>
          </div>
          <span class="pill ${getAppreciation(rep.stats.overall.avg, rep.meta.maxGrade).cls}">${getAppreciation(rep.stats.overall.avg, rep.meta.maxGrade).label}</span>
        </div>
        <div class="history-metrics">
          <div><span>المعدل العام</span><strong>${fmt(rep.stats.overall.avg)}</strong></div>
          <div><span>نسبة النجاح</span><strong>${fmt(rep.stats.overall.passRate, 1)}%</strong></div>
          <div><span>التلاميذ</span><strong>${rep.students.length}</strong></div>
        </div>
        <div class="history-actions">
          <button type="button" class="btn btn-primary btn-sm" data-open-history="${rep.id}">فتح التقرير</button>
          <button type="button" class="btn btn-danger-outline btn-sm" data-del-history="${rep.id}">حذف</button>
        </div>
      </div>`
      )
      .join("");

    container.querySelectorAll("[data-open-history]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rep = list.find((r) => r.id === btn.dataset.openHistory);
        if (rep) {
          state.currentReport = rep;
          $("nav-results-btn").disabled = false;
          renderReport(rep);
          switchSection("results");
        }
      });
    });
    container.querySelectorAll("[data-del-history]").forEach((btn) => {
      btn.addEventListener("click", () => {
        saveTeacherHistory(list.filter((r) => r.id !== btn.dataset.delHistory));
        renderHistoryList();
        showToast("تم حذف التقرير من السجل");
      });
    });
  }

  // ---------------------- Bind All Events ----------------------
  function initWorkspaceEvents() {
    // Single-subject upload
    const dropzone = $("dropzone");
    const fileInput = $("excel-file-input");
    $("btn-choose-file").addEventListener("click", (e) => { e.stopPropagation(); fileInput.click(); });
    dropzone.addEventListener("click", () => fileInput.click());
    dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("drag-over"); });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("drag-over");
      if (e.dataTransfer.files?.[0]) handleFileSelected(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener("change", (e) => { if (e.target.files?.[0]) handleFileSelected(e.target.files[0]); });
    $("sheet-select").addEventListener("change", (e) => loadSheetByName(e.target.value));
    $("btn-download-template").addEventListener("click", downloadSampleTemplate);
    $("btn-load-sample-data").addEventListener("click", loadBuiltInSampleData);
    $("btn-run-analysis").addEventListener("click", runAnalysis);

    // Single-subject report actions
    $("btn-export-pdf").addEventListener("click", exportPDF);
    $("btn-export-excel").addEventListener("click", exportExcelReport);
    $("btn-save-history").addEventListener("click", saveCurrentToHistory);
    $("btn-regenerate-reading").addEventListener("click", () => {
      if (!state.currentReport) return;
      const { meta, stats, distribution, students } = state.currentReport;
      const reg = generatePedagogicalReading(meta, stats, distribution, students);
      state.currentReport.readingText = reg.text;
      $("pedagogical-text").value = reg.text;
      $("pedagogical-print-text").textContent = reg.text;
      showToast("تم إعادة توليد القراءة الآلية", "success");
    });
    $("pedagogical-text").addEventListener("input", (e) => {
      if (state.currentReport) {
        state.currentReport.readingText = e.target.value;
        $("pedagogical-print-text").textContent = e.target.value;
      }
    });
    $("student-search").addEventListener("input", renderAllStudentsTable);
    $("student-filter").addEventListener("change", renderAllStudentsTable);

    // Media preview & editable table toggles
    $("btn-toggle-media-preview")?.addEventListener("click", () => {
      $("media-preview-content").classList.toggle("hidden");
    });
    $("btn-toggle-all-preview")?.addEventListener("click", () => {
      state.showAllPreview = !state.showAllPreview;
      renderPreviewTable();
    });

    // Multi-subject events (Excel / PDF / Image)
    const msInput = $("ms-file-input");
    const msDropzone = $("ms-dropzone");
    async function handleMultiSubjectFile(file) {
      if (!file) return;
      const kind = detectFileKind(file);
      if (kind === "EXCEL") {
        if (typeof XLSX === "undefined") {
          showToast("مكتبة Excel غير متاحة حالياً.", "error");
          return;
        }
        const reader = new FileReader();
        reader.onload = (ev) => {
          try {
            const wb = XLSX.read(new Uint8Array(ev.target.result), { type: "array" });
            const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" });
            analyzeMultiSubjectMatrix(aoa, `ملف إكسل: ${file.name}`);
          } catch {
            showToast("تعذر قراءة ملف المواد الشامل.", "error");
          }
        };
        reader.readAsArrayBuffer(file);
        return;
      }

      try {
        setImportProgress("ms-", true, 5, kind === "PDF" ? "جاري استخراج جدول المواد من PDF..." : "جاري قراءة صورة جدول المواد...");
        const aoa =
          kind === "PDF"
            ? await extractMatrixFromPDF(file, (p, l) => setImportProgress("ms-", true, p, l), null)
            : await extractMatrixFromImageFile(file, (p, l) => setImportProgress("ms-", true, p, l), null);
        setImportProgress("ms-", false);
        if (!aoa || aoa.length < 2) {
          showToast("تعذر استخراج جدول المواد من الملف. تأكد من وضوحه.", "error");
          return;
        }
        analyzeMultiSubjectMatrix(aoa, `${kind === "PDF" ? "ملف PDF" : "صورة"}: ${file.name}`);
      } catch (err) {
        console.error(err);
        setImportProgress("ms-", false);
        showToast(err.message || "حدث خطأ أثناء معالجة الملف.", "error");
      }
    }

    $("btn-ms-choose").addEventListener("click", (e) => { e.stopPropagation(); msInput.click(); });
    msDropzone.addEventListener("click", () => msInput.click());
    msDropzone.addEventListener("dragover", (e) => { e.preventDefault(); msDropzone.classList.add("drag-over"); });
    msDropzone.addEventListener("dragleave", () => msDropzone.classList.remove("drag-over"));
    msDropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      msDropzone.classList.remove("drag-over");
      if (e.dataTransfer.files?.[0]) handleMultiSubjectFile(e.dataTransfer.files[0]);
    });
    msInput.addEventListener("change", (e) => {
      if (e.target.files?.[0]) handleMultiSubjectFile(e.target.files[0]);
    });
    $("btn-ms-sample").addEventListener("click", () => {
      analyzeMultiSubjectMatrix(buildMultiSubjectSampleAoa(), "بيانات شاملة تجريبية (7 مواد)");
    });
    $("btn-ms-template").addEventListener("click", () => {
      if (typeof XLSX === "undefined") return;
      const ws = XLSX.utils.aoa_to_sheet(buildMultiSubjectSampleAoa());
      ws["!views"] = [{ rightToLeft: true }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "كل المواد");
      XLSX.writeFile(wb, "نموذج_تحليل_كل_المواد.xlsx");
      showToast("تم تحميل نموذج إكسل لكل المواد بنجاح", "success");
    });
    $("btn-ms-aggregate").addEventListener("click", aggregateFromSavedReports);
    $("btn-ms-pdf").addEventListener("click", () => {
      $("ms-reading-print").textContent = $("ms-reading-text").value;
      window.print();
    });
    $("btn-ms-excel").addEventListener("click", exportMultiSubjectExcel);

    // Student Tracking Card modal
    $("btn-close-student-card").addEventListener("click", () => $("student-card-modal").classList.add("hidden"));
    $("student-card-modal").addEventListener("click", (e) => {
      if (e.target === $("student-card-modal")) $("student-card-modal").classList.add("hidden");
    });
    $("btn-print-student-card").addEventListener("click", () => {
      $("sc-pedagogical-print").textContent = $("sc-pedagogical-note").value;
      document.body.classList.add("printing-student-card");
      window.print();
      setTimeout(() => document.body.classList.remove("printing-student-card"), 400);
    });
    $("btn-export-student-excel").addEventListener("click", exportStudentCardExcel);
    $("btn-rubric-autofill").addEventListener("click", autofillStudentRubric);
    $("btn-rubric-save").addEventListener("click", () => {
      if (!state.activeStudentCard) return;
      saveStudentRubric(state.activeStudentCard, state.activeStudentCard.scores);
      showToast(`تم حفظ تقييم المعايير الخمسة للتلميذ ${state.activeStudentCard.name} بنجاح!`, "success");
    });
    $("btn-save-student-desc").addEventListener("click", () => {
      if (!state.activeStudentCard || !state.activeStudentCard.generatedProfile) return;
      state.activeStudentCard.generatedProfile.descriptionText = $("sc-pedagogical-note").value;
      $("sc-pedagogical-print").textContent = $("sc-pedagogical-note").value;
      saveCurrentStudentProfile(state.activeStudentCard);
      showToast("تم حفظ تعديلات الوصف التربوي ومقترحات الحلول بنجاح!", "success");
    });
    $("btn-add-custom-solution").addEventListener("click", () => {
      if (!state.activeStudentCard) return;
      if (!state.activeStudentCard.generatedProfile) {
        state.activeStudentCard.generatedProfile = { descriptionText: $("sc-pedagogical-note").value, solutions: [] };
      }
      state.activeStudentCard.generatedProfile.solutions.push({
        priority: "warn",
        badge: "مقترح الأستاذ",
        title: "مقترح حل إضافي من الأستاذ",
        text: "",
      });
      saveCurrentStudentProfile(state.activeStudentCard);
      renderEditableSolutionsList(state.activeStudentCard);
      const inputs = $("sc-solutions-list").querySelectorAll(".sol-edit-title");
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    $("btn-regenerate-student-desc").addEventListener("click", () => {
      if (!state.activeStudentCard) return;
      updateRubricAnalyticsAndChart(true);
      showToast("تم إعادة توليد الوصف الآلي ومقترحات الحلول بنجاح!", "success");
    });
    $("sc-pedagogical-note").addEventListener("input", (e) => {
      $("sc-pedagogical-print").textContent = e.target.value;
      if (state.activeStudentCard && state.activeStudentCard.generatedProfile) {
        state.activeStudentCard.generatedProfile.descriptionText = e.target.value;
        saveCurrentStudentProfile(state.activeStudentCard);
      }
    });

    // Admin filters
    $("admin-user-filter").addEventListener("change", () => {
      const teachers = getUsers().filter((u) => u.email.toLowerCase() !== ADMIN_EMAIL);
      renderAdminUsersTable(teachers);
    });
    $("admin-reports-teacher-filter").addEventListener("change", () => {
      renderAdminReportsSection(getUsers(), getAllSystemReports());
    });
  }

  // ---------------------- Bootstrap ----------------------
  async function init() {
    await ensureSeedAccounts();
    initAuthEvents();
    initNavEvents();
    initWorkspaceEvents();

    const savedSessionId = localStorage.getItem(STORAGE_SESSION);
    if (savedSessionId) {
      const user = getUsers().find((u) => u.id === savedSessionId);
      if (user && (isAdmin(user) || user.status === "approved")) {
        await loginUser(user);
      }
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
