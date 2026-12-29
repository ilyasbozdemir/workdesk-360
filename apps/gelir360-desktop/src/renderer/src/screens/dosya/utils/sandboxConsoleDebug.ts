export interface SandboxAuditInput {
  label: 'V3 SANDBOX' | 'V4 SANDBOX' | 'V5 SANDBOX'
  props: Record<string, unknown>
  template?: {
    id?: string
    title?: string
    capabilities?: {
      supportsOlur?: boolean
      supportsCommission?: boolean
    }
    mappingKeys?: string[]
  } | null
  record: Record<string, unknown> | null
}

function asObj(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null
}

function asArr(val: unknown): unknown[] {
  return Array.isArray(val) ? val : []
}

export interface SandboxAuditResult {
  title: string
  warnings: string[]
  summary: {
    dosyaId: unknown
    templateKey: unknown
    documentId: unknown
    version: unknown
    warningCount: number
  }
}

/**
 * Geçici V3/V4/V5 Sandbox teşhis analizini saf olarak hesaplar.
 * Veriyi değiştirmez; çakışma, tekrar, capability ve rol izolasyonu uyarılarını döndürür.
 */
export function computeSandboxConsoleAudit({
  label,
  props,
  template,
  record
}: SandboxAuditInput): SandboxAuditResult | null {
  if (!record) return null

  const data = asObj(record.data) ?? record
  const headerData = asObj(record.headerData)
  const warnings: string[] = []

  // 1. headerData ↔ record.data çakışmaları
  if (headerData) {
    if (
      data.dosyaTarihi !== undefined &&
      headerData.dosyaTarihi !== undefined &&
      String(data.dosyaTarihi) !== String(headerData.dosyaTarihi)
    ) {
      warnings.push(
        `dosyaTarihi uyuşmazlığı: data="${String(data.dosyaTarihi)}" vs headerData="${String(headerData.dosyaTarihi)}"`
      )
    }
    if (Array.isArray(data.kurumUst) && typeof headerData.kurumUst === 'string') {
      warnings.push('kurumUst tip farkı: data=string[] vs headerData=string')
    }
    for (const key of ['birimId', 'butceYili', 'birimAdi', 'hazirlayanPersonelAdi', 'sunulacakMakamAdi']) {
      const d = data[key]
      const h = headerData[key]
      const dEmpty = d === undefined || d === null || String(d).trim() === ''
      const hEmpty = h === undefined || h === null || String(h).trim() === ''
      if (dEmpty !== hEmpty || (!dEmpty && !hEmpty && String(d) !== String(h))) {
        warnings.push(`${key} farkı: data=${JSON.stringify(d)} vs headerData=${JSON.stringify(h)}`)
      }
    }
  }

  // 2. evrakSayisi / evrakNo farkı
  if (
    typeof data.evrakSayisi === 'string' &&
    typeof data.evrakNo === 'string' &&
    !data.evrakSayisi.includes(data.evrakNo)
  ) {
    warnings.push(
      `evrakSayisi/evrakNo çakışması: evrakSayisi="${data.evrakSayisi}" vs evrakNo="${data.evrakNo}"`
    )
  }

  // 3. Logo tekrarları
  const solLogo = typeof data.solLogo === 'string' ? data.solLogo : ''
  const sagLogo = typeof data.sagLogo === 'string' ? data.sagLogo : ''
  if (solLogo && sagLogo && solLogo === sagLogo) {
    warnings.push(
      `solLogo ve sagLogo birebir aynı base64 (${Math.round(solLogo.length / 1024)} KB x kopya sayısı)`
    )
  }

  // 4. Kalemler tekrarları
  const itemKeys = ['ihtiyacKalemleri', 'kalemler', 'items'].filter(
    (k) => asArr(data[k]).length > 0
  )
  if (itemKeys.length > 1) {
    warnings.push(`Kalem listesi tekrarları: ${itemKeys.join(', ')}`)
  }

  // 5. Capability ↔ veri çelişkileri
  const caps = template?.capabilities
  const commissionKeys = [
    'fiyatKomisyonu',
    'muayeneKomisyonu',
    'komisyonUyeleri',
    'gorevlendirilenler',
    'fiyatArastirmaGorevlileri',
    'dagitimListesi',
    'komisyon',
    'gorevliler'
  ].filter((k) => asArr(data[k]).length > 0)

  if (caps?.supportsCommission === false && commissionKeys.length > 0) {
    warnings.push(
      `supportsCommission=false olduğu halde dolu komisyon/üye dizileri: ${commissionKeys.join(', ')}`
    )
  }
  if (caps?.supportsOlur === false && data.olurYazisi === true) {
    warnings.push('supportsOlur=false olduğu halde data.olurYazisi=true')
  }

  // 6. Rol izolasyonu (fiyatKomisyonu ∩ muayeneKomisyonu)
  const fiyatIds = new Set(
    asArr(data.fiyatKomisyonu)
      .map((m) => asObj(m)?.personelId)
      .filter((id) => id !== undefined && id !== null)
      .map(String)
  )
  const overlapIds = asArr(data.muayeneKomisyonu)
    .map((m) => asObj(m)?.personelId)
    .filter((id) => id !== undefined && id !== null && fiyatIds.has(String(id)))
    .map(String)
  if (overlapIds.length > 0) {
    warnings.push(
      `Rol izolasyonu uyarısı (fiyat ∩ muayene aynı personelId): ${[...new Set(overlapIds)].join(', ')}`
    )
  }

  // 7. Eksik mappingKeys
  const mappingKeys = template?.mappingKeys ?? []
  const missingMappingKeys = mappingKeys.filter(
    (k) => data[k] === undefined && headerData?.[k] === undefined
  )
  if (missingMappingKeys.length > 0) {
    warnings.push(`Ne data ne headerData içinde olmayan mappingKeys: ${missingMappingKeys.join(', ')}`)
  }

  const title = `[${label}] ${template?.id || String(record.templateKey || 'belge')} (dosyaId=${String(record.dosyaId ?? props.dosyaId ?? '-')}) · ${warnings.length} uyarı`
  return {
    title,
    warnings,
    summary: {
      dosyaId: record.dosyaId ?? props.dosyaId ?? null,
      templateKey: record.templateKey ?? template?.id ?? null,
      documentId: record.documentId ?? props.persistentDocumentId ?? null,
      version: record.version ?? null,
      warningCount: warnings.length
    }
  }
}

export function logSandboxConsoleAudit(input: SandboxAuditInput): void {
  const result = computeSandboxConsoleAudit(input)
  if (!result) return

  console.groupCollapsed(result.title)
  if (result.warnings.length > 0) {
    result.warnings.forEach((w, idx) => {
      console.log(`  [${idx + 1}/${result.warnings.length}] ${w}`)
    })
  } else {
    console.info('Çakışma/tekrar uyarısı yok.')
  }
  console.info('özet:', JSON.stringify(result.summary))
  console.log('props:', input.props)
  console.log('template:', input.template ?? null)
  console.log('record:', input.record)
  console.groupEnd()
}
