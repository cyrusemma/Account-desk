# The look of the installer: a short film with changing messages above the progress bar.
# Updates install silently, so people only see this the first time.
!include "getProcessInfo.nsh"
Var pid

!ifndef BUILD_UNINSTALLER
  Var deskArt
  Var deskW
  Var deskH
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW deskShow
  Caption "Account Desk"
!endif

!macro customHeader
  !ifndef BUILD_UNINSTALLER
    # Runs before the installing starts, on the thread that owns the window. The film needs that to keep playing.
    Function deskShow
      InitPluginsDir
      System::Call 'user32::GetDC(p 0)p.r1'
      System::Call 'gdi32::GetDeviceCaps(p r1, i 88)i.r2'
      System::Call 'user32::ReleaseDC(p 0, p r1)'
      ${If} $2 >= 192
        StrCpy $deskW 880
        StrCpy $deskH 500
        File "/oname=$PLUGINSDIR\art.avi" "${BUILD_RESOURCES_DIR}\art-192.avi"
      ${ElseIf} $2 >= 144
        StrCpy $deskW 660
        StrCpy $deskH 375
        File "/oname=$PLUGINSDIR\art.avi" "${BUILD_RESOURCES_DIR}\art-144.avi"
      ${Else}
        StrCpy $deskW 440
        StrCpy $deskH 250
        File "/oname=$PLUGINSDIR\art.avi" "${BUILD_RESOURCES_DIR}\art-96.avi"
      ${EndIf}
      # 0x40000004: a child window that plays by itself. 0x467 opens the film.
      System::Call 'user32::CreateWindowEx(i 0, t "SysAnimate32", t "Installing Account Desk", i 0x40000004, i 0, i 0, i $deskW, i $deskH, p $HWNDPARENT, p 0, p 0, p 0)p.r1'
      StrCpy $deskArt $1
      SendMessage $deskArt 0x467 0 "STR:$PLUGINSDIR\art.avi"
      ClearErrors
    FunctionEnd
  !endif
!macroend

# Runs right after electron-builder shows its small progress window. The film goes on top and the progress bar moves below it.
!macro customCheckAppRunning
  !ifndef BUILD_UNINSTALLER
    ${IfNot} ${Silent}
    ${AndIf} $deskArt <> 0
      FindWindow $0 "#32770" "" $HWNDPARENT
      FindWindow $0 "#32770" "" $HWNDPARENT $0
      # Hide its icon, texts and version. The film says it all; only the progress bar stays.
      GetDlgItem $1 $0 1000
      ShowWindow $1 0
      GetDlgItem $1 $0 1002
      ShowWindow $1 0
      GetDlgItem $1 $0 1003
      ShowWindow $1 0
      GetDlgItem $1 $0 1025
      ShowWindow $1 0
      # The bar's place and size follow the width of the film, so it fits every screen setting.
      IntOp $2 $deskW * 32
      IntOp $2 $2 / 440
      IntOp $3 $deskW - $2
      IntOp $3 $3 - $2
      IntOp $4 $2 / 2
      GetDlgItem $1 $0 1001
      System::Call 'user32::SetWindowPos(p r1, p 0, i r2, i r2, i r3, i r4, i 0x14)'
      System::Call '*(i 0, i 0, i 0, i 0)p.r1'
      System::Call 'user32::GetWindowRect(p $HWNDPARENT, p r1)'
      System::Call '*$1(i.r2, i.r3, i.r4, i.r5)'
      System::Call 'user32::GetClientRect(p $HWNDPARENT, p r1)'
      System::Call '*$1(i, i, i.r6, i.r7)'
      System::Free $1
      # $4 and $5 become the size of the frame around the window's inside.
      IntOp $4 $4 - $2
      IntOp $4 $4 - $6
      IntOp $5 $5 - $3
      IntOp $5 $5 - $7
      IntOp $4 $4 + $deskW
      IntOp $5 $5 + $deskH
      # Room for the bar: 80 out of every 440.
      IntOp $7 $deskW * 80
      IntOp $7 $7 / 440
      IntOp $5 $5 + $7
      System::Call 'user32::GetSystemMetrics(i 0)i.r2'
      System::Call 'user32::GetSystemMetrics(i 1)i.r3'
      IntOp $2 $2 - $4
      IntOp $2 $2 / 2
      IntOp $3 $3 - $5
      IntOp $3 $3 / 2
      System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i r2, i r3, i r4, i r5, i 0x14)'
      System::Call 'user32::SetWindowPos(p $0, p 0, i 0, i $deskH, i $deskW, i r7, i 0x14)'
      System::Call 'user32::SetWindowPos(p $deskArt, p 0, i 0, i 0, i $deskW, i $deskH, i 0x50)'
    ${EndIf}
  !endif
  !insertmacro IS_POWERSHELL_AVAILABLE
  !insertmacro _CHECK_APP_RUNNING
!macroend

# Windows remembers the picture of a shortcut, so after the icon changed it would go on showing the old one.
# The shortcuts therefore point at an icon file with its own name. Give that file a new name (here, in package.json and
# in main.js) if the icon changes again. A shortcut the person deleted is not brought back.
!macro customInstall
  ${If} ${FileExists} "$newStartMenuLink"
    CreateShortCut "$newStartMenuLink" "$appExe" "" "$INSTDIR\resources\desk2.ico" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newStartMenuLink" "${APP_ID}"
  ${EndIf}
  ${If} ${FileExists} "$newDesktopLink"
    CreateShortCut "$newDesktopLink" "$appExe" "" "$INSTDIR\resources\desk2.ico" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
  ${EndIf}
  ClearErrors
  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
!macroend
