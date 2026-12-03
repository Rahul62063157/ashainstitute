# ASHA COMPUTER EDUCATION CENTER — Public Website & Separate Admin Panel

Complete, responsive, Red & Golden **Public Website** (`public/`) and **Separate Secure Admin Panel** (`admin/`) for **ASHA COMPUTER EDUCATION CENTER** (Tajpur, Samastipur, Bihar), sharing the same Firebase project, Firestore database schema, Cloud Functions backend, and Cloudinary media architecture.

---

## 1. Project Structure

```text
C:\ASHA CENTRE\
├── firebase.json              # Public Website Hosting, Firestore rules/indexes, and Functions config
├── firebase.admin.json        # Separate Firebase Hosting config for Admin Panel (`admin/`)
├── firestore.rules            # Role-Based Access Control (SUPER_ADMIN, CONTENT_ADMIN, STUDENT_MANAGER) & public rules
├── firestore.indexes.json     # Composite indexes for public & paginated admin queries
├── .firebaserc.example        # Sample Firebase project alias file
├── scripts/
│   └── create-super-admin.js  # Local CLI script to provision the first Super Admin securely
├── functions/
│   ├── package.json           # Node.js 20 Cloud Functions dependencies
│   └── index.js               # Public & Admin Cloud Functions + Cloudinary signed upload generator
├── public/                    # PUBLIC WEBSITE (separate from Admin Panel)
│   ├── index.html
│   ├── course.html
│   ├── status.html
│   ├── verify.html
│   ├── student.html
│   ├── 404.html
│   ├── css/
│   └── js/
└── admin/                     # SEPARATE ADMIN PANEL
    ├── index.html
    ├── favicon.svg
    ├── css/
    │   └── admin.css
    └── js/
        ├── firebase-config.js
        ├── admin-service.js
        ├── admin-ui.js
        ├── admin-app.js
        └── modules/
            ├── content-modules.js
            ├── student-modules.js
            └── system-modules.js
```

---

## 2. Role-Based Access Control (RBAC)

- **SUPER_ADMIN**: Full access across all 16 modules (Settings, Banners, Courses, Programming Languages, Facilities, Gallery, Students, Applications, Certificates, Announcements, Contact Messages, Social Media, Admin Management, Activity Logs, Security Settings).
- **CONTENT_ADMIN**: Website Settings, Banners, Courses, Programming Languages, Facilities, Gallery, Announcements, Social Media, Dashboard, Security.
- **STUDENT_MANAGER**: Students, Applications, Application Status Updates, Student Search & CSV Export, Dashboard, Security.

Authorization is enforced server-side via Firebase Auth Custom Claims (`admin: true`, `role`), Firestore `admins/{uid}` active status checks, `firestore.rules`, and Cloud Functions.

---

## 3. Setup, Cloudinary & Super Admin Instructions

### Step 1: Configure Firebase Credentials (Same Project for Both)
1. In [Firebase Console](https://console.firebase.google.com/), create/select your project and enable **Firestore Database**, **Authentication (Email/Password)**, **Cloud Functions** (Blaze plan), and **Hosting**.
2. Copy your Firebase Web App credentials into **both**:
   - `public/js/firebase-config.js`
   - `admin/js/firebase-config.js`
3. Copy `.firebaserc.example` to `.firebaserc` and replace `your-firebase-project-id` with your project ID.

### Step 2: Configure Cloudinary Secrets (Server-Side Only)
Never put your Cloudinary API Secret in `public/` or `admin/`. Set them in Cloud Functions environment variables (`functions/.env` before `firebase deploy --only functions`, or Firebase Secrets):
```env
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

### Step 3: Deploy Firestore Rules, Indexes, Functions & Public Website
```bash
cd functions && npm install && cd ..
firebase deploy --only firestore,functions,hosting
```

### Step 4: Deploy Separate Admin Panel
Host `admin/` on a separate Firebase Hosting site (recommended) using `firebase.admin.json`:
```bash
firebase deploy --config firebase.admin.json --only hosting
```

### Step 5: Create the First Super Admin (Local CLI Only)
Download a Firebase Service Account JSON key from **Project Settings -> Service Accounts** (keep it outside `public/` and `admin/` and never commit it), then run:
```bash
set GOOGLE_APPLICATION_CREDENTIALS=C:\path\to\serviceAccountKey.json
node scripts/create-super-admin.js admin@yourdomain.com "StrongPassword123!" "Rahul Kumar"
```
Then sign in to the Admin Panel with that email and password.

---

## 4. 100% Free Hosting on Netlify + Firebase Spark Plan (No Blaze Card Required)

Because Firebase Cloud Functions require a Blaze billing plan, this repository also includes a **Netlify Functions backend adapter** (`netlify/functions/api.js`) that shares the exact same handlers (`functions/handlers.js`) and runs **100% free on Netlify**.

### A. Enable Free Firebase Spark Services
1. Enable **Firestore Database** and **Authentication (Email/Password)** in Firebase Console (`rahulkumar-7ac70`).
2. Deploy security rules & indexes (free on Spark plan):
   ```bash
   firebase deploy --only firestore
   ```
3. Generate a Service Account key (**Firebase Console -> Project Settings -> Service Accounts -> Generate new private key**). Keep it private outside the repo, and run:
   ```bash
   set GOOGLE_APPLICATION_CREDENTIALS=C:\path\to\serviceAccountKey.json
   node scripts/create-super-admin.js your-admin-email@gmail.com "StrongPassword123!" "Rahul Kumar"
   node scripts/seed-data.js
   ```

### B. Deploy Public Website on Netlify (Site 1)
1. **Add new site -> Import an existing project -> GitHub** (`Rahul62063157/asha-computer`).
2. `netlify.toml` is auto-detected:
   - **Build command**: `npm install --omit=dev`
   - **Publish directory**: `public`
   - **Functions directory**: `netlify/functions`
3. In **Site Configuration -> Environment variables**, add:
   - `FIREBASE_SERVICE_ACCOUNT_JSON` = *(paste the full JSON content of your Firebase Service Account key)*
   - `CLOUDINARY_CLOUD_NAME` = *(your Cloudinary cloud name)*
   - `CLOUDINARY_API_KEY` = *(your Cloudinary API key)*
   - `CLOUDINARY_API_SECRET` = *(your Cloudinary API secret)*
4. Redeploy / Trigger deploy. Add your Netlify domain to **Firebase Console -> Authentication -> Settings -> Authorized domains**.

### C. Deploy Private Super Admin Panel on Netlify (Site 2)
1. Create a **second separate Netlify site** from the same GitHub repository.
2. Set build settings manually in Netlify UI:
   - **Build command**: `npm install --omit=dev`
   - **Publish directory**: `admin`
   - **Functions directory**: `netlify/functions`
3. Add the exact same 4 Environment Variables (`FIREBASE_SERVICE_ACCOUNT_JSON`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).
4. `admin/_headers` automatically adds `X-Robots-Tag: noindex, nofollow` so search engines never index your private admin URL, and every admin request is verified server-side via Firebase Auth + Custom Claims. Add the Admin Netlify domain to **Firebase Console -> Authentication -> Settings -> Authorized domains**.
