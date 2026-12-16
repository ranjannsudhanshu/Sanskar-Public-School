# Sanskar Public School — Website & School ERP

<p align="center">
  <strong>A modern school website and digital management platform</strong><br />
  Bringing school information, academic workflows, and administration together.
</p>

<p align="center">
  <a href="https://sanskar-public-school-two.vercel.app/"><strong>🌐 Live Website</strong></a>
  &nbsp; • &nbsp;
  <a href="https://sanskar-public-school.onrender.com/"><strong>⚙️ Backend API</strong></a>
  &nbsp; • &nbsp;
  <a href="https://github.com/ranjannsudhanshu/Sanskar-Public-School"><strong>💻 Source Code</strong></a>
</p>

---

## About the Project

**Sanskar Public School** is a full-stack school website and ERP (Enterprise Resource Planning) project designed to support day-to-day school operations through a single digital platform.

The project combines a public-facing school website with management features for administrators, teachers, and students. It is built with a React frontend, an Express.js backend, and a PostgreSQL database.

## Live Links

| Service | URL |
| --- | --- |
| School Website | https://sanskar-public-school-two.vercel.app/ |
| Backend API | https://sanskar-public-school.onrender.com/ |
| Backend Health Check | https://sanskar-public-school.onrender.com/api/health |
| GitHub Repository | https://github.com/ranjannsudhanshu/Sanskar-Public-School |

## Key Features

### School Website
- Public school website and information pages.
- Notices, announcements, and school updates.
- Gallery and website media support.
- Contact messages and enquiry-related information.

### School Management
- Admin dashboard for managing school information and operations.
- Student and staff records.
- Teacher management.
- Class and section management.
- Attendance management.
- Class timetable management.
- Fee invoices, fee structures, and payment records.
- Examination and student result management.
### Teacher & Academic Portal
- Teacher portal and class assignments.
- Homework creation and management.
- Student homework submissions.
- Examination result entry with teacher attribution.
- Timetable access.

### Platform & Security
- Role-oriented application workflows.
- Password hashing and token-based authentication support.
- API request validation and rate limiting.
- Security headers and CORS configuration.
- Private object storage integration for supported uploaded files.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 8, JavaScript, Axios, Lucide React |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL (Neon) |
| File Storage | S3-compatible object storage |
| Authentication & Security | JSON Web Tokens, bcryptjs, Helmet, express-rate-limit, Zod |
| Email | Nodemailer |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Source Control | Git & GitHub |

## Project Structure

```text
Sanskar-Public-School/
├── client/       # React + Vite frontend
├── server/       # Express.js backend and API
└── README.md
```

## Run Locally

### Prerequisites
- Node.js (LTS recommended)
- npm
- PostgreSQL database (or a Neon PostgreSQL project)

### 1. Clone the repository

```bash
git clone https://github.com/ranjannsudhanshu/Sanskar-Public-School.git
cd Sanskar-Public-School
```

### 2. Install frontend dependencies

```bash
cd client
npm install
```

Create the frontend environment file at `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

### 3. Install backend dependencies

Open another terminal:

```bash
cd server
npm install
```

Create `server/.env` using the variable names documented in the server configuration or environment example. Configure your own PostgreSQL connection, authentication secret, email provider, allowed frontend origin, and object-storage credentials.

**Do not commit real passwords, API keys, database URLs, email app passwords, or other secrets to GitHub.**

Start the backend:

```bash
npm run dev
```

The backend production start command is:

```bash
npm start
```

## Deployment

The current live deployment uses:

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** Neon PostgreSQL
- **File storage:** S3-compatible object storage

The frontend communicates with the backend through the `VITE_API_URL` environment variable. Production environment variables and credentials are configured in the respective hosting dashboards and are intentionally not stored in this repository.

## Database & Migrations

Database schema changes are maintained in the `server/migrations` directory. Apply migrations to the intended database environment before using features that depend on the new schema. Keep development and production database environments separate.

## Contributing

1. Fork the repository.
2. Create a feature branch.
3. Make and test your changes.
4. Open a pull request with a clear description.

Please do not include private credentials, student personal information, or production database records in commits or issues.

## Project Maintainer

**Sudhanshu Ranjan**

- GitHub: https://github.com/ranjannsudhanshu
- Project Repository: https://github.com/ranjannsudhanshu/Sanskar-Public-School

---

<p align="center">
  Built to support better school communication and smarter school management.
</p>
