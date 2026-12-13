<div align="center">

# Library Management System

**Digital visitor attendance · Live library analytics · Developer workspace**

A self-hosted library attendance and operations platform for Poornima University.

![Next.js](https://img.shields.io/badge/Next.js-App_Router-000000?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-MariaDB-4479A1?logo=mysql&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)

</div>

## About the project

The Library Management System digitizes student and faculty entry and exit, tracks library occupancy, and provides librarians with attendance history, analytics and spreadsheet reports. It runs as one full-stack Next.js application backed by the existing MySQL/MariaDB database.

| Portal | Route | Purpose |
| --- | --- | --- |
| Visitor kiosk | `/` | Authenticated desk, student/faculty check-in and check-out, live statistics |
| Admin | `/admin` | Protected analytics, live visitors, attendance history, Excel import/export and PDF/XLSX analytics reports |
| Developer | `/developer` | Optional separately authenticated workspace explorer and local-only command console |

## Architecture

```mermaid
flowchart LR
    K[Visitor kiosk] --> N[Next.js App Router]
    A[Admin dashboard] --> N
    D[Developer workspace] --> N
    N --> S[Server authentication and APIs]
    S --> T[Attendance and analytics]
    T --> M[(MySQL / MariaDB)]
    S --> W[Restricted workspace]
    J[Optional external scheduler] --> T
```

**Stack:** Next.js, React, TypeScript, Tailwind CSS, Lucide, Recharts, Drizzle ORM, mysql2, ExcelJS and jsPDF. Node.js 22 or newer is required.

## Current application workflow

### Visitor attendance

The original visitor interface is retained. A kiosk operator signs in, selects the visitor role and submits the registration code.

```mermaid
flowchart TD
    L[Kiosk sign-in] --> R[Select Student or Faculty]
    R --> V[Validate registration]
    V --> F{Unique matching visitor?}
    F -->|No| E[Show error]
    F -->|Yes| C{Open attendance session?}
    C -->|Yes| X[Record exit]
    C -->|No| H{Entry hours 07:00 to 23:00 IST?}
    H -->|Yes| I[Record entry]
    H -->|No| E
    X --> U[Refresh live statistics]
    I --> U
```

| Role | Registration rule | Example |
| --- | --- | --- |
| Student | Last five digits, leading zeros allowed | `01234` |
| Faculty | Full four- or five-digit number, no leading zeros | `1234`, `11234` |

Faculty numbers are matched exactly. Attendance uses the role and full registration together, so overlapping digits and student/faculty identities remain independent. Ambiguous matches and conflicting open records are rejected for review. Exits are allowed outside entry hours.

### Admin dashboard

- Live occupancy, daily check-ins, unique visitors and average recorded stay.
- Daily and role-based trends, hourly traffic, activity heatmap and department analytics.
- Searchable, paginated attendance history with role filters.
- Excel directory imports and exports, daily/date-range attendance exports and PDF/XLSX analytics reports.
- Mixed four- and five-digit faculty imports with validation and transactional upserts.

### Developer workspace

- Expandable folder tree, breadcrumbs, navigation history, search and sorting.
- File/folder creation, rename, upload, download and confirmed deletion within a configured workspace.
- Separate terminal interface with command tabs, history, output and exit status.
- Disabled by default; the real shell is restricted to trusted loopback development, never LAN or production. Terminal tabs are not persistent shell sessions.

## Getting started

### 1. Obtain the application

```bash
git clone --branch new-application --single-branch https://github.com/mohit31kumar/library-management.git
cd library-management
```

Prerequisites: Git (if cloning), internet access for dependency installation, and an existing compatible MySQL/MariaDB database. Use a sanitized test database first. Do not import real university data into an untrusted environment.

### 2. Run setup

| Linux | Windows (Command Prompt) |
| --- | --- |
| `chmod +x setup.sh start.sh` | `setup.bat` |
| `./setup.sh` | |

Setup checks Node.js, installs it if needed (nvm on Linux, winget on Windows), creates `.env.local` if missing and runs `npm install`. Linux requires curl for automatic Node installation. Reopen the Windows terminal if the Node installer has not refreshed PATH.

### 3. Configure the environment

Edit `.env.local` using [the example](.env.example). Set:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Scoped MySQL connection URL |
| `KIOSK_LOGIN_ID`, `KIOSK_PASSWORD_HASH` | Visitor kiosk credentials |
| `ADMIN_LOGIN_ID`, `ADMIN_PASSWORD_HASH` | Independent admin credentials |
| `SESSION_SECRET`, `ADMIN_SESSION_SECRET` | Separate random signing secrets, at least 32 characters each |
| `APP_ORIGIN` | Exact browser origin when needed, particularly behind a proxy |

Generate each signing secret separately:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Generate a salted scrypt password hash using a strong password supplied in an environment variable. On Linux (Bash):

```bash
read -rsp 'Password: ' LIBRARY_HASH_PASSWORD; echo
export LIBRARY_HASH_PASSWORD
node -e 'const c=require("node:crypto"),s=c.randomBytes(16).toString("hex"); console.log(s+":"+c.scryptSync(process.env.LIBRARY_HASH_PASSWORD,s,64).toString("hex"))'
unset LIBRARY_HASH_PASSWORD
```

On Windows (PowerShell):

```powershell
$credential = Get-Credential -UserName library -Message "Enter a strong password"
$env:LIBRARY_HASH_PASSWORD = $credential.GetNetworkCredential().Password
node -e "const c=require('node:crypto'),s=c.randomBytes(16).toString('hex'); console.log(s+':'+c.scryptSync(process.env.LIBRARY_HASH_PASSWORD,s,64).toString('hex'))"
Remove-Item Env:LIBRARY_HASH_PASSWORD
```

Repeat with different passwords for kiosk and admin; paste the respective outputs into the hash variables. Do not commit passwords, hashes or secrets. Use a least-privilege database account with required SELECT/INSERT/UPDATE permissions, not DDL or legacy password access.

```bash
npm run db:verify
```

### 4. Start on the local network

| Linux | Windows |
| --- | --- |
| `./start.sh` | `start.bat` |

The launchers run `npm run dev -- --hostname 0.0.0.0 --port 3000` and print available IPv4 addresses.

```mermaid
flowchart LR
    P[Phone browser] --> LAN[Private Wi-Fi / LAN]
    L[Laptop browser] --> LAN
    K[Kiosk browser] --> LAN
    LAN --> H[Host computer :3000]
    H --> DB[(MySQL)]
```

On another device connected to the same network, open the host's printed LAN address, for example:

- Visitor: `http://192.168.1.100:3000/`
- Admin: `http://192.168.1.100:3000/admin`

Allow inbound TCP 3000 on the private-network firewall if necessary. If login returns 403, set APP_ORIGIN to the exact LAN URL used by browsers and restart. Use the same origin consistently. No client-side installation is needed.

> **Security:** The LAN launchers use development mode for HTTP cookie compatibility and explicitly disable the developer panel and terminal. HTTP is unencrypted; use only a trusted isolated test network. For institutional use, configure HTTPS, production build/start and appropriate access controls. Do not forward port 3000 to the internet.

### Optional local developer workspace

Follow [Developer workspace configuration](docs/PHASE_05_DEVELOPER.md) for a dedicated directory, separate credentials and loopback-only startup. Do not enable the shell on a network-bound server.

### Optional automatic checkout

Automatic cleanup is disabled by default. The default cutoff is 23:00 IST, subject to library approval; explicitly configured cutoffs are retained. Review a dry run using `npm run attendance:cleanup` before enabling an external scheduler. See [cleanup configuration](docs/PHASE_06_ATTENDANCE_CLEANUP.md).

## Project structure

```text
library-management/
├── src/
│   ├── app/          # Pages and API routes
│   ├── features/     # Portal UI and feature logic
│   └── server/       # Authentication, database and services
├── public/           # Static assets
├── scripts/          # Database checks and maintenance
├── tests/            # Automated regression tests
├── docs/             # Technical documentation
├── setup.sh / setup.bat
├── start.sh / start.bat
└── .env.example
```

## Verification

```bash
npm run check
```

Runs lint, TypeScript checks, automated tests and a production build. GitHub Actions runs the same checks. Automated tests do not replace live database, cross-device network and deployment validation.

## Further documentation

- [Admin dashboard and analytics](docs/ADMIN_REDESIGN_LIGHT.md)
- [Faculty registration compatibility](docs/FACULTY_REGISTRATION_COMPATIBILITY.md)
- [Developer workspace](docs/PHASE_05_DEVELOPER.md)
- [Attendance cleanup](docs/PHASE_06_ATTENDANCE_CLEANUP.md)


### Admin analytics exports

From **Overview** or **Analytics**, select **Export report**, choose PDF or
XLSX, review the selected 7/30/90-day period and calendar date, then download.
PDF provides a branded paginated report; XLSX provides nine analytical
worksheets. The **Imports & exports** page remains the place for raw
attendance records and compatible student/faculty directory files.
Raw attendance exports include visits entering or exiting during the
selected dates (IST); empty exports contain column headers.

The report endpoints share one read-only data snapshot per requested report.
See [analytics feature notes](src/features/analytics/README.md).
