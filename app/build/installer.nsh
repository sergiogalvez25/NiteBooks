; NiteBooks installer customization (included by electron-builder, nsis.include).
;
; The standard installer/uninstaller use %TEMP% (drive C:) for large temporary files:
; - the installer copies the app package (~140 MB) there and unpacks it (~470 MB) before copying
;   it to the chosen folder;
; - on updates, the old uninstaller moves the whole old app into %TEMP% before deleting it.
; On PCs with a full C: drive both fail, even when installing on another drive. Here both use a
; folder NEXT TO the destination (same drive, so moves are instant renames), which NSIS deletes
; when it finishes. It must not be INSIDE the destination: updates empty that folder.

; The default "is the app running?" check, kept as is (it needs these when the macro is customized).
!include "getProcessInfo.nsh"
Var pid
!ifndef BUILD_UNINSTALLER
  Var origPluginsDir
!endif

!macro customCheckAppRunning
  !insertmacro _CHECK_APP_RUNNING
  ; The uninstaller also runs this check: it keeps its own folder (customUnInit).
  !ifndef BUILD_UNINSTALLER
    ; From here on, the old uninstaller copy and the unpacked package use the destination drive.
    StrCpy $origPluginsDir $PLUGINSDIR
    RMDir /r "$INSTDIR-instalando" ; leftovers of an interrupted run
    CreateDirectory "$INSTDIR-instalando"
    UnsafeStrCpy $PLUGINSDIR "$INSTDIR-instalando"
  !endif
!macroend

; Right after the app package is unpacked and copied: back to the usual temp folder (the last
; steps only load small plug-ins) and remove ours while nothing in it is in use.
!macro customFiles_x64
  UnsafeStrCpy $PLUGINSDIR $origPluginsDir
  RMDir /r "$INSTDIR-instalando"
!macroend

!macro customInstall
  RMDir /r "$INSTDIR-instalando"
  ; Two tiny plug-ins may still be in use until the installer exits: hide what is left;
  ; it is removed by the next update or by the uninstaller.
  IfFileExists "$INSTDIR-instalando\*.*" 0 +2
    SetFileAttributes "$INSTDIR-instalando" HIDDEN
!macroend

!macro customUnInstall
  RMDir /r "$INSTDIR-instalando"
!macroend

!macro customUnInit
  ; Updates move the old files to $PLUGINSDIR\old-install: keep it on the same drive.
  CreateDirectory "$INSTDIR-desinstalando"
  UnsafeStrCpy $PLUGINSDIR "$INSTDIR-desinstalando"
!macroend
