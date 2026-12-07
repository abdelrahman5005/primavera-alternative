; Primavera Alternative - Custom NSIS Installer Script
; This script adds customizations to the NSIS installer

!include "x64.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "WinMessages.nsh"
!include "MUI2.nsh"

; Custom variables
Var /GLOBAL INSTALLDIR
Var /GLOBAL STARTMENU_FOLDER

; ============================================
; Installation Directory
; ============================================
InstallDir "$PROGRAMFILES64\Primavera Alternative"

; ============================================
; Request Execution Level (Admin for perMachine)
; ============================================
RequestExecutionLevel admin

; ============================================
; MUI Settings
; ============================================
!define MUI_ABORTWARNING
!define MUI_ICON "${NSISDIR}\Contrib\Graphics\Icons\modern-install.ico"
!define MUI_UNICON "${NSISDIR}\Contrib\Graphics\Icons\modern-uninstall.ico"

; Welcome Page
!insertmacro MUI_PAGE_WELCOME

; License Page
!insertmacro MUI_PAGE_LICENSE "LICENSE.md"

; Directory Page
!define MUI_PAGE_CUSTOMFUNCTION_PRE OnDirPagePre
!insertmacro MUI_PAGE_DIRECTORY
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE OnDirPageLeave
!insertmacro MUI_PAGE_CUSTOMFUNCTION_PRE OnComponentsPagePre
!insertmacro MUI_PAGE_COMPONENTS

; InstFiles Page
!define MUI_PAGE_CUSTOMFUNCTION_PRE OnInstFilesPagePre
!insertmacro MUI_PAGE_INSTFILES

; Finish Page
!define MUI_FINISHPAGE_RUN "PrimaveraAlternative.exe"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!define MUI_FINISHPAGE_SHOWREADME "README.md"
!insertmacro MUI_PAGE_FINISH

; Uninstaller Pages
!insertmacro MUI_UNPAGE_WELCOME
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH

; ============================================
; Language Files
; ============================================
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Arabic"

; ============================================
; Component Section
; ============================================
Section "Main Application" SEC_MAIN
  SectionIn RO
  ; Application files are installed by Tauri automatically
SectionEnd

Section "Desktop Shortcut" SEC_DESKTOP
  SectionIn 1
  CreateShortcut "$DESKTOP\Primavera Alternative.lnk" "$INSTDIR\PrimaveraAlternative.exe" "" "$INSTDIR\PrimaveraAlternative.exe" 0
SectionEnd

Section "Start Menu Shortcut" SEC_STARTMENU
  SectionIn 1
  CreateDirectory "$SMPROGRAMS\Primavera Alternative"
  CreateShortcut "$SMPROGRAMS\Primavera Alternative\Primavera Alternative.lnk" "$INSTDIR\PrimaveraAlternative.exe" "" "$INSTDIR\PrimaveraAlternative.exe" 0
  CreateShortcut "$SMPROGRAMS\Primavera Alternative\Uninstall.lnk" "$INSTDIR\uninstall.exe" "" "$INSTDIR\uninstall.exe" 0
  CreateShortcut "$SMPROGRAMS\Primavera Alternative\Readme.lnk" "$INSTDIR\README.md" "" "$INSTDIR\README.md" 0
SectionEnd

Section "File Associations" SEC_FILEASSOC
  SectionIn 1
  ; Register .prvx files
  WriteRegStr HKCR ".prvx" "" "PrimaveraAlternative.Project"
  WriteRegStr HKCR "PrimaveraAlternative.Project" "" "Primavera Alternative Project"
  WriteRegStr HKCR "PrimaveraAlternative.Project\DefaultIcon" "" "$INSTDIR\PrimaveraAlternative.exe,0"
  WriteRegStr HKCR "PrimaveraAlternative.Project\shell\open\command" "" '"$INSTDIR\PrimaveraAlternative.exe" "%1"'
  
  ; Register .prvx as associated with the app
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.prvx\OpenWithProgids" "PrimaveraAlternative.Project" ""
SectionEnd

Section "Auto Start (Optional)" SEC_AUTOSTART
  SectionIn 0
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "PrimaveraAlternative" '"$INSTDIR\PrimaveraAlternative.exe" --minimized'
SectionEnd

; ============================================
; Custom Functions
; ============================================

Function OnDirPagePre
  ; Set default install directory
  StrCpy $INSTDIR "$PROGRAMFILES64\Primavera Alternative"
FunctionEnd

Function OnDirPageLeave
  ; Validate directory
  ${If} $INSTDIR == "$WINDIR" ${OrIf} $INSTDIR == "$SYSDIR"
    MessageBox MB_ICONEXCLAMATION "Cannot install to Windows system directory.$\nPlease choose another location."
    Abort
  ${EndIf}
FunctionEnd

Function OnComponentsPagePre
  ; Hide components we don't want user to see
  ; Show/Set section states based on conditions
FunctionEnd

Function OnInstFilesPagePre
  ; Pre-install actions
FunctionEnd

; ============================================
; Custom Install Function
; ============================================
Function .onInit
  ; Check if already installed
  ReadRegStr $0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "UninstallString"
  ${If} $0 != ""
    MessageBox MB_YESNO "Primavera Alternative is already installed.$\nDo you want to reinstall?" IDYES +2
    Abort
  ${EndIf}
  
  ; Check Windows version
  ${If} ${AtLeastWin10} == 0
    MessageBox MB_ICONEXCLAMATION "Windows 10 or later is required."
    Abort
  ${EndIf}
FunctionEnd

Function .onInstSuccess
  ; Post-install actions
  ; Create uninstall registry entries
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "DisplayName" "Primavera Alternative"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "Publisher" "Primavera Alternative Team"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "UninstallString" "$INSTDIR\uninstall.exe"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "QuietUninstallString" "$INSTDIR\uninstall.exe /S"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "DisplayIcon" "$INSTDIR\PrimaveraAlternative.exe"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "URLInfoAbout" "https://github.com/primavera-alternative"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "HelpLink" "https://github.com/primavera-alternative/issues"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "NoModify" "1"
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "NoRepair" "1"
  WriteRegDWord HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "EstimatedSize" 0
  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "InstallDate" "$(GetDate)"
FunctionEnd

Function GetDate
  ; Get current date in YYYYMMDD format
  System::Call 'KERNEL32::GetLocalTime(lr0)'
  Pop $0 $1 $2 $3 $4 $5 $6 $7
  IntFmt $0 "$4%02d%02d" $3 $2
  Exch $0
FunctionEnd

; ============================================
; Uninstaller Custom Functions
; ============================================
Function un.onInit
  ; Check if running as admin for perMachine uninstall
  UserInfo::GetAccountType
  Pop $0
  ${If} $0 != "admin"
    MessageBox MB_ICONEXCLAMATION "Administrator privileges required to uninstall."
    SetErrorLevel 740 ; ERROR_ELEVATION_REQUIRED
    Quit
  ${EndIf}
FunctionEnd

Function un.onUninstSuccess
  ; Clean up registry
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative"
  
  ; Clean up file associations
  DeleteRegKey HKCR ".prvx"
  DeleteRegKey HKCR "PrimaveraAlternative.Project"
  
  ; Clean up start menu
  RMDir /r "$SMPROGRAMS\Primavera Alternative"
  
  ; Clean up auto-start
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "PrimaveraAlternative"
  
  ; Remove empty install directory
  RMDir "$INSTDIR"
FunctionEnd

; ============================================
; Modern UI Customizations
; ============================================
; Custom header image (optional)
; !define MUI_HEADERIMAGE
; !define MUI_HEADERIMAGE_BITMAP "icons\header.bmp"

; Custom welcome page text
!define MUI_WELCOMEPAGE_TITLE "Welcome to Primavera Alternative Setup"
!define MUI_WELCOMEPAGE_TEXT "This wizard will guide you through the installation of Primavera Alternative, a modern project scheduling application with Critical Path Method (CPM) engine, Gantt charts, and resource management."

; Custom finish page text
!define MUI_FINISHPAGE_TITLE "Installation Complete"
!define MUI_FINISHPAGE_TEXT "Primavera Alternative has been successfully installed on your computer. Click Finish to launch the application."

; ============================================
; Version Information
; ============================================
VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "Primavera Alternative"
VIAddVersionKey "CompanyName" "Primavera Alternative Team"
VIAddVersionKey "LegalCopyright" "Copyright © 2024"
VIAddVersionKey "FileDescription" "Modern Project Scheduling Application"
VIAddVersionKey "FileVersion" "1.0.0"
VIAddVersionKey "ProductVersion" "1.0.0"
VIAddVersionKey "InternalName" "PrimaveraAlternative"
VIAddVersionKey "OriginalFilename" "PrimaveraAlternative.exe"
VIAddVersionKey "LegalTrademarks" ""
VIAddVersionKey "Comments" "Professional project management software"
VIAddVersionKey "Assembly Version" "1.0.0.0"

; ============================================
; Manifest for High DPI and Windows 10+
; ============================================
!define MUI_MANIFEST
!define MUI_MANIFEST_UAC "admin"
!define MUI_MANIFEST_DPI_AWARE "PerMonitorV2"
!define MUI_MANIFEST_COMPATIBILITY "Windows10"

; ============================================
; Installer Attributes
; ============================================
Name "Primavera Alternative"
OutFile "Primavera-Alternative-Setup-${PRODUCT_VERSION}-${ARCH}.exe"
InstallDir "$PROGRAMFILES64\Primavera Alternative"
InstallDirRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrimaveraAlternative" "InstallLocation"
ShowInstDetails show
ShowUninstDetails show
AutoCloseWindow false
SilentInstall silent
SilentUninstall silent
RequestExecutionLevel admin
CRCCheck on
SetCompressor /SOLID lzma
SetCompressorDictSize 32
SetDatablockOptimize on
SetOverwrite ifnewer
SetDateSave on