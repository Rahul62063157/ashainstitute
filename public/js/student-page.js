import { INSTITUTE_DEFAULTS, isFirebaseConfigured } from "./firebase-config.js";
import {
  awaitPendingStudentRegistration,
  fetchPublishedCollection,
  fetchStudentPortalData,
  getFriendlyErrorMessage,
  loginStudent,
  logoutStudent,
  observeStudentAuth,
  registerStudentAccount,
  sendStudentPasswordReset
} from "./firebase-service.js";
import { initSharedLayout } from "./layout.js";
import {
  clearAlert,
  escapeHtml,
  formatDate,
  openFirebaseSetupModal,
  sanitizeUrl,
  setButtonLoading,
  showAlert
} from "./ui.js";

let currentSiteSettings = { ...INSTITUTE_DEFAULTS };

function formatInr(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN")}`;
}

function openStudentFeeReceipt({ profile, fee, feeSummary, settings }) {
  const fallbackLogo = new URL("assets/favicon.svg", window.location.href).href;
  const logoSrc = sanitizeUrl(settings.logoUrl || "", fallbackLogo);
  const instName = escapeHtml(settings.instituteName || INSTITUTE_DEFAULTS.instituteName);
  const certLine = escapeHtml(settings.certification || INSTITUTE_DEFAULTS.certification);
  const nitiLine = escapeHtml(settings.nitiAayogId || INSTITUTE_DEFAULTS.nitiAayogId);
  const addrLine = escapeHtml(settings.address || INSTITUTE_DEFAULTS.address);
  const phoneLine = escapeHtml(settings.phone || INSTITUTE_DEFAULTS.phone);
  const emailLine = escapeHtml(settings.email || INSTITUTE_DEFAULTS.email);
  const directorName = escapeHtml(settings.directorName || INSTITUTE_DEFAULTS.directorName);
  const roleLabel = escapeHtml(settings.founderRoleLabel || "Founder & Chairman");

  const win = window.open("", "_blank", "width=820,height=740");
  if (!win) {
    alert("Popup blocked. Please allow popups in your browser to download or print your fee receipt.");
    return;
  }

  win.document.write(`<!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8" />
    <title>Fee Receipt - ${escapeHtml(fee.receiptNumber || profile.name || "Student")}</title>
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
        <span>Receipt No.: <strong>${escapeHtml(fee.receiptNumber || "N/A")}</strong> &nbsp;|&nbsp; Date: <strong>${escapeHtml(formatDate(fee.paidDate))}</strong></span>
      </div>
      <div class="rcpt-body">
        <div class="meta-grid">
          <div><strong>Student Name:</strong> ${escapeHtml(profile.name || "Student")}</div>
          <div><strong>Father's Name:</strong> ${escapeHtml(profile.fatherName || "-")}</div>
          <div><strong>Application / Roll No.:</strong> ${escapeHtml(profile.applicationNumber || "-")} ${profile.rollNumber ? `/ Roll: ${escapeHtml(profile.rollNumber)}` : ""}</div>
          <div><strong>Course:</strong> ${escapeHtml(profile.courseName || fee.courseName || "-")}</div>
          <div><strong>Mobile No.:</strong> ${escapeHtml(profile.mobileNumber || "-")}</div>
          <div><strong>Batch:</strong> ${escapeHtml(profile.batch || "Regular")}</div>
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
              <td colspan="3">Total Course Fee: ${formatInr(feeSummary.totalCourseFee)} &nbsp;|&nbsp; Total Paid So Far: ${formatInr(feeSummary.totalPaid)}</td>
              <td colspan="2" style="color:#B5121B;">Balance Due: ${formatInr(fee.dueAmountAfter ?? feeSummary.totalDue)}</td>
            </tr>
          </tbody>
        </table>
        ${fee.remarks ? `<p style="font-size:12.5px;margin:10px 0 0;color:#444;"><strong>Remarks:</strong> ${escapeHtml(fee.remarks)}</p>` : ""}
        <div class="rcpt-foot">
          <div>
            <div>Official digital fee receipt from ${instName}.</div>
            <div>For queries contact: ${phoneLine}</div>
          </div>
          <div class="sign-box">
            <div class="sign-line">${directorName}<br /><span style="font-weight:400;color:#555;">${roleLabel}</span></div>
          </div>
        </div>
      </div>
    </div>
    <div class="no-print"><button onclick="window.print()">Download / Print PDF Receipt</button></div>
    <script>window.onload=()=>setTimeout(()=>window.print(),300);</script>
  </body>
  </html>`);
  win.document.close();
}

document.addEventListener("DOMContentLoaded", async () => {
  const settings = await initSharedLayout("student", (updated) => {
    currentSiteSettings = updated;
  });
  currentSiteSettings = settings;

  const authView = document.getElementById("student-auth-view");
  const dashboardView = document.getElementById("student-dashboard-view");
  const disabledView = document.getElementById("student-disabled-view");
  const alertBox = document.getElementById("student-alert");

  if (!isFirebaseConfigured()) {
    if (authView) authView.classList.add("hidden");
    if (disabledView) {
      disabledView.classList.remove("hidden");
      disabledView.innerHTML = `
        <div class="empty-state">
          <h3>Firebase Configuration Required</h3>
          <p>Student login and portal require Firebase Authentication to be configured in <code>public/js/firebase-config.js</code>.</p>
          <button type="button" id="stu-setup-btn" class="btn btn-primary">View Setup Guide</button>
        </div>
      `;
      document.getElementById("stu-setup-btn")?.addEventListener("click", openFirebaseSetupModal);
    }
    return;
  }

  if (settings.studentAccountsEnabled === false) {
    if (authView) authView.classList.add("hidden");
    if (disabledView) {
      disabledView.classList.remove("hidden");
      disabledView.innerHTML = `
        <div class="empty-state">
          <h3>Student Portal Currently Disabled</h3>
          <p>Student account login is currently disabled by the institute. Please contact the office for assistance.</p>
          <a href="index.html#contact" class="btn btn-primary">Contact Institute</a>
        </div>
      `;
    }
    return;
  }

  bindLoginAndReset(alertBox);

  try {
    await observeStudentAuth(async (user) => {
      clearAlert(alertBox);
      if (user) {
        await awaitPendingStudentRegistration().catch(() => {});
        authView?.classList.add("hidden");
        dashboardView?.classList.remove("hidden");
        await loadStudentDashboard(user);
      } else {
        dashboardView?.classList.add("hidden");
        authView?.classList.remove("hidden");
      }
    });
  } catch (err) {
    showAlert(alertBox, "error", escapeHtml(getFriendlyErrorMessage(err)));
  }
});

function bindLoginAndReset(alertBox) {
  const loginForm = document.getElementById("student-login-form");
  const registerForm = document.getElementById("student-register-form");
  const resetForm = document.getElementById("student-reset-form");
  const showResetBtn = document.getElementById("show-reset-btn");
  const showRegisterBtn = document.getElementById("show-register-btn");
  const backToLoginBtn = document.getElementById("back-to-login-btn");
  const backFromRegBtn = document.getElementById("back-to-login-from-reg-btn");

  showResetBtn?.addEventListener("click", () => {
    clearAlert(alertBox);
    loginForm?.classList.add("hidden");
    registerForm?.classList.add("hidden");
    resetForm?.classList.remove("hidden");
  });

  showRegisterBtn?.addEventListener("click", () => {
    clearAlert(alertBox);
    loginForm?.classList.add("hidden");
    resetForm?.classList.add("hidden");
    registerForm?.classList.remove("hidden");
  });

  backToLoginBtn?.addEventListener("click", () => {
    clearAlert(alertBox);
    resetForm?.classList.add("hidden");
    registerForm?.classList.add("hidden");
    loginForm?.classList.remove("hidden");
  });

  backFromRegBtn?.addEventListener("click", () => {
    clearAlert(alertBox);
    registerForm?.classList.add("hidden");
    resetForm?.classList.add("hidden");
    loginForm?.classList.remove("hidden");
  });

  registerForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);

    const name = String(document.getElementById("reg-name")?.value || "").trim();
    const mobile = String(document.getElementById("reg-mobile")?.value || "").trim().replace(/\D/g, "").slice(-10);
    const email = String(document.getElementById("reg-email")?.value || "").trim();
    const password = String(document.getElementById("reg-password")?.value || "");
    const btn = document.getElementById("stu-register-btn");

    if (!name || name.length < 2) {
      showAlert(alertBox, "error", "Please enter your full name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      showAlert(alertBox, "error", "Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAlert(alertBox, "error", "Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      showAlert(alertBox, "error", "Password must be at least 6 characters.");
      return;
    }

    setButtonLoading(btn, true, "Creating Account...");
    try {
      await registerStudentAccount(name, email, password, mobile);
      registerForm.reset();
    } catch (err) {
      showAlert(alertBox, "error", escapeHtml(getFriendlyErrorMessage(err)));
    } finally {
      setButtonLoading(btn, false);
    }
  });

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);

    const email = String(document.getElementById("stu-email")?.value || "").trim();
    const password = String(document.getElementById("stu-password")?.value || "");
    const btn = document.getElementById("stu-login-btn");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAlert(alertBox, "error", "Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      showAlert(alertBox, "error", "Password must be at least 6 characters.");
      return;
    }

    setButtonLoading(btn, true, "Signing In...");
    try {
      await loginStudent(email, password);
    } catch (err) {
      showAlert(alertBox, "error", escapeHtml(getFriendlyErrorMessage(err)));
    } finally {
      setButtonLoading(btn, false);
    }
  });

  resetForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert(alertBox);

    const email = String(document.getElementById("reset-email")?.value || "").trim();
    const btn = document.getElementById("stu-reset-btn");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAlert(alertBox, "error", "Please enter your registered email address.");
      return;
    }

    setButtonLoading(btn, true, "Sending Reset Link...");
    try {
      await sendStudentPasswordReset(email);
      showAlert(
        alertBox,
        "success",
        "Password reset link sent! Please check your email inbox (and spam folder)."
      );
      resetForm.reset();
    } catch (err) {
      showAlert(alertBox, "error", escapeHtml(getFriendlyErrorMessage(err)));
    } finally {
      setButtonLoading(btn, false);
    }
  });

  document.getElementById("stu-logout-btn")?.addEventListener("click", async () => {
    await logoutStudent();
  });
}

async function loadStudentDashboard(user) {
  const summaryBox = document.getElementById("stu-summary-mount");
  const profileBox = document.getElementById("stu-profile-mount");
  const feesBox = document.getElementById("stu-fees-mount");
  const certsBox = document.getElementById("stu-certificates-mount");
  const appsBox = document.getElementById("stu-applications-mount");
  const coursesBox = document.getElementById("stu-courses-mount");
  const noticesBox = document.getElementById("stu-announcements-mount");

  if (profileBox) profileBox.innerHTML = `<p>Loading your profile...</p>`;
  if (feesBox) feesBox.innerHTML = `<p>Loading your fees &amp; receipts...</p>`;
  if (certsBox) certsBox.innerHTML = `<p>Checking certificates...</p>`;
  if (appsBox) appsBox.innerHTML = `<p>Loading your applications...</p>`;

  try {
    const [portalData, courses, announcements] = await Promise.all([
      fetchStudentPortalData(),
      fetchPublishedCollection("courses", { maxItems: 20 }).catch(() => []),
      fetchPublishedCollection("announcements", { maxItems: 6, sortBy: "date", sortDir: "desc" }).catch(() => [])
    ]);

    const profile = portalData?.profile || {};
    const apps = portalData?.applications || [];
    const fees = portalData?.fees || [];
    const feeSummary = portalData?.feeSummary || { totalCourseFee: 0, monthlyFee: 0, totalPaid: 0, totalDue: 0 };
    const certificates = portalData?.certificates || [];

    if (summaryBox) {
      summaryBox.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:0.9rem;">
          <div class="form-panel" style="padding:1rem;">
            <div style="font-size:0.76rem;text-transform:uppercase;color:var(--color-text-muted);font-weight:700;">Enrolled Course</div>
            <strong style="font-size:1.1rem;color:var(--color-dark-red);display:block;margin-top:0.2rem;">${escapeHtml(
              profile.courseName || apps[0]?.courseName || "Not Assigned"
            )}</strong>
          </div>
          <div class="form-panel" style="padding:1rem;">
            <div style="font-size:0.76rem;text-transform:uppercase;color:var(--color-text-muted);font-weight:700;">Course Status</div>
            <strong style="font-size:1.1rem;color:#0D8043;display:block;margin-top:0.2rem;">${escapeHtml(
              profile.courseCompleted || profile.status === "Completed" ? "Completed" : profile.status || "Active"
            )}</strong>
          </div>
          <div class="form-panel" style="padding:1rem;background:#F6FDF8;">
            <div style="font-size:0.76rem;text-transform:uppercase;color:#0D8043;font-weight:700;">Total Fees Paid</div>
            <strong style="font-size:1.25rem;color:#0D8043;display:block;margin-top:0.2rem;">${formatInr(feeSummary.totalPaid)}</strong>
          </div>
          <div class="form-panel" style="padding:1rem;background:#FFF7F7;">
            <div style="font-size:0.76rem;text-transform:uppercase;color:var(--color-primary-red);font-weight:700;">Remaining Dues</div>
            <strong style="font-size:1.25rem;color:var(--color-primary-red);display:block;margin-top:0.2rem;">${formatInr(feeSummary.totalDue)}</strong>
          </div>
        </div>
      `;
    }

    if (profileBox) {
      profileBox.innerHTML = `
        <div class="result-grid">
          <div class="result-field"><label>Name</label><strong>${escapeHtml(
            profile.name || user.displayName || "Student"
          )}</strong></div>
          <div class="result-field"><label>Father's Name</label><strong>${escapeHtml(
            profile.fatherName || "-"
          )}</strong></div>
          <div class="result-field"><label>Application No.</label><strong>${escapeHtml(
            profile.applicationNumber || "-"
          )}</strong></div>
          <div class="result-field"><label>Mobile</label><strong>${escapeHtml(
            profile.mobileNumber || "Not set"
          )}</strong></div>
          <div class="result-field"><label>Email</label><strong>${escapeHtml(
            profile.email || user.email || "-"
          )}</strong></div>
          <div class="result-field"><label>Batch / Roll No.</label><strong>${escapeHtml(
            [profile.batch, profile.rollNumber].filter(Boolean).join(" / ") || "Not assigned"
          )}</strong></div>
        </div>
      `;
    }

    if (feesBox) {
      const planBanner = `
        <div style="display:flex;flex-wrap:wrap;gap:0.8rem 1.6rem;padding:0.75rem 1rem;background:var(--color-cream);border:1px solid var(--color-border);border-radius:8px;margin-bottom:1rem;font-size:0.88rem;">
          <span><strong>Total Course Fee:</strong> ${formatInr(feeSummary.totalCourseFee)}</span>
          <span><strong>Monthly Fee:</strong> ${formatInr(feeSummary.monthlyFee)}</span>
          <span><strong>Total Paid:</strong> <strong style="color:#0D8043;">${formatInr(feeSummary.totalPaid)}</strong></span>
          <span><strong>Current Due:</strong> <strong style="color:#B5121B;">${formatInr(feeSummary.totalDue)}</strong></span>
        </div>
      `;
      if (!fees.length) {
        feesBox.innerHTML = `${planBanner}
          <div class="empty-state">
            <h3>No Fee Receipts Recorded Yet</h3>
            <p>Once your admission or monthly fee is updated by the Founder &amp; Chairman, your official fee receipts and dues will appear here.</p>
          </div>`;
      } else {
        feesBox.innerHTML = `${planBanner}
          <div style="display:grid;gap:0.75rem;">
            ${fees
              .map(
                (f) => `
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.75rem;padding:0.9rem 1rem;background:#fff;border:1px solid var(--color-border);border-radius:10px;">
                <div>
                  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.5rem;">
                    <strong style="color:var(--color-dark-red);">${escapeHtml(f.feeType)}${
                  f.feeMonth ? ` (${escapeHtml(f.feeMonth)})` : ""
                }</strong>
                    <span class="badge ${f.status === "Paid" ? "badge-success" : f.status === "Due" ? "badge-danger" : "badge-warning"}">${escapeHtml(f.status)}</span>
                  </div>
                  <div style="font-size:0.83rem;color:var(--color-text-muted);margin-top:0.25rem;">
                    Receipt: <strong>${escapeHtml(f.receiptNumber || "-")}</strong> &bull;
                    Paid: <strong style="color:#0D8043;">${formatInr(f.amountPaid)}</strong> &bull;
                    Due After: <strong>${formatInr(f.dueAmountAfter)}</strong> &bull;
                    Date: ${escapeHtml(formatDate(f.paidDate))} (${escapeHtml(f.paymentMode || "Cash")})
                  </div>
                </div>
                <button type="button" class="btn btn-sm btn-gold stu-rcpt-btn" data-fee-id="${escapeHtml(f.id)}">
                  Download / Print Receipt
                </button>
              </div>
            `
              )
              .join("")}
          </div>
        `;

        feesBox.querySelectorAll(".stu-rcpt-btn").forEach((btn) => {
          btn.addEventListener("click", () => {
            const feeEntry = fees.find((x) => x.id === btn.dataset.feeId);
            if (feeEntry) {
              openStudentFeeReceipt({
                profile,
                fee: feeEntry,
                feeSummary,
                settings: currentSiteSettings
              });
            }
          });
        });
      }
    }

    if (certsBox) {
      if (!certificates.length) {
        certsBox.innerHTML = `
          <div class="empty-state">
            <h3>Certificate Not Yet Uploaded</h3>
            <p>Your course certificate will unlock and appear here once your course is completed and issued by the Founder &amp; Chairman.</p>
          </div>
        `;
      } else {
        certsBox.innerHTML = `
          <div style="display:grid;gap:1.1rem;">
            ${certificates
              .map(
                (c) => `
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1rem;padding:1rem;background:var(--color-cream);border:1.5px solid var(--color-golden);border-radius:12px;align-items:center;">
                ${
                  c.imageUrl
                    ? `<a href="${sanitizeUrl(c.imageUrl)}" target="_blank" rel="noopener noreferrer" style="display:block;border-radius:8px;overflow:hidden;border:1px solid var(--color-border);">
                         <img src="${sanitizeUrl(c.imageUrl)}" alt="Certificate ${escapeHtml(c.certificateNumber)}" style="width:100%;max-height:220px;object-fit:cover;" />
                       </a>`
                    : ""
                }
                <div>
                  <span class="badge badge-success" style="margin-bottom:0.4rem;">Issued Certificate (${escapeHtml(c.status)})</span>
                  <h4 style="margin:0 0 0.35rem;color:var(--color-dark-red);">${escapeHtml(c.courseName)}</h4>
                  <div style="font-size:0.86rem;display:grid;gap:0.25rem;margin-bottom:0.85rem;">
                    <div><strong>Certificate No.:</strong> ${escapeHtml(c.certificateNumber)}</div>
                    <div><strong>Verification ID:</strong> ${escapeHtml(c.verificationId)}</div>
                    <div><strong>Issue Date:</strong> ${escapeHtml(formatDate(c.issueDate))}</div>
                    ${c.notes ? `<div><strong>Remarks:</strong> ${escapeHtml(c.notes)}</div>` : ""}
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                    ${
                      c.imageUrl
                        ? `<a href="${sanitizeUrl(c.imageUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-primary">Download / View Certificate</a>`
                        : ""
                    }
                    <a href="verify.html" class="btn btn-sm btn-outline-red">Verify Online</a>
                  </div>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        `;
      }
    }

    if (appsBox) {
      if (!apps.length) {
        appsBox.innerHTML = `
          <div class="empty-state">
            <h3>No Linked Applications Found</h3>
            <p>Applications submitted while logged in (or linked by the institute) appear here. You can also check any application by number on the <a href="status.html" style="color:var(--color-primary-red);font-weight:700;">Application Status Page</a>.</p>
          </div>
        `;
      } else {
        appsBox.innerHTML = `
          <div style="display:grid;gap:0.9rem;">
            ${apps
              .map(
                (a) => `
              <div class="result-card" style="margin-top:0;padding:1.1rem;">
                <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;">
                  <strong>${escapeHtml(a.applicationNumber)} — ${escapeHtml(a.courseName)}</strong>
                  <span class="badge badge-gold">${escapeHtml(a.status)}</span>
                </div>
                <div style="font-size:0.86rem;color:var(--color-text-muted);margin-top:0.35rem;">
                  Applicant: ${escapeHtml(a.fullName)} &bull; Submitted: ${formatDate(a.submittedAt)}
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        `;
      }
    }

    if (coursesBox) {
      if (!courses.length) {
        coursesBox.innerHTML = `<p style="color:var(--color-text-muted);">No published courses available.</p>`;
      } else {
        coursesBox.innerHTML = `
          <div style="display:grid;gap:0.75rem;">
            ${courses
              .slice(0, 6)
              .map(
                (c) => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;padding:0.75rem;background:var(--color-cream);border-radius:8px;border:1px solid var(--color-border-light);">
                <div>
                  <strong style="color:var(--color-dark-red);">${escapeHtml(c.name)}</strong>
                  <div style="font-size:0.84rem;color:var(--color-text-muted);">${escapeHtml(
                    c.duration || "Contact institute"
                  )}</div>
                </div>
                <a href="course.html?id=${encodeURIComponent(c.id)}" class="btn btn-sm btn-outline-red">View</a>
              </div>
            `
              )
              .join("")}
          </div>
        `;
      }
    }

    if (noticesBox) {
      if (!announcements.length) {
        noticesBox.innerHTML = `<p style="color:var(--color-text-muted);">No recent announcements.</p>`;
      } else {
        noticesBox.innerHTML = `
          <div style="display:grid;gap:0.75rem;">
            ${announcements
              .map(
                (n) => `
              <div style="padding:0.85rem;border-left:3px solid var(--color-primary-red);background:var(--color-white);border-radius:6px;border-top:1px solid var(--color-border-light);border-right:1px solid var(--color-border-light);border-bottom:1px solid var(--color-border-light);">
                <div style="font-size:0.78rem;color:var(--color-text-muted);font-weight:600;">${escapeHtml(
                  n.category || "Notice"
                )} &bull; ${formatDate(n.date || n.createdAt)}</div>
                <strong style="display:block;color:var(--color-dark-red);margin:0.15rem 0;">${escapeHtml(
                  n.title
                )}</strong>
                <p style="font-size:0.88rem;margin-bottom:0;color:var(--color-text-muted);">${escapeHtml(
                  n.description || ""
                )}</p>
              </div>
            `
              )
              .join("")}
          </div>
        `;
      }
    }
  } catch (err) {
    if (profileBox) {
      profileBox.innerHTML = `<div class="alert alert-error">${escapeHtml(
        getFriendlyErrorMessage(err)
      )}</div>`;
    }
    if (appsBox) appsBox.innerHTML = "";
  }
}
