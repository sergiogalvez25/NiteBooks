; NiteBooks installer customization (included by electron-builder, nsis.include).
;
; By default the installer copies the app package (~140 MB) to %TEMP% and unpacks it there
; (~470 MB more) before copying it to the chosen folder. On PCs with a full C: drive this fails
; even when installing on another drive. Here the temporary files go to a folder inside the
; destination ("<destination>\.instalando"), which NSIS deletes when the installer finishes.

; The default "is the app running?" check, kept as is (it needs these when the macro is customized).
!include "getProcessInfo.nsh"
Var pid

!macro customCheckAppRunning
  !insertmacro _CHECK_APP_RUNNING
  ; From here on, plug-ins and the unpacked package use the destination drive.
  CreateDirectory "$INSTDIR\.instalando"
  UnsafeStrCpy $PLUGINSDIR "$INSTDIR\.instalando"
!macroend
