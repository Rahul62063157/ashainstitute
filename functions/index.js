const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { createHandlers } = require("./handlers");

initializeApp();
const handlers = createHandlers({
  db: getFirestore(),
  authAdmin: getAuth(),
  FieldValue,
  HttpsError
});

exports.submitApplication = onCall({ cors: true }, handlers.submitApplication);
exports.checkApplicationStatus = onCall({ cors: true }, handlers.checkApplicationStatus);
exports.verifyCertificate = onCall({ cors: true }, handlers.verifyCertificate);
exports.getStudentPortalData = onCall({ cors: true }, handlers.getStudentPortalData);
exports.registerStudentPortalProfile = onCall({ cors: true }, handlers.registerStudentPortalProfile);
exports.adminManageStudentLogin = onCall({ cors: true }, handlers.adminManageStudentLogin);
exports.submitContactMessage = onCall({ cors: true }, handlers.submitContactMessage);
exports.verifyAdminSession = onCall({ cors: true }, handlers.verifyAdminSession);
exports.adminGetDashboardStats = onCall({ cors: true }, handlers.adminGetDashboardStats);
exports.adminLogActivity = onCall({ cors: true }, handlers.adminLogActivity);
exports.adminCreateApplication = onCall({ cors: true }, handlers.adminCreateApplication);
exports.adminUpdateApplicationStatus = onCall({ cors: true }, handlers.adminUpdateApplicationStatus);
exports.adminCreateAdmin = onCall({ cors: true }, handlers.adminCreateAdmin);
exports.adminUpdateAdmin = onCall({ cors: true }, handlers.adminUpdateAdmin);
exports.adminDeleteAdmin = onCall({ cors: true }, handlers.adminDeleteAdmin);
exports.getCloudinaryUploadSignature = onCall({ cors: true }, handlers.getCloudinaryUploadSignature);
exports.deleteCloudinaryAsset = onCall({ cors: true }, handlers.deleteCloudinaryAsset);
exports.adminDirectAdmitStudent = onCall({ cors: true }, handlers.adminDirectAdmitStudent);
exports.adminManageStudentFee = onCall({ cors: true }, handlers.adminManageStudentFee);
exports.adminManageStudentCertificate = onCall({ cors: true }, handlers.adminManageStudentCertificate);
