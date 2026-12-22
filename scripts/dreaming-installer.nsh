; Dreaming's setup (scripts/app-installer.cjs).
!include "${PROJECT_DIR}\scripts\app-common.nsh"

!macro customCheckAppRunning
  !insertmacro requireClosed "Dreaming.exe" "Quit Dreaming, then try again."
!macroend

!macro customFinishPage
  !define MUI_FINISHPAGE_TEXT "Dreaming is ready.$\r$\n$\r$\nOne step is left: open Dreaming, then Settings › Memory setup, and update your memory there. That gives your memory folders this version's code, and points your agents' memory and the `dreaming` command at this app's Python."
  !define MUI_FINISHPAGE_TEXT_LARGE
  !insertmacro MUI_PAGE_FINISH
!macroend

!macro customInstall
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  !insertmacro startEntry "Dreaming" "Dreaming.exe" "local.dreaming"
!macroend

!macro customUnInstall
  SetShellVarContext current
  !insertmacro requireClosed "Dreaming.exe" "Quit Dreaming, then try again."
  ${ifNot} ${isUpdated}
    !insertmacro removeStartEntry "Dreaming"
    ; The memory hooks, rules and commands that use this app's Python, each only while unchanged. Memory
    ; folders stay.
    ${If} ${FileExists} "$INSTDIR\resources\python\python.exe"
      nsExec::ExecToLog '"$INSTDIR\resources\python\python.exe" -X utf8 -W ignore "$INSTDIR\resources\memory-uninstall.py"'
      Pop $0
    ${EndIf}
    !insertmacro cleanUp "Dreaming" "Also delete Dreaming's settings?$\r$\n$\r$\nYour memory folders are kept either way."
  ${endIf}
!macroend
