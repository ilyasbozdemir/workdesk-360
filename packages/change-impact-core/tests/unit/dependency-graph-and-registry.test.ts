import { describe, expect, it } from 'vitest';
import {
  computeDossierRevisionState,
  diffItemStates,
  mapColumnToItemField,
} from '../../src/domain/models';
import {
  createTemin360DefaultRegistry,
  InMemoryDependencyRegistry,
} from '../../src/domain/registry';

describe('Domain Models, DependencyGraph & DependencyRegistry', () => {
  it('maps physical SQLite columns to canonical ItemField and ignores out-of-scope columns', () => {
    expect(mapColumnToItemField('poz_tanimi')).toBe('aciklama');
    expect(mapColumnToItemField('olcu_birimi')).toBe('birim');
    expect(mapColumnToItemField('kdv_orani')).toBe('kdv');
    expect(mapColumnToItemField('sira_no')).toBe('sira');
    expect(mapColumnToItemField('gorsel_url')).toBe('gorsel');
    expect(mapColumnToItemField('barkod_id')).toBeNull();
    expect(mapColumnToItemField('personel_sayisi')).toBeNull();
  });

  it('diffs two Item states into reorder vs update changes deterministically', () => {
    const baseItem = {
      id: 10,
      dossierId: 1,
      kalem_adi: 'Dizüstü Bilgisayar',
      aciklama: '16GB RAM',
      miktar: 5,
      birim: 'Adet',
      kdv: 20,
      sira: 1,
    };

    const reorderOnly = diffItemStates(baseItem, { sira: 3 });
    expect(reorderOnly).toEqual({
      kind: 'reorder',
      itemId: 10,
      previousSira: 1,
      nextSira: 3,
    });

    const multiUpdate = diffItemStates(baseItem, { miktar: 8, birim: 'Set' });
    expect(multiUpdate?.kind).toBe('update');
    if (multiUpdate?.kind === 'update') {
      expect(multiUpdate.fieldDeltas.map((d) => d.field)).toEqual(['miktar', 'birim']);
    }
  });

  it('traces multi-hop derived chain DATA_TeminKalem.miktar -> Teklif Toplamı -> Yaklaşık Maliyet -> Harcama Talimatı', () => {
    const registry = createTemin360DefaultRegistry();
    const graph = registry.getGraph();

    const paths = graph.traceImpactsForTrigger('miktar', 'update');
    const harcamaPath = paths.find(
      (p) => p.targetNode.kind === 'document' && p.targetNode.templateKey === 'harcama-talimati'
    );

    expect(harcamaPath).toBeDefined();
    expect(harcamaPath?.dependencyKind).toBe('derived');
    expect(harcamaPath?.recalc).toEqual(['bid-total', 'estimated-cost']);
    expect(harcamaPath?.chain.formattedPath).toContain('DATA_TeminKalem.miktar');
    expect(harcamaPath?.chain.formattedPath).toContain('Teklif Toplamı');
    expect(harcamaPath?.chain.formattedPath).toContain('Yaklaşık Maliyet');
    expect(harcamaPath?.chain.formattedPath).toContain('Harcama Talimatı');
  });

  it('distinguishes verified independent templates from unregistered unknown templates', () => {
    const registry = createTemin360DefaultRegistry();

    expect(registry.hasTemplate('butce-sorgusu')).toBe(true);
    expect(registry.getTemplate('butce-sorgusu')?.independent).toBe(true);
    expect(registry.hasTemplate('muayene_kabul_komisyonu')).toBe(true);
    expect(registry.getTemplate('muayene_kabul_komisyonu')?.independent).toBe(true);

    expect(registry.hasTemplate('ozel-kurum-formu-x99')).toBe(false);
    expect(registry.getTemplate('ozel-kurum-formu-x99')).toBeUndefined();
  });

  it('computes identical revision fingerprints regardless of input array ordering', () => {
    const itemA = { id: 1, dossierId: 1, kalem_adi: 'A', miktar: 1, birim: 'Adet' };
    const itemB = { id: 2, dossierId: 1, kalem_adi: 'B', miktar: 2, birim: 'Kg' };

    const rev1 = computeDossierRevisionState({
      stage: 'draft',
      items: [itemA, itemB],
      documents: [],
      irreversibles: [],
    });
    const rev2 = computeDossierRevisionState({
      stage: 'draft',
      items: [itemB, itemA],
      documents: [],
      irreversibles: [],
    });

    expect(rev1.dossierRevision).toBe(rev2.dossierRevision);

    const revModified = computeDossierRevisionState({
      stage: 'draft',
      items: [{ ...itemA, miktar: 3 }, itemB],
      documents: [],
      irreversibles: [],
    });
    expect(revModified.dossierRevision).not.toBe(rev1.dossierRevision);
  });

  it('supports custom external registry snapshots via InMemoryDependencyRegistry', () => {
    const custom = new InMemoryDependencyRegistry({
      calculations: [],
      templates: [
        {
          templateKey: 'gorsel-katalog-fisi',
          documentTitle: 'Görsel Katalog Fişi',
          scope: 'single-item',
          rules: [
            {
              kind: 'direct',
              sourceTable: 'DATA_TeminKalem',
              sourceFields: ['gorsel'],
              scope: 'single-item',
              severity: 'check',
              reasonTemplate: 'Görsel değişti.',
              verification: { status: 'verified', evidence: ['test'] },
            },
          ],
        },
      ],
    });

    const gorselPaths = custom.getGraph().traceImpactsForTrigger('gorsel', 'update');
    expect(gorselPaths).toHaveLength(1);
    expect(gorselPaths[0]?.targetNode.label).toBe('Görsel Katalog Fişi');
  });
});
