/**
 * Shared Firebase Project Configuration for ASHA COMPUTER EDUCATION CENTER Admin Panel
 *
 * Must point to the exact same Firebase project as the public website (`public/js/firebase-config.js`).
 * Never place Cloudinary API secrets or Firebase Admin SDK keys here.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyDqEsJANnPFxTzet3tVQ0dXXecm0e68UiU",
  authDomain: "rahulkumar-7ac70.firebaseapp.com",
  projectId: "rahulkumar-7ac70",
  storageBucket: "rahulkumar-7ac70.firebasestorage.app",
  messagingSenderId: "690772754646",
  appId: "1:690772754646:web:9c7997a4a0eb06067c4977"
};

export const functionsRegion = "us-central1";

/**
 * Optional Netlify Functions API base URL (defaults to "/.netlify/functions/api" on Netlify).
 */
export const netlifyApiBaseUrl = "";

export const INSTITUTE_META = {
  instituteName: "ASHA COMPUTER EDUCATION CENTER",
  directorName: "Rahul Kumar",
  directorQualification: "Master of Computer Application",
  directorProfession: "Software Developer",
  nitiAayogId: "BR/2022/0304927",
  certification: "AN ISO 9001:2015 Certified",
  address: "Shankar Talkies Road, Tajpur, Samastipur, Bihar – 848130",
  phone: "9525969744"
};

export function isFirebaseConfigured() {
  if (!firebaseConfig || typeof firebaseConfig !== "object") return false;
  return ["apiKey", "authDomain", "projectId", "appId"].every((k) => {
    const val = String(firebaseConfig[k] || "").trim();
    return val.length > 0 && !val.startsWith("YOUR_");
  });
}
