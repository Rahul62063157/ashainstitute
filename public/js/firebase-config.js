/**
 * Firebase & Institute Configuration
 *
 * Replace the placeholder values in `firebaseConfig` with your actual
 * Firebase Web App credentials from:
 * Firebase Console -> Project Settings -> General -> Your apps -> Web app
 *
 * IMPORTANT: Never place Cloudinary API Secrets or Firebase Admin SDK keys here.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyDqEsJANnPFxTzet3tVQ0dXXecm0e68UiU",
  authDomain: "rahulkumar-7ac70.firebaseapp.com",
  projectId: "rahulkumar-7ac70",
  storageBucket: "rahulkumar-7ac70.firebasestorage.app",
  messagingSenderId: "690772754646",
  appId: "1:690772754646:web:9c7997a4a0eb06067c4977"
};

/**
 * Cloud Functions region (must match deployed Firebase Functions region).
 */
export const functionsRegion = "us-central1";

/**
 * Optional Netlify Functions API base URL (defaults to "/.netlify/functions/api" on Netlify).
 */
export const netlifyApiBaseUrl = "";

/**
 * Official Institute Identity Information (fallback when Firestore settings
 * are loading or before Firebase is configured).
 * Dynamic fields like logoUrl, directorPhotoUrl, banners, openingHours,
 * copyrightText, and socialLinks are loaded from Firestore `settings/site`.
 */
export const INSTITUTE_DEFAULTS = {
  instituteName: "ASHA COMPUTER EDUCATION CENTER",
  tagline: "ज्ञान, कौशल और आत्मविश्वास – सफलता की तीन मजबूत सीढ़ियाँ",
  additionalTagline: "Learn, Practice, Succeed",
  promotionalText: "Skill Today, Success Tomorrow",
  heroTitle: "Practical Computer & Coding Education",
  heroHighlight: "in Tajpur, Samastipur.",
  heroDescription:
    "Hands-on training in ADCA, DCA, Tally Prime with GST, Hindi & English Typing, Web Designing, and Programming — guided by experienced mentors.",
  heroSideDescription:
    "Daily 1:1 computer lab practice, structured notes, and verified certification for students and job aspirants.",
  aboutHeading: "Practical Digital Education in Tajpur, Samastipur",
  founderRoleLabel: "Founder & Chairman",
  directorName: "Rahul Kumar",
  directorQualification: "Master of Computer Application",
  directorProfession: "Software Developer",
  directorExperience: "8+ Years in Teaching & Software Development",
  directorPhone: "9525969744",
  directorCustomFields: [
    { label: "Qualification", value: "Master of Computer Application" },
    { label: "Profession", value: "Software Developer" },
    { label: "Experience", value: "8+ Years in Teaching & Software Development" },
    { label: "Accreditation", value: "AN ISO 9001:2015 Certified" }
  ],
  directorMessage:
    "Our goal is to build practical technical confidence in every student through hands-on lab practice, modern programming, and dedicated mentorship.",
  directorFullBio:
    "With a Master of Computer Application (MCA) degree and hands-on experience as a Software Developer, Rahul Kumar founded ASHA Computer Education Center in Tajpur, Samastipur to bridge the gap between textbook learning and real workplace skills. Every batch focuses on daily practical lab sessions, clear foundational logic, and individual attention so students become confident for office jobs, competitive typing exams, accounting, and software development.",
  directorExpertise: [
    "Software Development",
    "C, C++, Python & Java",
    "Web Designing",
    "Career Mentorship"
  ],
  visibleSections: {
    highlights: true,
    announcements: true,
    about: true,
    courses: true,
    programming: true,
    facilities: true,
    gallery: true,
    admissions: true,
    portals: true,
    contact: true
  },
  galleryCategories: [
    "Institute",
    "Computer Lab",
    "Classroom",
    "Students",
    "Events",
    "Training",
    "Other"
  ],
  nitiAayogId: "BR/2022/0304927",
  certification: "AN ISO 9001:2015 Certified",
  address: "Shankar Talkies Road, Tajpur, Samastipur, Bihar – 848130",
  phone: "9525969744",
  whatsappNumber: "919525969744",
  email: "rahulkumar201@gmail.com",
  whatsappDefaultMessage:
    "Hello, I would like to enquire about courses offered by ASHA Computer Education Center.",
  openingHours: "Mon – Sat: 7:00 AM – 6:30 PM",
  copyrightText: "© 2026 ASHA Computer Education Center, Tajpur. All rights reserved.",
  studentAccountsEnabled: true
};

/**
 * Checks whether real Firebase credentials have been configured.
 */
export function isFirebaseConfigured() {
  if (!firebaseConfig || typeof firebaseConfig !== "object") return false;
  const required = ["apiKey", "authDomain", "projectId", "appId"];
  return required.every((key) => {
    const val = String(firebaseConfig[key] || "").trim();
    return val.length > 0 && !val.startsWith("YOUR_");
  });
}
