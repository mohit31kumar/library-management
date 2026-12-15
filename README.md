<div align="center">

<img src="public/student-legacy/logo.png" alt="Poornima University" width="180" />

# Library Management System

**Digital visitor attendance · Live library analytics · Developer workspace**

A self-hosted library attendance and operations platform for Poornima University.

![Next.js](https://img.shields.io/badge/Next.js-App_Router-000000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-MariaDB-4479A1?logo=mysql&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)

[Workflows](#application-workflows) · [Analytics and exports](#analytics-and-exports) · [Setup](#getting-started) · [Architecture](#architecture) · [Verification](#verification)

</div>

## About the project

The Library Management System replaces manual visitor logging with digital student and faculty check-in/check-out, live occupancy monitoring and actionable attendance analytics. It is designed for a library desk and its administrators, with an optional developer workspace for local maintenance.

The three portals run in a single full-stack Next.js application using the existing MySQL/MariaDB database. The application can be accessed from browsers on the same local network.

| Portal | Route | Purpose |
| --- | --- | --- |
| Visitor kiosk | `/` | Registration-based entry and exit, live visitor list and daily statistics |
| Admin panel | `/admin` | Live operations, attendance history, calendar analytics and PDF/XLSX reports |
| Developer panel | `/developer` | Separately authenticated file manager and local command terminal |

## Application workflows

### Visitor kiosk

The student/faculty panel retains its familiar university branding and background with refined frosted-glass styling, live statistics and expandable developer credits.

1. The library desk operator signs in.
2. Select **Student** or **Faculty** and enter the registration code.
3. The server resolves the visitor's identity and determines whether to record an entry or exit.
4. The kiosk updates the live visitor list, visitor count and daily statistics.

```mermaid
flowchart TD
    A[Kiosk sign-in] --> B[Choose Student or Faculty]
    B --> C[Enter registration code]
    C --> D{Unique valid identity?}
    D -->|No| E[Show validation error]
    D -->|Yes| F{Open attendance session?}
    F -->|Yes| G[Record exit]
    F -->|No| H{Entry permitted?}
    H -->|Yes| I[Record entry]
    H -->|No| E
    G --> J[Refresh live attendance]
    I --> J
```

| Visitor | Registration input | Valid examples |
| --- | --- | --- |
| Student | Last five digits; leading zero allowed | `01234`, `12345` |
| Faculty | Full four- or five-digit number; no leading zero | `1234`, `11234` |

Four-digit legacy and five-digit new faculty registrations coexist without padding or truncation. Faculty identities are matched exactly; student and faculty identities remain separate. Ambiguous matches and conflicting open records are rejected rather than modifying the wrong person's attendance.

Operating hours are configured in **Admin → Settings** (initial baseline 07:00–23:00 IST). Changes take effect the next day. Registered visitors can record their exit outside entry hours if still open.

### Admin panel

A clean, light dashboard gives librarians access to operational data without clutter.

| Section | What it provides |
| --- | --- |
| Overview | Live occupancy, daily check-ins and exits, unique visitors, recorded visit duration and key trends |
| Analytics | 7/30/90-day trends, visitor breakdown, hourly traffic, department insights, visit outcomes and attendance calendar |
| Live visitors | Current open attendance sessions |
| Attendance history | Searchable, paginated attendance records with filters |
| Imports & exports | Student/faculty directory imports/exports and raw attendance workbooks |
| Settings | Dated operating hours and cleanup execution history |

#### Attendance calendar

- Today's check-ins, check-outs and unique visitors are shown by default.
- Navigate to earlier months using the previous/next arrows and select a date to view its summary.
- **Today** returns to the current day. Future dates are not selectable.
- Heatmap intensity reflects check-ins relative to the displayed month.
- Calendar selection is independent of the main analytics range.

### Analytics and exports

From **Overview** or **Analytics**, select **Export report**, choose PDF or XLSX, review the current 7/30/90-day range and choose the selected calendar day or Today. Download the generated report.

```mermaid
flowchart LR
    A[Admin analytics] --> B[Choose period and calendar day]
    B --> C[Export report]
    C --> D[Read-only report snapshot]
    D --> E[Paginated PDF]
    D --> F[Nine-sheet XLSX]
    G[Imports and exports] --> H[Raw attendance XLSX]
    G --> I[Directory XLSX]
```

| Format | Contents |
| --- | --- |
| Analytics PDF | Branded, paginated A4 report with daily trends, all 24 hourly buckets, calendar, selected-day summary, visitor breakdown, departments, visit outcomes, busiest days and anomalies |
| Analytics XLSX | Nine structured worksheets with numeric values, native dates/times, filters, frozen headers and calendar intensity colours |
| Raw attendance XLSX | One record per qualifying visit, including visits that entered or exited during the inclusive date range |
| Directory XLSX | Student or faculty records using the exact compatible import headers; registration numbers retained as text |

The analytical workbook contains **Summary**, **Daily Trends**, **Visitor Breakdown**, **Hourly Activity**, **Attendance Calendar**, **Departments**, **Visit Outcomes**, **Busiest Days** and **Anomalies**. It provides chart-ready data, not embedded Excel chart objects.

Reports use a fresh, read-only data snapshot and require an admin session. Report times and date boundaries use IST. Raw exports are limited to 20,000 visits and 366 inclusive days; empty raw exports retain column headers.

For directory updates, download the appropriate workbook, retain its exact headers, update the records and import the XLSX file. Imports support up to 2 MB and 2,000 data rows, validate registration formats and apply transactional upserts. Both faculty registration lengths remain supported.

See the [analytics export documentation and smoke-test report](docs/ADMIN_ANALYTICS_EXPORT_REPORT.md) for implementation details and limitations.

### Developer workspace

The optional developer panel provides a file manager and separately managed command terminal.

- **Explorer:** expandable folders, breadcrumbs, back/forward navigation, search, sorting, file metadata and selection.
- **File operations:** create files/folders, rename, upload, download and delete with confirmation.
- **Terminal:** up to six command tabs, independent working directories and history, output copying/clearing, auto-scroll, execution duration and exit status.

Terminal tabs are bounded, one-command-at-a-time histories, not persistent shell or PTY sessions. File operations are constrained to the configured workspace; command execution is **not** a filesystem sandbox.

The developer file manager and shell are accessible over the same authenticated private HTTP network by default. Set `DEVELOPER_PANEL_ENABLED=false` to disable the workspace, or `DEVELOPER_TERMINAL_ENABLED=false` to disable only the shell. Configure distinct developer credentials and a dedicated workspace. [Developer setup](docs/PHASE_05_DEVELOPER.md) · [LAN access](docs/LAN_ACCESS.md#developer-workspace)

## Getting started

### 1. Obtain the application

```bash
git clone --branch new-application --single-branch https://github.com/mohit31kumar/library-management.git
cd library-management
```

Requirements: Node.js 22 or newer, npm, Git (if cloning), internet access for setup, and an existing compatible MySQL/MariaDB database. Use a sanitized test database first; the setup scripts do **not** install MySQL or create its schema.

### 2. Run setup

**Linux (Bash)**

```bash
chmod +x setup.sh start.sh
./setup.sh
```

**Windows (Command Prompt)**

```bat
setup.bat
```

The setup scripts reuse Node.js 22 or newer and npm when available. Linux uses the project's `.nvmrc` with nvm when needed. Windows can install Node.js LTS through WinGet. Both scripts create `.env.local` on first run and install dependencies, including the tools needed for a production build. Linux needs curl to install nvm. On Windows, reopen Command Prompt if the installer hasn't refreshed PATH.

### 3. Configure the environment

Edit `.env.local` using [the environment template](.env.example).

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | MySQL/MariaDB connection URL |
| `APP_TIMEZONE` | `Asia/Kolkata` |
| `KIOSK_LOGIN_ID`, `KIOSK_PASSWORD_HASH` | Library desk credentials |
| `ADMIN_LOGIN_ID`, `ADMIN_PASSWORD_HASH` | Independent admin credentials |
| `SESSION_SECRET`, `ADMIN_SESSION_SECRET` | Separate random signing secrets (at least 32 characters each) |
| `SERVER_HOST`, `SERVER_PORT` | Optional HTTP bind and port (defaults: `0.0.0.0`, `3000`) |
| `DEVELOPER_PANEL_ENABLED`, `DEVELOPER_TERMINAL_ENABLED` | Both default to true; explicitly set false to disable |
| `DEVELOPER_LOGIN_ID`, `DEVELOPER_PASSWORD_HASH`, `DEVELOPER_SESSION_SECRET`, `DEVELOPER_WORKSPACE_ROOT` | Independent developer credentials and existing absolute workspace |

Generate each signing secret independently:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Generate salted scrypt password hashes using your own strong passwords (at least 12 characters). Do not use a shared or fixed password.

**Linux (Bash)**

```bash
read -rsp 'Password: ' LIBRARY_HASH_PASSWORD; echo
export LIBRARY_HASH_PASSWORD
node -e 'const c=require("node:crypto"),s=c.randomBytes(16).toString("hex"); console.log(s+":"+c.scryptSync(process.env.LIBRARY_HASH_PASSWORD,s,64).toString("hex"))'
unset LIBRARY_HASH_PASSWORD
```

**Windows (PowerShell)**

```powershell
$credential = Get-Credential -UserName library -Message "Enter a strong password"
$env:LIBRARY_HASH_PASSWORD = $credential.GetNetworkCredential().Password
node -e "const c=require('node:crypto'),s=c.randomBytes(16).toString('hex'); console.log(s+':'+c.scryptSync(process.env.LIBRARY_HASH_PASSWORD,s,64).toString('hex'))"
Remove-Item Env:LIBRARY_HASH_PASSWORD
```

Repeat with a different password for each portal and paste the corresponding hashes into the environment file. Keep credentials and secrets out of Git. Use a least-privilege database user with the required SELECT/INSERT/UPDATE permissions on attendance and directory tables, not DDL or access to the legacy password table.

For an existing database, back up the database and stop legacy cleanup schedulers. Apply the additive migration with a scoped DDL-capable migration user (see [upgrade guide](docs/PHASE_06_ATTENDANCE_CLEANUP.md)), then verify the schema:

```bash
npm run db:migrate
```

Verify database connectivity and expected schema:

```bash
npm run db:verify
```

### 4. Start and access the application over LAN

| Linux | Windows (Command Prompt) |
| --- | --- |
| `./start.sh` | `start.bat` |

Both launchers run the shared `npm run start:lan` command, build the application and start the HTTP-only production server on `0.0.0.0:3000` by default. They automatically discover and print eligible private IPv4 addresses, including the developer URL when enabled. No certificates or proxy configuration are required.

```mermaid
flowchart LR
    A[Mobile browser] --> N[Private Wi-Fi / LAN]
    B[Laptop browser] --> N
    C[Library kiosk] --> N
    N --> H[Next.js host - port 3000]
    H --> M[(MySQL / MariaDB)]
```

- On the host: `http://localhost:3000/`
- On another device connected to the same network: `http://<host-LAN-IP>:3000/`
- Admin panel: `http://<host-LAN-IP>:3000/admin`
- Developer panel, when enabled: `http://<host-LAN-IP>:3000/developer/login`

For example, if the host's address is `192.168.1.100`, other devices open `http://192.168.1.100:3000`. No client-side installation is required. Allow inbound TCP port 3000 on the private-network firewall if necessary.

Use one of the printed HTTP URLs directly, including its port. The listener accepts only its actual local/private host addresses. State-changing requests require the exact matching browser Origin; never expose this service through public tunnels or port forwarding. Restart if the host IP changes. Confirm client isolation and private-network firewall rules if another device cannot connect.

> **Security:** HTTP does not encrypt credentials, cookies, shell commands or attendance records. Use only a trusted isolated network and a low-privilege server OS user. Sessions remain signed, HttpOnly, SameSite=Strict and separated by portal. Developer terminal access requires a valid developer session and its own configuration.

If upgrading from the previous dual-transport application, remove the obsolete certificate and APP_ORIGIN settings, and sign in again. Review the [upgrade configuration](docs/LAN_ACCESS.md#upgrading-from-the-old-server).

### 5. Optional local maintenance

The developer workspace is available on LAN, or can be restricted to the host by binding to `127.0.0.1`. Configure independent credentials, a dedicated workspace and an unprivileged OS account. [Developer setup](docs/PHASE_05_DEVELOPER.md)

Automatic checkout runs at the configured closing time and during server startup through the managed launcher. Valid same-day visits are preserved before closing. Historical recoveries use the original applicable schedule, and incomplete records remain flagged for review. No separate scheduler is needed; disable any previously installed jobs. See [cleanup and migration guide](docs/PHASE_06_ATTENDANCE_CLEANUP.md).

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        K[Visitor kiosk]
        A[Admin panel]
        D[Developer workspace]
    end
    K --> N[Next.js App Router]
    A --> N
    D --> N
    N --> S[Authenticated API routes]
    S --> T[Attendance and analytics services]
    T --> M[(MySQL / MariaDB)]
    S --> R[PDF and XLSX reports]
    S --> W[Configured workspace]
    J[Managed cleanup worker] --> T
```

| Layer | Technology |
| --- | --- |
| UI | React 19 · TypeScript · Tailwind CSS 4 · Lucide |
| Full-stack runtime | Next.js App Router · Node.js 22+ |
| Data | MySQL/MariaDB · Drizzle ORM · mysql2 |
| Charts and reports | Recharts · ExcelJS · jsPDF |
| Validation and testing | Zod · Node test runner · ESLint · GitHub Actions |

Each portal uses its own authentication/session boundary. Privileged APIs enforce role-specific authorization, and configuration and database access remain server-side.

### Feature-based project structure

```text
library-management/
├── src/
│   ├── app/                  # Pages and API routes
│   ├── features/
│   │   ├── attendance/       # Kiosk, visitor workflow and credits
│   │   ├── analytics/        # Admin dashboard, calendar and reports
│   │   ├── authentication/   # Shared authentication UI and logic
│   │   └── developer/        # File manager and terminal
│   └── server/               # Authentication, repositories and DB services
├── public/                   # University branding and static assets
├── scripts/                  # Database checks and maintenance
├── tests/                    # Automated regression tests
├── docs/                     # Technical documentation
├── setup.sh / setup.bat
├── start.sh / start.bat
└── .env.example
```

## Verification

```bash
npm run check
```

Runs lint, TypeScript checks, automated tests and a production build. The [GitHub Actions workflow](.github/workflows/nextjs-ci.yml) runs the same checks.

The HTTP-only server verification recorded 63 passing automated tests, including LAN authentication and developer access regressions. The Linux launcher and production HTTP server also passed 10 smoke-test groups using a synthetic database and loopback requests with simulated private IPv4 Host/Origin pairs. See the [LAN verification report](docs/LAN_ACCESS.md). The earlier analytics export verification included successful production-server HTTP smoke checks using synthetic data. PDF pagination and XLSX structure were verified. Live database connectivity, fully hydrated browser interactions and cross-device LAN behavior still need deployment-environment acceptance testing. See the [verification report](docs/ADMIN_ANALYTICS_EXPORT_REPORT.md).

## Further documentation

- [LAN access and verification](docs/LAN_ACCESS.md)
- [Admin analytics](src/features/analytics/README.md)
- [Analytics export verification](docs/ADMIN_ANALYTICS_EXPORT_REPORT.md)
- [Faculty registration compatibility](docs/FACULTY_REGISTRATION_COMPATIBILITY.md)
- [Database mapping and verification](docs/PHASE_02_DATABASE.md)
- [Developer workspace configuration](docs/PHASE_05_DEVELOPER.md)

## Developer credits

Built by **Mohit Kumar**, **Sameer**, **Aryan Gaikwad** and **Kshitij**, under the supervision of **Dr. Vipin Khatri** at Poornima University.
