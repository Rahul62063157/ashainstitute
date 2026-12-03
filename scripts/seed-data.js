/**
 * Production & Emulator Initial Seeder for ASHA COMPUTER EDUCATION CENTER
 * Seeds ONLY official institute settings, real curriculum (courses, programming languages, facilities),
 * real WhatsApp contact link, and the Super Admin account — NO demo/fake records.
 *
 * Usage (Emulator):
 *   set FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
 *   set FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
 *   node scripts/seed-data.js
 */
const path = require("path");

function loadAdminSubmodule(subpath) {
  const resolved = require.resolve(subpath, {
    paths: [__dirname, path.resolve(__dirname, "../functions/node_modules")]
  });
  return require(resolved);
}

const { initializeApp, applicationDefault } = loadAdminSubmodule("firebase-admin/app");
const { getAuth } = loadAdminSubmodule("firebase-admin/auth");
const { getFirestore, FieldValue } = loadAdminSubmodule("firebase-admin/firestore");

const isEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);
if (isEmulator) {
  initializeApp({ projectId: process.env.GCLOUD_PROJECT || "rahulkumar-7ac70" });
} else {
  initializeApp({ credential: applicationDefault() });
}

const db = getFirestore();
const auth = getAuth();

const SUPER_ADMIN_PERMISSIONS = [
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

async function upsertDoc(collection, id, data) {
  await db.collection(collection).doc(id).set(
    {
      ...data,
      updatedAt: FieldValue.serverTimestamp(),
      createdAt: data.createdAt || FieldValue.serverTimestamp()
    },
    { merge: true }
  );
}

async function main() {
  console.log(`Initializing ASHA Computer Education Center (${isEmulator ? "EMULATOR" : "PRODUCTION"})...`);

  // 1. Official Institute Settings (preserve any existing customizations on re-seed)
  const existingSiteSnap = await db.collection("settings").doc("site").get();
  const existingSite = existingSiteSnap.exists ? existingSiteSnap.data() || {} : {};
  await db.collection("settings").doc("site").set(
    {
      instituteName: "ASHA COMPUTER EDUCATION CENTER",
      certification: "AN ISO 9001:2015 Certified",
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
      founderRoleLabel: existingSite.founderRoleLabel || "Founder & Chairman",
      nitiAayogId: "BR/2022/0304927",
      directorName: existingSite.directorName || "Rahul Kumar",
      directorQualification: existingSite.directorQualification || "Master of Computer Application",
      directorProfession: existingSite.directorProfession || "Software Developer",
      directorExperience: existingSite.directorExperience || "8+ Years in Teaching & Software Development",
      directorPhone: existingSite.directorPhone || "9525969744",
      directorCustomFields: existingSite.directorCustomFields || [
        { label: "Qualification", value: "Master of Computer Application" },
        { label: "Profession", value: "Software Developer" },
        { label: "Experience", value: "8+ Years in Teaching & Software Development" },
        { label: "Accreditation", value: "AN ISO 9001:2015 Certified" }
      ],
      visibleSections: existingSite.visibleSections || {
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
      galleryCategories: existingSite.galleryCategories || [
        "Institute",
        "Computer Lab",
        "Classroom",
        "Students",
        "Events",
        "Training",
        "Other"
      ],
      directorMessage:
        existingSite.directorMessage ||
        "Our goal is to build practical technical confidence in every student through hands-on lab practice, modern programming, and dedicated mentorship.",
      directorFullBio:
        existingSite.directorFullBio ||
        "With a Master of Computer Application (MCA) degree and hands-on experience as a Software Developer, Rahul Kumar founded ASHA Computer Education Center in Tajpur, Samastipur to bridge the gap between textbook learning and real workplace skills. Every batch focuses on daily practical lab sessions, clear foundational logic, and individual attention so students become confident for office jobs, competitive typing exams, accounting, and software development.",
      directorExpertise: existingSite.directorExpertise || [
        "Software Development",
        "C, C++, Python & Java",
        "Web Designing",
        "Career Mentorship"
      ],
      phone: "9525969744",
      whatsappNumber: "919525969744",
      email: "rahulkumar201@gmail.com",
      address: "Shankar Talkies Road, Tajpur, Samastipur, Bihar – 848130",
      openingHours: "Mon – Sat: 7:00 AM – 6:30 PM",
      aboutIntro:
        "ASHA Computer Education Center in Tajpur, Samastipur is dedicated to practical computer education, job-oriented technical training, and digital empowerment for students and career aspirants.",
      mission:
        "To deliver accessible, hands-on computer education that equips every learner with strong technical fundamentals and real-world confidence.",
      vision:
        "To build a skilled, digitally confident community where students excel in office productivity, accounting, web design, and software programming.",
      educationalApproach: [
        "1:1 Practical Computer Lab Sessions",
        "Structured Step-by-Step Curriculum",
        "Project & Career-Oriented Learning",
        "Personal Mentorship by Rahul Kumar (MCA)"
      ],
      copyrightText: "© 2026 ASHA Computer Education Center, Tajpur. All rights reserved.",
      whatsappDefaultMessage:
        "Hello, I would like to enquire about courses and admissions at ASHA Computer Education Center.",
      studentAccountsEnabled: true,
      updatedAt: FieldValue.serverTimestamp()
    },
    { merge: true }
  );

  // 2. Core Institute Courses
  const courses = [
    {
      id: "course-adca",
      name: "ADCA",
      fullName: "Advance Diploma in Computer Application",
      slug: "adca",
      category: "ADCA",
      duration: "12 Months",
      fee: "",
      eligibility: "10th / 12th Pass",
      certificateDetails: "AN ISO 9001:2015 Certified Diploma",
      shortDescription: "Comprehensive 1-year diploma covering MS Office, Tally Prime, DTP, Internet & Web Basics.",
      fullDescription:
        "Our flagship 12-month Advance Diploma in Computer Application prepares students for government exams, office administration, accounting, and digital design with daily practical lab sessions.",
      syllabusSummary: "Computer Fundamentals, Windows, MS Office (Word, Excel, PowerPoint), Tally Prime + GST, Photoshop, CorelDraw, HTML/CSS & Internet.",
      syllabus: [
        "Module 1: Computer Fundamentals & Windows OS",
        "Module 2: MS Word, MS Excel (Formulas & Pivot), MS PowerPoint",
        "Module 3: Tally Prime with GST Accounting & Billing",
        "Module 4: DTP (Adobe Photoshop & CorelDraw)",
        "Module 5: Internet, Email, Online Services & HTML/CSS Basics"
      ],
      admissionStatus: "Admissions Open",
      admissionOpen: true,
      featured: true,
      published: true,
      order: 1
    },
    {
      id: "course-dca",
      name: "DCA",
      fullName: "Diploma in Computer Application",
      slug: "dca",
      category: "DCA",
      duration: "6 Months",
      fee: "",
      eligibility: "8th / 10th Pass",
      certificateDetails: "AN ISO 9001:2015 Certified Diploma",
      shortDescription: "Essential 6-month computer diploma for office productivity, documentation, spreadsheets, and internet skills.",
      fullDescription:
        "Ideal for school students, job seekers, and beginners looking to build strong practical fluency in everyday computer operations and Microsoft Office.",
      syllabusSummary: "Fundamentals, Windows, MS Word, MS Excel, MS PowerPoint, MS Access & Internet Utilities.",
      syllabus: [
        "Module 1: Operating System & File Management",
        "Module 2: MS Word Document Formatting & Mail Merge",
        "Module 3: MS Excel Spreadsheets & Charts",
        "Module 4: MS PowerPoint Presentations & Internet"
      ],
      admissionStatus: "Admissions Open",
      admissionOpen: true,
      featured: true,
      published: true,
      order: 2
    },
    {
      id: "course-tally-prime",
      name: "TALLY PRIME",
      fullName: "Tally Prime with GST & Business Accounting",
      slug: "tally-prime-gst",
      category: "TALLY",
      duration: "3 Months",
      fee: "",
      eligibility: "10th / 12th / Commerce Students",
      certificateDetails: "Certified Accounting Specialist",
      shortDescription: "Complete practical accounting training with Tally Prime, GST billing, e-Invoicing, TDS & Payroll.",
      fullDescription:
        "Learn real business accounting workflows, voucher entry, GST returns (GSTR-1/3B), inventory management, and balance sheet preparation.",
      syllabusSummary: "Accounting Basics, Ledger & Voucher Creation, Inventory, GST Billing, TDS, Payroll & Financial Reports.",
      syllabus: [
        "Module 1: Fundamentals of Accounting & Company Creation",
        "Module 2: Day-to-Day Vouchers, Inventory & Godown Management",
        "Module 3: GST Configuration, CGST/SGST/IGST & E-Way Bill",
        "Module 4: TDS, Banking Reconciliation & Final Accounts"
      ],
      admissionStatus: "Admissions Open",
      admissionOpen: true,
      featured: true,
      published: true,
      order: 3
    },
    {
      id: "course-typing",
      name: "HINDI & ENGLISH TYPING",
      fullName: "Professional Hindi & English Touch Typing",
      slug: "hindi-english-typing",
      category: "Typing",
      duration: "3 Months",
      fee: "",
      eligibility: "Any Student / Exam Aspirant",
      certificateDetails: "Speed & Accuracy Certificate",
      shortDescription: "High-speed touch typing training for SSC, Beltron, Bihar Court, and office data-entry exams.",
      fullDescription:
        "Daily timed speed tests in English and Hindi (Kruti Dev / Mangal Inscript) with accuracy tracking.",
      syllabusSummary: "Home Row Mastery, Touch Typing Drills, English Speed Building, Hindi Kruti Dev & Mangal Typing Tests.",
      syllabus: [
        "Module 1: Finger Placement & Touch Typing Accuracy",
        "Module 2: English Speed Building",
        "Module 3: Hindi Typing (Kruti Dev 010 & Mangal Remington)",
        "Module 4: Exam Simulation & Practice"
      ],
      admissionStatus: "Admissions Open",
      admissionOpen: true,
      featured: false,
      published: true,
      order: 4
    },
    {
      id: "course-web-design",
      name: "WEB DESIGNING",
      fullName: "Certificate in Modern Web Designing",
      slug: "web-designing",
      category: "Web Designing",
      duration: "4 Months",
      fee: "",
      eligibility: "10th Pass / Basic Computer Knowledge",
      certificateDetails: "AN ISO 9001:2015 Certified",
      shortDescription: "Design responsive modern websites using HTML5, CSS3, Bootstrap, JavaScript & Live Hosting.",
      fullDescription:
        "Hands-on web design course focused on creating mobile-friendly websites, landing pages, forms, and interactive UI components.",
      syllabusSummary: "HTML5 Semantic Structure, CSS3 Flexbox/Grid, Responsive Design, JavaScript DOM & Project Deployment.",
      syllabus: [
        "Module 1: HTML5 Page Structure, Forms & Media",
        "Module 2: CSS3 Styling, Flexbox, Grid & Responsive Breakpoints",
        "Module 3: JavaScript Interactivity & Form Validation",
        "Module 4: Live Portfolio Website Project"
      ],
      admissionStatus: "Admissions Open",
      admissionOpen: true,
      featured: false,
      published: true,
      order: 5
    },
    {
      id: "course-programming",
      name: "PROGRAMMING",
      fullName: "Diploma in Software Programming (C, C++, Python, Java)",
      slug: "software-programming",
      category: "Programming Languages",
      duration: "6 Months",
      fee: "",
      eligibility: "10th / 12th / BCA / B.Sc IT",
      certificateDetails: "AN ISO 9001:2015 Certified",
      shortDescription: "Build strong coding logic and object-oriented programming skills for college & tech careers.",
      fullDescription:
        "Ideal for school, BCA, MCA, and engineering students wanting strong practical command over programming logic, algorithms, and real code.",
      syllabusSummary: "Logic Building, C & C++ Fundamentals, OOP Concepts, Python Scripting & Core Java.",
      syllabus: [
        "Module 1: Flowcharts, Logic Building & C Programming",
        "Module 2: C++ Object-Oriented Programming",
        "Module 3: Python Fundamentals, Data Structures & Automation",
        "Module 4: Core Java & Mini Projects"
      ],
      admissionStatus: "Admissions Open",
      admissionOpen: true,
      featured: false,
      published: true,
      order: 6
    }
  ];
  for (const c of courses) {
    const { id, ...rest } = c;
    await upsertDoc("courses", id, rest);
  }

  // 3. Programming Languages
  const langs = [
    {
      id: "lang-c",
      name: "C",
      introduction: "Foundational Systems & Logic Programming",
      description: "Build rock-solid programming logic, memory concepts, pointers, arrays, and structured coding.",
      topics: ["Variables, Loops & Functions", "Arrays & Strings", "Pointers & Structures", "File Handling"],
      order: 1,
      published: true
    },
    {
      id: "lang-cpp",
      name: "C++",
      introduction: "Object-Oriented Programming & DSA",
      description: "Master classes, inheritance, polymorphism, and STL for college exams and competitive coding.",
      topics: ["Classes & Objects", "Inheritance & Polymorphism", "Constructors & Templates", "Standard Template Library"],
      order: 2,
      published: true
    },
    {
      id: "lang-python",
      name: "Python",
      introduction: "Modern Scripting, Automation & Data",
      description: "Learn clean, readable syntax for automation, backend logic, problem solving, and data processing.",
      topics: ["Python Syntax & Control Flow", "Lists, Tuples & Dictionaries", "Functions & Modules", "File & JSON Handling"],
      order: 3,
      published: true
    },
    {
      id: "lang-java",
      name: "Java",
      introduction: "Enterprise & Object-Oriented Development",
      description: "Develop platform-independent applications using Core Java OOP, collections, and exception handling.",
      topics: ["JVM & Core Syntax", "OOP & Interfaces", "Exception Handling", "Collections Framework"],
      order: 4,
      published: true
    },
    {
      id: "lang-js",
      name: "JavaScript",
      introduction: "Interactive Web & Full-Stack Language",
      description: "Bring websites to life with DOM manipulation, modern ES6+, async APIs, and interactive apps.",
      topics: ["DOM & Events", "ES6+ Modern Syntax", "Fetch API & Async/Await", "Interactive Web Apps"],
      order: 5,
      published: true
    },
    {
      id: "lang-php",
      name: "PHP",
      introduction: "Server-Side Web & MySQL Integration",
      description: "Build dynamic database-driven websites and backend forms with PHP and SQL.",
      topics: ["Server-Side Scripting", "Forms & Sessions", "MySQL CRUD Operations", "Dynamic Websites"],
      order: 6,
      published: true
    }
  ];
  for (const l of langs) {
    const { id, ...rest } = l;
    await upsertDoc("programmingLanguages", id, rest);
  }

  // 4. Institute Facilities
  const facilities = [
    {
      id: "fac-lab",
      title: "Dedicated Computer Lab",
      description: "Individual systems for every student with updated software for uninterrupted daily hands-on practice.",
      order: 1,
      published: true
    },
    {
      id: "fac-guidance",
      title: "Experienced Mentorship",
      description: "Guided directly by Rahul Kumar (MCA, Software Developer) with clear concept explanation and doubt clearing.",
      order: 2,
      published: true
    },
    {
      id: "fac-typing",
      title: "Exam-Focused Typing Zone",
      description: "Dedicated Hindi (Kruti Dev / Mangal) and English typing practice with live speed and accuracy tracking.",
      order: 3,
      published: true
    },
    {
      id: "fac-cert",
      title: "Verified ISO Certification",
      description: "ISO 9001:2015 certified certificates with online verification IDs valid for jobs and skill verification.",
      order: 4,
      published: true
    }
  ];
  for (const f of facilities) {
    const { id, ...rest } = f;
    await upsertDoc("facilities", id, rest);
  }

  // 5. Real Official WhatsApp Link
  await upsertDoc("socialLinks", "soc-whatsapp", {
    platform: "WhatsApp",
    label: "WhatsApp",
    url: "https://wa.me/919525969744",
    order: 1,
    published: true
  });

  // 6. Super Admin Account (Provisioned in Auth + Firestore admins/ only when SEED_ADMIN_PASS is provided)
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPass = process.env.SEED_ADMIN_PASS || "";
  const adminName = process.env.SEED_ADMIN_NAME || "Rahul Kumar";

  if (adminEmail && adminPass) {
    let adminUser;
    try {
      adminUser = await auth.getUserByEmail(adminEmail);
      await auth.updateUser(adminUser.uid, {
        password: adminPass,
        displayName: adminName,
        emailVerified: true
      });
    } catch (err) {
      if (err.code === "auth/user-not-found") {
        adminUser = await auth.createUser({
          email: adminEmail,
          password: adminPass,
          displayName: adminName,
          emailVerified: true
        });
      } else {
        throw err;
      }
    }

    await auth.setCustomUserClaims(adminUser.uid, {
      admin: true,
      role: "SUPER_ADMIN"
    });

    await db.collection("admins").doc(adminUser.uid).set(
      {
        uid: adminUser.uid,
        email: adminEmail,
        name: adminName,
        role: "SUPER_ADMIN",
        permissions: SUPER_ADMIN_PERMISSIONS,
        disabled: false,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      },
      { merge: true }
    );

    console.log(`Super Admin ready: ${adminEmail} (UID: ${adminUser.uid})`);
  } else {
    console.log("Skipped Super Admin password seeding (use scripts/create-super-admin.js or set SEED_ADMIN_EMAIL & SEED_ADMIN_PASS).");
  }
  console.log("Real institute data initialized (no demo records).");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
