@echo off
chcp 65001 >nul
title Primavera Alternative - Professional Windows Installer Builder

echo ============================================================
echo   Primavera Alternative - Windows Installer Builder
echo   Creates professional MSI/NSIS installer like any Windows app
echo ============================================================
echo.

REM ============================================
REM Check Requirements
REM ============================================
echo [1/10] Checking requirements...
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not installed. Install from: https://nodejs.org/
    pause
    exit /b 1
)
node --version

where cargo >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Rust not installed. Install from: https://rustup.rs/
    pause
    exit /b 1
)
cargo --version

where docker >nul 2>&1
if %errorlevel% neq 0 (
    echo WARNING: Docker not installed - needed for database
    echo Install from: https://docker.com/products/docker-desktop
)

echo OK: Requirements met
echo.

REM ============================================
REM Install npm dependencies (all workspaces)
REM ============================================
echo [2/10] Installing npm dependencies...
npm install
if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies
    pause
    exit /b 1
)
echo OK: Dependencies installed
echo.

REM ============================================
REM Start Database (PostgreSQL + Redis)
REM ============================================
echo [3/10] Starting database (Docker)...
docker-compose up -d postgres redis
if %errorlevel% neq 0 (
    echo WARNING: Docker failed - make sure Docker Desktop is running
    echo You can also start PostgreSQL manually
)
echo Waiting for database to be ready...
timeout /t 15 /nobreak >nul
echo OK: Database ready
echo.

REM ============================================
REM Setup API Database
REM ============================================
echo [4/10] Setting up API database...
cd apps/api
if not exist .env (
    copy .env.example .env
    echo Created .env file
)
npx prisma generate
if %errorlevel% neq 0 (
    echo ERROR: Prisma generate failed
    cd ..\..
    pause
    exit /b 1
)
npx prisma migrate deploy
if %errorlevel% neq 0 (
    echo ERROR: Prisma migrate failed
    cd ..\..
    pause
    exit /b 1
)
npx prisma db seed
if %errorlevel% neq 0 (
    echo WARNING: Seed failed (may be already seeded)
)
cd ..\..
echo OK: API database ready
echo.

REM ============================================
REM Generate Icons
REM ============================================
echo [5/10] Generating application icons...
cd apps/desktop/src-tauri/icons
powershell -ExecutionPolicy Bypass -File generate-icons.ps1
if %errorlevel% neq 0 (
    echo WARNING: Icon generation had issues, continuing anyway
)
cd ..\..\..\..
echo OK: Icons ready
echo.

REM ============================================
REM Build Web Frontend
REM ============================================
echo [6/10] Building web frontend for production...
cd apps/web
npm run build
if %errorlevel% neq 0 (
    echo ERROR: Frontend build failed
    cd ..\..
    pause
    exit /b 1
)
cd ..\..
echo OK: Frontend built
echo.

REM ============================================
REM Build Tauri Application (Rust compile)
REM ============================================
echo [7/10] Building Tauri application (NSIS + MSI installers)...
echo This will take 5-10 minutes on first run...
cd apps/desktop
npm run tauri build
if %errorlevel% neq 0 (
    echo ERROR: Tauri build failed
    cd ..\..
    pause
    exit /b 1
)
cd ..\..
echo OK: Installers built
echo.

REM ============================================
REM Copy Installers to Distribution Folder
REM ============================================
echo [8/10] Preparing distribution package...
set OUT_DIR=dist\PrimaveraAlternative_Installer_%date:~-4,4%%date:~-7,2%%date:~-10,2%
if not exist "%OUT_DIR%" mkdir "%OUT_DIR%"

echo Searching for built installers...
for /r "apps\desktop\src-tauri\target\release\bundle\nsis" %%f in (*.exe) do (
    copy "%%f" "%OUT_DIR%\" 
    echo Copied NSIS: %%~nxf
)
for /r "apps\desktop\src-tauri\target\release\bundle\msi" %%f in (*.msi) do (
    copy "%%f" "%OUT_DIR%\" 
    echo Copied MSI: %%~nxf
)
for /r "apps\desktop\src-tauri\target\release" %%f in (primavera-alternative.exe) do (
    copy "%%f" "%OUT_DIR%\PrimaveraAlternative_Portable.exe"
    echo Copied Portable: %%~nxf
)

echo.
echo [9/10] Creating distribution README...
echo Primavera Alternative - Windows Installer Package > "%OUT_DIR%\INSTALL.txt"
echo ========================================== >> "%OUT_DIR%\INSTALL.txt"
echo. >> "%OUT_DIR%\INSTALL.txt"
echo This package contains: >> "%OUT_DIR%\INSTALL.txt"
echo. >> "%OUT_DIR%\INSTALL.txt"
echo 1. Primavera-Alternative-Setup-*.exe - NSIS Installer (Recommended) >> "%OUT_DIR%\INSTALL.txt"
echo    - Creates Start Menu shortcuts >> "%OUT_DIR%\INSTALL.txt"
echo    - Creates Desktop shortcut >> "%OUT_DIR%\INSTALL.txt"
echo    - Registers uninstaller in Add/Remove Programs >> "%OUT_DIR%\INSTALL.txt"
echo    - Supports silent install: /S >> "%OUT_DIR%\INSTALL.txt"
echo. >> "%OUT_DIR%\INSTALL.txt"
echo 2. Primavera-Alternative-*.msi - Windows Installer (Enterprise) >> "%OUT_DIR%\INSTALL.txt"
echo    - For Group Policy deployment >> "%OUT_DIR%\INSTALL.txt"
echo    - Supports silent install: /quiet /norestart >> "%OUT_DIR%\INSTALL.txt"
echo. >> "%OUT_DIR%\INSTALL.txt"
echo 3. PrimaveraAlternative_Portable.exe - Portable version >> "%OUT_DIR%\INSTALL.txt"
echo    - No installation required >> "%OUT_DIR%\INSTALL.txt"
echo    - Run directly from USB/network >> "%OUT_DIR%\INSTALL.txt"
echo. >> "%OUT_DIR%\INSTALL.txt"
echo Requirements: >> "%OUT_DIR%\INSTALL.txt"
echo - Windows 10/11 (64-bit) >> "%OUT_DIR%\INSTALL.txt"
echo - PostgreSQL 15+ (local or remote) >> "%OUT_DIR%\INSTALL.txt"
echo - 4GB RAM minimum, 8GB recommended >> "%OUT_DIR%\INSTALL.txt"
echo. >> "%OUT_DIR%\INSTALL.txt"
echo Default Login: >> "%OUT_DIR%\INSTALL.txt"
echo Email: demo@primavera.local >> "%OUT_DIR%\INSTALL.txt"
echo Password: demo1234 >> "%OUT_DIR%\INSTALL.txt"
echo. >> "%OUT_DIR%\INSTALL.txt"
echo For support: https://github.com/primavera-alternative >> "%OUT_DIR%\INSTALL.txt"

echo [10/10] Build completed successfully!
echo.
echo ============================================================
echo   INSTALLERS READY IN: %OUT_DIR%
echo ============================================================
echo.
echo Files created:
dir "%OUT_DIR%"
echo.
echo INSTALLATION OPTIONS:
echo.
echo 1. NSIS Installer (Recommended for end users):
echo    %OUT_DIR%\Primavera-Alternative-Setup-*.exe
echo    - Double-click to install like any Windows program
echo    - Creates shortcuts in Start Menu and Desktop
echo    - Silent install: installer.exe /S
echo.
echo 2. MSI Installer (For IT/Enterprise deployment):
echo    %OUT_DIR%\Primavera-Alternative-*.msi
echo    - Deploy via Group Policy / SCCM / Intune
echo    - Silent install: msiexec /i installer.msi /quiet /norestart
echo.
echo 3. Portable Version:
echo    %OUT_DIR%\PrimaveraAlternative_Portable.exe
echo    - No installation, runs directly
echo    - Good for testing or USB stick
echo.
echo POST-INSTALL:
echo 1. Start PostgreSQL: docker-compose up -d
echo 2. Run Primavera Alternative from Start Menu
echo 3. Login: demo@primavera.local / demo1234
echo.
echo ============================================================

pause