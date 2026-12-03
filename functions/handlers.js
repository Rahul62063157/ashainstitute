const crypto = require("crypto");

function createHandlers({ db, authAdmin, FieldValue, HttpsError }) {
  const VALID_APP_STATUSES = [
    "Submitted",
    "Under Review",
    "Contact Required",
    "Approved",
    "Rejected",
    "Admission Confirmed"
  ];
  
  const VALID_ADMIN_ROLES = ["SUPER_ADMIN", "CONTENT_ADMIN", "STUDENT_MANAGER"];
  
  const ROLE_DEFAULT_PERMISSIONS = {
    SUPER_ADMIN: [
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
    ],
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
    STUDENT_MANAGER: [
      "dashboard",
      "students",
      "applications",
      "security"
    ]
  };
  
  const ALLOWED_CLOUDINARY_FOLDERS = new Set([
    "settings",
    "director",
    "icons",
    "banners",
    "courses",
    "programming",
    "facilities",
    "gallery",
    "videos",
    "announcements",
    "certificates"
  ]);
  
  function cleanString(value, maxLen = 300) {
    if (typeof value !== "string") return "";
    return value.trim().replace(/\s+/g, " ").slice(0, maxLen);
  }
  
  function cleanMultilineString(value, maxLen = 1500) {
    if (typeof value !== "string") return "";
    return value
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, maxLen);
  }
  
  function normalizePhone(value) {
    if (typeof value !== "string") return "";
    const digits = value.replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) {
      return digits.slice(2);
    }
    if (digits.length === 11 && digits.startsWith("0")) {
      return digits.slice(1);
    }
    return digits;
  }
  
  function isValidEmail(email) {
    if (!email) return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
  
  function formatDateValue(val) {
    if (!val) return "";
    if (typeof val === "string") return val;
    if (typeof val.toDate === "function") {
      return val.toDate().toISOString();
    }
    return "";
  }
  
  async function prepareSequenceNumber(tx, counterPrefix, numberPrefix) {
    const year = new Date().getFullYear();
    const counterRef = db.collection("counters").doc(`${counterPrefix}_${year}`);
    const counterSnap = await tx.get(counterRef);
    const nextSeq = (counterSnap.exists ? Number(counterSnap.data().seq || 0) : 0) + 1;
    const padded = String(nextSeq).padStart(4, "0");
    return {
      value: `${numberPrefix}-${year}-${padded}`,
      commit: () =>
        tx.set(
          counterRef,
          { seq: nextSeq, year, updatedAt: FieldValue.serverTimestamp() },
          { merge: true }
        )
    };
  }
  
  async function generateNextSequenceNumber(tx, counterPrefix, numberPrefix) {
    const prep = await prepareSequenceNumber(tx, counterPrefix, numberPrefix);
    prep.commit();
    return prep.value;
  }
  
  function generateNextApplicationNumber(tx) {
    return generateNextSequenceNumber(tx, "applications", "ASHA");
  }
  
  function generateNextReceiptNumber(tx) {
    return generateNextSequenceNumber(tx, "receipts", "RCPT");
  }
  
  async function requireActiveAdmin(request, allowedRoles = VALID_ADMIN_ROLES) {
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }
  
    const uid = request.auth.uid;
    const token = request.auth.token || {};
    const adminSnap = await db.collection("admins").doc(uid).get();
  
    if (!adminSnap.exists) {
      throw new HttpsError("permission-denied", "Administrator record not found.");
    }
  
    const adminData = adminSnap.data();
    if (adminData.disabled === true) {
      throw new HttpsError("permission-denied", "Your administrator account is disabled.");
    }
  
    const role = token.role || adminData.role;
    if (token.admin !== true || !VALID_ADMIN_ROLES.includes(role)) {
      throw new HttpsError("permission-denied", "Valid administrator claims are required.");
    }
  
    if (!allowedRoles.includes(role)) {
      throw new HttpsError("permission-denied", "You do not have permission for this action.");
    }
  
    return {
      uid,
      email: token.email || adminData.email || "",
      name: adminData.name || "Administrator",
      role,
      permissions: Array.isArray(adminData.permissions) && adminData.permissions.length
        ? adminData.permissions
        : ROLE_DEFAULT_PERMISSIONS[role]
    };
  }
  
  async function writeActivityLog({ adminUid, adminEmail, adminRole, action, entityType, entityId = "", details = "" }) {
    await db.collection("activityLogs").add({
      adminUid: adminUid || "",
      adminEmail: adminEmail || "",
      adminRole: adminRole || "",
      action: cleanString(action, 80),
      entityType: cleanString(entityType, 60),
      entityId: cleanString(String(entityId || ""), 120),
      details: cleanString(details, 300),
      timestamp: FieldValue.serverTimestamp()
    });
  }
  
  /* ==========================================================================
     PUBLIC WEBSITE CALLABLE FUNCTIONS
     ========================================================================== */
  
  async function submitApplication(request) {
    const settingsSnap = await db.collection("settings").doc("site").get();
    if (settingsSnap.exists && settingsSnap.data().admissionsEnabled === false) {
      throw new HttpsError("failed-precondition", "Online admissions are currently paused by the institute.");
    }
  
    const data = request.data || {};
  
    const fullName = cleanString(data.fullName, 120);
    const fatherName = cleanString(data.fatherName, 120);
    const motherName = cleanString(data.motherName, 120);
    const mobileNumber = normalizePhone(data.mobileNumber);
    const whatsappNumber = data.whatsappNumber ? normalizePhone(data.whatsappNumber) : "";
    const email = cleanString(data.email, 150).toLowerCase();
    const dob = cleanString(data.dob, 20);
    const gender = cleanString(data.gender, 30);
    const address = cleanString(data.address, 400);
    const courseId = cleanString(data.courseId, 100);
    let courseName = cleanString(data.courseName, 150);
    const qualification = cleanString(data.qualification, 120);
    const message = cleanMultilineString(data.message, 1000);
  
    if (!fullName || fullName.length < 2) {
      throw new HttpsError("invalid-argument", "Full Name is required.");
    }
    if (!fatherName || fatherName.length < 2) {
      throw new HttpsError("invalid-argument", "Father's Name is required.");
    }
    if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
      throw new HttpsError("invalid-argument", "Please enter a valid 10-digit mobile number.");
    }
    if (whatsappNumber && !/^[6-9]\d{9}$/.test(whatsappNumber)) {
      throw new HttpsError("invalid-argument", "Please enter a valid 10-digit WhatsApp number.");
    }
    if (email && !isValidEmail(email)) {
      throw new HttpsError("invalid-argument", "Please enter a valid email address.");
    }
    if (!address || address.length < 5) {
      throw new HttpsError("invalid-argument", "Complete address is required.");
    }
    if (!courseId && !courseName) {
      throw new HttpsError("invalid-argument", "Please select a course.");
    }
    if (!qualification) {
      throw new HttpsError("invalid-argument", "Educational qualification is required.");
    }
  
    if (courseId) {
      const courseDoc = await db.collection("courses").doc(courseId).get();
      if (courseDoc.exists) {
        const courseData = courseDoc.data();
        if (courseData.published === false) {
          throw new HttpsError("failed-precondition", "Selected course is currently unavailable.");
        }
        if (courseData.admissionOpen === false) {
          throw new HttpsError("failed-precondition", "Admissions are currently closed for this course.");
        }
        courseName = courseData.fullName || courseData.name || courseName;
      }
    }
  
    const appRef = db.collection("applications").doc();
    const result = await db.runTransaction(async (tx) => {
      const applicationNumber = await generateNextApplicationNumber(tx);
      tx.set(appRef, {
        applicationNumber,
        fullName,
        fatherName,
        motherName: motherName || null,
        mobileNumber,
        whatsappNumber: whatsappNumber || null,
        email: email || null,
        dob: dob || null,
        gender: gender || null,
        address,
        courseId: courseId || null,
        courseName,
        qualification,
        message: message || null,
        status: "Submitted",
        internalNotes: "",
        studentUid: request.auth?.uid || null,
        submittedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });
      return { applicationNumber, courseName, status: "Submitted" };
    });
  
    return {
      success: true,
      applicationNumber: result.applicationNumber,
      courseName: result.courseName,
      status: result.status,
      submittedAt: new Date().toISOString()
    };
  }
  
  async function checkApplicationStatus(request) {
    const data = request.data || {};
    const applicationNumber = cleanString(data.applicationNumber, 50).toUpperCase();
    const mobileNumber = normalizePhone(data.mobileNumber);
  
    if (!applicationNumber) {
      throw new HttpsError("invalid-argument", "Application Number is required.");
    }
    if (!/^\d{10}$/.test(mobileNumber)) {
      throw new HttpsError("invalid-argument", "Please enter a valid 10-digit registered mobile number.");
    }
  
    const snapshot = await db
      .collection("applications")
      .where("applicationNumber", "==", applicationNumber)
      .where("mobileNumber", "==", mobileNumber)
      .limit(1)
      .get();
  
    if (snapshot.empty) {
      throw new HttpsError(
        "not-found",
        "No application record found for the provided Application Number and Mobile Number."
      );
    }
  
    const doc = snapshot.docs[0].data();
    const status = VALID_APP_STATUSES.includes(doc.status) ? doc.status : "Submitted";
  
    return {
      found: true,
      application: {
        applicationNumber: doc.applicationNumber,
        studentName: doc.fullName,
        course: doc.courseName,
        applicationDate: formatDateValue(doc.submittedAt),
        status
      }
    };
  }
  
  async function verifyCertificate(request) {
    const data = request.data || {};
    const certificateNumber = cleanString(data.certificateNumber, 80);
    const verificationId = cleanString(data.verificationId, 80);
  
    if (!certificateNumber || !verificationId) {
      throw new HttpsError(
        "invalid-argument",
        "Both Certificate Number and Verification ID are required."
      );
    }
  
    let snapshot = await db
      .collection("certificates")
      .where("certificateNumber", "==", certificateNumber)
      .limit(5)
      .get();
  
    if (snapshot.empty && certificateNumber !== certificateNumber.toUpperCase()) {
      snapshot = await db
        .collection("certificates")
        .where("certificateNumber", "==", certificateNumber.toUpperCase())
        .limit(5)
        .get();
    }
  
    const matchDoc = snapshot.docs.find((d) => {
      const rec = d.data();
      const storedVid = cleanString(String(rec.verificationId || ""), 80);
      return storedVid === verificationId || storedVid.toUpperCase() === verificationId.toUpperCase();
    });
  
    if (!matchDoc) {
      return {
        found: false,
        message: "Certificate record not found. Please contact the institute."
      };
    }
  
    const cert = matchDoc.data();
    const allowedStatuses = ["Valid", "Revoked", "Pending"];
    const status = allowedStatuses.includes(cert.status) ? cert.status : "Pending";
  
    return {
      found: true,
      certificate: {
        certificateNumber: cert.certificateNumber,
        studentName: cert.studentName,
        courseName: cert.courseName,
        issueDate: formatDateValue(cert.issueDate),
        status
      }
    };
  }
  
  async function getStudentPortalData(request) {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }
  
    const settingsSnap = await db.collection("settings").doc("site").get();
    if (settingsSnap.exists && settingsSnap.data().studentAccountsEnabled === false) {
      throw new HttpsError("permission-denied", "Student accounts are currently disabled by the institute.");
    }
  
    const uid = request.auth.uid;
    const authEmail = cleanString(request.auth.token?.email || "", 150).toLowerCase();
    const studentRef = db.collection("students").doc(uid);
    let studentSnap = await studentRef.get();
  
    // Auto-link any existing student profile or unlinked applications matching the authenticated student's email
    if (!studentSnap.exists && authEmail) {
      const emailStudentSnap = await db
        .collection("students")
        .where("email", "==", authEmail)
        .limit(1)
        .get();
  
      if (!emailStudentSnap.empty) {
        const existingData = emailStudentSnap.docs[0].data();
        await studentRef.set(
          {
            ...existingData,
            uid,
            email: authEmail,
            updatedAt: FieldValue.serverTimestamp()
          },
          { merge: true }
        );
        studentSnap = await studentRef.get();
      }
    }
  
    if (authEmail) {
      const emailAppsSnap = await db
        .collection("applications")
        .where("email", "==", authEmail)
        .limit(20)
        .get();
  
      const linkBatch = db.batch();
      let hasLinks = false;
      emailAppsSnap.docs.forEach((d) => {
        if (!d.data().studentUid) {
          linkBatch.update(d.ref, { studentUid: uid, updatedAt: FieldValue.serverTimestamp() });
          hasLinks = true;
        }
      });
      if (hasLinks) {
        await linkBatch.commit();
      }
    }
  
    const studentProfile = studentSnap.exists ? studentSnap.data() : null;
    if (studentProfile?.mobileNumber) {
      const mobAppsSnap = await db
        .collection("applications")
        .where("mobileNumber", "==", normalizePhone(studentProfile.mobileNumber))
        .limit(20)
        .get();
      const mobBatch = db.batch();
      let mobLinked = false;
      mobAppsSnap.docs.forEach((d) => {
        if (!d.data().studentUid) {
          mobBatch.update(d.ref, { studentUid: uid, updatedAt: FieldValue.serverTimestamp() });
          mobLinked = true;
        }
      });
      if (mobLinked) {
        await mobBatch.commit();
      }
    }
  
    const appsSnap = await db
      .collection("applications")
      .where("studentUid", "==", uid)
      .get();
  
    const applications = appsSnap.docs
      .map((d) => {
        const a = d.data();
        return {
          id: d.id,
          applicationNumber: a.applicationNumber,
          fullName: a.fullName,
          courseName: a.courseName,
          status: a.status,
          submittedAt: formatDateValue(a.submittedAt)
        };
      })
      .sort((a, b) => (b.submittedAt || "").localeCompare(a.submittedAt || ""));
  
    // Fetch Student Monthly Fees & Receipts
    const feeQueries = [db.collection("studentFees").where("studentUid", "==", uid).get()];
    if (studentProfile?.applicationNumber) {
      feeQueries.push(
        db.collection("studentFees").where("applicationNumber", "==", studentProfile.applicationNumber).get()
      );
    }
    if (authEmail) {
      feeQueries.push(db.collection("studentFees").where("studentEmail", "==", authEmail).get());
    }
    const feeSnaps = await Promise.all(feeQueries);
    const feeMap = new Map();
    feeSnaps.forEach((snap) => {
      snap.docs.forEach((d) => {
        if (!feeMap.has(d.id)) {
          const f = d.data();
          feeMap.set(d.id, {
            id: d.id,
            receiptNumber: f.receiptNumber || "",
            feeType: f.feeType || "Monthly Fee",
            feeMonth: f.feeMonth || "",
            amountPaid: Number(f.amountPaid || 0),
            dueAmountAfter: Number(f.dueAmountAfter || 0),
            paymentMode: f.paymentMode || "Cash",
            paidDate: formatDateValue(f.paidDate || f.createdAt),
            status: f.status || "Paid",
            remarks: f.remarks || "",
            courseName: f.courseName || studentProfile?.courseName || ""
          });
        }
      });
    });
    const fees = Array.from(feeMap.values()).sort((a, b) =>
      (b.paidDate || "").localeCompare(a.paidDate || "")
    );
  
    const totalCourseFee = Number(studentProfile?.totalCourseFee || 0);
    const monthlyFee = Number(studentProfile?.monthlyFee || 0);
    const paidFromLedger = fees
      .filter((f) => f.status !== "Due")
      .reduce((sum, f) => sum + Number(f.amountPaid || 0), 0);
    const totalPaid = Number(
      studentProfile?.totalPaid !== undefined ? Math.max(Number(studentProfile.totalPaid), paidFromLedger) : paidFromLedger
    );
    const totalDue =
      studentProfile?.totalDue !== undefined && studentProfile?.totalDue !== null
        ? Number(studentProfile.totalDue)
        : Math.max(0, totalCourseFee - totalPaid);
  
    // Fetch Chairman-Issued Certificates linked to this student
    const certQueries = [db.collection("certificates").where("studentUid", "==", uid).get()];
    if (authEmail) {
      certQueries.push(db.collection("certificates").where("studentEmail", "==", authEmail).get());
    }
    if (studentProfile?.applicationNumber) {
      certQueries.push(
        db.collection("certificates").where("applicationNumber", "==", studentProfile.applicationNumber).get()
      );
    }
    const certSnaps = await Promise.all(certQueries);
    const certMap = new Map();
    certSnaps.forEach((snap) => {
      snap.docs.forEach((d) => {
        if (!certMap.has(d.id)) {
          const c = d.data();
          // Visible to student only once Chairman uploads certificate image or issues it as Valid
          const isIssued = c.status !== "Revoked" && (c.status === "Valid" || Boolean(c.imageUrl));
          if (isIssued) {
            certMap.set(d.id, {
              id: d.id,
              certificateNumber: c.certificateNumber || "",
              verificationId: c.verificationId || "",
              studentName: c.studentName || studentProfile?.name || "",
              courseName: c.courseName || studentProfile?.courseName || "",
              issueDate: formatDateValue(c.issueDate),
              status: c.status || "Valid",
              imageUrl: c.imageUrl || "",
              notes: c.notes || ""
            });
          }
        }
      });
    });
    const certificates = Array.from(certMap.values());
  
    return {
      profile: studentProfile,
      applications,
      fees,
      feeSummary: {
        totalCourseFee,
        monthlyFee,
        totalPaid,
        totalDue
      },
      certificates
    };
  }
  
  async function registerStudentPortalProfile(request) {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Authentication is required.");
    }
  
    const settingsSnap = await db.collection("settings").doc("site").get();
    if (settingsSnap.exists && settingsSnap.data().studentAccountsEnabled === false) {
      throw new HttpsError("permission-denied", "Student accounts are currently disabled by the institute.");
    }
  
    const uid = request.auth.uid;
    const authEmail = cleanString(request.auth.token?.email || "", 150).toLowerCase();
    const data = request.data || {};
    const name = cleanString(data.name || request.auth.token?.name || "Student", 120);
    const mobileNumber = normalizePhone(data.mobileNumber || "");
  
    if (!name || name.length < 2) {
      throw new HttpsError("invalid-argument", "Full Name is required.");
    }
    if (mobileNumber && !/^[6-9]\d{9}$/.test(mobileNumber)) {
      throw new HttpsError("invalid-argument", "Please enter a valid 10-digit mobile number.");
    }
  
    const studentRef = db.collection("students").doc(uid);
    const existingSnap = await studentRef.get();
    const payload = {
      uid,
      name,
      email: authEmail,
      ...(mobileNumber ? { mobileNumber } : {}),
      status: existingSnap.exists ? existingSnap.data().status || "Active" : "Active",
      updatedAt: FieldValue.serverTimestamp(),
      ...(existingSnap.exists ? {} : { registrationDate: FieldValue.serverTimestamp(), createdAt: FieldValue.serverTimestamp() })
    };
  
    await studentRef.set(payload, { merge: true });
  
    if (authEmail) {
      const emailAppsSnap = await db.collection("applications").where("email", "==", authEmail).limit(20).get();
      const batch = db.batch();
      let changed = false;
      emailAppsSnap.docs.forEach((d) => {
        if (!d.data().studentUid) {
          batch.update(d.ref, { studentUid: uid, updatedAt: FieldValue.serverTimestamp() });
          changed = true;
        }
      });
      if (changed) await batch.commit();
    }
    if (mobileNumber) {
      const mobAppsSnap = await db.collection("applications").where("mobileNumber", "==", mobileNumber).limit(20).get();
      const batch = db.batch();
      let changed = false;
      mobAppsSnap.docs.forEach((d) => {
        if (!d.data().studentUid) {
          batch.update(d.ref, { studentUid: uid, updatedAt: FieldValue.serverTimestamp() });
          changed = true;
        }
      });
      if (changed) await batch.commit();
    }
  
    return { success: true };
  }
  
  async function adminManageStudentLogin(request) {
    const actor = await requireActiveAdmin(request, ["SUPER_ADMIN", "STUDENT_MANAGER"]);
    const data = request.data || {};
    const studentDocId = cleanString(data.studentDocId, 128);
    const email = cleanString(data.email, 150).toLowerCase();
    const password = typeof data.password === "string" ? data.password : "";
    const disabled = Boolean(data.disabled);
  
    if (!studentDocId) {
      throw new HttpsError("invalid-argument", "Student record ID is required.");
    }
    if (!email || !isValidEmail(email)) {
      throw new HttpsError("invalid-argument", "Valid email address is required.");
    }
  
    const stuRef = db.collection("students").doc(studentDocId);
    const stuSnap = await stuRef.get();
    if (!stuSnap.exists) {
      throw new HttpsError("not-found", "Student record not found.");
    }
    const stuData = stuSnap.data();
  
    let userRecord;
    try {
      userRecord = await authAdmin.getUserByEmail(email);
      const updates = { disabled, displayName: stuData.name || "Student" };
      if (password) {
        if (password.length < 6) {
          throw new HttpsError("invalid-argument", "Password must be at least 6 characters.");
        }
        updates.password = password;
      }
      userRecord = await authAdmin.updateUser(userRecord.uid, updates);
      if (disabled) {
        await authAdmin.revokeRefreshTokens(userRecord.uid);
      }
    } catch (err) {
      if (err.code === "auth/user-not-found") {
        if (password.length < 6) {
          throw new HttpsError("invalid-argument", "Password must be at least 6 characters to create a new student login.");
        }
        userRecord = await authAdmin.createUser({
          email,
          password,
          displayName: stuData.name || "Student",
          disabled,
          emailVerified: true
        });
      } else {
        throw err;
      }
    }
  
    const uid = userRecord.uid;
    const syncPayload = {
      ...stuData,
      uid,
      email,
      accountDisabled: disabled,
      updatedAt: FieldValue.serverTimestamp()
    };
  
    await stuRef.set({ uid, email, accountDisabled: disabled, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    if (uid !== studentDocId) {
      await db.collection("students").doc(uid).set(syncPayload, { merge: true });
    }
  
    if (stuData.applicationNumber) {
      const appSnap = await db
        .collection("applications")
        .where("applicationNumber", "==", stuData.applicationNumber)
        .limit(3)
        .get();
      const batch = db.batch();
      appSnap.docs.forEach((d) => {
        batch.update(d.ref, { studentUid: uid, updatedAt: FieldValue.serverTimestamp() });
      });
      if (!appSnap.empty) await batch.commit();
    }
  
    await writeActivityLog({
      adminUid: actor.uid,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "MANAGE_STUDENT_LOGIN",
      entityType: "students",
      entityId: studentDocId,
      details: `${email} (uid=${uid}, disabled=${disabled})`
    });
  
    return { success: true, uid, email, disabled };
  }
  
  async function submitContactMessage(request) {
    const data = request.data || {};
    const name = cleanString(data.name, 120);
    const phone = normalizePhone(data.phone);
    const email = cleanString(data.email, 150).toLowerCase();
    const subject = cleanString(data.subject, 160);
    const message = cleanMultilineString(data.message, 1500);
  
    if (!name || name.length < 2) {
      throw new HttpsError("invalid-argument", "Your name is required.");
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      throw new HttpsError("invalid-argument", "Please enter a valid 10-digit phone number.");
    }
    if (email && !isValidEmail(email)) {
      throw new HttpsError("invalid-argument", "Please enter a valid email address.");
    }
    if (!message || message.length < 5) {
      throw new HttpsError("invalid-argument", "Please enter your message.");
    }
  
    await db.collection("contactMessages").add({
      name,
      phone,
      email: email || null,
      subject: subject || "Website Enquiry",
      message,
      status: "Unread",
      createdAt: FieldValue.serverTimestamp()
    });
  
    return {
      success: true,
      message: "Thank you for contacting ASHA Computer Education Center. We will reach out shortly."
    };
  }
  
  /* ==========================================================================
     ADMIN PANEL BACKEND FUNCTIONS
     ========================================================================== */
  
  async function verifyAdminSession(request) {
    const admin = await requireActiveAdmin(request);
    const recordLogin = Boolean(request.data?.recordLogin);
  
    await db.collection("admins").doc(admin.uid).set(
      { lastLoginAt: FieldValue.serverTimestamp() },
      { merge: true }
    );
  
    if (recordLogin) {
      await writeActivityLog({
        adminUid: admin.uid,
        adminEmail: admin.email,
        adminRole: admin.role,
        action: "ADMIN_LOGIN",
        entityType: "admins",
        entityId: admin.uid,
        details: `${admin.email} signed in (${admin.role})`
      });
    }
  
    return {
      authorized: true,
      admin
    };
  }
  
  async function adminGetDashboardStats(request) {
    const admin = await requireActiveAdmin(request);
  
    const [
      studentsSnap,
      appsSnap,
      pendingAppsSnap,
      approvedAppsSnap,
      coursesSnap,
      activeCoursesSnap,
      certsSnap,
      announcementsSnap,
      messagesSnap,
      recentAppsSnap,
      coursesOverviewSnap
    ] = await Promise.all([
      db.collection("students").count().get(),
      db.collection("applications").count().get(),
      db.collection("applications").where("status", "in", ["Submitted", "Under Review", "Contact Required"]).count().get(),
      db.collection("applications").where("status", "in", ["Approved", "Admission Confirmed"]).count().get(),
      db.collection("courses").count().get(),
      db.collection("courses").where("published", "==", true).count().get(),
      db.collection("certificates").count().get(),
      db.collection("announcements").count().get(),
      db.collection("contactMessages").count().get(),
      db.collection("applications").orderBy("submittedAt", "desc").limit(5).get(),
      db.collection("courses").orderBy("order", "asc").limit(6).get()
    ]);
  
    let recentMessages = [];
    let recentActivity = [];
  
    if (admin.role === "SUPER_ADMIN") {
      const [msgListSnap, logListSnap] = await Promise.all([
        db.collection("contactMessages").orderBy("createdAt", "desc").limit(5).get(),
        db.collection("activityLogs").orderBy("timestamp", "desc").limit(8).get()
      ]);
  
      recentMessages = msgListSnap.docs.map((d) => {
        const m = d.data();
        return {
          id: d.id,
          name: m.name || "",
          phone: m.phone || "",
          subject: m.subject || "",
          status: m.status || "Unread",
          createdAt: formatDateValue(m.createdAt)
        };
      });
  
      recentActivity = logListSnap.docs.map((d) => {
        const l = d.data();
        return {
          id: d.id,
          adminEmail: l.adminEmail || "",
          action: l.action || "",
          entityType: l.entityType || "",
          details: l.details || "",
          timestamp: formatDateValue(l.timestamp)
        };
      });
    }
  
    return {
      counts: {
        totalStudents: studentsSnap.data().count || 0,
        totalApplications: appsSnap.data().count || 0,
        pendingApplications: pendingAppsSnap.data().count || 0,
        approvedApplications: approvedAppsSnap.data().count || 0,
        totalCourses: coursesSnap.data().count || 0,
        activeCourses: activeCoursesSnap.data().count || 0,
        totalCertificates: certsSnap.data().count || 0,
        totalAnnouncements: announcementsSnap.data().count || 0,
        contactMessages: messagesSnap.data().count || 0
      },
      recentApplications: recentAppsSnap.docs.map((d) => {
        const a = d.data();
        return {
          id: d.id,
          applicationNumber: a.applicationNumber || "",
          fullName: a.fullName || "",
          courseName: a.courseName || "",
          status: a.status || "Submitted",
          submittedAt: formatDateValue(a.submittedAt)
        };
      }),
      coursesOverview: coursesOverviewSnap.docs.map((d) => {
        const c = d.data();
        return {
          id: d.id,
          name: c.name || "",
          category: c.category || "",
          duration: c.duration || "",
          published: c.published === true,
          admissionOpen: c.admissionOpen !== false
        };
      }),
      recentMessages,
      recentActivity
    };
  }
  
  async function adminLogActivity(request) {
    const admin = await requireActiveAdmin(request);
    const data = request.data || {};
    await writeActivityLog({
      adminUid: admin.uid,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: data.action || "UPDATE",
      entityType: data.entityType || "general",
      entityId: data.entityId || "",
      details: data.details || ""
    });
    return { success: true };
  }
  
  async function adminCreateApplication(request) {
    const admin = await requireActiveAdmin(request, ["SUPER_ADMIN", "STUDENT_MANAGER"]);
    const data = request.data || {};
  
    const fullName = cleanString(data.fullName, 120);
    const fatherName = cleanString(data.fatherName, 120);
    const mobileNumber = normalizePhone(data.mobileNumber);
    const courseName = cleanString(data.courseName, 150);
    const address = cleanString(data.address, 400);
    const qualification = cleanString(data.qualification, 120);
    const status = VALID_APP_STATUSES.includes(data.status) ? data.status : "Submitted";
  
    if (!fullName || !mobileNumber || !courseName) {
      throw new HttpsError("invalid-argument", "Full Name, Mobile Number, and Course are required.");
    }
    if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
      throw new HttpsError("invalid-argument", "Please enter a valid 10-digit mobile number.");
    }
  
    const appRef = db.collection("applications").doc();
    const applicationNumber = await db.runTransaction(async (tx) => {
      const num = await generateNextApplicationNumber(tx);
      tx.set(appRef, {
        applicationNumber: num,
        fullName,
        fatherName: fatherName || "",
        motherName: cleanString(data.motherName, 120) || null,
        mobileNumber,
        whatsappNumber: data.whatsappNumber ? normalizePhone(data.whatsappNumber) : null,
        email: cleanString(data.email, 150).toLowerCase() || null,
        dob: cleanString(data.dob, 20) || null,
        gender: cleanString(data.gender, 30) || null,
        address: address || "",
        courseId: cleanString(data.courseId, 100) || null,
        courseName,
        qualification: qualification || "",
        message: cleanMultilineString(data.message, 1000) || null,
        internalNotes: cleanMultilineString(data.internalNotes, 1000) || "",
        status,
        studentUid: null,
        submittedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        createdByAdmin: admin.uid
      });
      return num;
    });
  
    await writeActivityLog({
      adminUid: admin.uid,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "CREATE_APPLICATION",
      entityType: "applications",
      entityId: appRef.id,
      details: `Created application ${applicationNumber} for ${fullName}`
    });
  
    return { success: true, id: appRef.id, applicationNumber };
  }
  
  async function adminUpdateApplicationStatus(request) {
    const admin = await requireActiveAdmin(request, ["SUPER_ADMIN", "STUDENT_MANAGER"]);
    const data = request.data || {};
    const applicationId = cleanString(data.applicationId, 120);
    const status = cleanString(data.status, 40);
    const internalNotes = cleanMultilineString(data.internalNotes, 1000);
    const syncStudent = Boolean(data.syncStudent);
  
    if (!applicationId) {
      throw new HttpsError("invalid-argument", "Application ID is required.");
    }
    if (!VALID_APP_STATUSES.includes(status)) {
      throw new HttpsError("invalid-argument", "Invalid application status.");
    }
  
    const appRef = db.collection("applications").doc(applicationId);
    const appSnap = await appRef.get();
    if (!appSnap.exists) {
      throw new HttpsError("not-found", "Application not found.");
    }
  
    const appData = appSnap.data();
    await appRef.update({
      status,
      internalNotes,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: admin.uid
    });
  
    const mappedStudentStatus =
      status === "Admission Confirmed" || status === "Approved"
        ? "Active"
        : status === "Rejected"
        ? "Inactive"
        : "Active";
  
    if (syncStudent && (status === "Admission Confirmed" || status === "Approved" || status === "Rejected")) {
      const existingStudent = await db
        .collection("students")
        .where("applicationNumber", "==", appData.applicationNumber)
        .limit(1)
        .get();
  
      if (existingStudent.empty && appData.studentUid) {
        await db.collection("students").doc(appData.studentUid).set(
          {
            uid: appData.studentUid,
            name: appData.fullName || "",
            fatherName: appData.fatherName || "",
            applicationNumber: appData.applicationNumber || "",
            mobileNumber: appData.mobileNumber || "",
            email: appData.email || "",
            courseName: appData.courseName || "",
            courseId: appData.courseId || null,
            registrationDate: appData.submittedAt || FieldValue.serverTimestamp(),
            status: mappedStudentStatus,
            address: appData.address || "",
            qualification: appData.qualification || "",
            updatedAt: FieldValue.serverTimestamp()
          },
          { merge: true }
        );
      } else if (existingStudent.empty && status === "Admission Confirmed") {
        await db.collection("students").add({
          name: appData.fullName || "",
          fatherName: appData.fatherName || "",
          applicationNumber: appData.applicationNumber || "",
          mobileNumber: appData.mobileNumber || "",
          email: appData.email || "",
          courseName: appData.courseName || "",
          courseId: appData.courseId || null,
          registrationDate: appData.submittedAt || FieldValue.serverTimestamp(),
          status: mappedStudentStatus,
          address: appData.address || "",
          qualification: appData.qualification || "",
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });
      } else if (!existingStudent.empty) {
        await existingStudent.docs[0].ref.update({
          status: mappedStudentStatus,
          updatedAt: FieldValue.serverTimestamp()
        });
      }
    }
  
    await writeActivityLog({
      adminUid: admin.uid,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "UPDATE_APPLICATION_STATUS",
      entityType: "applications",
      entityId: applicationId,
      details: `${appData.applicationNumber}: ${appData.status} -> ${status}`
    });
  
    return { success: true, status };
  }
  
  async function adminCreateAdmin(request) {
    const actor = await requireActiveAdmin(request, ["SUPER_ADMIN"]);
    const data = request.data || {};
  
    const email = cleanString(data.email, 150).toLowerCase();
    const name = cleanString(data.name, 120);
    const password = typeof data.password === "string" ? data.password : "";
    const role = VALID_ADMIN_ROLES.includes(data.role) ? data.role : "CONTENT_ADMIN";
    const permissions = Array.isArray(data.permissions) && data.permissions.length
      ? data.permissions.map((p) => cleanString(p, 40)).filter(Boolean)
      : ROLE_DEFAULT_PERMISSIONS[role];
  
    if (!email || !isValidEmail(email)) {
      throw new HttpsError("invalid-argument", "Valid email address is required.");
    }
    if (!name || name.length < 2) {
      throw new HttpsError("invalid-argument", "Administrator name is required.");
    }
  
    let userRecord;
    try {
      userRecord = await authAdmin.getUserByEmail(email);
    } catch (err) {
      if (err.code === "auth/user-not-found") {
        if (password.length < 8) {
          throw new HttpsError("invalid-argument", "Password must be at least 8 characters for a new administrator.");
        }
        userRecord = await authAdmin.createUser({
          email,
          password,
          displayName: name,
          emailVerified: true
        });
      } else {
        throw err;
      }
    }
  
    await authAdmin.setCustomUserClaims(userRecord.uid, {
      admin: true,
      role
    });
  
    const adminRef = db.collection("admins").doc(userRecord.uid);
    const existingAdminSnap = await adminRef.get();
    await adminRef.set(
      {
        uid: userRecord.uid,
        email,
        name,
        role,
        permissions,
        disabled: false,
        ...(existingAdminSnap.exists ? {} : { createdAt: FieldValue.serverTimestamp(), createdBy: actor.uid }),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: actor.uid
      },
      { merge: true }
    );
  
    await writeActivityLog({
      adminUid: actor.uid,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "CREATE_ADMIN",
      entityType: "admins",
      entityId: userRecord.uid,
      details: `Assigned ${role} to ${email}`
    });
  
    return { success: true, uid: userRecord.uid, email, role };
  }
  
  async function adminUpdateAdmin(request) {
    const actor = await requireActiveAdmin(request, ["SUPER_ADMIN"]);
    const data = request.data || {};
  
    const targetUid = cleanString(data.uid, 128);
    const role = VALID_ADMIN_ROLES.includes(data.role) ? data.role : null;
    const disabled = Boolean(data.disabled);
    const name = cleanString(data.name, 120);
  
    if (!targetUid || !role) {
      throw new HttpsError("invalid-argument", "Target UID and valid role are required.");
    }
  
    if (targetUid === actor.uid && (disabled || role !== "SUPER_ADMIN")) {
      throw new HttpsError("failed-precondition", "You cannot disable or demote your own Super Admin account.");
    }
  
    const permissions = Array.isArray(data.permissions) && data.permissions.length
      ? data.permissions.map((p) => cleanString(p, 40)).filter(Boolean)
      : ROLE_DEFAULT_PERMISSIONS[role];
  
    await authAdmin.setCustomUserClaims(targetUid, {
      admin: !disabled,
      role: disabled ? null : role
    });
  
    if (disabled) {
      await authAdmin.revokeRefreshTokens(targetUid);
    }
  
    await db.collection("admins").doc(targetUid).set(
      {
        ...(name ? { name } : {}),
        role,
        permissions,
        disabled,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: actor.uid
      },
      { merge: true }
    );
  
    await writeActivityLog({
      adminUid: actor.uid,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "UPDATE_ADMIN",
      entityType: "admins",
      entityId: targetUid,
      details: `Updated admin ${targetUid}: role=${role}, disabled=${disabled}`
    });
  
    return { success: true };
  }
  
  async function adminDeleteAdmin(request) {
    const actor = await requireActiveAdmin(request, ["SUPER_ADMIN"]);
    const targetUid = cleanString(request.data?.uid, 128);
  
    if (!targetUid) {
      throw new HttpsError("invalid-argument", "Target UID is required.");
    }
    if (targetUid === actor.uid) {
      throw new HttpsError("failed-precondition", "You cannot remove your own Super Admin account.");
    }
  
    await authAdmin.setCustomUserClaims(targetUid, { admin: false, role: null });
    await authAdmin.revokeRefreshTokens(targetUid);
    await db.collection("admins").doc(targetUid).delete();
  
    await writeActivityLog({
      adminUid: actor.uid,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "DELETE_ADMIN",
      entityType: "admins",
      entityId: targetUid,
      details: `Removed administrator access for UID ${targetUid}`
    });
  
    return { success: true };
  }
  
  /* ==========================================================================
     CLOUDINARY SIGNED UPLOAD & MEDIA MANAGEMENT (SECRETS SERVER-SIDE ONLY)
     ========================================================================== */
  
  async function getCloudinaryUploadSignature(request) {
    await requireActiveAdmin(request, ["SUPER_ADMIN", "CONTENT_ADMIN"]);
  
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";
    const apiKey = process.env.CLOUDINARY_API_KEY || "";
    const apiSecret = process.env.CLOUDINARY_API_SECRET || "";
  
    if (!cloudName || !apiKey || !apiSecret) {
      throw new HttpsError(
        "failed-precondition",
        "Cloudinary server credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Cloud Functions environment."
      );
    }
  
    const rawFolder = cleanString(request.data?.folder || "gallery", 40).toLowerCase();
    const folderKey = ALLOWED_CLOUDINARY_FOLDERS.has(rawFolder) ? rawFolder : "gallery";
    const folder = `asha-centre/${folderKey}`;
    const timestamp = Math.floor(Date.now() / 1000);
  
    // Cloudinary signature string must be sorted alphabetically by parameter name
    const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(toSign).digest("hex");
  
    return {
      cloudName,
      apiKey,
      timestamp,
      folder,
      signature
    };
  }
  
  async function deleteCloudinaryAsset(request) {
    const admin = await requireActiveAdmin(request, ["SUPER_ADMIN", "CONTENT_ADMIN"]);
    const publicId = cleanString(request.data?.publicId, 240);
  
    if (!publicId || !publicId.startsWith("asha-centre/")) {
      throw new HttpsError("invalid-argument", "Valid Cloudinary publicId under asha-centre/ is required.");
    }
  
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";
    const apiKey = process.env.CLOUDINARY_API_KEY || "";
    const apiSecret = process.env.CLOUDINARY_API_SECRET || "";
  
    if (!cloudName || !apiKey || !apiSecret) {
      return { deleted: false, reason: "Cloudinary server credentials not configured." };
    }
  
    const timestamp = Math.floor(Date.now() / 1000);
    const toSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(toSign).digest("hex");
  
    const body = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: apiKey,
      signature
    });
  
    const resourceType = request.data?.resourceType === "video" ? "video" : "image";
    const resp = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`, {
      method: "POST",
      body
    });
    const json = await resp.json();
  
    await writeActivityLog({
      adminUid: admin.uid,
      adminEmail: admin.email,
      adminRole: admin.role,
      action: "DELETE_CLOUDINARY_ASSET",
      entityType: "media",
      entityId: publicId,
      details: `Cloudinary result: ${json.result || "unknown"}`
    });
  
    return { deleted: json.result === "ok", result: json.result || "unknown" };
  }
  
  /* ==========================================================================
     DIRECT CHAIRMAN ADMISSION, FEE LEDGER & STUDENT CERTIFICATE MANAGEMENT
     ========================================================================== */
  
  async function adminDirectAdmitStudent(request) {
    const actor = await requireActiveAdmin(request, ["SUPER_ADMIN", "STUDENT_MANAGER"]);
    const data = request.data || {};
  
    const fullName = cleanString(data.fullName, 120);
    const fatherName = cleanString(data.fatherName, 120);
    const mobileNumber = normalizePhone(data.mobileNumber);
    const whatsappNumber = data.whatsappNumber ? normalizePhone(data.whatsappNumber) : "";
    const email = cleanString(data.email || "", 150).toLowerCase();
    const password = typeof data.password === "string" ? data.password : "";
    const courseId = cleanString(data.courseId, 100);
    const courseName = cleanString(data.courseName, 150);
    const batch = cleanString(data.batch, 80);
    const rollNumber = cleanString(data.rollNumber, 60);
    const address = cleanString(data.address, 400);
    const qualification = cleanString(data.qualification, 120);
    const totalCourseFee = Math.max(0, Number(data.totalCourseFee || 0));
    const monthlyFee = Math.max(0, Number(data.monthlyFee || 0));
    const admissionFeePaid = Math.max(0, Number(data.admissionFeePaid || 0));
    const paymentMode = cleanString(data.paymentMode || "Cash", 40) || "Cash";
    const remarks = cleanString(data.remarks || "", 240);
  
    if (!fullName || !/^[6-9]\d{9}$/.test(mobileNumber) || !courseName) {
      throw new HttpsError("invalid-argument", "Full Name, valid 10-digit Mobile Number, and Course are required.");
    }
    if (password && (!email || !isValidEmail(email))) {
      throw new HttpsError("invalid-argument", "Valid student email is required when setting a portal password.");
    }
    if (password && password.length < 6) {
      throw new HttpsError("invalid-argument", "Student portal password must be at least 6 characters.");
    }
  
    let uid = null;
    if (email && isValidEmail(email)) {
      try {
        const existing = await authAdmin.getUserByEmail(email);
        uid = existing.uid;
        if (password) {
          await authAdmin.updateUser(uid, { password, displayName: fullName, disabled: false });
        }
      } catch (err) {
        if (err.code === "auth/user-not-found" && password) {
          const created = await authAdmin.createUser({
            email,
            password,
            displayName: fullName,
            emailVerified: true,
            disabled: false
          });
          uid = created.uid;
        } else if (err.code !== "auth/user-not-found") {
          throw err;
        }
      }
    }
  
    const studentRef = uid ? db.collection("students").doc(uid) : db.collection("students").doc();
    const appRef = db.collection("applications").doc();
    const feeRef = admissionFeePaid > 0 ? db.collection("studentFees").doc() : null;
    const totalDue = Math.max(0, totalCourseFee - admissionFeePaid);
    const todayIso = new Date().toISOString().slice(0, 10);
  
    const txResult = await db.runTransaction(async (tx) => {
      const appSeq = await prepareSequenceNumber(tx, "applications", "ASHA");
      const rcptSeq = feeRef ? await prepareSequenceNumber(tx, "receipts", "RCPT") : null;
      const applicationNumber = appSeq.value;
      const receiptNumber = rcptSeq ? rcptSeq.value : "";
  
      appSeq.commit();
      if (rcptSeq) rcptSeq.commit();
  
      tx.set(appRef, {
        applicationNumber,
        fullName,
        fatherName: fatherName || "",
        mobileNumber,
        whatsappNumber: whatsappNumber || null,
        email: email || null,
        address: address || "",
        courseId: courseId || null,
        courseName,
        qualification: qualification || "",
        status: "Admission Confirmed",
        studentUid: uid || null,
        submittedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        createdByAdmin: actor.uid
      });
  
      tx.set(
        studentRef,
        {
          uid: uid || null,
          name: fullName,
          fatherName: fatherName || "",
          applicationNumber,
          mobileNumber,
          whatsappNumber: whatsappNumber || "",
          email: email || "",
          courseId: courseId || null,
          courseName,
          batch,
          rollNumber,
          address,
          qualification,
          registrationDate: todayIso,
          status: "Active",
          courseCompleted: false,
          accountDisabled: false,
          totalCourseFee,
          monthlyFee,
          totalPaid: admissionFeePaid,
          totalDue,
          admittedBy: actor.uid,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        },
        { merge: true }
      );
  
      if (feeRef) {
        tx.set(feeRef, {
          studentDocId: studentRef.id,
          studentUid: uid || null,
          studentEmail: email || "",
          studentName: fullName,
          applicationNumber,
          rollNumber,
          courseName,
          feeType: "Admission Fee",
          feeMonth: todayIso.slice(0, 7),
          amountPaid: admissionFeePaid,
          dueAmountAfter: totalDue,
          paymentMode,
          receiptNumber,
          paidDate: todayIso,
          status: totalDue === 0 ? "Paid" : "Partial",
          remarks: remarks || "Admission Fee Received",
          recordedBy: actor.uid,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        });
      }
  
      return { applicationNumber, receiptNumber };
    });
  
    await writeActivityLog({
      adminUid: actor.uid,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "DIRECT_ADMIT_STUDENT",
      entityType: "students",
      entityId: studentRef.id,
      details: `${fullName} (${txResult.applicationNumber})${uid ? " [Portal Login Created]" : ""}`
    });
  
    return {
      success: true,
      studentId: studentRef.id,
      uid,
      email,
      applicationNumber: txResult.applicationNumber,
      receiptNumber: txResult.receiptNumber
    };
  }
  
  async function recalculateStudentFeeTotals(studentRef, stuData) {
    const queries = [db.collection("studentFees").where("studentDocId", "==", studentRef.id).get()];
    if (stuData.uid && stuData.uid !== studentRef.id) {
      queries.push(db.collection("studentFees").where("studentUid", "==", stuData.uid).get());
    }
    const snaps = await Promise.all(queries);
    const feeMap = new Map();
    snaps.forEach((snap) => {
      snap.docs.forEach((d) => {
        if (!feeMap.has(d.id)) {
          feeMap.set(d.id, { id: d.id, ...d.data() });
        }
      });
    });
  
    const fees = Array.from(feeMap.values()).sort((a, b) =>
      formatDateValue(b.paidDate || b.createdAt).localeCompare(formatDateValue(a.paidDate || a.createdAt))
    );
    const totalPaid = fees
      .filter((f) => f.status !== "Due")
      .reduce((sum, f) => sum + Number(f.amountPaid || 0), 0);
    const totalCourseFee = Number(stuData.totalCourseFee || 0);
    const totalDue = totalCourseFee > 0 ? Math.max(0, totalCourseFee - totalPaid) : Number(stuData.totalDue || 0);
  
    return { fees, totalPaid, totalDue };
  }
  
  async function adminManageStudentFee(request) {
    const actor = await requireActiveAdmin(request, ["SUPER_ADMIN", "STUDENT_MANAGER"]);
    const data = request.data || {};
    const action = cleanString(data.action || "list", 30);
    const studentDocId = cleanString(data.studentDocId, 128);
  
    if (!studentDocId) {
      throw new HttpsError("invalid-argument", "Student ID is required.");
    }
  
    const studentRef = db.collection("students").doc(studentDocId);
    const stuSnap = await studentRef.get();
    if (!stuSnap.exists) {
      throw new HttpsError("not-found", "Student record not found.");
    }
    let stuData = stuSnap.data();
  
    if (action === "updatePlan") {
      const totalCourseFee = Math.max(0, Number(data.totalCourseFee || 0));
      const monthlyFee = Math.max(0, Number(data.monthlyFee || 0));
      const currentCalc = await recalculateStudentFeeTotals(studentRef, { ...stuData, totalCourseFee });
      const totalDue =
        data.totalDue !== undefined && data.totalDue !== ""
          ? Math.max(0, Number(data.totalDue))
          : currentCalc.totalDue;
  
      await studentRef.set(
        { totalCourseFee, monthlyFee, totalPaid: currentCalc.totalPaid, totalDue, updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
      await writeActivityLog({
        adminUid: actor.uid,
        adminEmail: actor.email,
        adminRole: actor.role,
        action: "UPDATE_STUDENT_FEE_PLAN",
        entityType: "students",
        entityId: studentDocId,
        details: `${stuData.name}: Total=${totalCourseFee}, Monthly=${monthlyFee}, Due=${totalDue}`
      });
      return {
        success: true,
        feeSummary: { totalCourseFee, monthlyFee, totalPaid: currentCalc.totalPaid, totalDue },
        fees: currentCalc.fees
      };
    }
  
    if (action === "addEntry") {
      const feeType = cleanString(data.feeType || "Monthly Fee", 60) || "Monthly Fee";
      const feeMonth = cleanString(data.feeMonth || "", 30);
      const amountPaid = Math.max(0, Number(data.amountPaid || 0));
      const dueAmountAfter = Math.max(0, Number(data.dueAmountAfter || 0));
      const paymentMode = cleanString(data.paymentMode || "Cash", 40) || "Cash";
      const paidDate = cleanString(data.paidDate || new Date().toISOString().slice(0, 10), 25);
      const status = ["Paid", "Partial", "Due"].includes(data.status) ? data.status : "Paid";
      const remarks = cleanString(data.remarks || "", 240);
  
      const feeRef = db.collection("studentFees").doc();
      const receiptNumber =
        status === "Due" && amountPaid === 0
          ? ""
          : await db.runTransaction((tx) => generateNextReceiptNumber(tx));
  
      await feeRef.set({
        studentDocId,
        studentUid: stuData.uid || null,
        studentEmail: (stuData.email || "").toLowerCase(),
        studentName: stuData.name || "",
        applicationNumber: stuData.applicationNumber || "",
        rollNumber: stuData.rollNumber || "",
        courseName: stuData.courseName || "",
        feeType,
        feeMonth,
        amountPaid,
        dueAmountAfter,
        paymentMode,
        receiptNumber,
        paidDate,
        status,
        remarks,
        recordedBy: actor.uid,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });
  
      const refreshed = await recalculateStudentFeeTotals(studentRef, stuData);
      const finalDue =
        data.dueAmountAfter !== undefined && data.dueAmountAfter !== ""
          ? dueAmountAfter
          : refreshed.totalDue;
  
      await studentRef.set(
        { totalPaid: refreshed.totalPaid, totalDue: finalDue, updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
  
      await writeActivityLog({
        adminUid: actor.uid,
        adminEmail: actor.email,
        adminRole: actor.role,
        action: "RECORD_STUDENT_FEE",
        entityType: "studentFees",
        entityId: feeRef.id,
        details: `${stuData.name}: ${feeType} ₹${amountPaid} (${status}) ${receiptNumber}`
      });
  
      return {
        success: true,
        receiptNumber,
        feeSummary: {
          totalCourseFee: Number(stuData.totalCourseFee || 0),
          monthlyFee: Number(stuData.monthlyFee || 0),
          totalPaid: refreshed.totalPaid,
          totalDue: finalDue
        },
        fees: refreshed.fees
      };
    }
  
    if (action === "deleteEntry") {
      const feeId = cleanString(data.feeId, 128);
      if (!feeId) throw new HttpsError("invalid-argument", "Fee entry ID is required.");
      await db.collection("studentFees").doc(feeId).delete();
  
      const refreshed = await recalculateStudentFeeTotals(studentRef, stuData);
      await studentRef.set(
        { totalPaid: refreshed.totalPaid, totalDue: refreshed.totalDue, updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
      return {
        success: true,
        feeSummary: {
          totalCourseFee: Number(stuData.totalCourseFee || 0),
          monthlyFee: Number(stuData.monthlyFee || 0),
          totalPaid: refreshed.totalPaid,
          totalDue: refreshed.totalDue
        },
        fees: refreshed.fees
      };
    }
  
    const current = await recalculateStudentFeeTotals(studentRef, stuData);
    return {
      success: true,
      feeSummary: {
        totalCourseFee: Number(stuData.totalCourseFee || 0),
        monthlyFee: Number(stuData.monthlyFee || 0),
        totalPaid: Number(stuData.totalPaid ?? current.totalPaid),
        totalDue:
          stuData.totalDue !== undefined && stuData.totalDue !== null
            ? Number(stuData.totalDue)
            : current.totalDue
      },
      fees: current.fees
    };
  }
  
  async function adminManageStudentCertificate(request) {
    const actor = await requireActiveAdmin(request, ["SUPER_ADMIN"]);
    const data = request.data || {};
    const studentDocId = cleanString(data.studentDocId, 128);
    const certificateNumber = cleanString(data.certificateNumber, 80).toUpperCase();
    const verificationId = cleanString(data.verificationId, 80).toUpperCase();
    const issueDate = cleanString(data.issueDate || new Date().toISOString().slice(0, 10), 25);
    const status = ["Valid", "Pending", "Revoked"].includes(data.status) ? data.status : "Valid";
    const imageUrl = cleanString(data.imageUrl || "", 500);
    const imagePublicId = cleanString(data.imagePublicId || "", 240);
    const notes = cleanMultilineString(data.notes || "", 500);
    const courseCompleted = data.courseCompleted !== false;
  
    if (!studentDocId || !certificateNumber || !verificationId) {
      throw new HttpsError("invalid-argument", "Student ID, Certificate Number, and Verification ID are required.");
    }
  
    const stuRef = db.collection("students").doc(studentDocId);
    const stuSnap = await stuRef.get();
    if (!stuSnap.exists) {
      throw new HttpsError("not-found", "Student record not found.");
    }
    const stuData = stuSnap.data();
  
    const existingCertSnap = await db
      .collection("certificates")
      .where("certificateNumber", "==", certificateNumber)
      .limit(1)
      .get();
    const certRef = !existingCertSnap.empty
      ? existingCertSnap.docs[0].ref
      : db.collection("certificates").doc();
  
    await certRef.set(
      {
        studentDocId,
        studentUid: stuData.uid || null,
        studentEmail: (stuData.email || "").toLowerCase(),
        applicationNumber: stuData.applicationNumber || "",
        studentName: stuData.name || "",
        courseName: stuData.courseName || "",
        certificateNumber,
        verificationId,
        issueDate,
        status,
        imageUrl,
        imagePublicId,
        notes,
        issuedBy: actor.uid,
        updatedAt: FieldValue.serverTimestamp(),
        createdAt: existingCertSnap.empty ? FieldValue.serverTimestamp() : existingCertSnap.docs[0].data().createdAt || FieldValue.serverTimestamp()
      },
      { merge: true }
    );
  
    if (courseCompleted) {
      await stuRef.set(
        { courseCompleted: true, status: "Completed", updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
    }
  
    await writeActivityLog({
      adminUid: actor.uid,
      adminEmail: actor.email,
      adminRole: actor.role,
      action: "ISSUE_STUDENT_CERTIFICATE",
      entityType: "certificates",
      entityId: certRef.id,
      details: `Certificate ${certificateNumber} for ${stuData.name}`
    });
  
    return { success: true, certId: certRef.id, certificateNumber, verificationId };
  }
  

  return {
    submitApplication,
    checkApplicationStatus,
    verifyCertificate,
    getStudentPortalData,
    registerStudentPortalProfile,
    adminManageStudentLogin,
    submitContactMessage,
    verifyAdminSession,
    adminGetDashboardStats,
    adminLogActivity,
    adminCreateApplication,
    adminUpdateApplicationStatus,
    adminCreateAdmin,
    adminUpdateAdmin,
    adminDeleteAdmin,
    getCloudinaryUploadSignature,
    deleteCloudinaryAsset,
    adminDirectAdmitStudent,
    adminManageStudentFee,
    adminManageStudentCertificate
  };
}

module.exports = { createHandlers };
