import {
  callFn,
  deleteEntity,
  fetchCollectionList,
  fetchPaginatedCollection,
  fetchSiteSettings,
  getAdminErrorMessage,
  saveEntity
} from "../admin-service.js";
import {
  closeModal,
  confirmAction,
  escapeHtml,
  exportToCsv,
  formatDateOnly,
  mountImageUploader,
  openModal,
  printHtmlDocument,
  sanitizeUrl,
  setBtnLoading,
  showToast
} from "../admin-ui.js";

const APP_STATUSES = [
  "Submitted",
  "Under Review",
  "Contact Required",
  "Approved",
  "Rejected",
  "Admission Confirmed"
];

function formatInr(num) {
  return `₹${Number(num || 0).toLocaleString("en-IN")}`;
}

function openOfficialFeeReceipt({ student, fee, summary = {}, settings = {} }) {
  const fallbackLogo = new URL("favicon.svg", window.location.href).href;
  const logoSrc = sanitizeUrl(settings.logoUrl || "", fallbackLogo);
  const instName = escapeHtml(settings.instituteName || "ASHA COMPUTER EDUCATION CENTER");
  const certLine = escapeHtml(settings.certification || "AN ISO 9001:2015 Certified");
  const nitiLine = escapeHtml(settings.nitiAayogId || "BR/2022/0304927");
  const addrLine = escapeHtml(settings.address || "Shankar Talkies Road, Tajpur, Samastipur, Bihar – 848130");
  const phoneLine = escapeHtml(settings.phone || "9525969744");
  const emailLine = escapeHtml(settings.email || "rahulkumar201@gmail.com");
  const directorName = escapeHtml(settings.directorName || "Rahul Kumar");
  const roleLabel = escapeHtml(settings.founderRoleLabel || "Founder & Chairman");

  const win = window.open("", "_blank", "width=820,height=740");
  if (!win) {
    showToast("Popup blocked. Allow popups to print or download receipt.", "error");
    return;
  }

  win.document.write(`<!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8" />
    <title>Fee Receipt - ${escapeHtml(fee.receiptNumber || student.name || "Student")}</title>
    <style>
      *{box-sizing:border-box;}
      body{font-family:Arial,Helvetica,sans-serif;margin:0;padding:24px;color:#1f1a1a;background:#fff;}
      .rcpt-box{max-width:760px;margin:0 auto;border:2.5px solid #B5121B;border-radius:12px;overflow:hidden;}
      .rcpt-head{display:flex;align-items:center;gap:16px;padding:18px 22px;background:linear-gradient(135deg,#5a0b10,#B5121B);color:#fff;border-bottom:4px solid #D4AF37;}
      .rcpt-logo{width:68px;height:68px;border-radius:10px;object-fit:contain;background:#fff;padding:4px;border:2px solid #F4C542;flex-shrink:0;}
      .rcpt-head h1{margin:0;font-size:20px;color:#F4C542;letter-spacing:0.4px;}
      .rcpt-head p{margin:3px 0 0;font-size:12px;color:#fff8e8;}
      .rcpt-sub{display:flex;justify-content:space-between;align-items:center;padding:10px 22px;background:#FFF8E8;border-bottom:1px solid #ead8af;font-size:13px;}
      .rcpt-sub strong{color:#7A1017;font-size:14px;}
      .rcpt-body{padding:18px 22px;}
      .meta-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;margin-bottom:16px;font-size:13px;}
      .meta-grid div{padding:5px 0;border-bottom:1px dashed #e6dcc8;}
      table{width:100%;border-collapse:collapse;margin-top:8px;font-size:13px;}
      th,td{border:1px solid #d9ceba;padding:9px 11px;text-align:left;}
      th{background:#7A1017;color:#fff;}
      .tot-row td{background:#FFF8E8;font-weight:700;font-size:14px;}
      .rcpt-foot{display:flex;justify-content:space-between;align-items:flex-end;margin-top:26px;padding-top:14px;border-top:1px solid #e6dcc8;font-size:12px;}
      .sign-box{text-align:center;min-width:190px;}
      .sign-line{border-top:1.5px solid #444;padding-top:5px;margin-top:28px;font-weight:700;color:#7A1017;}
      .no-print{text-align:center;margin-top:14px;}
      .no-print button{padding:9px 18px;background:#B5121B;color:#fff;border:0;border-radius:6px;font-weight:700;cursor:pointer;}
      @media print{.no-print{display:none;}body{padding:0;}}
    </style>
  </head>
  <body>
    <div class="rcpt-box">
      <div class="rcpt-head">
        <img src="${logoSrc}" alt="${instName} Logo" class="rcpt-logo" />
        <div>
          <h1>${instName}</h1>
          <p>${certLine} &bull; NITI Aayog ID: ${nitiLine}</p>
          <p>${addrLine} | Phone: ${phoneLine} | ${emailLine}</p>
        </div>
      </div>
      <div class="rcpt-sub">
        <strong>OFFICIAL FEE RECEIPT</strong>
        <span>Receipt No.: <strong>${escapeHtml(fee.receiptNumber || "N/A")}</strong> &nbsp;|&nbsp; Date: <strong>${escapeHtml(formatDateOnly(fee.paidDate || fee.createdAt) || "-")}</strong></span>
      </div>
      <div class="rcpt-body">
        <div class="meta-grid">
          <div><strong>Student Name:</strong> ${escapeHtml(student.name || fee.studentName || "-")}</div>
          <div><strong>Father's Name:</strong> ${escapeHtml(student.fatherName || "-")}</div>
          <div><strong>Application / Roll No.:</strong> ${escapeHtml(student.applicationNumber || "-")} ${student.rollNumber ? `/ Roll: ${escapeHtml(student.rollNumber)}` : ""}</div>
          <div><strong>Course:</strong> ${escapeHtml(student.courseName || fee.courseName || "-")}</div>
          <div><strong>Mobile No.:</strong> ${escapeHtml(student.mobileNumber || "-")}</div>
          <div><strong>Batch:</strong> ${escapeHtml(student.batch || "Regular")}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th>Fee Description</th>
              <th>Month / Period</th>
              <th>Mode</th>
              <th>Status</th>
              <th>Amount Paid</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>${escapeHtml(fee.feeType || "Monthly Fee")}</td>
              <td>${escapeHtml(fee.feeMonth || "-")}</td>
              <td>${escapeHtml(fee.paymentMode || "Cash")}</td>
              <td>${escapeHtml(fee.status || "Paid")}</td>
              <td><strong>${formatInr(fee.amountPaid)}</strong></td>
            </tr>
            <tr class="tot-row">
              <td colspan="3">Total Course Fee: ${formatInr(summary.totalCourseFee)} &nbsp;|&nbsp; Total Paid So Far: ${formatInr(summary.totalPaid)}</td>
              <td colspan="2" style="color:#B5121B;">Balance Due: ${formatInr(fee.dueAmountAfter ?? summary.totalDue)}</td>
            </tr>
          </tbody>
        </table>
        ${fee.remarks ? `<p style="font-size:12.5px;margin:10px 0 0;color:#444;"><strong>Remarks:</strong> ${escapeHtml(fee.remarks)}</p>` : ""}
        <div class="rcpt-foot">
          <div>
            <div>Computer-generated official fee receipt.</div>
            <div>Verify online anytime at Student Portal.</div>
          </div>
          <div class="sign-box">
            <div class="sign-line">${directorName}<br /><span style="font-weight:400;color:#555;">${roleLabel}</span></div>
          </div>
        </div>
      </div>
    </div>
    <div class="no-print"><button onclick="window.print()">Print / Save PDF Receipt</button></div>
    <script>window.onload=()=>setTimeout(()=>window.print(),300);</script>
  </body>
  </html>`);
  win.document.close();
}

function appStatusBadge(status) {
  if (status === "Approved" || status === "Admission Confirmed") return "badge-success";
  if (status === "Rejected") return "badge-danger";
  if (status === "Under Review" || status === "Contact Required") return "badge-warning";
  return "badge-info";
}

/* ==========================================================================
   9. STUDENT MANAGEMENT (Paginated, Search, Filter, CSV, Print)
   ========================================================================== */
export async function renderStudentsModule(container) {
  const state = {
    cursorStack: [null],
    pageIndex: 0,
    items: [],
    hasMore: false,
    search: "",
    statusFilter: ""
  };

  async function loadPage() {
    container.innerHTML = `<div class="panel">Loading students...</div>`;
    try {
      const whereClauses = state.statusFilter ? [["status", "==", state.statusFilter]] : [];
      const res = await fetchPaginatedCollection("students", {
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

  function filteredItems() {
    const q = state.search.trim().toLowerCase();
    if (!q) return state.items;
    return state.items.filter((s) =>
      [
        s.name,
        s.applicationNumber,
        s.mobileNumber,
        s.email,
        s.courseName,
        formatDateOnly(s.registrationDate || s.createdAt)
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }

  async function openDirectAdmissionModal() {
    let courses = [];
    try {
      courses = await fetchCollectionList("courses", { orderField: "order", orderDir: "asc", maxItems: 60 });
    } catch {
      courses = [];
    }
    const courseOpts = courses.length
      ? courses
          .map(
            (c) =>
              `<option value="${escapeHtml(c.id)}" data-name="${escapeHtml(c.name || "")}">${escapeHtml(
                c.name
              )}${c.fullName ? ` – ${escapeHtml(c.fullName)}` : ""}</option>`
          )
          .join("")
      : `<option value="">-- Enter Course Below --</option>`;

    openModal(
      "Direct Student Admission (Chairman / Super Admin)",
      `
        <form id="direct-admit-form" class="form-grid form-grid-2">
          <div class="form-group">
            <label class="form-label">Student Full Name *</label>
            <input id="da-name" class="form-control" required />
          </div>
          <div class="form-group">
            <label class="form-label">Father's Name *</label>
            <input id="da-father" class="form-control" required />
          </div>
          <div class="form-group">
            <label class="form-label">10-Digit Mobile Number *</label>
            <input id="da-mobile" class="form-control" inputmode="numeric" required />
          </div>
          <div class="form-group">
            <label class="form-label">WhatsApp Number</label>
            <input id="da-wa" class="form-control" inputmode="numeric" />
          </div>
          <div class="form-group">
            <label class="form-label">Select Course *</label>
            <select id="da-course-sel" class="form-control">
              <option value="">-- Select Published Course --</option>
              ${courseOpts}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Or Course Name *</label>
            <input id="da-course-name" class="form-control" placeholder="e.g., ADCA" required />
          </div>
          <div class="form-group">
            <label class="form-label">Batch Timing</label>
            <input id="da-batch" class="form-control" placeholder="e.g., Morning 8 AM" />
          </div>
          <div class="form-group">
            <label class="form-label">Roll Number</label>
            <input id="da-roll" class="form-control" placeholder="e.g., ASHA-01" />
          </div>
          <div class="form-group">
            <label class="form-label">Qualification</label>
            <input id="da-qual" class="form-control" placeholder="e.g., 12th / Graduate" />
          </div>
          <div class="form-group">
            <label class="form-label">Full Address</label>
            <input id="da-addr" class="form-control" placeholder="Village, Post, District" />
          </div>

          <div class="form-group full" style="border-top:1.5px solid var(--admin-border);padding-top:0.75rem;margin-top:0.25rem;">
            <strong style="color:var(--dark-red);">Fee Structure &amp; Admission Payment</strong>
          </div>
          <div class="form-group">
            <label class="form-label">Total Course Fee (₹)</label>
            <input id="da-total-fee" type="number" min="0" class="form-control" value="0" />
          </div>
          <div class="form-group">
            <label class="form-label">Monthly Fee (₹)</label>
            <input id="da-monthly-fee" type="number" min="0" class="form-control" value="0" />
          </div>
          <div class="form-group">
            <label class="form-label">Admission Fee Paid Today (₹)</label>
            <input id="da-paid-now" type="number" min="0" class="form-control" value="0" />
          </div>
          <div class="form-group">
            <label class="form-label">Payment Mode</label>
            <select id="da-pay-mode" class="form-control">
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Card">Card</option>
            </select>
          </div>

          <div class="form-group full" style="border-top:1.5px solid var(--admin-border);padding-top:0.75rem;margin-top:0.25rem;">
            <strong style="color:var(--dark-red);">Student Portal Login Credentials (Create Now so Student Can Log In)</strong>
          </div>
          <div class="form-group">
            <label class="form-label">Student Portal Email</label>
            <input id="da-email" type="email" class="form-control" placeholder="student@example.com" />
          </div>
          <div class="form-group">
            <label class="form-label">Portal Password (min 6 chars)</label>
            <input id="da-pass" type="text" class="form-control" placeholder="Assign password for student login" />
          </div>

          <div class="form-group full">
            <button type="submit" id="da-save-btn" class="btn btn-primary">Confirm Direct Admission &amp; Create Account</button>
          </div>
        </form>
      `
    );

    const selEl = document.getElementById("da-course-sel");
    const nameEl = document.getElementById("da-course-name");
    selEl?.addEventListener("change", () => {
      const opt = selEl.options[selEl.selectedIndex];
      if (opt?.dataset?.name) nameEl.value = opt.dataset.name;
    });

    document.getElementById("direct-admit-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fullName = document.getElementById("da-name").value.trim();
      const fatherName = document.getElementById("da-father").value.trim();
      const mobileNumber = document.getElementById("da-mobile").value.trim();
      const courseName = nameEl.value.trim();
      if (!fullName || !mobileNumber || !courseName) {
        return showToast("Student Name, Mobile Number, and Course Name are required.", "error");
      }

      const btn = document.getElementById("da-save-btn");
      setBtnLoading(btn, true, "Admitting Student...");
      try {
        const res = await callFn("adminDirectAdmitStudent", {
          fullName,
          fatherName,
          mobileNumber,
          whatsappNumber: document.getElementById("da-wa").value.trim(),
          email: document.getElementById("da-email").value.trim(),
          password: document.getElementById("da-pass").value,
          courseId: selEl.value || "",
          courseName,
          batch: document.getElementById("da-batch").value.trim(),
          rollNumber: document.getElementById("da-roll").value.trim(),
          qualification: document.getElementById("da-qual").value.trim(),
          address: document.getElementById("da-addr").value.trim(),
          totalCourseFee: Number(document.getElementById("da-total-fee").value || 0),
          monthlyFee: Number(document.getElementById("da-monthly-fee").value || 0),
          admissionFeePaid: Number(document.getElementById("da-paid-now").value || 0),
          paymentMode: document.getElementById("da-pay-mode").value
        });
        closeModal();
        showToast(
          `Admitted! App No: ${res.applicationNumber}${res.receiptNumber ? ` | Receipt: ${res.receiptNumber}` : ""}`,
          "success"
        );
        state.pageIndex = 0;
        state.cursorStack = [null];
        loadPage();
      } catch (err) {
        showToast(getAdminErrorMessage(err), "error");
      } finally {
        setBtnLoading(btn, false);
      }
    });
  }

  async function openFeesModal(s) {
    openModal(`Fees & Monthly Receipts: ${s.name}`, `<div class="empty-state">Loading fee ledger...</div>`);
    try {
      const [data, siteSettings] = await Promise.all([
        callFn("adminManageStudentFee", { action: "list", studentDocId: s.id }),
        fetchSiteSettings()
      ]);

      let summary = data.feeSummary || { totalCourseFee: 0, monthlyFee: 0, totalPaid: 0, totalDue: 0 };
      let fees = data.fees || [];

      const renderFeeModalContent = () => {
        const currentMonth = new Date().toISOString().slice(0, 7);
        const bodyEl = document.querySelector(".modal-body");
        if (!bodyEl) return;
        bodyEl.innerHTML = `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:0.65rem;margin-bottom:1rem;">
            <div style="padding:0.75rem;border-radius:10px;background:#FFF8E8;border:1px solid #ead8af;">
              <div style="font-size:0.74rem;color:var(--text-muted);font-weight:700;">Total Course Fee</div>
              <strong style="font-size:1.05rem;color:var(--dark-red);">${formatInr(summary.totalCourseFee)}</strong>
            </div>
            <div style="padding:0.75rem;border-radius:10px;background:#FFF8E8;border:1px solid #ead8af;">
              <div style="font-size:0.74rem;color:var(--text-muted);font-weight:700;">Monthly Fee</div>
              <strong style="font-size:1.05rem;color:var(--dark-red);">${formatInr(summary.monthlyFee)}</strong>
            </div>
            <div style="padding:0.75rem;border-radius:10px;background:#EEFAF2;border:1px solid #b8e3c7;">
              <div style="font-size:0.74rem;color:#0D8043;font-weight:700;">Total Paid</div>
              <strong style="font-size:1.05rem;color:#0D8043;">${formatInr(summary.totalPaid)}</strong>
            </div>
            <div style="padding:0.75rem;border-radius:10px;background:#FFF1F1;border:1px solid #f0c2c2;">
              <div style="font-size:0.74rem;color:#B5121B;font-weight:700;">Balance Due</div>
              <strong style="font-size:1.05rem;color:#B5121B;">${formatInr(summary.totalDue)}</strong>
            </div>
          </div>

          <form id="fee-plan-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:0.6rem;align-items:end;padding:0.85rem;background:#FAF6EE;border:1px solid var(--admin-border);border-radius:10px;margin-bottom:1rem;">
            <div>
              <label class="form-label" style="font-size:0.76rem;">Total Fee (₹)</label>
              <input id="fp-total" type="number" min="0" class="form-control" value="${summary.totalCourseFee}" />
            </div>
            <div>
              <label class="form-label" style="font-size:0.76rem;">Monthly Fee (₹)</label>
              <input id="fp-monthly" type="number" min="0" class="form-control" value="${summary.monthlyFee}" />
            </div>
            <div>
              <label class="form-label" style="font-size:0.76rem;">Current Due Override (₹)</label>
              <input id="fp-due" type="number" min="0" class="form-control" value="${summary.totalDue}" />
            </div>
            <div>
              <button type="submit" id="fp-save-btn" class="btn btn-sm btn-gold" style="width:100%;">Update Fee Plan / Due</button>
            </div>
          </form>

          <form id="fee-entry-form" class="form-grid form-grid-2" style="padding:0.85rem;border:1px solid var(--admin-border);border-radius:10px;margin-bottom:1rem;background:#fff;">
            <div class="form-group full" style="margin-bottom:0.2rem;"><strong style="color:var(--dark-red);">Record Monthly Payment / Due Entry</strong></div>
            <div class="form-group">
              <label class="form-label">Fee Type</label>
              <select id="fe-type" class="form-control">
                <option value="Monthly Fee">Monthly Fee</option>
                <option value="Admission Fee">Admission Fee</option>
                <option value="Exam / Registration Fee">Exam / Registration Fee</option>
                <option value="Certificate Fee">Certificate Fee</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Month (YYYY-MM or Text)</label>
              <input id="fe-month" class="form-control" value="${currentMonth}" placeholder="e.g., 2026-12" />
            </div>
            <div class="form-group">
              <label class="form-label">Amount Paid (₹) *</label>
              <input id="fe-paid" type="number" min="0" class="form-control" value="${summary.monthlyFee || 0}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Balance Due After Payment (₹)</label>
              <input id="fe-due-after" type="number" min="0" class="form-control" value="${Math.max(0, Number(summary.totalDue || 0) - Number(summary.monthlyFee || 0))}" />
            </div>
            <div class="form-group">
              <label class="form-label">Payment Mode</label>
              <select id="fe-mode" class="form-control">
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Card">Card</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Date</label>
              <input id="fe-date" type="date" class="form-control" value="${new Date().toISOString().slice(0, 10)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Status</label>
              <select id="fe-status" class="form-control">
                <option value="Paid">Paid</option>
                <option value="Partial">Partial</option>
                <option value="Due">Due (Unpaid Reminder)</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Remarks</label>
              <input id="fe-remarks" class="form-control" placeholder="Optional note" />
            </div>
            <div class="form-group full">
              <button type="submit" id="fe-add-btn" class="btn btn-primary btn-sm">Save Payment &amp; Generate Receipt</button>
            </div>
          </form>

          <h4 style="margin:0 0 0.5rem;color:var(--dark-red);">Fee Ledger &amp; Receipts (${fees.length})</h4>
          ${
            fees.length
              ? `<div class="table-wrap">
                  <table>
                    <thead><tr><th>Receipt No.</th><th>Type / Month</th><th>Paid</th><th>Due Left</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                      ${fees
                        .map(
                          (f) => `
                        <tr>
                          <td><strong>${escapeHtml(f.receiptNumber || "-")}</strong></td>
                          <td>${escapeHtml(f.feeType)} ${f.feeMonth ? `(${escapeHtml(f.feeMonth)})` : ""}</td>
                          <td><strong>${formatInr(f.amountPaid)}</strong></td>
                          <td>${formatInr(f.dueAmountAfter)}</td>
                          <td>${escapeHtml(formatDateOnly(f.paidDate || f.createdAt))}</td>
                          <td><span class="badge ${f.status === "Paid" ? "badge-success" : f.status === "Due" ? "badge-danger" : "badge-warning"}">${escapeHtml(f.status)}</span></td>
                          <td>
                            <div style="display:flex;gap:0.35rem;">
                              <button type="button" class="btn btn-xs btn-gold fe-rcpt-btn" data-id="${escapeHtml(f.id)}">Receipt</button>
                              <button type="button" class="btn btn-xs btn-danger fe-del-btn" data-id="${escapeHtml(f.id)}">Del</button>
                            </div>
                          </td>
                        </tr>
                      `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-box">No fee payments recorded for this student yet.</div>`
          }
        `;

        document.getElementById("fee-plan-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const btn = document.getElementById("fp-save-btn");
          setBtnLoading(btn, true, "Saving...");
          try {
            const res = await callFn("adminManageStudentFee", {
              action: "updatePlan",
              studentDocId: s.id,
              totalCourseFee: Number(document.getElementById("fp-total").value || 0),
              monthlyFee: Number(document.getElementById("fp-monthly").value || 0),
              totalDue: Number(document.getElementById("fp-due").value || 0)
            });
            summary = res.feeSummary;
            s.totalCourseFee = summary.totalCourseFee;
            s.monthlyFee = summary.monthlyFee;
            s.totalPaid = summary.totalPaid;
            s.totalDue = summary.totalDue;
            showToast("Fee plan & dues updated.", "success");
            renderFeeModalContent();
            renderRows();
          } catch (err) {
            showToast(getAdminErrorMessage(err), "error");
          } finally {
            setBtnLoading(btn, false);
          }
        });

        document.getElementById("fee-entry-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const btn = document.getElementById("fe-add-btn");
          setBtnLoading(btn, true, "Recording...");
          try {
            const res = await callFn("adminManageStudentFee", {
              action: "addEntry",
              studentDocId: s.id,
              feeType: document.getElementById("fe-type").value,
              feeMonth: document.getElementById("fe-month").value.trim(),
              amountPaid: Number(document.getElementById("fe-paid").value || 0),
              dueAmountAfter: Number(document.getElementById("fe-due-after").value || 0),
              paymentMode: document.getElementById("fe-mode").value,
              paidDate: document.getElementById("fe-date").value,
              status: document.getElementById("fe-status").value,
              remarks: document.getElementById("fe-remarks").value.trim()
            });
            summary = res.feeSummary;
            fees = res.fees;
            s.totalPaid = summary.totalPaid;
            s.totalDue = summary.totalDue;
            showToast(
              res.receiptNumber ? `Recorded! Receipt: ${res.receiptNumber}` : "Fee entry saved.",
              "success"
            );
            renderFeeModalContent();
            renderRows();
          } catch (err) {
            showToast(getAdminErrorMessage(err), "error");
          } finally {
            setBtnLoading(btn, false);
          }
        });

        bodyEl.querySelectorAll(".fe-rcpt-btn").forEach((b) =>
          b.addEventListener("click", () => {
            const entry = fees.find((x) => x.id === b.dataset.id);
            if (entry) {
              openOfficialFeeReceipt({ student: s, fee: entry, summary, settings: siteSettings });
            }
          })
        );

        bodyEl.querySelectorAll(".fe-del-btn").forEach((b) =>
          b.addEventListener("click", async () => {
            if (!(await confirmAction({ title: "Delete Fee Entry", message: "Remove this fee record?", confirmText: "Delete" }))) return;
            try {
              const res = await callFn("adminManageStudentFee", {
                action: "deleteEntry",
                studentDocId: s.id,
                feeId: b.dataset.id
              });
              summary = res.feeSummary;
              fees = res.fees;
              s.totalPaid = summary.totalPaid;
              s.totalDue = summary.totalDue;
              showToast("Fee entry deleted.", "success");
              renderFeeModalContent();
              renderRows();
            } catch (err) {
              showToast(getAdminErrorMessage(err), "error");
            }
          })
        );
      };

      renderFeeModalContent();
    } catch (err) {
      showToast(getAdminErrorMessage(err), "error");
      closeModal();
    }
  }

  function openStudentCertificateModal(s) {
    const year = new Date().getFullYear();
    const suggestedCert = s.applicationNumber ? s.applicationNumber.replace("ASHA-", "ASHA-CERT-") : `ASHA-CERT-${year}-001`;
    const rand = crypto.getRandomValues(new Uint32Array(2));
    const suggestedVid = `VER-${rand[0].toString(36).toUpperCase().slice(0, 4)}-${rand[1].toString(36).toUpperCase().slice(0, 4)}`;

    openModal(
      `Course Completion & Certificate: ${s.name}`,
      `
        <form id="stu-cert-issue-form" class="form-grid form-grid-2">
          <div class="form-group full">
            <p class="form-help" style="margin:0;">
              Certificate becomes visible in the student's Student Portal immediately after the Chairman uploads/issues it here.
            </p>
          </div>
          <div class="form-group">
            <label class="form-label">Certificate Number *</label>
            <input id="sc-cert-num" class="form-control" value="${escapeHtml(suggestedCert)}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Verification ID *</label>
            <input id="sc-vid" class="form-control" value="${escapeHtml(suggestedVid)}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Issue Date *</label>
            <input id="sc-issue-date" type="date" class="form-control" value="${new Date().toISOString().slice(0, 10)}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Certificate Status</label>
            <select id="sc-status" class="form-control">
              <option value="Valid" selected>Valid (Visible to Student)</option>
              <option value="Pending">Pending</option>
              <option value="Revoked">Revoked</option>
            </select>
          </div>
          <div class="form-group full">
            <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
              <input id="sc-completed" type="checkbox" checked /> Mark Student's Course as Completed
            </label>
          </div>
          <div class="form-group full" id="sc-cert-upload-mount"></div>
          <div class="form-group full">
            <label class="form-label">Chairman Remarks (Optional)</label>
            <input id="sc-notes" class="form-control" placeholder="e.g., Successfully completed ADCA with Grade A" />
          </div>
          <div class="form-group full">
            <button type="submit" id="sc-issue-btn" class="btn btn-primary">Upload &amp; Issue Certificate to Student Portal</button>
          </div>
        </form>
      `
    );

    const certUp = mountImageUploader(document.getElementById("sc-cert-upload-mount"), {
      folder: "certificates",
      initialUrl: "",
      initialPublicId: "",
      label: "Upload Student Certificate Image *",
      recommendedSize: "1400 × 1000 px (Landscape A4 JPG/PNG)"
    });

    document.getElementById("stu-cert-issue-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const img = certUp.getValues();
      if (!img.url) {
        return showToast("Please upload the certificate image so student can view & download it.", "error");
      }
      const btn = document.getElementById("sc-issue-btn");
      setBtnLoading(btn, true, "Issuing Certificate...");
      try {
        const res = await callFn("adminManageStudentCertificate", {
          studentDocId: s.id,
          certificateNumber: document.getElementById("sc-cert-num").value.trim(),
          verificationId: document.getElementById("sc-vid").value.trim(),
          issueDate: document.getElementById("sc-issue-date").value,
          status: document.getElementById("sc-status").value,
          courseCompleted: document.getElementById("sc-completed").checked,
          imageUrl: img.url,
          imagePublicId: img.publicId,
          notes: document.getElementById("sc-notes").value.trim()
        });
        if (document.getElementById("sc-completed").checked) {
          s.status = "Completed";
          s.courseCompleted = true;
        }
        closeModal();
        showToast(`Certificate issued (${res.certificateNumber}) and unlocked in Student Portal!`, "success");
        renderRows();
      } catch (err) {
        showToast(getAdminErrorMessage(err), "error");
      } finally {
        setBtnLoading(btn, false);
      }
    });
  }

  function openStudentModal(s = {}) {
    openModal(
      s.id ? "Edit Student Record" : "Add Student Record",
      `
        <form id="stu-form" class="form-grid form-grid-2">
          <div class="form-group">
            <label class="form-label">Student Name *</label>
            <input id="st-name" class="form-control" value="${escapeHtml(s.name || "")}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Father's Name</label>
            <input id="st-father" class="form-control" value="${escapeHtml(s.fatherName || "")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Application Number</label>
            <input id="st-appno" class="form-control" value="${escapeHtml(s.applicationNumber || "")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Mobile Number *</label>
            <input id="st-mobile" class="form-control" value="${escapeHtml(s.mobileNumber || "")}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Email (for Student Portal)</label>
            <input id="st-email" type="email" class="form-control" value="${escapeHtml(s.email || "")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Course Name *</label>
            <input id="st-course" class="form-control" value="${escapeHtml(s.courseName || "")}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select id="st-status" class="form-control">
              ${["Active", "Completed", "Inactive"]
                .map((st) => `<option value="${st}" ${s.status === st ? "selected" : ""}>${st}</option>`)
                .join("")}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Batch</label>
            <input id="st-batch" class="form-control" value="${escapeHtml(s.batch || "")}" />
          </div>
          <div class="form-group">
            <label class="form-label">Roll Number</label>
            <input id="st-roll" class="form-control" value="${escapeHtml(s.rollNumber || "")}" />
          </div>
          <div class="form-group full">
            <label class="form-label">Address</label>
            <input id="st-addr" class="form-control" value="${escapeHtml(s.address || "")}" />
          </div>
          <div class="form-group full">
            <button type="submit" id="st-save-btn" class="btn btn-primary">Save Student</button>
          </div>
        </form>
      `
    );

    document.getElementById("stu-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("st-name").value.trim();
      const mobileNumber = document.getElementById("st-mobile").value.trim();
      const courseName = document.getElementById("st-course").value.trim();
      if (!name || !mobileNumber || !courseName) {
        return showToast("Name, Mobile Number, and Course are required.", "error");
      }
      const btn = document.getElementById("st-save-btn");
      setBtnLoading(btn, true, "Saving...");
      try {
        await saveEntity(
          "students",
          s.id || null,
          {
            name,
            fatherName: document.getElementById("st-father").value.trim(),
            applicationNumber: document.getElementById("st-appno").value.trim().toUpperCase(),
            mobileNumber,
            email: document.getElementById("st-email").value.trim().toLowerCase(),
            courseName,
            status: document.getElementById("st-status").value,
            batch: document.getElementById("st-batch").value.trim(),
            rollNumber: document.getElementById("st-roll").value.trim(),
            address: document.getElementById("st-addr").value.trim(),
            ...(s.id ? {} : { registrationDate: new Date().toISOString() })
          },
          `Saved student record: ${name}`
        );
        closeModal();
        showToast("Student record saved.", "success");
        loadPage();
      } catch (err) {
        showToast(getAdminErrorMessage(err), "error");
      } finally {
        setBtnLoading(btn, false);
      }
    });
  }

  function renderRows() {
    const tableMount = document.getElementById("stu-table-mount");
    const countEl = document.getElementById("stu-count-label");
    if (!tableMount) return;

    const visible = filteredItems();
    if (countEl) countEl.textContent = `Showing ${visible.length} records (Paginated 15/page)`;

    tableMount.innerHTML = visible.length
      ? `<div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student Name</th>
                <th>App / Roll No.</th>
                <th>Mobile &amp; Course</th>
                <th>Fees (Paid / Due)</th>
                <th>Portal Login</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${visible
                .map(
                  (s) => {
                    const loginBadge = s.uid
                      ? s.accountDisabled
                        ? `<span class="badge badge-danger">Disabled</span>`
                        : `<span class="badge badge-success">Active</span>`
                      : `<span class="badge badge-warning">Not Set</span>`;
                    const paidVal = Number(s.totalPaid || 0);
                    const dueVal = Number(s.totalDue || 0);
                    return `
                <tr>
                  <td>
                    <strong>${escapeHtml(s.name || "-")}</strong>
                    ${s.email ? `<div style="font-size:0.76rem;color:var(--text-muted);">${escapeHtml(s.email)}</div>` : ""}
                  </td>
                  <td>
                    <div>${escapeHtml(s.applicationNumber || "-")}</div>
                    ${s.rollNumber ? `<div style="font-size:0.75rem;color:var(--text-muted);">Roll: ${escapeHtml(s.rollNumber)}</div>` : ""}
                  </td>
                  <td>
                    <div>${escapeHtml(s.mobileNumber || "-")}</div>
                    <div style="font-size:0.76rem;color:var(--dark-red);font-weight:700;">${escapeHtml(s.courseName || "-")}</div>
                  </td>
                  <td>
                    <div style="font-size:0.8rem;">Paid: <strong style="color:#0D8043;">${formatInr(paidVal)}</strong></div>
                    <div style="font-size:0.8rem;">Due: <strong style="color:#B5121B;">${formatInr(dueVal)}</strong></div>
                  </td>
                  <td>${loginBadge}</td>
                  <td><span class="badge ${s.status === "Completed" ? "badge-success" : "badge-gold"}">${escapeHtml(s.status || "Active")}</span></td>
                  <td>
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <button type="button" class="btn btn-sm btn-outline view-btn" data-id="${escapeHtml(s.id)}">View</button>
                      <button type="button" class="btn btn-sm btn-outline edit-btn" data-id="${escapeHtml(s.id)}">Edit</button>
                      <button type="button" class="btn btn-sm btn-gold fees-btn" data-id="${escapeHtml(s.id)}">Fees &amp; Receipt</button>
                      <button type="button" class="btn btn-sm btn-outline cert-btn" data-id="${escapeHtml(s.id)}">Certificate</button>
                      <button type="button" class="btn btn-sm btn-outline login-btn" data-id="${escapeHtml(s.id)}">Login</button>
                      <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(s.id)}">Delete</button>
                    </div>
                  </td>
                </tr>
              `;
                  }
                )
                .join("")}
            </tbody>
          </table>
        </div>`
      : `<div class="empty-box">No student records found on this page.</div>`;

    tableMount.querySelectorAll(".view-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const s = state.items.find((x) => x.id === b.dataset.id);
        if (!s) return;
        openModal(
          `Student: ${s.name}`,
          `
            <div style="display:grid;gap:0.55rem;">
              <div><strong>Application No.:</strong> ${escapeHtml(s.applicationNumber || "-")}</div>
              <div><strong>Father's Name:</strong> ${escapeHtml(s.fatherName || "-")}</div>
              <div><strong>Mobile:</strong> ${escapeHtml(s.mobileNumber || "-")}</div>
              <div><strong>Email:</strong> ${escapeHtml(s.email || "-")}</div>
              <div><strong>Course:</strong> ${escapeHtml(s.courseName || "-")}</div>
              <div><strong>Batch / Roll:</strong> ${escapeHtml([s.batch, s.rollNumber].filter(Boolean).join(" / ") || "-")}</div>
              <div><strong>Status:</strong> ${escapeHtml(s.status || "Active")}</div>
              <div><strong>Address:</strong> ${escapeHtml(s.address || "-")}</div>
            </div>
          `,
          { small: true }
        );
      })
    );

    tableMount.querySelectorAll(".edit-btn").forEach((b) =>
      b.addEventListener("click", () => openStudentModal(state.items.find((x) => x.id === b.dataset.id)))
    );

    tableMount.querySelectorAll(".fees-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const s = state.items.find((x) => x.id === b.dataset.id);
        if (s) openFeesModal(s);
      })
    );

    tableMount.querySelectorAll(".cert-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const s = state.items.find((x) => x.id === b.dataset.id);
        if (s) openStudentCertificateModal(s);
      })
    );

    tableMount.querySelectorAll(".login-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const s = state.items.find((x) => x.id === b.dataset.id);
        if (!s) return;
        openModal(
          `Student Portal Login: ${s.name}`,
          `
            <form id="stu-login-mgr-form" class="form-grid">
              <div class="form-group">
                <label class="form-label">Student Email *</label>
                <input id="slm-email" type="email" class="form-control" value="${escapeHtml(s.email || "")}" required />
              </div>
              <div class="form-group">
                <label class="form-label">${s.uid ? "New Password (leave blank to keep current)" : "Initial Password (min 6 chars) *"}</label>
                <input id="slm-pass" type="password" class="form-control" ${s.uid ? "" : "required"} minlength="6" placeholder="Minimum 6 characters" />
              </div>
              <div class="form-group">
                <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
                  <input id="slm-disabled" type="checkbox" ${s.accountDisabled ? "checked" : ""} /> Disable Student Portal Access
                </label>
              </div>
              <div class="form-group">
                <button type="submit" id="slm-save-btn" class="btn btn-primary">Save Student Login</button>
              </div>
            </form>
          `,
          { small: true }
        );

        document.getElementById("stu-login-mgr-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const btn = document.getElementById("slm-save-btn");
          setBtnLoading(btn, true, "Updating Login...");
          try {
            const res = await callFn("adminManageStudentLogin", {
              studentDocId: s.id,
              email: document.getElementById("slm-email").value.trim(),
              password: document.getElementById("slm-pass").value,
              disabled: document.getElementById("slm-disabled").checked
            });
            s.uid = res.uid;
            s.email = res.email;
            s.accountDisabled = res.disabled;
            closeModal();
            showToast(res.disabled ? "Student login disabled." : "Student portal login active.", "success");
            renderRows();
          } catch (err) {
            showToast(getAdminErrorMessage(err), "error");
          } finally {
            setBtnLoading(btn, false);
          }
        });
      })
    );

    tableMount.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = state.items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        if (!(await confirmAction({ title: "Delete Student", message: `Delete student "${target.name}"?`, confirmText: "Delete" }))) return;
        try {
          await deleteEntity("students", target.id, `Deleted student: ${target.name}`);
          state.items = state.items.filter((x) => x.id !== target.id);
          showToast("Student deleted.", "success");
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
          <h2>Student Management (Page ${state.pageIndex + 1})</h2>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <button type="button" id="stu-export-btn" class="btn btn-outline">Export CSV</button>
            <button type="button" id="stu-print-btn" class="btn btn-outline">Print List</button>
            <button type="button" id="stu-direct-admit-btn" class="btn btn-gold">+ Direct Student Admission</button>
            <button type="button" id="stu-add-btn" class="btn btn-primary">+ Quick Add Student</button>
          </div>
        </div>

        <div class="toolbar">
          <div class="toolbar-filters">
            <input id="stu-search" class="form-control" style="max-width:300px;" placeholder="Search name, app no., mobile, course..." value="${escapeHtml(
              state.search
            )}" />
            <select id="stu-status-filter" class="form-control" style="max-width:200px;">
              <option value="">All Statuses</option>
              <option value="Active" ${state.statusFilter === "Active" ? "selected" : ""}>Active</option>
              <option value="Completed" ${state.statusFilter === "Completed" ? "selected" : ""}>Completed</option>
              <option value="Inactive" ${state.statusFilter === "Inactive" ? "selected" : ""}>Inactive</option>
            </select>
          </div>
        </div>

        <div id="stu-table-mount"></div>

        <div class="pagination-bar">
          <span id="stu-count-label" style="font-size:0.84rem;color:var(--text-muted);"></span>
          <div style="display:flex;gap:0.5rem;">
            <button type="button" id="stu-prev-btn" class="btn btn-sm btn-outline" ${state.pageIndex === 0 ? "disabled" : ""}>Previous</button>
            <button type="button" id="stu-next-btn" class="btn btn-sm btn-outline" ${!state.hasMore ? "disabled" : ""}>Next</button>
          </div>
        </div>
      </div>
    `;

    renderRows();

    document.getElementById("stu-search")?.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderRows();
    });

    document.getElementById("stu-status-filter")?.addEventListener("change", (e) => {
      state.statusFilter = e.target.value;
      state.pageIndex = 0;
      state.cursorStack = [null];
      loadPage();
    });

    document.getElementById("stu-prev-btn")?.addEventListener("click", () => {
      if (state.pageIndex > 0) {
        state.pageIndex--;
        loadPage();
      }
    });

    document.getElementById("stu-next-btn")?.addEventListener("click", () => {
      if (state.hasMore) {
        state.pageIndex++;
        loadPage();
      }
    });

    document.getElementById("stu-export-btn")?.addEventListener("click", () => {
      const visible = filteredItems();
      exportToCsv(
        "asha-students.csv",
        ["Student Name", "Application Number", "Mobile Number", "Email", "Course", "Registration Date", "Status"],
        visible.map((s) => [
          s.name || "",
          s.applicationNumber || "",
          s.mobileNumber || "",
          s.email || "",
          s.courseName || "",
          formatDateOnly(s.registrationDate || s.createdAt),
          s.status || ""
        ])
      );
    });

    document.getElementById("stu-print-btn")?.addEventListener("click", () => {
      const visible = filteredItems();
      printHtmlDocument(
        "Student Records",
        `<h2>Student Records</h2>
         <table>
           <thead><tr><th>Name</th><th>App No.</th><th>Mobile</th><th>Course</th><th>Date</th><th>Status</th></tr></thead>
           <tbody>${visible
             .map(
               (s) =>
                 `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(s.applicationNumber || "-")}</td><td>${escapeHtml(
                   s.mobileNumber || "-"
                 )}</td><td>${escapeHtml(s.courseName || "-")}</td><td>${formatDateOnly(
                   s.registrationDate || s.createdAt
                 )}</td><td>${escapeHtml(s.status || "Active")}</td></tr>`
             )
             .join("")}</tbody>
         </table>`
      );
    });

    document.getElementById("stu-direct-admit-btn")?.addEventListener("click", openDirectAdmissionModal);
    document.getElementById("stu-add-btn")?.addEventListener("click", () => openStudentModal());
  }

  await loadPage();
}

/* ==========================================================================
   10. ADMISSION APPLICATIONS MANAGEMENT
   ========================================================================== */
export async function renderApplicationsModule(container) {
  const state = {
    cursorStack: [null],
    pageIndex: 0,
    items: [],
    hasMore: false,
    statusFilter: "",
    search: ""
  };

  async function loadPage() {
    container.innerHTML = `<div class="panel">Loading admission applications...</div>`;
    try {
      const whereClauses = state.statusFilter ? [["status", "==", state.statusFilter]] : [];
      const res = await fetchPaginatedCollection("applications", {
        orderField: "submittedAt",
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

  function filteredItems() {
    const q = state.search.trim().toLowerCase();
    if (!q) return state.items;
    return state.items.filter((a) =>
      [a.applicationNumber, a.fullName, a.mobileNumber, a.courseName, a.status]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }

  function renderRows() {
    const tableMount = document.getElementById("app-table-mount");
    const countEl = document.getElementById("app-count-label");
    if (!tableMount) return;

    const visible = filteredItems();
    if (countEl) countEl.textContent = `Showing ${visible.length} applications`;

    tableMount.innerHTML = visible.length
      ? `<div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Application No.</th>
                <th>Student Name</th>
                <th>Mobile Number</th>
                <th>Course</th>
                <th>Application Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${visible
                .map(
                  (a) => `
                <tr>
                  <td><strong>${escapeHtml(a.applicationNumber || "-")}</strong></td>
                  <td>${escapeHtml(a.fullName || "-")}</td>
                  <td>${escapeHtml(a.mobileNumber || "-")}</td>
                  <td>${escapeHtml(a.courseName || "-")}</td>
                  <td>${formatDateOnly(a.submittedAt)}</td>
                  <td><span class="badge ${appStatusBadge(a.status)}">${escapeHtml(a.status || "Submitted")}</span></td>
                  <td>
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <button type="button" class="btn btn-sm btn-primary manage-btn" data-id="${escapeHtml(a.id)}">Manage</button>
                      <button type="button" class="btn btn-sm btn-outline print-btn" data-id="${escapeHtml(a.id)}">Print</button>
                      <button type="button" class="btn btn-sm btn-danger del-btn" data-id="${escapeHtml(a.id)}">Delete</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>`
      : `<div class="empty-box">No admission applications found.</div>`;

    tableMount.querySelectorAll(".manage-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const a = state.items.find((x) => x.id === b.dataset.id);
        if (!a) return;
        openModal(
          `Application ${a.applicationNumber}`,
          `
            <div style="display:grid;gap:0.45rem;background:var(--cream);padding:0.9rem;border-radius:8px;margin-bottom:1rem;font-size:0.88rem;">
              <div><strong>Student:</strong> ${escapeHtml(a.fullName)} (S/o / D/o ${escapeHtml(a.fatherName || "-")})</div>
              <div><strong>Mother:</strong> ${escapeHtml(a.motherName || "-")}</div>
              <div><strong>Mobile / WhatsApp:</strong> ${escapeHtml(a.mobileNumber)} / ${escapeHtml(a.whatsappNumber || "-")}</div>
              <div><strong>Email / DOB / Gender:</strong> ${escapeHtml(a.email || "-")} | ${escapeHtml(a.dob || "-")} | ${escapeHtml(a.gender || "-")}</div>
              <div><strong>Course:</strong> ${escapeHtml(a.courseName)}</div>
              <div><strong>Qualification:</strong> ${escapeHtml(a.qualification || "-")}</div>
              <div><strong>Address:</strong> ${escapeHtml(a.address || "-")}</div>
              <div><strong>Message:</strong> ${escapeHtml(a.message || "-")}</div>
            </div>
            <form id="app-status-form" class="form-grid">
              <div class="form-group">
                <label class="form-label">Update Application Status *</label>
                <select id="ap-status" class="form-control">
                  ${APP_STATUSES.map(
                    (s) => `<option value="${s}" ${a.status === s ? "selected" : ""}>${s}</option>`
                  ).join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Internal Admin Notes</label>
                <textarea id="ap-notes" rows="3" class="form-control">${escapeHtml(a.internalNotes || "")}</textarea>
              </div>
              <div class="form-group">
                <label style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
                  <input id="ap-sync-stu" type="checkbox" checked /> Create / Update Student Record when confirmed
                </label>
              </div>
              <div class="form-group">
                <button type="submit" id="ap-save-btn" class="btn btn-primary">Save Status Update</button>
              </div>
            </form>
          `
        );

        document.getElementById("app-status-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const btn = document.getElementById("ap-save-btn");
          setBtnLoading(btn, true, "Updating...");
          try {
            await callFn("adminUpdateApplicationStatus", {
              applicationId: a.id,
              status: document.getElementById("ap-status").value,
              internalNotes: document.getElementById("ap-notes").value.trim(),
              syncStudent: document.getElementById("ap-sync-stu").checked
            });
            closeModal();
            showToast("Application status updated securely.", "success");
            loadPage();
          } catch (err) {
            showToast(getAdminErrorMessage(err), "error");
          } finally {
            setBtnLoading(btn, false);
          }
        });
      })
    );

    tableMount.querySelectorAll(".print-btn").forEach((b) =>
      b.addEventListener("click", () => {
        const a = state.items.find((x) => x.id === b.dataset.id);
        if (!a) return;
        printHtmlDocument(
          `Application ${a.applicationNumber}`,
          `<h2>Admission Application: ${escapeHtml(a.applicationNumber)}</h2>
           <table>
             <tr><th>Full Name</th><td>${escapeHtml(a.fullName)}</td></tr>
             <tr><th>Father's Name</th><td>${escapeHtml(a.fatherName || "-")}</td></tr>
             <tr><th>Mobile Number</th><td>${escapeHtml(a.mobileNumber)}</td></tr>
             <tr><th>Course</th><td>${escapeHtml(a.courseName)}</td></tr>
             <tr><th>Qualification</th><td>${escapeHtml(a.qualification || "-")}</td></tr>
             <tr><th>Address</th><td>${escapeHtml(a.address || "-")}</td></tr>
             <tr><th>Application Date</th><td>${formatDateOnly(a.submittedAt)}</td></tr>
             <tr><th>Status</th><td>${escapeHtml(a.status)}</td></tr>
           </table>`
        );
      })
    );

    tableMount.querySelectorAll(".del-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const target = state.items.find((x) => x.id === b.dataset.id);
        if (!target) return;
        if (
          !(await confirmAction({
            title: "Delete Application",
            message: `Delete application ${target.applicationNumber} (${target.fullName})?`,
            confirmText: "Delete"
          }))
        ) {
          return;
        }
        try {
          await deleteEntity("applications", target.id, `Deleted application ${target.applicationNumber}`);
          state.items = state.items.filter((x) => x.id !== target.id);
          showToast("Application deleted.", "success");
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
          <h2>Admission Applications (Page ${state.pageIndex + 1})</h2>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <button type="button" id="app-export-btn" class="btn btn-outline">Export CSV</button>
            <button type="button" id="app-add-btn" class="btn btn-primary">+ New Application</button>
          </div>
        </div>

        <div class="toolbar">
          <div class="toolbar-filters">
            <input id="app-search" class="form-control" style="max-width:290px;" placeholder="Search app no., name, mobile, course..." value="${escapeHtml(
              state.search
            )}" />
            <select id="app-status-filter" class="form-control" style="max-width:210px;">
              <option value="">All Statuses</option>
              ${APP_STATUSES.map(
                (st) => `<option value="${st}" ${state.statusFilter === st ? "selected" : ""}>${st}</option>`
              ).join("")}
            </select>
          </div>
        </div>

        <div id="app-table-mount"></div>

        <div class="pagination-bar">
          <span id="app-count-label" style="font-size:0.84rem;color:var(--text-muted);"></span>
          <div style="display:flex;gap:0.5rem;">
            <button type="button" id="app-prev-btn" class="btn btn-sm btn-outline" ${state.pageIndex === 0 ? "disabled" : ""}>Previous</button>
            <button type="button" id="app-next-btn" class="btn btn-sm btn-outline" ${!state.hasMore ? "disabled" : ""}>Next</button>
          </div>
        </div>
      </div>
    `;

    renderRows();

    document.getElementById("app-search")?.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderRows();
    });
    document.getElementById("app-status-filter")?.addEventListener("change", (e) => {
      state.statusFilter = e.target.value;
      state.pageIndex = 0;
      state.cursorStack = [null];
      loadPage();
    });
    document.getElementById("app-prev-btn")?.addEventListener("click", () => {
      if (state.pageIndex > 0) {
        state.pageIndex--;
        loadPage();
      }
    });
    document.getElementById("app-next-btn")?.addEventListener("click", () => {
      if (state.hasMore) {
        state.pageIndex++;
        loadPage();
      }
    });

    document.getElementById("app-export-btn")?.addEventListener("click", () => {
      const visible = filteredItems();
      exportToCsv(
        "asha-applications.csv",
        ["Application Number", "Student Name", "Father Name", "Mobile", "Course", "Date", "Status"],
        visible.map((a) => [
          a.applicationNumber || "",
          a.fullName || "",
          a.fatherName || "",
          a.mobileNumber || "",
          a.courseName || "",
          formatDateOnly(a.submittedAt),
          a.status || ""
        ])
      );
    });

    document.getElementById("app-add-btn")?.addEventListener("click", async () => {
      let courses = [];
      try {
        courses = await fetchCollectionList("courses", { orderField: "order", orderDir: "asc", maxItems: 60 });
      } catch {
        courses = [];
      }

      const courseSelectHtml = courses.length
        ? `<select id="ma-course-select" class="form-control">
            ${courses.map((c) => `<option value="${escapeHtml(c.id)}" data-name="${escapeHtml(c.fullName || c.name)}">${escapeHtml(c.name)}${c.fullName && c.fullName !== c.name ? ` — ${escapeHtml(c.fullName)}` : ""}</option>`).join("")}
            <option value="__custom__">Other / Custom Course</option>
           </select>
           <input id="ma-course" class="form-control hidden" style="margin-top:0.4rem;" placeholder="Enter custom course name" />`
        : `<input id="ma-course" class="form-control" placeholder="e.g. ADCA" required />`;

      openModal(
        "Create Offline / Manual Application",
        `
          <form id="manual-app-form" class="form-grid form-grid-2">
            <div class="form-group">
              <label class="form-label">Full Name *</label>
              <input id="ma-name" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">Father's Name</label>
              <input id="ma-father" class="form-control" />
            </div>
            <div class="form-group">
              <label class="form-label">Mobile Number *</label>
              <input id="ma-mobile" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">Course *</label>
              ${courseSelectHtml}
            </div>
            <div class="form-group">
              <label class="form-label">Qualification</label>
              <input id="ma-qual" class="form-control" />
            </div>
            <div class="form-group">
              <label class="form-label">Initial Status</label>
              <select id="ma-status" class="form-control">
                ${APP_STATUSES.map((s) => `<option value="${s}">${s}</option>`).join("")}
              </select>
            </div>
            <div class="form-group full">
              <label class="form-label">Address</label>
              <input id="ma-addr" class="form-control" />
            </div>
            <div class="form-group full">
              <button type="submit" id="ma-save-btn" class="btn btn-primary">Generate Application Number &amp; Save</button>
            </div>
          </form>
        `
      );

      const sel = document.getElementById("ma-course-select");
      const customInp = document.getElementById("ma-course");
      sel?.addEventListener("change", () => {
        if (sel.value === "__custom__") {
          customInp?.classList.remove("hidden");
          customInp?.focus();
        } else {
          customInp?.classList.add("hidden");
        }
      });

      document.getElementById("manual-app-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        let courseId = null;
        let courseName = "";
        if (sel && sel.value !== "__custom__") {
          courseId = sel.value;
          courseName = sel.options[sel.selectedIndex]?.dataset?.name || "";
        } else {
          courseName = customInp?.value?.trim() || "";
        }

        const btn = document.getElementById("ma-save-btn");
        setBtnLoading(btn, true, "Generating...");
        try {
          const res = await callFn("adminCreateApplication", {
            fullName: document.getElementById("ma-name").value.trim(),
            fatherName: document.getElementById("ma-father").value.trim(),
            mobileNumber: document.getElementById("ma-mobile").value.trim(),
            courseId,
            courseName,
            qualification: document.getElementById("ma-qual").value.trim(),
            status: document.getElementById("ma-status").value,
            address: document.getElementById("ma-addr").value.trim()
          });
          closeModal();
          showToast(`Created Application ${res.applicationNumber}`, "success");
          loadPage();
        } catch (err) {
          showToast(getAdminErrorMessage(err), "error");
        } finally {
          setBtnLoading(btn, false);
        }
      });
    });
  }

  await loadPage();
}
