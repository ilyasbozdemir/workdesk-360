import { TemplateRegistryService } from '../../services/templateRegistryService';
import { defineNonEnumerableAliases } from '../../services/nonEnumerableAliases';
import {
  KOMISYON_GOREVLERI,
  findMemberByCommissionRole,
  resolveCommissionCategory,
} from '../../services/commissionResolver';

function safeMemberText(val: unknown, fallback = ''): string {
  if (val === undefined || val === null) return fallback;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed || trimmed.includes('[object Object]')) return fallback;
    return trimmed;
  }
  if (typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    const candidate =
      obj.adSoyad ??
      obj.ad_soyad ??
      obj.name ??
      obj.unvan ??
      obj.title ??
      obj.gorev ??
      obj.gorevi ??
      obj.role ??
      obj.label;
    if (candidate !== undefined && candidate !== null && typeof candidate !== 'object') {
      const str = String(candidate).trim();
      return str.includes('[object Object]') ? fallback : str;
    }
    return fallback;
  }
  return fallback;
}

export async function resolveCommissionMembers(
  sablonDegiskeni: string,
  activeDosyaId: number,
  templateId: string | undefined,
  queryExecutor: (sql: string, params: any[]) => Promise<any[]>,
  resolvedPayload: Record<string, any>
): Promise<void> {
  try {
    let members: any[] = [];
    const fileKomQuery = `SELECT tk.*, 
                                 COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as resolved_ad_soyad,
                                 CASE 
                                   WHEN tk.unvan IS NOT NULL 
                                    AND LOWER(TRIM(tk.unvan)) NOT IN (
                                      'komisyon başkanı', 'komisyon baskani', 'başkan', 'baskan', 
                                      'üye', 'uye', 'yedek üye', 'yedek uye', 'komisyon üyesi', 'komisyon uyesi',
                                      'fiyat araştırma görevlisi', 'fiyat arastirma gorevlisi',
                                      'muayene kabul başkanı', 'muayene kabul baskani',
                                      'muayene ve kabul komisyon başkanı', 'muayene ve kabul komisyon baskani',
                                      'muayene komisyon başkanı', 'muayene komisyon baskani',
                                      'asil üye', 'asil uye',
                                      'Üye', 'Uye', 'ÜYE', 'Başkan', 'Baskan', 'BAŞKAN',
                                      'Komisyon Başkanı', 'Komisyon Baskani', 'KOMİSYON BAŞKANI',
                                      'Yedek Üye', 'Yedek Uye', 'Komisyon Üyesi', 'Komisyon Uyesi',
                                      'Asil Üye', 'Asil Uye', 'Fiyat Araştırma Görevlisi', 'Muayene Kabul Başkanı'
                                    )
                                   THEN tk.unvan
                                   ELSE COALESCE(NULLIF(p.unvan, ''), NULLIF(tk.unvan, ''), '')
                                 END as resolved_unvan,
                                 COALESCE(k.ad, '') as komisyon_turu_adi,
                                 COALESCE(k.tur, '') as komisyon_tur_kodu
                          FROM DATA_TeminKomisyon tk 
                          LEFT JOIN TANIM_Personel p ON (
                            (tk.personel_id IS NOT NULL AND tk.personel_id > 0 AND tk.personel_id = p.id)
                            OR
                            ((tk.personel_id IS NULL OR tk.personel_id = 0) AND LOWER(TRIM(tk.ad_soyad)) = LOWER(TRIM(p.ad_soyad)))
                          )
                          LEFT JOIN TANIM_Komisyon k ON tk.komisyon_id = k.id
                          WHERE tk.temin_dosya_id = ?`;
    const fileKomRows = await queryExecutor(fileKomQuery, [activeDosyaId]);
    const isVisibleMember = (r: any) => {
      return TemplateRegistryService.isMemberVisibleInTemplate(r, templateId || '');
    };

    if (fileKomRows && fileKomRows.length > 0) {
      // Dosyanın Piyasa Fiyat Araştırması komisyonundan Muhasebe Yetkilisi sabit görev tanımıyla çözülür.
      const muhasebeMember = findMemberByCommissionRole(
        fileKomRows,
        KOMISYON_GOREVLERI.MUHASEBE_YETKILISI,
        'maliyet',
      );
      if (muhasebeMember) {
        const mName = String(
          muhasebeMember.resolved_ad_soyad || muhasebeMember.ad_soyad || ''
        )
          .split('(')[0]
          .trim();
        if (mName) {
          resolvedPayload.muhasebeYetkilisiAdi = mName;
          resolvedPayload.muhasebeYetkilisi = mName;
          resolvedPayload.mutemetAdi = mName;
          const mUnvan = String(
            muhasebeMember.resolved_unvan || muhasebeMember.unvan || ''
          ).trim();
          if (mUnvan) {
            resolvedPayload.muhasebeYetkilisiUnvan = mUnvan;
            resolvedPayload.mutemetUnvan = mUnvan;
          }
        }
      }

      const gerceklestirmeMember = findMemberByCommissionRole(
        fileKomRows,
        KOMISYON_GOREVLERI.GERCEKLESTIRME_GOREVLISI,
        'maliyet',
      );
      if (gerceklestirmeMember) {
        const gName = String(
          gerceklestirmeMember.resolved_ad_soyad || gerceklestirmeMember.ad_soyad || ''
        )
          .split('(')[0]
          .trim();
        if (gName) {
          resolvedPayload.gerceklestirmeGorevlisiAdi = gName;
          const gUnvan = String(
            gerceklestirmeMember.resolved_unvan || gerceklestirmeMember.unvan || ''
          ).trim();
          if (gUnvan) {
            resolvedPayload.gerceklestirmeGorevlisiUnvan = gUnvan;
            resolvedPayload.gerceklestirmeGorevlisiUnvani = gUnvan;
          }
        }
      }

      const harcamaMember = findMemberByCommissionRole(
        fileKomRows,
        KOMISYON_GOREVLERI.HARCAMA_YETKILISI,
        'maliyet',
      );
      if (harcamaMember) {
        const hName = String(
          harcamaMember.resolved_ad_soyad || harcamaMember.ad_soyad || ''
        )
          .split('(')[0]
          .trim();
        if (hName) {
          resolvedPayload.harcamaYetkilisiAdi = hName;
          resolvedPayload.onaylayanPersonelAdi = hName;
          const hUnvan = String(
            harcamaMember.resolved_unvan || harcamaMember.unvan || ''
          ).trim();
          if (hUnvan) {
            resolvedPayload.harcamaYetkilisiUnvan = hUnvan;
            resolvedPayload.onaylayanPersonelUnvan = hUnvan;
          }
        }
      }

      const visibleRows = fileKomRows.filter(isVisibleMember);
      const pool = visibleRows.length > 0 ? visibleRows : [];
      if (
        sablonDegiskeni === 'fiyatKomisyonu' ||
        sablonDegiskeni === 'komisyon' ||
        sablonDegiskeni === 'komisyonUyeleri' ||
        sablonDegiskeni === 'gorevlendirilenler'
      ) {
        members = pool.filter((r: any) => resolveCommissionCategory(r) === 'maliyet');
      } else if (sablonDegiskeni === 'muayeneKomisyonu') {
        members = pool.filter((r: any) => resolveCommissionCategory(r) === 'muayene');
      } else {
        members = pool;
      }
    }

    const seenMemberNames = new Set<string>();
    const uniqueMembers = (members || []).filter((m: any) => {
      const name = (m.resolved_ad_soyad || m.ad_soyad || m.adSoyad || '').trim().toLowerCase();
      const pid = m.personel_id ? `pid_${m.personel_id}` : null;
      const key = pid || (name ? `name_${name}` : null);
      if (!key) return true;
      if (seenMemberNames.has(key)) return false;
      seenMemberNames.add(key);
      return true;
    });

    resolvedPayload[sablonDegiskeni] = uniqueMembers.map((m: any) => {
      const adSoyad = safeMemberText(m.resolved_ad_soyad || m.ad_soyad || m.adSoyad || m.name, '');
      const unvan = safeMemberText(m.resolved_unvan || m.unvan || m.title, '');
      const defaultRole = m.asil_mi === 0 ? 'Yedek Üye' : 'Üye';
      const gorev = safeMemberText(m.gorev || m.gorev_adi || m.gorevi || m.role, defaultRole);
      const canonical = {
        id: m.personel_id || m.id,
        personelId: m.personel_id,
        adSoyad,
        unvan,
        gorev,
        rol: gorev
      } as Record<string, any>
      return defineNonEnumerableAliases(canonical, {
        ad_soyad: 'adSoyad',
        name: 'adSoyad',
        title: 'unvan',
        pozisyonu: 'unvan',
        gorevi: 'gorev',
        role: 'gorev',
        personel_id: 'personelId'
      })
    });

    if (sablonDegiskeni === 'fiyatKomisyonu' || sablonDegiskeni === 'gorevlendirilenler') {
      resolvedPayload.gorevlendirilenler = resolvedPayload[sablonDegiskeni];
    } else if (
      sablonDegiskeni === 'muayeneKomisyonu' &&
      (templateId?.includes('muayene') || templateId?.includes('kabul'))
    ) {
      resolvedPayload.gorevlendirilenler = resolvedPayload[sablonDegiskeni];
      resolvedPayload.dagitimListesi = resolvedPayload[sablonDegiskeni];
    }
  } catch (err) {
    resolvedPayload[sablonDegiskeni] = [];
  }
}
