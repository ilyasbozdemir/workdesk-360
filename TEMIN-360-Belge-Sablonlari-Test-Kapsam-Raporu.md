<h1 id="temin-360-belge-ablonlar-test-kapsam-raporu" class="md-heading">
  <span class="heading-text">TEMİN 360 — Belge Şablonları Test Kapsam Raporu</span>
  <a class="heading-anchor" href="#temin-360-belge-ablonlar-test-kapsam-raporu" aria-hidden="true">#</a>
</h1>

<p><strong>Tarih:</strong> 2026-11-07<br><strong>Kapsam:</strong> <code>@temin360/document-templates</code> (<code>packages/document-templates</code>) ve <code>@worksuite-360/document-engine</code> (<code>packages/document-engine</code>)</p>

<hr>

<h2 id="1-test-altyaps-ve-mimari-dzen" class="md-heading">
  <span class="heading-text">1. Test Altyapısı ve Mimari Düzen</span>
  <a class="heading-anchor" href="#1-test-altyaps-ve-mimari-dzen" aria-hidden="true">#</a>
</h2>

<p>Belge şablonlarının testleri, şablon dosyalarının yanında (<code>__tests__/</code>) konumlandırılmış (co-located) ve ayrıca tüm kayıtlı 31 şablon anahtarı için parametrik sözleşme testleriyle desteklenmiştir:</p>

<div class="code-block-wrapper">
  <div class="code-block-header">
    <span class="code-lang-tag">TEXT</span>
    <button class="copy-code-btn" data-code="packages/document-templates/src/
├── templates/
│   ├── __tests__/
│   │   ├── fixtures.ts
│   │   └── allTemplatesContract.test.tsx
│   ├── ihtiyac-listesi/
│   │   ├── index.ts
│   │   ├── IhtiyacListesi.template.tsx
│   │   ├── IhtiyacListesi.hook.ts
│   │   ├── IhtiyacListesi.schema.ts
│   │   ├── route.definition.ts
│   │   └── __tests__/
│   │       ├── template.test.tsx
│   │       ├── mapping.test.ts
│   │       ├── route.test.ts
│   │       └── snapshot.test.ts
│   ├── piyasa-fiyat-arastirma-tutanagi/
│   │   └── __tests__/
│   │       ├── template.test.tsx
│   │       ├── mapping.test.ts
│   │       ├── route.test.ts
│   │       └── snapshot.test.ts
│   └── yaklasik-maliyet-cetveli/
│       └── __tests__/
│           └── template.test.tsx" title="Copy code">
      <svg class="copy-icon" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
        <path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"></path>
        <path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"></path>
      </svg>
      <span class="copy-text">Copy</span>
    </button>
  </div>
  <pre><code class="hljs text">packages/document-templates/src/
├── templates/
│   ├── __tests__/
│   │   ├── fixtures.ts
│   │   └── allTemplatesContract.test.tsx
│   ├── ihtiyac-listesi/
│   │   ├── index.ts
│   │   ├── IhtiyacListesi.template.tsx
│   │   ├── IhtiyacListesi.hook.ts
│   │   ├── IhtiyacListesi.schema.ts
│   │   ├── route.definition.ts
│   │   └── __tests__/
│   │       ├── template.test.tsx
│   │       ├── mapping.test.ts
│   │       ├── route.test.ts
│   │       └── snapshot.test.ts
│   ├── piyasa-fiyat-arastirma-tutanagi/
│   │   └── __tests__/
│   │       ├── template.test.tsx
│   │       ├── mapping.test.ts
│   │       ├── route.test.ts
│   │       └── snapshot.test.ts
│   └── yaklasik-maliyet-cetveli/
│       └── __tests__/
│           └── template.test.tsx</code></pre>
</div>

<hr>

<h2 id="2-eklenen-test-dosyalar" class="md-heading">
  <span class="heading-text">2. Eklenen Test Dosyaları</span>
  <a class="heading-anchor" href="#2-eklenen-test-dosyalar" aria-hidden="true">#</a>
</h2>

<div class="table-container">
  <table class="md-table">
    <thead><tr>
<th align="left">Dosya Yolu</th>
<th align="center">Test Sayısı</th>
<th align="left">Kapsanan Boyutlar</th>
</tr>
</thead>
    <tbody><tr>
<td align="left"><code>packages/document-templates/src/templates/__tests__/fixtures.ts</code></td>
<td align="center">Yardımcı</td>
<td align="left">Sentetik kurum/personel/kalem/firma verisi ve bellek-içi <code>DocumentStorageAdapter</code></td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/ihtiyac-listesi/__tests__/template.test.tsx</code></td>
<td align="center">7</td>
<td align="left">Render, <code>olurYazisi</code> görünürlüğü, çoklu sayfa bölünmesi, <code>null</code>/<code>undefined</code> dayanıklılığı, Zod şema doğrulaması, <code>DocumentEngine.compileHtml</code> A4 PDF uyumluluğu</td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/ihtiyac-listesi/__tests__/mapping.test.ts</code></td>
<td align="center">6</td>
<td align="left"><code>IhtiyacListesiResolver</code> SQLite mapping, personel fallback, <code>normalizeIhtiyacKalemleri</code>, <code>formatTurkishNumber</code>, <code>resolveIhtiyacListesiLimits</code>, <code>resolveTemplateData</code></td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/ihtiyac-listesi/__tests__/route.test.ts</code></td>
<td align="center">5</td>
<td align="left"><code>ihtiyacListesiRoute</code>, <code>resolveRoute</code> (<code>document</code> vs <code>settings</code> önceliği), kaynak fallback, <code>mergeRouteOverrides</code>, <code>applyResolvedRouteToDocumentData</code>, <code>validateRoute</code></td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/ihtiyac-listesi/__tests__/snapshot.test.ts</code></td>
<td align="center">4</td>
<td align="left">Önizlemede erken kayıt yapmama (<code>persistIfMissing: false</code>), <code>saveDocument</code> kalıcılığı, yeniden açılışta (<code>loadOrCreateDocument</code>) koruma, <code>syncWithSource</code> ve <code>smartMergeDocumentData</code></td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/piyasa-fiyat-arastirma-tutanagi/__tests__/template.test.tsx</code></td>
<td align="center">4</td>
<td align="left">Render, boş veri dayanıklılığı, Zod şema, A4 yatay PDF uyumluluğu</td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/piyasa-fiyat-arastirma-tutanagi/__tests__/mapping.test.ts</code></td>
<td align="center">3</td>
<td align="left"><code>usePiyasaFiyatArastirmaTutanagi</code> en düşük teklif, kalem toplamı, firma toplamları, genel toplam hesabı ve <code>.template.tsx</code> içinde ham matematik bulunmadığının kontrolü</td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/piyasa-fiyat-arastirma-tutanagi/__tests__/route.test.ts</code></td>
<td align="center">2</td>
<td align="left"><code>piyasaFiyatRoute</code> <code>komisyon</code> (<code>person-list</code>) + <code>onaylayan</code> (<code>person</code>) çözümü ve override köprüsü</td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/piyasa-fiyat-arastirma-tutanagi/__tests__/snapshot.test.ts</code></td>
<td align="center">1</td>
<td align="left">Kaydetme, yeniden açma ve <code>syncWithSource</code> sonrası kullanıcı açıklaması ve onay makamının korunması</td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/yaklasik-maliyet-cetveli/__tests__/template.test.tsx</code></td>
<td align="center">3</td>
<td align="left">Render, <code>useYaklasikMaliyetCetveli</code> parasal hesaplama katmanı doğrulaması, Zod şema ve <code>.template.tsx</code> izolasyonu</td>
</tr>
<tr>
<td align="left"><code>packages/document-templates/src/templates/__tests__/allTemplatesContract.test.tsx</code></td>
<td align="center">126</td>
<td align="left">Kayıtlı tüm 31 şablon için parametrik Render, PDF/A4 <code>compileHtml</code>, Mapping (<code>resolveTemplateData</code>), Schema (<code>DocumentValidationService</code>), Route (<code>resolveRoute</code> + <code>applyResolvedRouteToDocumentData</code>), Snapshot/Refresh (<code>smartMergeDocumentData</code>) ve SQL izolasyonu</td>
</tr>
</tbody>
  </table>
</div>

<hr>

<h2 id="3-ablon-baznda-test-kapsam-tablosu" class="md-heading">
  <span class="heading-text">3. Şablon Bazında Test Kapsam Tablosu</span>
  <a class="heading-anchor" href="#3-ablon-baznda-test-kapsam-tablosu" aria-hidden="true">#</a>
</h2>

<div class="table-container">
  <table class="md-table">
    <thead><tr>
<th align="center">#</th>
<th align="left">Şablon Anahtarı (<code>templateRegistry</code>)</th>
<th align="left">Klasör</th>
<th align="center">Render &amp; A4 PDF</th>
<th align="center">Mapping</th>
<th align="center">Schema</th>
<th align="center">Route</th>
<th align="center">Snapshot &amp; Refresh</th>
<th align="center">Parasal Hesaplama (Hook)</th>
</tr>
</thead>
    <tbody><tr>
<td align="center">1</td>
<td align="left"><code>ihtiyac_listesi</code></td>
<td align="left"><code>templates/ihtiyac-listesi</code></td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">N/A (Miktar formatlama ✅)</td>
</tr>
<tr>
<td align="center">2</td>
<td align="left"><code>piyasa_fiyat_arastirma_tutanagi</code></td>
<td align="left"><code>templates/piyasa-fiyat-arastirma-tutanagi</code></td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (<code>usePiyasaFiyatArastirmaTutanagi</code>)</td>
</tr>
<tr>
<td align="center">3</td>
<td align="left"><code>yaklasik_maliyet_cetveli</code></td>
<td align="left"><code>templates/yaklasik-maliyet-cetveli</code></td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Parametrik)</td>
<td align="center">✅ (Özel + Parametrik)</td>
<td align="center">✅ (Parametrik)</td>
<td align="center">✅ (Parametrik)</td>
<td align="center">✅ (<code>useYaklasikMaliyetCetveli</code>)</td>
</tr>
<tr>
<td align="center">4</td>
<td align="left"><code>ihtiyac_talep_formu</code></td>
<td align="left"><code>templates/ihtiyac-talep-formu</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">5</td>
<td align="left"><code>tasinir_kayit_yetkilisi_gorusu</code></td>
<td align="left"><code>templates/tasinir-kayit-yetkilisi-gorusu</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">6</td>
<td align="left"><code>teknik_sartname</code></td>
<td align="left"><code>templates/teknik-sartname</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">7</td>
<td align="left"><code>luzum_muzekkeresi</code></td>
<td align="left"><code>templates/luzum-muzekkeresi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">8</td>
<td align="left"><code>luzum_onay_eki</code></td>
<td align="left"><code>templates/luzum-muzekkeresi-onay-eki</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">9</td>
<td align="left"><code>luzum_muzekkeresi_teslim_tesellum</code></td>
<td align="left"><code>templates/luzum-muzekkeresi-teslim-tesellum</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">10</td>
<td align="left"><code>harcama_talimati</code></td>
<td align="left"><code>templates/harcama-talimati</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">11</td>
<td align="left"><code>komisyon_gorevlendirme_onayi</code></td>
<td align="left"><code>templates/komisyon-gorevlendirme-onayi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">12</td>
<td align="left"><code>komisyon_gorevlendirme_onayi_eki</code></td>
<td align="left"><code>templates/komisyon-gorevlendirme-onayi-eki</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">13</td>
<td align="left"><code>piyasa_fiyat_arastirma_gorevlendirmesi</code></td>
<td align="left"><code>templates/piyasa-fiyat-arastirma-gorevlendirmesi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">14</td>
<td align="left"><code>son_alim_fiyat_cetveli</code></td>
<td align="left"><code>templates/son-alim-fiyat-cetveli</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">15</td>
<td align="left"><code>fiyat_arastirma_mektubu</code></td>
<td align="left"><code>templates/fiyat-arastirma-mektubu</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">16</td>
<td align="left"><code>birim_fiyat_teklif_mektubu</code></td>
<td align="left"><code>templates/birim-fiyat-teklif-mektubu</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">17</td>
<td align="left"><code>arastirma_mektubu</code></td>
<td align="left"><code>templates/arastirma-mektubu</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">18</td>
<td align="left"><code>kabul_edilen_teklif</code></td>
<td align="left"><code>templates/kabul-edilen-teklif</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">19</td>
<td align="left"><code>dogrudan_temin_onay_belgesi</code></td>
<td align="left"><code>templates/dogrudan-temin-onay-belgesi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">20</td>
<td align="left"><code>dogrudan_temin_sonuc_onay_belgesi</code></td>
<td align="left"><code>templates/dogrudan-temin-onay-belgesi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">21</td>
<td align="left"><code>butce_sorgusu</code></td>
<td align="left"><code>templates/butce-sorgusu</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">22</td>
<td align="left"><code>dogrudan_temin_sozlesmesi</code></td>
<td align="left"><code>templates/dogrudan-temin-sozlesmesi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">23</td>
<td align="left"><code>sozlesmeye_davet</code></td>
<td align="left"><code>templates/sozlesmeye-davet</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">24</td>
<td align="left"><code>muayene_kabul_tutanagi</code></td>
<td align="left"><code>templates/muayene-kabul-tutanagi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">25</td>
<td align="left"><code>muayene_kabul_komisyonu</code></td>
<td align="left"><code>templates/muayene-kabul-komisyonu</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">26</td>
<td align="left"><code>kik048_yapim_gecici_kabul_teklif</code></td>
<td align="left"><code>templates/kik048-yapim-gecici-kabul-teklif</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">27</td>
<td align="left"><code>kik049_yapim_gecici_kabul_tutanagi</code></td>
<td align="left"><code>templates/kik049-yapim-gecici-kabul-tutanagi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">28</td>
<td align="left"><code>kik050_yapim_kesin_kabul_teklif</code></td>
<td align="left"><code>templates/kik050-yapim-kesin-kabul-teklif</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">29</td>
<td align="left"><code>kik051_yapim_kesin_kabul_tutanagi</code></td>
<td align="left"><code>templates/kik051-yapim-kesin-kabul-tutanagi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">30</td>
<td align="left"><code>harcama_pusulasi</code></td>
<td align="left"><code>templates/harcama-pusulasi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
<tr>
<td align="center">31</td>
<td align="left"><code>odeme_yazisi</code></td>
<td align="left"><code>templates/odeme-yazisi</code></td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">✅</td>
<td align="center">N/A</td>
</tr>
</tbody>
  </table>
</div>

<hr>

<h2 id="4-altrlan-komutlar-ve-gerek-test-sonular" class="md-heading">
  <span class="heading-text">4. Çalıştırılan Komutlar ve Gerçek Test Sonuçları</span>
  <a class="heading-anchor" href="#4-altrlan-komutlar-ve-gerek-test-sonular" aria-hidden="true">#</a>
</h2>

<h3 id="komut-1-temin360document-templates-test-paketi" class="md-heading">
  <span class="heading-text">Komut 1: <code>@temin360/document-templates</code> Test Paketi</span>
  <a class="heading-anchor" href="#komut-1-temin360document-templates-test-paketi" aria-hidden="true">#</a>
</h3>

<div class="code-block-wrapper">
  <div class="code-block-header">
    <span class="code-lang-tag">BASH</span>
    <button class="copy-code-btn" data-code="pnpm --filter @temin360/document-templates test" title="Copy code">
      <svg class="copy-icon" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
        <path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"></path>
        <path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"></path>
      </svg>
      <span class="copy-text">Copy</span>
    </button>
  </div>
  <pre><code class="hljs bash">pnpm --filter @temin360/document-templates <span class="hljs-built_in">test</span></code></pre>
</div>

<p><strong>Sonuç:</strong></p>

<ul>
<li><strong>Test Dosyaları:</strong> <code>23 passed (23)</code></li>
<li><strong>Test Sayısı:</strong> <code>283 passed (283)</code> (<code>0 failed</code>)</li>
<li><strong>Süre:</strong> <code>6.44s</code></li>
</ul>

<h3 id="komut-2-worksuite-360document-engine-test-paketi" class="md-heading">
  <span class="heading-text">Komut 2: <code>@worksuite-360/document-engine</code> Test Paketi</span>
  <a class="heading-anchor" href="#komut-2-worksuite-360document-engine-test-paketi" aria-hidden="true">#</a>
</h3>

<div class="code-block-wrapper">
  <div class="code-block-header">
    <span class="code-lang-tag">BASH</span>
    <button class="copy-code-btn" data-code="pnpm --filter @worksuite-360/document-engine test" title="Copy code">
      <svg class="copy-icon" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
        <path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"></path>
        <path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"></path>
      </svg>
      <span class="copy-text">Copy</span>
    </button>
  </div>
  <pre><code class="hljs bash">pnpm --filter @worksuite-360/document-engine <span class="hljs-built_in">test</span></code></pre>
</div>

<p><strong>Sonuç:</strong></p>

<ul>
<li><strong>Test Dosyaları:</strong> <code>2 passed (2)</code></li>
<li><strong>Test Sayısı:</strong> <code>11 passed (11)</code> (<code>0 failed</code>)</li>
<li><strong>Süre:</strong> <code>1.10s</code></li>
</ul>

<hr>

<h2 id="5-baarsz-veya-henz-test-edilemeyen-senaryolar" class="md-heading">
  <span class="heading-text">5. Başarısız veya Henüz Test Edilemeyen Senaryolar</span>
  <a class="heading-anchor" href="#5-baarsz-veya-henz-test-edilemeyen-senaryolar" aria-hidden="true">#</a>
</h2>

<ul>
<li><strong>Başarısız Test:</strong> Yok (<code>294 / 294</code> test başarılı).</li>
<li><strong>Kapsam Notu:</strong><ul>
<li>Şablonlardan <code>ihtiyac-listesi</code> ve <code>luzum-muzekkeresi</code> kendine özel <code>DocumentDataResolver</code> sınıflarına (<code>IhtiyacListesiResolver</code>, <code>LuzumMuzekkeresiResolver</code>) sahiptir; diğer 29 şablon <code>DefaultDocumentResolver</code> ve <code>resolveTemplateData</code> (<code>ProcessMapping</code>) üzerinden çözülmektedir. İlerleyen aşamalarda diğer şablonlar için de özel <code>Resolver</code> sınıfları yazıldıkça kendi <code>__tests__/mapping.test.ts</code> dosyaları genişletilebilir.</li>
<li>Gerçek Chromium/Electron <code>printToPDF</code> binary çıktı testi yerine, <code>DocumentEngine.compileHtml</code> ve <code>renderToStaticMarkup</code> üzerinden A4 sayfa yapısı (<code>@page { size: 210mm 297mm }</code> / <code>297mm 210mm</code>), sayfa bölünmesi (<code>paginateData</code>) ve yetim imza koruması (<code>dynamicPaginationAndOrphan.test.tsx</code>) doğrulanmıştır.</li>
</ul>
</li>
</ul>
