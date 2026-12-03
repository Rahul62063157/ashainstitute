import {
  callFn,
  deleteEntity,
  fetchCollectionList,
  fetchPaginatedCollection,
  getAdminErrorMessage,
  resetAdminPassword,
  saveEntity
} from "../admin-service.js";
import {
  closeModal,
  confirmAction,
  escapeHtml,
  formatDateOnly,
  formatDateTime,
  mountImageUploader,
  openModal,
  setBtnLoading,
  showToast
} from "../admin-ui.js";

const ALL_MODULES = [
  "dashboard",
  "settings",
  "founder",
  "sections",
  "banners",
  "courses",
  "programming",
  "facilities",
  "gallery",
  "students",
  "applications",
  "certificates",
  "announcements",
  "messages",
  "social",
  "admins",
  "logs",
  "security"
];

const ROLE_BOUNDARIES = {
  SUPER_ADMIN: ALL_MODULES,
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

/* ==========================================================================
   11. CERTIFICATE MANAGEMENT
   ========================================================================== */
export async function renderCertificatesModule(container) {
  let items = [];
  let studentsList = [];
  let search = "";

  async function load() {
    container.innerHTML = `<div class="panel">Loading certificates...</div>`;
    try {
      const [certs, stus] = await Promise.all([
        fetchCollectionList("certificates", { orderField: "createdAt", orderDir: "desc", maxItems: 120 }),
        fetchCollectionList("students", { orderField: "createdAt", orderDir: "desc", maxItems: 200 }).catch(() => [])
      ]);
      items = certs;
      studentsList = stus;
      renderShell();
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
    }
  }

  function openCertForm(c = {}) {
    const issueVal = typeof c.issueDate === "string" ? c.issueDate.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const stuOpts = studentsList
      .map(
        (st) =>
          `<option value="${escapeHtml(st.id)}" ${
            c.studentDocId === st.id ? "selected" : ""
          }>${escapeHtml(st.name || "Student")} (${escapeHtml(st.courseName || "")}${
            st.applicationNumber ? ` • ${escapeHtml(st.applicationNumber)}` : ""
          })</option>`
      )
      .join("");

    openModal(
      c.id ? `Edit Certificate ${c.certificateNumber}` : "Create Certificate Record",
      `
        <form id="cert-form" class="form-grid form-grid-2">
          <div class="form-group full">
            <label class="form-label">Link to Registered Student (Optional — displays in their Student Portal)</label>
            <select id="ct-student-sel" class="form-control">
              <option value="">-- Select Student to Link Certificate --</option>
              ${stuOpts}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Certificate Number *</label>
            <input id="ct-num" class="form-control" placeholder="e.g. ASHA-CERT-2026-001" value="${escapeHtml(c.certificateNumber || "")}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Verification ID *</label>
            <div style="display:flex;gap:0.4rem;">
              <input id="ct-vid" class="form-control" value="${escapeHtml(c.verificationId || "")}" required />
              <button type="button" id="gen-vid-btn" class="btn btn-sm btn-outline">Generate</button>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Student Name *</label>
            <input id="ct-stu" class="form-control" value="${escapeHtml(c.studentName || "")}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Course Name *</label>
            <input id="ct-crs" class="form-control" value="${escapeHtml(c.courseName || "")}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Issue Date *</label>
            <input id="ct-date" type="date" class="form-control" value="${escapeHtml(issueVal)}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Certificate Status *</label>
            <select id="ct-status" class="form-control">
              ${["Valid", "Pending", "Revoked"]
                .map((st) => `<option value="${st}" ${c.status === st ? "selected" : ""}>${st}</option>`)
                .join("")}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label">Notes (Internal / Portal)</label>
            <textarea id="ct-notes" rows="2" class="form-control">${escapeHtml(c.notes || "")}</textarea>
          </div>
          <div class="form-group full" id="ct-upload-mount"></div>
          <div class="form-group full">
            <button type="submit" id="ct-save-btn" class="btn btn-primary">Save Certificate</button>
          </div>
        </form>
      `
    );

    const stuSelEl = document.getElementById("ct-student-sel");
    stuSelEl?.addEventListener("change", () => {
      const picked = studentsList.find((x) => x.id === stuSelEl.value);
      if (picked) {
        document.getElementById("ct-stu").value = picked.name || "";
        document.getElementById("ct-crs").value = picked.courseName || "";
      }
    });

    document.getElementById("gen-vid-btn")?.addEventListener("click", () => {
      const rand = crypto.getRandomValues(new Uint32Array(2));
      const code = `VER-${rand[0].toString(36).toUpperCase().slice(0, 4)}-${rand[1].toString(36).toUpperCase().slice(0, 4)}`;
      document.getElementById("ct-vid").value = code;
    });

    const up = mountImageUploader(document.getElementById("ct-upload-mount"), {
      folder: "certificates",
      initialUrl: c.imageUrl || "",
      initialPublicId: c.imagePublicId || "",
      label: "Certificate Image (Upload when ready for student download)",
      recommendedSize: "1400 × 1000 px (Landscape A4 JPG/PNG)"
    });

    document.getElementById("cert-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const certificateNumber = document.getElementById("ct-num").value.trim().toUpperCase();
      const verificationId = document.getElementById("ct-vid").value.trim().toUpperCase();
      const studentName = document.getElementById("ct-stu").value.trim();
      const courseName = document.getElementById("ct-crs").value.trim();
      const issueDate = document.getElementById("ct-date").value;

      if (!certificateNumber || !verificationId || !studentName || !courseName || !issueDate) {
        return showToast("All required certificate fields must be filled.", "error");
      }

      const linkedStu = studentsList.find((x) => x.id === stuSelEl?.value);
      const img = up.getValues();
      const btn = document.getElementById("ct-save-btn");
      setBtnLoading(btn, true, "Saving...");
      try {
        await saveEntity(
          "certificates",
          c.id || null,
          {
            certificateNumber,
            verificationId,
            studentName,
            courseName,
            issueDate,
            status: document.getElementById("ct-status").value,
            notes: document.getElementById("ct-notes").value.trim(),
            imageUrl: img.url,
            imagePublicId: img.publicId,
            studentDocId: linkedStu ? linkedStu.id : c.studentDocId || null,
            studentUid: linkedStu ? linkedStu.uid || null : c.studentUid || null,
            studentEmail: linkedStu ? (linkedStu.email || "").toLowerCase() : c.studentEmail || "",
            applicationNumber: linkedStu ? linkedStu.applicationNumber || "" : c.applicationNumber || ""
          },
          `Saved certificate ${certificateNumber} (${studentName})`
        );
        closeModal();
        showToast("Certificate saved.", "success");
        load();
      } catch (err) {
        showToast(getAdminErrorMessage(err), "error");
      } finally {
        setBtnLoading(btn, false);
      }
    });
  }

  function renderRows() {
    const tableMount = document.getElementById("cert-table-mount");
    const titleEl = document.getElementById("cert-title-count");
    if (!tableMount) return;
    if (titleEl) titleEl.textContent = `Certificate Management (${items.length})`;

    const q = search.trim().toLowerCase();
    const visible = q
      ? items.filter((c) =>
          [c.certificateNumber, c.verificationId, c.studentName, c.courseName, c.status]
            .join(" ")
            .toLowerCase()
            .includes(q)
        )
      : items;

    tableMount.innerHTML = visible.length
      ? `<div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Certificate No.</th>
                <th>Verification ID</th>
                <th>Student Name</th>
                <th>Course</th>
                <th>Issue Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${visible
                .map(
                  (c) => `
                <tr>
                  <td><strong>${escapeHtml(c.certificateNumber)}</strong></td>
                  <td><code>${escapeHtml(c.verificationId)}</code></td>
                  <td>${escapeHtml(c.studentName)}</td>
                  <td>${escapeHtml(c.courseName)}</td>
                  <td>${formatDateOnly(c.issueDate)}</td>
                  <td><span class="badge ${
                    c.status === "Valid"
                      ? "badge-success"
                      : c.status === "Revoked"
                      ? "badge-danger"
                      : "badge-warning"
                  }">${escapeHtml(c.status || "Pending")}</span></td>
                  <td>
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(c.id)}">Edit</button>
                      <button type="button" class="btn btn-sm btn-outline revoke-btn" data-id="${escapeHtml(c.id)}">${
                    c.status === "Revoked" ? "Restore" : "Revoke"
                  }</button>
                      <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(c.id)}">Delete</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>`
      : `<div class="empty-box">No certificate records found.</div>`;

    tableMount.querySelectorAll(".edit-btn").forEach((b) =>
      b.addEventListener("click", () => openCertForm(items.find((x) => x.id === b.dataset.id)))
    );

    tableMount.querySelectorAll(".revoke-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        const nextStatus = target.status === "Revoked" ? "Valid" : "Revoked";
        if (
          !(await confirmAction({
            title: `${nextStatus === "Revoked" ? "Revoke" : "Restore"} Certificate`,
            message: `Set certificate ${target.certificateNumber} status to "${nextStatus}"?`,
            confirmText: nextStatus === "Revoked" ? "Revoke" : "Set Valid"
          }))
        ) {
          return;
        }
        try {
          await saveEntity(
            "certificates",
            target.id,
            { status: nextStatus },
            `Set certificate ${target.certificateNumber} to ${nextStatus}`
          );
          target.status = nextStatus;
          showToast(`Certificate marked ${nextStatus}.`, "success");
          renderRows();
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      })
    );

    tableMount.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        if (!(await confirmAction({ title: "Delete Certificate", message: `Delete ${target.certificateNumber}?`, confirmText: "Delete" }))) return;
        try {
          await deleteEntity("certificates", target.id, `Deleted certificate: ${target.certificateNumber}`, target.imagePublicId);
          items = items.filter((x) => x.id !== target.id);
          showToast("Certificate deleted.", "success");
          renderRows();
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      })
    );
  }

  function renderShell() {
    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 id="cert-title-count">Certificate Management (${items.length})</h2>
          <button type="button" id="add-cert-btn" class="btn btn-primary">+ Create Certificate</button>
        </div>

        <div class="toolbar">
          <input id="cert-search" class="form-control" style="max-width:340px;" placeholder="Search cert no., verification ID, student, course..." value="${escapeHtml(
            search
          )}" />
        </div>

        <div id="cert-table-mount"></div>
      </div>
    `;

    renderRows();

    document.getElementById("cert-search")?.addEventListener("input", (e) => {
      search = e.target.value;
      renderRows();
    });

    document.getElementById("add-cert-btn")?.addEventListener("click", () => openCertForm());
  }

  await load();
}

/* ==========================================================================
   12. CONTACT MESSAGES
   ========================================================================== */
export async function renderMessagesModule(container) {
  const state = {
    cursorStack: [null],
    pageIndex: 0,
    items: [],
    hasMore: false,
    statusFilter: "",
    search: ""
  };

  async function loadPage() {
    container.innerHTML = `<div class="panel">Loading contact messages...</div>`;
    try {
      const whereClauses = state.statusFilter ? [["status", "==", state.statusFilter]] : [];
      const res = await fetchPaginatedCollection("contactMessages", {
        orderField: "createdAt",
        orderDir: "desc",
        pageSize: 15,
        cursorDoc: state.cursorStack[state.pageIndex],
        whereClauses
      });
      state.items = res.items;
      state.hasMore = res.hasMore;
      if (res.hasMore && res.lastDoc) {
        state.cursorStack[state.pageIndex + 1] = res.lastDoc;
      }
      renderShell();
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
    }
  }

  function renderRows() {
    const tableMount = document.getElementById("msg-table-mount");
    const countEl = document.getElementById("msg-count-label");
    if (!tableMount) return;

    const q = state.search.trim().toLowerCase();
    const visible = q
      ? state.items.filter((m) =>
          [m.name, m.phone, m.email, m.subject, m.message].join(" ").toLowerCase().includes(q)
        )
      : state.items;

    if (countEl) countEl.textContent = `Showing ${visible.length} messages`;

    tableMount.innerHTML = visible.length
      ? `<div class="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Phone / Email</th><th>Message</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${visible
                .map(
                  (m) => `
                <tr>
                  <td><strong>${escapeHtml(m.name)}</strong></td>
                  <td>
                    <div>${escapeHtml(m.phone)}</div>
                    <div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(m.email || "-")}</div>
                  </td>
                  <td style="max-width:260px;">
                    <strong>${escapeHtml(m.subject || "Enquiry")}</strong>
                    <div style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml((m.message || "").slice(0, 75))}</div>
                  </td>
                  <td>${formatDateOnly(m.createdAt)}</td>
                  <td><span class="badge ${
                    m.status === "Resolved"
                      ? "badge-success"
                      : m.status === "Read"
                      ? "badge-info"
                      : "badge-warning"
                  }">${escapeHtml(m.status || "Unread")}</span></td>
                  <td>
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <button type="button" class="btn btn-sm btn-outline view-btn" data-id="${escapeHtml(m.id)}">View</button>
                      <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(m.id)}">Delete</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>`
      : `<div class="empty-box">No contact messages found.</div>`;

    tableMount.querySelectorAll(".view-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const m = state.items.find((x) => x.id === b.dataset.id);
        if (!m) return;
        openModal(
          `Message from ${m.name}`,
          `
            <div style="display:grid;gap:0.55rem;margin-bottom:1.1rem;">
              <div><strong>Phone:</strong> ${escapeHtml(m.phone)}</div>
              <div><strong>Email:</strong> ${escapeHtml(m.email || "-")}</div>
              <div><strong>Subject:</strong> ${escapeHtml(m.subject || "-")}</div>
              <div><strong>Date:</strong> ${formatDateTime(m.createdAt)}</div>
              <div style="background:var(--cream);padding:0.9rem;border-radius:8px;white-space:pre-line;">${escapeHtml(m.message)}</div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
              <button type="button" class="btn btn-sm btn-outline status-act-btn" data-st="Read">Mark Read</button>
              <button type="button" class="btn btn-sm btn-outline status-act-btn" data-st="Unread">Mark Unread</button>
              <button type="button" class="btn btn-sm btn-primary status-act-btn" data-st="Resolved">Mark Resolved</button>
            </div>
          `,
          { small: true }
        );

        document.querySelectorAll(".status-act-btn").forEach((sb) =>
          sb.addEventListener("click", async () => {
            try {
              await saveEntity("contactMessages", m.id, { status: sb.dataset.st }, `Marked message ${m.id} as ${sb.dataset.st}`);
              m.status = sb.dataset.st;
              closeModal();
              showToast(`Marked as ${sb.dataset.st}.`, "success");
              renderRows();
            } catch (err) {
              showToast(getAdminErrorMessage(err), "error");
            }
          })
        );
      })
    );

    tableMount.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = state.items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        if (!(await confirmAction({ title: "Delete Message", message: `Delete message from "${target.name}"?`, confirmText: "Delete" }))) return;
        try {
          await deleteEntity("contactMessages", target.id, `Deleted message from ${target.name}`);
          state.items = state.items.filter((x) => x.id !== target.id);
          showToast("Message deleted.", "success");
          renderRows();
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      })
    );
  }

  function renderShell() {
    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Contact Messages (Page ${state.pageIndex + 1})</h2>
        </div>

        <div class="toolbar">
          <div class="toolbar-filters">
            <input id="msg-search" class="form-control" style="max-width:290px;" placeholder="Search name, phone, message..." value="${escapeHtml(
              state.search
            )}" />
            <select id="msg-status-filter" class="form-control" style="max-width:190px;">
              <option value="">All Statuses</option>
              <option value="Unread" ${state.statusFilter === "Unread" ? "selected" : ""}>Unread</option>
              <option value="Read" ${state.statusFilter === "Read" ? "selected" : ""}>Read</option>
              <option value="Resolved" ${state.statusFilter === "Resolved" ? "selected" : ""}>Resolved</option>
            </select>
          </div>
        </div>

        <div id="msg-table-mount"></div>

        <div class="pagination-bar">
          <span id="msg-count-label" style="font-size:0.84rem;color:var(--text-muted);"></span>
          <div style="display:flex;gap:0.5rem;">
            <button type="button" id="msg-prev-btn" class="btn btn-sm btn-outline" ${state.pageIndex === 0 ? "disabled" : ""}>Previous</button>
            <button type="button" id="msg-next-btn" class="btn btn-sm btn-outline" ${!state.hasMore ? "disabled" : ""}>Next</button>
          </div>
        </div>
      </div>
    `;

    renderRows();

    document.getElementById("msg-search")?.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderRows();
    });
    document.getElementById("msg-status-filter")?.addEventListener("change", (e) => {
      state.statusFilter = e.target.value;
      state.pageIndex = 0;
      state.cursorStack = [null];
      loadPage();
    });
    document.getElementById("msg-prev-btn")?.addEventListener("click", () => {
      if (state.pageIndex > 0) {
        state.pageIndex--;
        loadPage();
      }
    });
    document.getElementById("msg-next-btn")?.addEventListener("click", () => {
      if (state.hasMore) {
        state.pageIndex++;
        loadPage();
      }
    });
  }

  await loadPage();
}

/* ==========================================================================
   13. ADMIN MANAGEMENT (Super Admin Only)
   ========================================================================== */
export async function renderAdminsModule(container, currentAdmin) {
  container.innerHTML = `<div class="panel">Loading administrators...</div>`;
  try {
    const items = await fetchCollectionList("admins", { orderField: "createdAt", orderDir: "desc" });

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2>Administrator Management (${items.length})</h2>
          <button type="button" id="add-adm-btn" class="btn btn-primary">+ Add Administrator</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last Login</th><th>Actions</th></tr></thead>
            <tbody>
              ${items
                .map(
                  (a) => `
                <tr>
                  <td><strong>${escapeHtml(a.name || "Admin")}</strong> ${
                    a.uid === currentAdmin.uid ? `<span class="badge badge-gold">You</span>` : ""
                  }</td>
                  <td>${escapeHtml(a.email || "-")}</td>
                  <td><span class="badge badge-info">${escapeHtml(a.role)}</span></td>
                  <td><span class="badge ${a.disabled ? "badge-danger" : "badge-success"}">${
                    a.disabled ? "Disabled" : "Active"
                  }</span></td>
                  <td>${formatDateTime(a.lastLoginAt)}</td>
                  <td>
                    <div style="display:flex;gap:0.35rem;">
                      <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(a.uid)}">Manage</button>
                      ${
                        a.uid !== currentAdmin.uid
                          ? `<button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(a.uid)}">Remove</button>`
                          : ""
                      }
                    </div>
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById("add-adm-btn")?.addEventListener("click", () => {
      openModal(
        "Add Administrator (Backend Provisioned)",
        `
          <form id="create-adm-form" class="form-grid">
            <div class="form-group">
              <label class="form-label">Full Name *</label>
              <input id="ca-name" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">Email Address *</label>
              <input id="ca-email" type="email" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">Initial Password (min 8 chars for new user)</label>
              <input id="ca-pass" type="password" class="form-control" minlength="8" />
            </div>
            <div class="form-group">
              <label class="form-label">Role *</label>
              <select id="ca-role" class="form-control">
                <option value="CONTENT_ADMIN">CONTENT_ADMIN</option>
                <option value="STUDENT_MANAGER">STUDENT_MANAGER</option>
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              </select>
            </div>
            <div class="form-group">
              <button type="submit" id="ca-save-btn" class="btn btn-primary">Create Administrator</button>
            </div>
          </form>
        `,
        { small: true }
      );

      document.getElementById("create-adm-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = document.getElementById("ca-save-btn");
        setBtnLoading(btn, true, "Provisioning...");
        try {
          await callFn("adminCreateAdmin", {
            name: document.getElementById("ca-name").value.trim(),
            email: document.getElementById("ca-email").value.trim(),
            password: document.getElementById("ca-pass").value,
            role: document.getElementById("ca-role").value
          });
          closeModal();
          showToast("Administrator created with custom claims.", "success");
          renderAdminsModule(container, currentAdmin);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    });

    container.querySelectorAll(".edit-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const a = items.find((x) => x.uid === b.dataset.id);
        if (!a) return;
        const currentPerms = new Set(a.permissions || []);
        openModal(
          `Manage Admin: ${a.email}`,
          `
            <form id="edit-adm-form" class="form-grid">
              <div class="form-group">
                <label class="form-label">Name</label>
                <input id="ea-name" class="form-control" value="${escapeHtml(a.name || "")}" />
              </div>
              <div class="form-group">
                <label class="form-label">Role</label>
                <select id="ea-role" class="form-control" ${a.uid === currentAdmin.uid ? "disabled" : ""}>
                  ${["SUPER_ADMIN", "CONTENT_ADMIN", "STUDENT_MANAGER"]
                    .map((r) => `<option value="${r}" ${a.role === r ? "selected" : ""}>${r}</option>`)
                    .join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Permissions (restricted to selected role boundary)</label>
                <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:0.4rem;font-size:0.84rem;">
                  ${ALL_MODULES.map(
                    (m) => `
                    <label style="display:flex;align-items:center;gap:0.4rem;">
                      <input type="checkbox" class="ea-perm" value="${m}" ${currentPerms.has(m) ? "checked" : ""} /> <span>${m}</span>
                    </label>
                  `
                  ).join("")}
                </div>
              </div>
              <div class="form-group">
                <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
                  <input id="ea-disabled" type="checkbox" ${a.disabled ? "checked" : ""} ${
            a.uid === currentAdmin.uid ? "disabled" : ""
          } /> Disable Administrator Access
                </label>
              </div>
              <div class="form-group">
                <button type="submit" id="ea-save-btn" class="btn btn-primary">Save Role &amp; Permissions</button>
              </div>
            </form>
          `
        );

        const roleSelect = document.getElementById("ea-role");
        const syncRoleBoundaryCheckboxes = (resetToDefaults = false) => {
          const allowedForRole = new Set(ROLE_BOUNDARIES[roleSelect.value] || []);
          document.querySelectorAll(".ea-perm").forEach((cb) => {
            const permitted = allowedForRole.has(cb.value);
            cb.disabled = !permitted;
            if (!permitted) {
              cb.checked = false;
            } else if (resetToDefaults) {
              cb.checked = true;
            }
            if (cb.parentElement) {
              cb.parentElement.style.opacity = permitted ? "1" : "0.45";
            }
          });
        };
        syncRoleBoundaryCheckboxes(false);
        roleSelect?.addEventListener("change", () => syncRoleBoundaryCheckboxes(true));

        document.getElementById("edit-adm-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const btn = document.getElementById("ea-save-btn");
          const perms = Array.from(document.querySelectorAll(".ea-perm:checked:not(:disabled)")).map((el) => el.value);
          setBtnLoading(btn, true, "Updating...");
          try {
            await callFn("adminUpdateAdmin", {
              uid: a.uid,
              name: document.getElementById("ea-name").value.trim(),
              role: document.getElementById("ea-role").value,
              permissions: perms,
              disabled: document.getElementById("ea-disabled").checked
            });
            closeModal();
            showToast("Administrator updated.", "success");
            renderAdminsModule(container, currentAdmin);
          } catch (err) {
            showToast(getAdminErrorMessage(err), "error");
          } finally {
            setBtnLoading(btn, false);
          }
        });
      })
    );

    container.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const a = items.find((x) => x.uid === b.dataset.id);
        if (!a) return;
        if (!(await confirmAction({ title: "Remove Administrator", message: `Revoke admin access for ${a.email}?`, confirmText: "Remove" }))) return;
        try {
          await callFn("adminDeleteAdmin", { uid: a.uid });
          showToast("Administrator removed.", "success");
          renderAdminsModule(container, currentAdmin);
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        }
      })
    );
  } catch (err) {
    container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
  }
}

/* ==========================================================================
   14. ACTIVITY LOGS (Super Admin Only, Immutable)
   ========================================================================== */
export async function renderActivityLogsModule(container) {
  const state = { cursorStack: [null], pageIndex: 0, items: [], hasMore: false };

  async function loadPage() {
    container.innerHTML = `<div class="panel">Loading activity logs...</div>`;
    try {
      const res = await fetchPaginatedCollection("activityLogs", {
        orderField: "timestamp",
        orderDir: "desc",
        pageSize: 20,
        cursorDoc: state.cursorStack[state.pageIndex]
      });
      state.items = res.items;
      state.hasMore = res.hasMore;
      if (res.hasMore && res.lastDoc) {
        state.cursorStack[state.pageIndex + 1] = res.lastDoc;
      }

      container.innerHTML = `
        <div class="panel">
          <div class="panel-header">
            <h2>Admin Activity Logs (Immutable Audit Trail — Page ${state.pageIndex + 1})</h2>
          </div>
          ${
            state.items.length
              ? `<div class="table-wrap">
                  <table>
                    <thead><tr><th>Timestamp</th><th>Administrator</th><th>Role</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
                    <tbody>
                      ${state.items
                        .map(
                          (l) => `
                        <tr>
                          <td>${formatDateTime(l.timestamp)}</td>
                          <td>${escapeHtml(l.adminEmail || l.adminUid)}</td>
                          <td><span class="badge badge-info">${escapeHtml(l.adminRole || "-")}</span></td>
                          <td><strong>${escapeHtml(l.action)}</strong></td>
                          <td>${escapeHtml(l.entityType)} ${l.entityId ? `<code>${escapeHtml(l.entityId)}</code>` : ""}</td>
                          <td>${escapeHtml(l.details || "-")}</td>
                        </tr>
                      `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-box">No activity logs recorded yet.</div>`
          }
          <div class="pagination-bar">
            <span style="font-size:0.84rem;color:var(--text-muted);">Logs cannot be edited or deleted from the frontend.</span>
            <div style="display:flex;gap:0.5rem;">
              <button type="button" id="log-prev-btn" class="btn btn-sm btn-outline" ${state.pageIndex === 0 ? "disabled" : ""}>Previous</button>
              <button type="button" id="log-next-btn" class="btn btn-sm btn-outline" ${!state.hasMore ? "disabled" : ""}>Next</button>
            </div>
          </div>
        </div>
      `;

      document.getElementById("log-prev-btn")?.addEventListener("click", () => {
        if (state.pageIndex > 0) {
          state.pageIndex--;
          loadPage();
        }
      });
      document.getElementById("log-next-btn")?.addEventListener("click", () => {
        if (state.hasMore) {
          state.pageIndex++;
          loadPage();
        }
      });
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${escapeHtml(getAdminErrorMessage(err))}</div>`;
    }
  }

  await loadPage();
}

/* ==========================================================================
   15. SECURITY SETTINGS
   ========================================================================== */
export async function renderSecurityModule(container, currentAdmin) {
  container.innerHTML = `
    <div class="panel">
      <div class="panel-header">
        <h2>Security &amp; Session Status</h2>
      </div>
      <div class="form-grid form-grid-2">
        <div class="stat-card">
          <div class="stat-label">Authenticated Admin</div>
          <div style="font-weight:700;font-size:1.05rem;">${escapeHtml(currentAdmin.name)}</div>
          <div style="font-size:0.86rem;color:var(--text-muted);">${escapeHtml(currentAdmin.email)}</div>
          <div style="font-size:0.78rem;color:var(--text-muted);margin-top:0.3rem;">UID: <code>${escapeHtml(currentAdmin.uid)}</code></div>
        </div>
        <div class="stat-card gold-top">
          <div class="stat-label">Verified Backend Role</div>
          <div style="font-weight:800;font-size:1.15rem;color:var(--dark-red);">${escapeHtml(currentAdmin.role)}</div>
          <div style="font-size:0.82rem;color:var(--text-muted);margin-top:0.3rem;">
            Verified via Firebase Auth Custom Claims &amp; Firestore <code>admins</code> policy.
          </div>
        </div>
      </div>

      <div style="margin-top:1.25rem;display:flex;flex-wrap:wrap;gap:0.75rem;">
        <button type="button" id="sec-reset-pw-btn" class="btn btn-primary">Send Password Reset Email</button>
        <button type="button" id="sec-test-cloudinary-btn" class="btn btn-outline">Test Cloudinary Signed Upload Config</button>
      </div>

      <div id="sec-cloudinary-status" class="alert alert-warning hidden" style="margin-top:1rem;"></div>

      <div style="margin-top:1.5rem;">
        <h3 style="color:var(--dark-red);font-size:1rem;">Active Security Protections</h3>
        <ul style="padding-left:1.2rem;font-size:0.9rem;color:var(--text-muted);display:grid;gap:0.4rem;">
          <li>Public website cannot read private student records, applications, certificates, contact messages, or admin accounts.</li>
          <li>Admin role assignment, modification, and deletion require server-side Super Admin verification.</li>
          <li>Cloudinary API secrets are stored exclusively in Firebase Cloud Functions environment variables.</li>
          <li>Activity logs are append-only via Cloud Functions and cannot be edited or deleted by clients.</li>
        </ul>
      </div>
    </div>
  `;

  document.getElementById("sec-reset-pw-btn")?.addEventListener("click", async () => {
    try {
      await resetAdminPassword(currentAdmin.email);
      showToast(`Password reset email sent to ${currentAdmin.email}.`, "success");
    } catch (err) {
      showToast(getAdminErrorMessage(err), "error");
    }
  });

  document.getElementById("sec-test-cloudinary-btn")?.addEventListener("click", async () => {
    const box = document.getElementById("sec-cloudinary-status");
    try {
      const sig = await callFn("getCloudinaryUploadSignature", { folder: "gallery" });
      box.className = "alert alert-success";
      box.innerHTML = `Cloudinary signed upload is configured and working (Cloud Name: <strong>${escapeHtml(
        sig.cloudName
      )}</strong>, Folder: <code>${escapeHtml(sig.folder)}</code>).`;
      box.classList.remove("hidden");
    } catch (err) {
      box.className = "alert alert-warning";
      box.innerHTML = `${escapeHtml(getAdminErrorMessage(err))}`;
      box.classList.remove("hidden");
    }
  });
}
