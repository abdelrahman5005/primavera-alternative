# Primavera Alternative

A modern, open-source project scheduling application built with React, TypeScript, and Rust. Features a Primavera P6-like Critical Path Method (CPM) engine with a beautiful, responsive UI.

## Features

### Core Scheduling (MVP)
- **Work Breakdown Structure (WBS)** - Hierarchical project organization
- **Activities & Milestones** - Tasks, start/finish milestones, summary activities
- **Dependencies** - All 4 types (FS, SS, FF, SF) with lag/lead support
- **Critical Path Method (CPM)** - Forward/backward pass, float calculation
- **Multiple Calendars** - Custom work weeks, exceptions, holidays
- **Constraints** - ASAP, ALAP, Must Start/Finish On, Start/Finish On or Before/After
- **Progress Tracking** - Percent complete, actual dates, remaining duration
- **Baselines** - Capture and compare schedule snapshots
- **Gantt Chart** - Interactive, zoomable, with critical path highlighting

### Modern UI/UX
- **Responsive Design** - Works on desktop, tablet, mobile
- **Dark/Light Mode** - System-aware theme switching
- **Real-time Collaboration** - WebSocket-based multi-user editing
- **Keyboard Shortcuts** - Power-user navigation
- **Drag & Drop** - Reorder WBS, activities, dependencies
- **Accessibility** - WCAG 2.1 AA compliant

### Platform Support
- **Web Application** - Runs in any modern browser
- **Desktop Application** - Native Windows/macOS/Linux via Tauri
- **Offline Support** - Service worker caching

## Tech Stack

### Frontend
- **React 18** with TypeScript
- **Vite** for fast development
- **Tailwind CSS** for styling
- **Zustand** for state management
- **TanStack Query** for server state
- **React Router** for navigation
- **dnd-kit** for drag & drop

### Backend
- **Fastify** (Node.js) REST API
- **Prisma ORM** with PostgreSQL
- **WebSocket** for real-time updates
- **JWT** authentication

### Scheduling Engine
- **Pure TypeScript** CPM implementation
- **Forward Pass** - Early Start/Finish calculation
- **Backward Pass** - Late Start/Finish calculation
- **Float Calculation** - Total Float, Free Float
- **Critical Path** - Driving path identification
- **Multi-Calendar** support
- **Out-of-sequence** progress handling

### Desktop
- **Tauri 2** with Rust
- **Native performance** with small bundle size

## Project Structure

```
primavera-alternative/
├── apps/
│   ├── api/           # Fastify backend
│   ├── web/           # React frontend
│   └── desktop/       # Tauri desktop app
├── packages/
│   ├── shared/        # Shared types, utils, constants
│   ├── scheduling/    # CPM scheduling engine
│   └── ui/            # Shared UI components
├── docs/              # Documentation
└── turbo.json         # Turborepo config
```

## Getting Started

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- Rust 1.75+ (for desktop)
- pnpm 9+ (recommended) or npm

### Quick Start: Windows Installer (Recommended)

For end users who want a ready-to-use `.exe` installer:

```cmd
# 1. Install prerequisites (run as Administrator)
winget install OpenJS.NodeJS.LTS
winget install Rustlang.Rust.GNU
winget install Docker.DockerDesktop

# 2. Restart computer, then clone and build
git clone https://github.com/your-org/primavera-alternative
cd primavera-alternative
.\build-exe.bat
```

This creates professional installers in `dist/PrimaveraAlternative_Installer_YYYYMMDD/`:
- **NSIS Installer** (`Primavera-Alternative-Setup-*.exe`) - Standard Windows installer
- **MSI Installer** (`Primavera-Alternative-*.msi`) - Enterprise deployment
- **Portable** (`PrimaveraAlternative_Portable.exe`) - No installation needed

### Development Installation

```bash
# Clone repository
git clone https://github.com/your-org/primavera-alternative
cd primavera-alternative

# Install dependencies
npm install

# Set up environment variables
cp apps/api/.env.example apps/api/.env
# Edit .env with your database URL and JWT secret

# Start database (requires Docker)
docker-compose up -d postgres redis

# Set up database
cd apps/api
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed

# Start development servers
cd ../..
npm run dev
```

This starts:
- API server at http://localhost:3001
- Web app at http://localhost:5173

### Desktop Development

```bash
cd apps/desktop
npm run tauri dev
```

### Building Desktop Installers

```cmd
# Build professional NSIS + MSI installers
cd apps/desktop
npm run tauri build
```

Output in `apps/desktop/src-tauri/target/release/bundle/`:
- `nsis/Primavera-Alternative-Setup-*.exe` - NSIS installer
- `msi/Primavera-Alternative-*.msi` - MSI installer
- Portable executable in `target/release/`

## API Documentation

### Authentication
```
POST   /api/auth/register     # Register new user
POST   /api/auth/login        # Login
GET    /api/auth/me           # Get current user
POST   /api/auth/refresh      # Refresh token
POST   /api/auth/change-password
```

### Projects
```
GET    /api/projects                    # List projects
POST   /api/projects                    # Create project
GET    /api/projects/:id                # Get project details
PATCH  /api/projects/:id                # Update project
DELETE /api/projects/:id                # Delete project
POST   /api/projects/:id/schedule       # Run CPM scheduling
GET    /api/projects/:id/members        # List members
POST   /api/projects/:id/members        # Add member
PATCH  /api/projects/:id/members/:userId # Update member role
DELETE /api/projects/:id/members/:userId # Remove member
```

### Activities
```
GET    /api/activities/project/:projectId     # List activities
POST   /api/activities                        # Create activity
GET    /api/activities/:id                    # Get activity
PATCH  /api/activities/:id                    # Update activity
DELETE /api/activities/:id                    # Delete activity
PATCH  /api/activities/bulk                   # Bulk update
POST   /api/activities/:id/progress           # Update progress
POST   /api/activities/reorder                # Reorder activities
```

### WBS
```
GET    /api/wbs/project/:projectId      # Get WBS tree
GET    /api/wbs/project/:projectId/flat # Flat list
POST   /api/wbs                         # Create WBS node
PATCH  /api/wbs/:id                     # Update WBS node
DELETE /api/wbs/:id                     # Delete WBS node
POST   /api/wbs/reorder                 # Reorder WBS
```

### Calendars
```
GET    /api/calendars/project/:projectId
POST   /api/calendars
GET    /api/calendars/:id
PATCH  /api/calendars/:id
DELETE /api/calendars/:id
POST   /api/calendars/:id/exceptions
DELETE /api/calendars/:id/exceptions/:exceptionId
```

### Resources
```
GET    /api/resources/project/:projectId
POST   /api/resources
GET    /api/resources/:id
PATCH  /api/resources/:id
DELETE /api/resources/:id
GET    /api/resources/project/:projectId/roles
POST   /api/resources/project/:projectId/roles
GET    /api/resources/activity/:activityId/assignments
POST   /api/resources/assignments
```

### Baselines
```
GET    /api/baselines/project/:projectId
POST   /api/baselines
GET    /api/baselines/:id
PATCH  /api/baselines/:id
DELETE /api/baselines/:id
GET    /api/baselines/:id/compare
```

### Schedule
```
POST   /api/schedule/project/:projectId
GET    /api/schedule/project/:projectId
GET    /api/schedule/project/:projectId/critical-path
GET    /api/schedule/activity/:activityId/driving-path
POST   /api/schedule/project/:projectId/validate
```

### Import/Export
```
POST   /api/import-export/project/:projectId/export
POST   /api/import-export/import
GET    /api/import-export/templates
```

## CPM Scheduling Algorithm

The scheduling engine implements the standard Critical Path Method:

### Forward Pass
1. Start with project data date or constraint dates
2. For each activity in topological order:
   - Calculate Early Start from predecessors + lag
   - Apply constraints (Must Start On, Start On/After, etc.)
   - Early Finish = Early Start + Remaining Duration

### Backward Pass
1. Start with project finish date (max Early Finish of terminal activities)
2. For each activity in reverse topological order:
   - Calculate Late Finish from successors - lag
   - Apply constraints (Must Finish On, Finish On/Before, etc.)
   - Late Start = Late Finish - Remaining Duration

### Float Calculation
- **Total Float** = Late Start - Early Start (in working hours)
- **Free Float** = min(Successor Early Start) - Early Finish (in working hours)
- **Critical** = Total Float ≤ 0

### Dependency Types
| Type | Description | Forward Pass | Backward Pass |
|------|-------------|--------------|---------------|
| FS   | Finish to Start | Succ ES = Pred EF + Lag | Pred LF = Succ LS - Lag |
| SS   | Start to Start | Succ ES = Pred ES + Lag | Pred LS = Succ LS - Lag |
| FF   | Finish to Finish | Succ EF = Pred EF + Lag | Pred LF = Succ LF - Lag |
| SF   | Start to Finish | Succ EF = Pred ES + Lag | Pred LS = Succ LF - Lag |

## Environment Variables

### API (apps/api/.env)
```env
DATABASE_URL="postgresql://user:pass@localhost:5432/primavera?schema=public"
JWT_SECRET="your-super-secret-key-change-in-production"
PORT=3001
HOST=0.0.0.0
CORS_ORIGIN="http://localhost:5173,http://localhost:1420"
NODE_ENV=development
```

### Web (apps/web/.env)
```env
VITE_API_URL=http://localhost:3001/api
```

## Database Schema

Key tables:
- `projects` - Project information
- `wbs_nodes` - Work breakdown structure
- `activities` - Schedule activities
- `activity_dependencies` - Predecessor/successor relationships
- `calendars` - Work calendars with exceptions
- `resources` - Labor, equipment, materials
- `roles` - Resource roles with rates
- `activity_resources` - Resource assignments
- `baselines` - Schedule baselines
- `baseline_activity_data` - Baseline snapshots

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Roadmap

### v1.1 - Resource Management
- Resource leveling
- Resource histograms
- Overallocation detection

### v1.2 - Cost Management
- Cost loading
- Earned Value Management (EVM)
- S-curves

### v1.3 - Risk & Advanced
- Risk register
- Monte Carlo simulation
- What-if scenarios

### v2.0 - Enterprise
- Multi-project support
- Portfolio management
- Advanced permissions
- Audit trail

## Support

- Documentation: [docs.primavera-alternative.com](https://docs.primavera-alternative.com)
- Issues: [GitHub Issues](https://github.com/your-org/primavera-alternative/issues)
- Discussions: [GitHub Discussions](https://github.com/your-org/primavera-alternative/discussions)