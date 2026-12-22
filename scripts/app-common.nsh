; What Dreaming's setup needs besides its own steps (dreaming-installer.nsh). Per user only.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

; Apps are never closed by force: they may be in use.
!macro requireClosed file message
  ${nsProcess::FindProcess} "${file}" $0
  ${nsProcess::Unload}
  ${If} $0 != 603
    MessageBox MB_OK|MB_ICONEXCLAMATION "${message}" /SD IDOK
    SetErrorLevel 1
    Quit
  ${EndIf}
!macroend

; The Start entry, in a folder of its own. An older one beside the folder goes.
!macro startEntry name file id
  CreateDirectory "$SMPROGRAMS\${name}"
  CreateShortCut "$SMPROGRAMS\${name}\${name}.lnk" "$INSTDIR\${file}" "" "$INSTDIR\${file}" 0
  WinShell::SetLnkAUMI "$SMPROGRAMS\${name}\${name}.lnk" "${id}"
  Delete "$SMPROGRAMS\${name}.lnk"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
!macro removeStartEntry name
  Delete "$SMPROGRAMS\${name}\${name}.lnk"
  RMDir "$SMPROGRAMS\${name}"
!macroend

!macro runScript script arguments
  nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$INSTDIR\${script}" -InstallDir "$INSTDIR" ${arguments}'
  Pop $0
!macroend

; The app's data goes only if asked here, or with --delete-app-data; a silent uninstall keeps it.
!macro cleanUp name question
  StrCpy $1 ""
  ${GetParameters} $2
  ClearErrors
  ${GetOptions} $2 "--delete-app-data" $3
  ${IfNot} ${Errors}
    StrCpy $1 "-RemoveData"
  ${Else}
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "${question}" /SD IDNO IDNO +2
    StrCpy $1 "-RemoveData"
  ${EndIf}
  !insertmacro runScript "app-uninstall.ps1" "$1"
  ${If} $0 != "0"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Some of ${name}'s files or settings could not be removed. The list in this window says which." /SD IDOK
  ${EndIf}
!macroend
