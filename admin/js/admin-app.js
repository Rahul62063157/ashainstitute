import { INSTITUTE_META, isFirebaseConfigured } from "./firebase-config.js";
import {
  callFn,
  getAdminErrorMessage,
  getCachedAdminSession,
  getCachedDashboardStats,
  loginAdmin,
  logoutAdmin,
  observeAdminAuth,
  resetAdminPassword,
  setCachedDashboardStats,
  verifyAdminSession
} from "./admin-service.js";
import { closeModal, escapeHtml, formatDateOnly, formatDateTime, setBtnLoading, showToast } from "./admin-ui.js";
import {
  renderAnnouncementsModule,
  renderBannersModule,
  renderCoursesModule,
  renderFacilitiesModule,
  renderFounderModule,
  renderGalleryModule,
  renderProgrammingModule,
  renderSectionsModule,
  renderSocialMediaModule,
  renderWebsiteSettingsModule
} from "./modules/content-modules.js";
import { renderApplicationsModule, renderStudentsModule } from "./modules/student-modules.js";
import {
  renderActivityLogsModule,
  renderAdminsModule,
  renderCertificatesModule,
  renderMessagesModule,
  renderSecurityModule
} from "./modules/system-modules.js";

const NAV_MENU = [
  { key: "dashboard", label: "Dashboard" },
  { key: "settings", label: "Website Settings" },
  { key: "founder", label: "Founder & Chairman" },
  { key: "sections", label: "Website Sections" },
  { key: "banners", label: "Homepage Banners" },
  { key: "courses", label: "Courses" },
  { key: "programming", label: "Programming Languages" },
  { key: "facilities", label: "Facilities" },
  { key: "gallery", label: "Gallery" },
  { key: "students", label: "Students" },
  { key: "applications", label: "Applications" },
  { key: "certificates", label: "Certificates" },
  { key: "announcements", label: "Announcements" },
  { key: "messages", label: "Contact Messages" },
  { key: "social", label: "Social Media" },
  { key: "admins", label: "Admin Management" },
  { key: "logs", label: "Activity Logs" },
  { key: "security", label: "Security Settings" }
];

const ROLE_DEFAULT_PERMS = {
  SUPER_ADMIN: NAV_MENU.map((m) => m.key),
  CONTENT_ADMIN: [
    "dashboard",
    "settings",
    "founder",
    "sections",
    "banners",
    "courses",
    "programming",
    "facilities",
    "gallery",
    "announcements",
    "social",
    "security"
  ],
  STUDENT_MANAGER: ["dashboard", "students", "applications", "security"]
};

let currentAdmin = null;
let activeSection = "dashboard";
let explicitLoginTriggered = false;

function getHashSection() {
  const h = window.location.hash.replace(/^#/, "").trim();
  return NAV_MENU.some((m) => m.key === h) ? h : "dashboard";
}

function updatePublicSiteLink() {
  const link = document.getElementById("open-public-site-link");
  if (!link) return;
  const { hostname, port, pathname } = window.location;
  if ((hostname === "127.0.0.1" || hostname === "localhost") && port === "5002") {
    link.href = `http://${hostname}:5000/`;
  } else if (pathname.includes("/admin/")) {
    link.href = "../public/index.html";
  } else {
    link.href = "https://rahulkumar-7ac70.web.app/";
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  bindModalClose();
  bindMobileSidebar();
  bindAuthForms();
  updatePublicSiteLink();

  const authLoadingView = document.getElementById("auth-loading-view");
  const loginView = document.getElementById("login-view");
  const appView = document.getElementById("admin-app-view");
  const setupNotice = document.getElementById("admin-setup-notice");

  if (!isFirebaseConfigured()) {
    authLoadingView?.classList.add("hidden");
    setupNotice?.classList.remove("hidden");
    loginView?.classList.remove("hidden");
    appView?.classList.add("hidden");
    return;
  }

  window.addEventListener("hashchange", () => {
    if (!currentAdmin) return;
    const next = getHashSection();
    if (next !== activeSection) {
      navigateTo(next, { updateHash: false });
    }
  });

  try {
    await observeAdminAuth(async (user) => {
      const loginAlert = document.getElementById("login-alert");
      if (!user) {
        currentAdmin = null;
        explicitLoginTriggered = false;
        authLoadingView?.classList.add("hidden");
        appView?.classList.add("hidden");
        loginView?.classList.remove("hidden");
        return;
      }

      const cachedAdmin = getCachedAdminSession(user.uid);
      let renderedFromCache = false;
      if (cachedAdmin && !explicitLoginTriggered) {
        currentAdmin = cachedAdmin;
        authLoadingView?.classList.add("hidden");
        loginAlert?.classList.add("hidden");
        loginView?.classList.add("hidden");
        appView?.classList.remove("hidden");
        hydrateAdminHeader();
        renderSidebarNav();
        navigateTo(getHashSection(), { updateHash: false });
        renderedFromCache = true;
      }

      try {
        const shouldRecordLogin = explicitLoginTriggered;
        explicitLoginTriggered = false;
        const session = await verifyAdminSession(shouldRecordLogin);
        if (!session?.authorized || !session.admin) {
          throw new Error("Administrator authorization failed.");
        }
        const prevSig = JSON.stringify(currentAdmin);
        currentAdmin = session.admin;

        authLoadingView?.classList.add("hidden");
        loginAlert?.classList.add("hidden");
        loginView?.classList.add("hidden");
        appView?.classList.remove("hidden");

        if (!renderedFromCache || prevSig !== JSON.stringify(currentAdmin)) {
          hydrateAdminHeader();
          renderSidebarNav();
          if (!renderedFromCache) {
            navigateTo(getHashSection(), { updateHash: false });
          }
        }
      } catch (err) {
        currentAdmin = null;
        explicitLoginTriggered = false;
        await logoutAdmin().catch(() => {});
        authLoadingView?.classList.add("hidden");
        appView?.classList.add("hidden");
        loginView?.classList.remove("hidden");
        if (loginAlert) {
          loginAlert.className = "alert alert-error";
          loginAlert.textContent = getAdminErrorMessage(err);
          loginAlert.classList.remove("hidden");
        }
      }
    });
  } catch (err) {
    authLoadingView?.classList.add("hidden");
    loginView?.classList.remove("hidden");
    const loginAlert = document.getElementById("login-alert");
    if (loginAlert) {
      loginAlert.className = "alert alert-error";
      loginAlert.textContent = getAdminErrorMessage(err);
      loginAlert.classList.remove("hidden");
    }
  }
});

function bindModalClose() {
  const backdrop = document.getElementById("admin-modal-backdrop");
  document.getElementById("admin-modal-close")?.addEventListener("click", closeModal);
  backdrop?.addEventListener("click", (e) => {
    if (e.target === backdrop) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && backdrop?.classList.contains("open")) {
      closeModal();
    }
  });
}

function bindMobileSidebar() {
  const sidebar = document.getElementById("admin-sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");
  const toggle = document.getElementById("sidebar-toggle");

  const closeSidebar = () => {
    sidebar?.classList.remove("open");
    backdrop?.classList.remove("open");
  };

  toggle?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
    backdrop?.classList.toggle("open");
  });
  backdrop?.addEventListener("click", closeSidebar);
}

function bindAuthForms() {
  const loginForm = document.getElementById("admin-login-form");
  const resetForm = document.getElementById("admin-reset-form");
  const loginAlert = document.getElementById("login-alert");

  document.getElementById("admin-forgot-btn")?.addEventListener("click", () => {
    loginAlert?.classList.add("hidden");
    loginForm?.classList.add("hidden");
    resetForm?.classList.remove("hidden");
  });

  document.getElementById("admin-back-login-btn")?.addEventListener("click", () => {
    loginAlert?.classList.add("hidden");
    resetForm?.classList.add("hidden");
    loginForm?.classList.remove("hidden");
  });

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (loginAlert) loginAlert.classList.add("hidden");
    if (!isFirebaseConfigured()) {
      if (loginAlert) {
        loginAlert.className = "alert alert-warning";
        loginAlert.textContent = "Configure Firebase in admin/js/firebase-config.js first.";
        loginAlert.classList.remove("hidden");
      }
      return;
    }

    const email = document.getElementById("adm-email").value.trim();
    const password = document.getElementById("adm-password").value;
    const btn = document.getElementById("adm-login-btn");

    if (!email || !password) {
      if (loginAlert) {
        loginAlert.className = "alert alert-error";
        loginAlert.textContent = "Email and password are required.";
        loginAlert.classList.remove("hidden");
      }
      return;
    }

    setBtnLoading(btn, true, "Verifying Access...");
    try {
      explicitLoginTriggered = true;
      await loginAdmin(email, password);
    } catch (err) {
      explicitLoginTriggered = false;
      if (loginAlert) {
        loginAlert.className = "alert alert-error";
        loginAlert.textContent = getAdminErrorMessage(err);
        loginAlert.classList.remove("hidden");
      }
    } finally {
      setBtnLoading(btn, false);
    }
  });

  resetForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("adm-reset-email").value.trim();
    const btn = document.getElementById("adm-reset-btn");
    if (!email) return;

    setBtnLoading(btn, true, "Sending...");
    try {
      await resetAdminPassword(email);
      if (loginAlert) {
        loginAlert.className = "alert alert-success";
        loginAlert.textContent = "Password reset link sent to your email.";
        loginAlert.classList.remove("hidden");
      }
      resetForm.reset();
    } catch (err) {
      if (loginAlert) {
        loginAlert.className = "alert alert-error";
        loginAlert.textContent = getAdminErrorMessage(err);
        loginAlert.classList.remove("hidden");
      }
    } finally {
      setBtnLoading(btn, false);
    }
  });
}

function allowedModulesForAdmin() {
  if (!currentAdmin) return new Set();
  if (currentAdmin.role === "SUPER_ADMIN") {
    return new Set(NAV_MENU.map((m) => m.key));
  }
  const roleDefaults = new Set(ROLE_DEFAULT_PERMS[currentAdmin.role] || ["dashboard", "security"]);
  const explicit = Array.isArray(currentAdmin.permissions) ? currentAdmin.permissions : [];
  if (!explicit.length) return roleDefaults;
  // Intersect explicit permissions with role-allowed boundaries (prevents frontend privilege expansion)
  return new Set(explicit.filter((p) => roleDefaults.has(p)));
}

function hydrateAdminHeader() {
  const pill = document.getElementById("admin-user-pill");
  if (pill && currentAdmin) {
    pill.textContent = `${currentAdmin.name} (${currentAdmin.role})`;
  }
}

function renderSidebarNav() {
  const nav = document.getElementById("admin-sidebar-nav");
  if (!nav) return;

  const allowed = allowedModulesForAdmin();
  const visibleMenu = NAV_MENU.filter((m) => allowed.has(m.key));

  nav.innerHTML = [
    ...visibleMenu.map(
      (item) => `
      <button type="button" class="nav-btn ${activeSection === item.key ? "active" : ""}" data-nav="${item.key}">
        <span>${escapeHtml(item.label)}</span>
      </button>
    `
    ),
    `<button type="button" id="sidebar-logout-btn" class="nav-btn nav-logout"><span>Logout</span></button>`
  ].join("");

  nav.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigateTo(btn.dataset.nav);
      document.getElementById("admin-sidebar")?.classList.remove("open");
      document.getElementById("sidebar-backdrop")?.classList.remove("open");
    });
  });

  document.getElementById("sidebar-logout-btn")?.addEventListener("click", async () => {
    await logoutAdmin();
    showToast("Signed out safely.", "info");
  });
}

async function navigateTo(sectionKey, { updateHash = true } = {}) {
  const allowed = allowedModulesForAdmin();
  if (!allowed.has(sectionKey)) {
    if (sectionKey !== "dashboard" && allowed.has("dashboard")) {
      sectionKey = "dashboard";
    } else {
      showToast("You do not have permission to access this section.", "error");
      return;
    }
  }

  activeSection = sectionKey;
  if (updateHash && window.location.hash !== `#${sectionKey}`) {
    window.location.hash = sectionKey;
  }
  document.querySelectorAll("#admin-sidebar-nav .nav-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.nav === sectionKey);
  });

  const item = NAV_MENU.find((m) => m.key === sectionKey);
  const titleEl = document.getElementById("admin-page-title");
  if (titleEl && item) titleEl.textContent = item.label;

  const content = document.getElementById("admin-content-area");
  if (!content) return;

  switch (sectionKey) {
    case "dashboard":
      await renderDashboardModule(content, allowed);
      break;
    case "settings":
      await renderWebsiteSettingsModule(content);
      break;
    case "founder":
      await renderFounderModule(content);
      break;
    case "sections":
      await renderSectionsModule(content);
      break;
    case "banners":
      await renderBannersModule(content);
      break;
    case "courses":
      await renderCoursesModule(content);
      break;
    case "programming":
      await renderProgrammingModule(content);
      break;
    case "facilities":
      await renderFacilitiesModule(content);
      break;
    case "gallery":
      await renderGalleryModule(content);
      break;
    case "students":
      await renderStudentsModule(content);
      break;
    case "applications":
      await renderApplicationsModule(content);
      break;
    case "certificates":
      await renderCertificatesModule(content);
      break;
    case "announcements":
      await renderAnnouncementsModule(content);
      break;
    case "messages":
      await renderMessagesModule(content);
      break;
    case "social":
      await renderSocialMediaModule(content);
      break;
    case "admins":
      await renderAdminsModule(content, currentAdmin);
      break;
    case "logs":
      await renderActivityLogsModule(content);
      break;
    case "security":
      await renderSecurityModule(content, currentAdmin);
      break;
  }
}

/* ==========================================================================
   DASHBOARD VIEW
   ========================================================================== */
async function renderDashboardModule(container, allowed, forceRefresh = false) {
  const cachedDash = !forceRefresh ? getCachedDashboardStats() : null;

  const paintDashboard = (data) => {
    const c = data.counts || {};

    const statCards = [
      { label: "Total Students", value: c.totalStudents ?? 0, cls: "" },
      { label: "Total Applications", value: c.totalApplications ?? 0, cls: "gold-top" },
      { label: "Pending Applications", value: c.pendingApplications ?? 0, cls: "" },
      { label: "Approved Applications", value: c.approvedApplications ?? 0, cls: "gold-top" },
      { label: "Total Courses", value: c.totalCourses ?? 0, cls: "" },
      { label: "Active Courses", value: c.activeCourses ?? 0, cls: "gold-top" },
      { label: "Total Certificates", value: c.totalCertificates ?? 0, cls: "" },
      { label: "Total Announcements", value: c.totalAnnouncements ?? 0, cls: "gold-top" },
      { label: "Contact Messages", value: c.contactMessages ?? 0, cls: "" }
    ];

    const quickActions = [
      allowed.has("courses") && `<button type="button" class="btn btn-sm btn-primary qa-btn" data-go="courses">Manage Courses</button>`,
      allowed.has("applications") && `<button type="button" class="btn btn-sm btn-gold qa-btn" data-go="applications">Review Applications</button>`,
      allowed.has("banners") && `<button type="button" class="btn btn-sm btn-outline qa-btn" data-go="banners">Manage Banners</button>`,
      allowed.has("gallery") && `<button type="button" class="btn btn-sm btn-outline qa-btn" data-go="gallery">Upload Gallery</button>`,
      allowed.has("certificates") && `<button type="button" class="btn btn-sm btn-outline qa-btn" data-go="certificates">Issue Certificate</button>`,
      allowed.has("announcements") && `<button type="button" class="btn btn-sm btn-outline qa-btn" data-go="announcements">Post Announcement</button>`
    ]
      .filter(Boolean)
      .join("");

    const recentApps = data.recentApplications || [];
    const coursesOverview = data.coursesOverview || [];
    const recentMessages = data.recentMessages || [];
    const recentActivity = data.recentActivity || [];

    container.innerHTML = `
      <div class="panel" style="padding:1rem 1.25rem;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;">
        <div>
          <strong style="color:var(--dark-red);">${escapeHtml(INSTITUTE_META.instituteName)}</strong>
          <div style="font-size:0.82rem;color:var(--text-muted);">
            Director: ${escapeHtml(INSTITUTE_META.directorName)} | ${escapeHtml(INSTITUTE_META.certification)} | NITI Aayog: ${escapeHtml(
              INSTITUTE_META.nitiAayogId
            )}
          </div>
        </div>
        <button type="button" id="dash-refresh-btn" class="btn btn-sm btn-outline">Refresh Stats</button>
      </div>

      <div class="stats-grid">
        ${statCards
          .map(
            (st) => `
          <div class="stat-card ${st.cls}">
            <div class="stat-label">${escapeHtml(st.label)}</div>
            <div class="stat-value">${escapeHtml(st.value)}</div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="panel">
        <div class="panel-header"><h3>Quick Actions</h3></div>
        <div style="display:flex;flex-wrap:wrap;gap:0.55rem;">${quickActions || "No quick actions available for your role."}</div>
      </div>

      <div class="dashboard-split">
        <div class="panel">
          <div class="panel-header">
            <h3>Recent Applications</h3>
            ${allowed.has("applications") ? `<button type="button" class="btn btn-sm btn-outline qa-btn" data-go="applications">View All</button>` : ""}
          </div>
          ${
            recentApps.length
              ? `<div class="table-wrap">
                  <table>
                    <thead><tr><th>App No.</th><th>Student</th><th>Course</th><th>Status</th></tr></thead>
                    <tbody>
                      ${recentApps
                        .map(
                          (a) => `
                        <tr>
                          <td><strong>${escapeHtml(a.applicationNumber)}</strong></td>
                          <td>${escapeHtml(a.fullName)}</td>
                          <td>${escapeHtml(a.courseName)}</td>
                          <td><span class="badge badge-gold">${escapeHtml(a.status)}</span></td>
                        </tr>
                      `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-box">No applications submitted yet.</div>`
          }
        </div>

        <div class="panel">
          <div class="panel-header">
            <h3>Course Overview</h3>
            ${allowed.has("courses") ? `<button type="button" class="btn btn-sm btn-outline qa-btn" data-go="courses">Manage</button>` : ""}
          </div>
          ${
            coursesOverview.length
              ? `<div class="table-wrap">
                  <table>
                    <thead><tr><th>Course</th><th>Category</th><th>Status</th></tr></thead>
                    <tbody>
                      ${coursesOverview
                        .map(
                          (cr) => `
                        <tr>
                          <td><strong>${escapeHtml(cr.name)}</strong></td>
                          <td>${escapeHtml(cr.category || "-")}</td>
                          <td><span class="badge ${cr.published ? "badge-success" : "badge-warning"}">${
                            cr.published ? "Active" : "Draft"
                          }</span></td>
                        </tr>
                      `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-box">No courses created yet.</div>`
          }
        </div>
      </div>

      ${
        currentAdmin.role === "SUPER_ADMIN"
          ? `<div class="dashboard-split">
              <div class="panel">
                <div class="panel-header">
                  <h3>Recent Contact Messages</h3>
                  <button type="button" class="btn btn-sm btn-outline qa-btn" data-go="messages">View All</button>
                </div>
                ${
                  recentMessages.length
                    ? `<div class="table-wrap">
                        <table>
                          <thead><tr><th>Name</th><th>Phone</th><th>Subject</th><th>Status</th></tr></thead>
                          <tbody>
                            ${recentMessages
                              .map(
                                (m) => `
                              <tr>
                                <td><strong>${escapeHtml(m.name)}</strong></td>
                                <td>${escapeHtml(m.phone)}</td>
                                <td>${escapeHtml(m.subject)}</td>
                                <td><span class="badge badge-info">${escapeHtml(m.status)}</span></td>
                              </tr>
                            `
                              )
                              .join("")}
                          </tbody>
                        </table>
                      </div>`
                    : `<div class="empty-box">No contact messages yet.</div>`
                }
              </div>

              <div class="panel">
                <div class="panel-header">
                  <h3>Recent Admin Activity</h3>
                  <button type="button" class="btn btn-sm btn-outline qa-btn" data-go="logs">Full Logs</button>
                </div>
                ${
                  recentActivity.length
                    ? `<div class="table-wrap">
                        <table>
                          <thead><tr><th>Action</th><th>Details</th><th>Time</th></tr></thead>
                          <tbody>
                            ${recentActivity
                              .map(
                                (l) => `
                              <tr>
                                <td><strong>${escapeHtml(l.action)}</strong></td>
                                <td>${escapeHtml(l.details || l.entityType)}</td>
                                <td>${formatDateTime(l.timestamp)}</td>
                              </tr>
                            `
                              )
                              .join("")}
                          </tbody>
                        </table>
                      </div>`
                    : `<div class="empty-box">No activity recorded yet.</div>`
                }
              </div>
            </div>`
          : ""
      }
    `;

    document.getElementById("dash-refresh-btn")?.addEventListener("click", () => renderDashboardModule(container, allowed, true));
    container.querySelectorAll(".qa-btn").forEach((b) =>
      b.addEventListener("click", () => navigateTo(b.dataset.go))
    );
  };

  if (cachedDash) {
    paintDashboard(cachedDash);
  } else {
    container.innerHTML = `<div class="panel">Loading real-time statistics from Firebase...</div>`;
  }

  try {
    const data = await callFn("adminGetDashboardStats", {});
    setCachedDashboardStats(data);
    if (activeSection === "dashboard") {
      paintDashboard(data);
    }
  } catch (err) {
    if (!cachedDash) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
    }
  }
}
