# Primavera Alternative - Desktop Application

Professional Windows installer (NSIS + MSI) for Primavera Alternative project scheduling application.

## Features

- **NSIS Installer** - Standard Windows installer with Start Menu, Desktop shortcuts, uninstaller
- **MSI Installer** - Enterprise deployment via Group Policy, SCCM, Intune
- **Portable Executable** - No installation required
- **Auto-updater** - Built-in update mechanism
- **System Tray** - Minimize to tray, quick access
- **Global Shortcuts** - Keyboard shortcuts work globally
- **Notifications** - Native Windows notifications
- **File Associations** - Opens `.prvx` project files
- **High DPI Support** - Per-monitor DPI awareness
- **Single Instance** - Only one instance runs at a time
- **Window State Persistence** - Remembers window position/size

## Build Requirements

- Node.js 20+
- Rust 1.75+ (MSVC toolchain)
- Windows 10/11 SDK
- ImageMagick (for icon generation)

## Quick Build

```cmd
# From repository root
.\build-exe.bat
```

## Manual Build

```cmd
# 1. Install dependencies
npm install

# 2. Generate icons
cd apps/desktop/src-tauri/icons
powershell -ExecutionPolicy Bypass -File generate-icons.ps1
cd ..\..\..\..

# 3. Build web frontend
cd apps/web
npm run build
cd ..\..

# 4. Build Tauri (NSIS + MSI)
cd apps/desktop
npm run tauri build
cd ..\..
```

## Output

Installers are created in:
```
apps/desktop/src-tauri/target/release/bundle/
├── nsis/
│   └── Primavera-Alternative-Setup-1.0.0-x64.exe
├── msi/
│   └── Primavera-Alternative-1.0.0-x64.msi
└── portable/
    └── PrimaveraAlternative.exe
```

## Distribution

The `build-exe.bat` script copies all installers to:
```
dist/PrimaveraAlternative_Installer_YYYYMMDD/
├── Primavera-Alternative-Setup-1.0.0-x64.exe  (NSIS)
├── Primavera-Alternative-1.0.0-x64.msi        (MSI)
├── PrimaveraAlternative_Portable.exe           (Portable)
└── INSTALL.txt
```

## Installation Types

### NSIS Installer (Recommended for end users)
```cmd
# Interactive
Primavera-Alternative-Setup-1.0.0-x64.exe

# Silent (for automation)
Primavera-Alternative-Setup-1.0.0-x64.exe /S
```

### MSI Installer (Enterprise deployment)
```cmd
# Interactive
msiexec /i Primavera-Alternative-1.0.0-x64.msi

# Silent (Group Policy / SCCM / Intune)
msiexec /i Primavera-Alternative-1.0.0-x64.msi /quiet /norestart

# With custom install directory
msiexec /i Primavera-Alternative-1.0.0-x64.msi INSTALLDIR="D:\Apps\Primavera" /quiet
```

### Portable Version
```cmd
# No installation - run directly
PrimaveraAlternative_Portable.exe
```

## System Requirements

- **OS**: Windows 10 1909+ / Windows 11 (64-bit)
- **RAM**: 4 GB minimum, 8 GB recommended
- **Storage**: 500 MB for app + database
- **Database**: PostgreSQL 15+ (local or remote)
- **Runtime**: WebView2 (included/auto-installed)

## Database Setup

The application requires PostgreSQL. Options:

### Option 1: Docker (Development)
```cmd
docker-compose up -d postgres redis
```

### Option 2: Local PostgreSQL
1. Install PostgreSQL 15+ from postgresql.org
2. Create database: `CREATE DATABASE primavera;`
3. Update `apps/api/.env` with connection string

### Option 3: Remote Database
Update `DATABASE_URL` in `apps/api/.env` to point to remote PostgreSQL.

## Configuration

### Environment Variables (`apps/api/.env`)
```env
DATABASE_URL=postgresql://user:pass@localhost:5432/primavera
JWT_SECRET=your-secret-key-min-32-chars
PORT=3001
NODE_ENV=production
```

### Application Settings
Stored in `%APPDATA%\Primavera Alternative\settings.json`

## Updater

Built-in auto-updater checks for updates on startup:
- Configure `tauri-plugin-updater` endpoints in `tauri.conf.json`
- Sign updates with `TAURI_PRIVATE_KEY` for production
- Users get native Windows notification when update available

## Code Signing (Production)

For production distribution, sign the installers:

```cmd
# Sign NSIS installer
signtool sign /f certificate.pfx /p password /tr http://timestamp.digicert.com /td sha256 /fd sha256 Primavera-Alternative-Setup-1.0.0-x64.exe

# Sign MSI installer
signtool sign /f certificate.pfx /p password /tr http://timestamp.digicert.com /td sha256 /fd sha256 Primavera-Alternative-1.0.0-x64.msi
```

Add to `tauri.conf.json`:
```json
"nsis": {
  "signingCommand": "signtool sign /f $CERT_PATH /p $CERT_PASSWORD /tr $TIMESTAMP_URL /td sha256 /fd sha256 $PATH"
}
```

## CI/CD

GitHub Actions workflow builds on every tag push:
- Creates NSIS, MSI, and Portable artifacts
- Creates draft GitHub Release
- Uploads all installers as release assets

Trigger with:
```cmd
git tag v1.0.0
git push origin v1.0.0
```

## Troubleshooting

### Build Fails - Missing WebView2
Install WebView2 Evergreen Bootstrapper or ensure Windows is updated.

### Database Connection Failed
1. Ensure PostgreSQL is running
2. Check `DATABASE_URL` in `.env`
3. Verify firewall allows port 5432
4. Run migrations: `cd apps/api && npx prisma migrate deploy`

### Installer Won't Run - "App can't run on this PC"
Ensure building for correct architecture (x64 for 64-bit Windows).

### Antivirus Flags Installer
Submit to Microsoft for reputation analysis, or code sign with valid certificate.

## Support

- Documentation: https://github.com/primavera-alternative/docs
- Issues: https://github.com/primavera-alternative/issues
- Discussions: https://github.com/primavera-alternative/discussions