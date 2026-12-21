!include nsDialogs.nsh
!include LogicLib.nsh

!ifndef BUILD_UNINSTALLER
  !define TEMIN_LICENSE_VERSION "1.0"
  !define TEMIN_SETUP_REG_KEY "Software\Temin360\Setup"

  Var TeminCustomDialog
  Var TeminRespCheckbox
  Var TeminRespState
  Var TeminAssocCheckbox
  Var TeminAssociateFiles
  Var TeminAcceptedVersion
!endif

!macro customPageAfterChangeDir
  !ifndef BUILD_UNINSTALLER
    Page custom TeminCustomOptionsCreate TeminCustomOptionsLeave

    Function TeminCustomOptionsCreate
      ; Güncelleme sırasında özel onay sayfasını atla
      ; Önceki dosya ilişkilendirme tercihini oku (güncellemede korunur)
      ${If} $TeminAssociateFiles == ""
        ReadRegStr $0 HKCU "${TEMIN_SETUP_REG_KEY}" "AssociateFiles"
        ${If} $0 == "0"
          StrCpy $TeminAssociateFiles "0"
        ${Else}
          StrCpy $TeminAssociateFiles "1"
        ${EndIf}
      ${EndIf}

      ; 1) Otomatik güncelleme (electron-updater --updated) sırasında özel onay sayfasını atla
      ${If} ${isUpdated}
        Abort
      ${EndIf}

      ; 2) Mevcut kurulum + aynı sözleşme sürümü (manuel üzerine güncelleme) ise özel onay sayfasını atla
      ReadRegStr $TeminAcceptedVersion HKCU "${TEMIN_SETUP_REG_KEY}" "AcceptedLicenseVersion"
      ${If} $TeminAcceptedVersion == "${TEMIN_LICENSE_VERSION}"
        ${If} $hasPerUserInstallation == "1"
        ${OrIf} $hasPerMachineInstallation == "1"
          Abort
        ${EndIf}
      ${EndIf}

      !insertmacro MUI_HEADER_TEXT "Kurulum Seçenekleri ve Sorumluluk Onayı" "Lütfen kuruluma devam etmeden önce aşağıdaki onay ve tercihleri işaretleyin."

      nsDialogs::Create 1018
      Pop $TeminCustomDialog
      ${If} $TeminCustomDialog == error
        Abort
      ${EndIf}

      ; Varsayılan olarak dosya ilişkilendirme açık gelsin
      ${If} $TeminAssociateFiles == ""
        StrCpy $TeminAssociateFiles "1"
      ${EndIf}
      ${If} $TeminRespState == ""
        StrCpy $TeminRespState "0"
      ${EndIf}

      ${NSD_CreateLabel} 0 0 100% 24u "TEMİN 360 ücretsiz bir yardımcı masaüstü aracıdır. Resmî işlemlerde kullanılan mevzuat, oran ve limitlerin teyidi kullanıcı sorumluluğundadır."
      Pop $0

      ${NSD_CreateCheckbox} 0 34u 100% 28u "Mevzuat, parasal limit, vergi/SGK oranı ve hesaplama doğrulama sorumluluğunun tarafıma/idareme ait olduğunu anladım ve kabul ediyorum. (Zorunlu)"
      Pop $TeminRespCheckbox
      ${NSD_OnClick} $TeminRespCheckbox TeminUpdateNextButton
      ${If} $TeminRespState == "1"
        ${NSD_Check} $TeminRespCheckbox
      ${EndIf}

      ${NSD_CreateCheckbox} 0 74u 100% 16u ".temin, .hkmp ve .tmn360 dosya uzantılarını TEMİN 360 ile ilişkilendir"
      Pop $TeminAssocCheckbox
      ${If} $TeminAssociateFiles != "0"
        ${NSD_Check} $TeminAssocCheckbox
      ${EndIf}

      Call TeminUpdateNextButton
      nsDialogs::Show
    FunctionEnd

    Function TeminUpdateNextButton
      ${NSD_GetState} $TeminRespCheckbox $TeminRespState
      GetDlgItem $0 $HWNDPARENT 1
      ${If} $TeminRespState == ${BST_CHECKED}
        EnableWindow $0 1
      ${Else}
        EnableWindow $0 0
      ${EndIf}
    FunctionEnd

    Function TeminCustomOptionsLeave
      ${NSD_GetState} $TeminRespCheckbox $TeminRespState
      ${If} $TeminRespState != ${BST_CHECKED}
        MessageBox MB_ICONEXCLAMATION|MB_OK "Devam etmek için sorumluluk onay kutusunu işaretlemeniz gerekmektedir."
        Abort
      ${EndIf}

      ${NSD_GetState} $TeminAssocCheckbox $0
      ${If} $0 == ${BST_CHECKED}
        StrCpy $TeminAssociateFiles "1"
      ${Else}
        StrCpy $TeminAssociateFiles "0"
      ${EndIf}
    FunctionEnd
  !endif
!macroend

!macro customInstall
  ; =========================================================================
  ; TEMİN 360 — Windows Dosya İlişkilendirmesi (İzole ve Güvenli Kurulum)
  ; Yalnızca Temin 360'a ait uzantıları ve ProgID'leri kaydeder.
  ; Diğer uygulamaların (İhale 360, 2886 vb.) kayıtlarına ASLA dokunmaz.
  ; =========================================================================

  ; Kullanıcı özel sayfada kapatmadıysa (veya sessiz kurulum/güncelleme ise) ilişkilendir
  ; Sessiz/otomatik güncellemede özel sayfa çalışmadığından kayıtlı tercihi koru
  ${If} $TeminAssociateFiles == ""
    ReadRegStr $0 HKCU "${TEMIN_SETUP_REG_KEY}" "AssociateFiles"
    ${If} $0 == "0"
      StrCpy $TeminAssociateFiles "0"
    ${Else}
      StrCpy $TeminAssociateFiles "1"
    ${EndIf}
  ${EndIf}

  ; Kabul edilen sözleşme sürümünü ve kullanıcı tercihini kaydet
  WriteRegStr HKCU "${TEMIN_SETUP_REG_KEY}" "AcceptedLicenseVersion" "${TEMIN_LICENSE_VERSION}"
  WriteRegStr HKCU "${TEMIN_SETUP_REG_KEY}" "AssociateFiles" "$TeminAssociateFiles"

  ; Kullanıcı özel sayfada kapatmadıysa (veya varsayılan açık ise) ilişkilendir
  ${If} $TeminAssociateFiles != "0"
    ; --- 1. Temin360.Document ProgID Tanımı ---
    WriteRegStr HKCU "Software\Classes\Temin360.Document" "" "TEMİN 360 Proje Dosyası"
    WriteRegStr HKCU "Software\Classes\Temin360.Document" "FriendlyTypeName" "TEMİN 360 Proje Dosyası"
    WriteRegStr HKCU "Software\Classes\Temin360.Document\DefaultIcon" "" "$INSTDIR\resources\icon.ico"
    WriteRegStr HKCU "Software\Classes\Temin360.Document\shell" "" "open"
    WriteRegStr HKCU "Software\Classes\Temin360.Document\shell\open" "" "TEMİN 360 ile Aç"
    WriteRegStr HKCU "Software\Classes\Temin360.Document\shell\open\command" "" '"$INSTDIR\TEMIN360.exe" "%1"'

    ; --- 2. .temin Uzantısı İlişkilendirmesi (Birincil Format) ---
    ; Mevcut bir ilişkilendirme yoksa veya zaten Temin360 ise varsayılan olarak ata
    ReadRegStr $0 HKCU "Software\Classes\.temin" ""
    ${If} $0 == ""
    ${OrIf} $0 == "Temin360.Document"
      WriteRegStr HKCU "Software\Classes\.temin" "" "Temin360.Document"
    ${EndIf}
    WriteRegStr HKCU "Software\Classes\.temin" "Content Type" "application/x-temin"
    WriteRegStr HKCU "Software\Classes\.temin" "PerceivedType" "document"
    WriteRegStr HKCU "Software\Classes\.temin\OpenWithProgids" "Temin360.Document" ""
    WriteRegStr HKCU "Software\Classes\.temin\DefaultIcon" "" "$INSTDIR\resources\icon.ico"
    WriteRegStr HKCU "Software\Classes\.temin\ShellNew" "NullFile" ""
    WriteRegStr HKCU "Software\Classes\.temin\ShellNew" "ItemName" "TEMİN 360 Proje Dosyası"
    WriteRegStr HKCU "Software\Classes\.temin\ShellNew" "IconPath" "$INSTDIR\resources\icon.ico"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.temin\OpenWithProgids" "Temin360.Document" ""

    ; --- 3. Geriye Dönük Uyumluluk (.hkmp / .tmn360 için MIME ve OpenWith desteği) ---
    ; .hkmp (Eski HakimPro Doğrudan Temin Dosyası)
    ReadRegStr $0 HKCU "Software\Classes\.hkmp" "Content Type"
    ${If} $0 == ""
      WriteRegStr HKCU "Software\Classes\.hkmp" "Content Type" "application/x-hkmp"
    ${EndIf}
    WriteRegStr HKCU "Software\Classes\.hkmp" "PerceivedType" "document"
    WriteRegStr HKCU "Software\Classes\.hkmp\OpenWithProgids" "Temin360.Document" ""
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.hkmp\OpenWithProgids" "Temin360.Document" ""

    ; .tmn360 (Temin 360 Arşiv Dosyası)
    ReadRegStr $0 HKCU "Software\Classes\.tmn360" "Content Type"
    ${If} $0 == ""
      WriteRegStr HKCU "Software\Classes\.tmn360" "Content Type" "application/x-temin360"
    ${EndIf}
    WriteRegStr HKCU "Software\Classes\.tmn360" "PerceivedType" "document"
    WriteRegStr HKCU "Software\Classes\.tmn360\OpenWithProgids" "Temin360.Document" ""
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.tmn360\OpenWithProgids" "Temin360.Document" ""

    ; --- 4. Applications Kaydı (Birlikte Aç menüsü) ---
    WriteRegStr HKCU "Software\Classes\Applications\TEMIN360.exe" "FriendlyAppName" "TEMİN 360"
    WriteRegStr HKCU "Software\Classes\Applications\TEMIN360.exe\DefaultIcon" "" "$INSTDIR\resources\icon.ico"
    WriteRegStr HKCU "Software\Classes\Applications\TEMIN360.exe\shell\open\command" "" '"$INSTDIR\TEMIN360.exe" "%1"'
    WriteRegStr HKCU "Software\Classes\Applications\TEMIN360.exe\SupportedTypes" ".temin" ""
    WriteRegStr HKCU "Software\Classes\Applications\TEMIN360.exe\SupportedTypes" ".hkmp" ""
    WriteRegStr HKCU "Software\Classes\Applications\TEMIN360.exe\SupportedTypes" ".tmn360" ""

    ; --- 5. Windows Explorer İkon ve İlişkilendirme Önbelleğini Yenile ---
    System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
  ${EndIf}
!macroend

!macro customUnInstall
  ; =========================================================================
  ; TEMİN 360 — Güvenli ve İzole Kaldırma
  ; Yalnızca bu uygulamanın oluşturduğu kayıtları siler.
  ; Diğer uygulamaların veya ortak uzantıların kayıtlarını ASLA silmez.
  ; =========================================================================

  ; 1. ProgID ve Uygulama Kayıtlarını Temizle
  DeleteRegKey HKCU "Software\Classes\Temin360.Document"
  DeleteRegKey HKCU "Software\Classes\Applications\TEMIN360.exe"

  ; 2. OpenWithProgids Altındaki Değerlerimizi Kaldır
  DeleteRegValue HKCU "Software\Classes\.temin\OpenWithProgids" "Temin360.Document"
  DeleteRegValue HKCU "Software\Classes\.hkmp\OpenWithProgids" "Temin360.Document"
  DeleteRegValue HKCU "Software\Classes\.tmn360\OpenWithProgids" "Temin360.Document"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.temin\OpenWithProgids" "Temin360.Document"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.hkmp\OpenWithProgids" "Temin360.Document"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.tmn360\OpenWithProgids" "Temin360.Document"

  ; 3. .temin Varsayılanı Biz İdiysek Temizle
  ReadRegStr $0 HKCU "Software\Classes\.temin" ""
  ${If} $0 == "Temin360.Document"
    DeleteRegValue HKCU "Software\Classes\.temin" ""
    DeleteRegKey HKCU "Software\Classes\.temin\ShellNew"
    DeleteRegKey HKCU "Software\Classes\.temin\DefaultIcon"
  ${EndIf}

  ; 4. Windows Explorer İkon ve İlişkilendirme Önbelleğini Yenile
  ; 4. Gerçek kaldırmada (sessiz güncelleme değilse) setup onay kaydını temizle
  IfSilent +2 0
    DeleteRegKey HKCU "Software\Temin360\Setup"

  ; 5. Windows Explorer İkon ve İlişkilendirme Önbelleğini Yenile
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
!macroend
