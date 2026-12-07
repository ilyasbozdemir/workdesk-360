import { describe, expect, it } from "vitest";
import { DossierFirmService } from "../DossierFirmService";
import type {
    CreatePoolFirmInput,
    DossierFirmRecord,
    IDossierFirmRepository,
    PoolFirmRecord,
    UpdateDossierFirmInput,
} from "../../contracts/IDossierFirmRepository";

class InMemoryDossierFirmRepo implements IDossierFirmRepository {
    private nextPoolId = 100;
    private nextLinkId = 500;
    pool: PoolFirmRecord[] = [];
    links: DossierFirmRecord[] = [];
    offers = new Map<number, number>(); // teminFirmaId -> offer count
    winnerByDosya = new Map<number, number | null>();

    seedPool(input: Partial<PoolFirmRecord> & { unvan: string }): PoolFirmRecord {
        const rec: PoolFirmRecord = {
            id: this.nextPoolId++,
            firma_kodu: String(this.nextPoolId).padStart(4, "0"),
            aktif_mi: 1,
            ...input,
        };
        this.pool.push(rec);
        return rec;
    }

    async listPoolFirms(): Promise<PoolFirmRecord[]> {
        return [...this.pool].filter((p) => (p.aktif_mi ?? 1) === 1);
    }

    async listDossierFirms(dosyaId: number): Promise<DossierFirmRecord[]> {
        return this.links.filter(
            (l) => l.temin_dosya_id === dosyaId && (l.aktif_mi ?? 1) === 1,
        );
    }

    async findDossierFirmById(
        dosyaId: number,
        teminFirmaId: number,
    ): Promise<DossierFirmRecord | null> {
        return (
            this.links.find(
                (l) =>
                    l.temin_dosya_id === dosyaId &&
                    l.id === teminFirmaId &&
                    (l.aktif_mi ?? 1) === 1,
            ) ?? null
        );
    }

    async findPoolFirmById(firmaId: number): Promise<PoolFirmRecord | null> {
        return this.pool.find((p) => p.id === firmaId) ?? null;
    }

    async findPoolFirmByTaxNoOrName(
        vergiNo?: string,
        unvan?: string,
    ): Promise<PoolFirmRecord | null> {
        const cleanTax = vergiNo?.trim();
        if (cleanTax) {
            const byTax = this.pool.find((p) => (p.vergi_no ?? "").trim() === cleanTax);
            if (byTax) return byTax;
        }
        const cleanName = unvan?.trim().toLocaleLowerCase("tr-TR");
        if (cleanName) {
            const byName = this.pool.find(
                (p) => p.unvan.trim().toLocaleLowerCase("tr-TR") === cleanName,
            );
            if (byName) return byName;
        }
        return null;
    }

    async createPoolFirm(input: CreatePoolFirmInput): Promise<PoolFirmRecord> {
        return this.seedPool({
            unvan: input.unvan,
            vergi_no: input.vergi_no ?? "",
            telefon: input.telefon ?? "",
            email: input.email ?? "",
            il: input.sehir ?? "",
        });
    }

    async linkPoolFirmsToDossier(
        dosyaId: number,
        poolFirms: PoolFirmRecord[],
    ): Promise<DossierFirmRecord[]> {
        const added: DossierFirmRecord[] = [];
        for (const pf of poolFirms) {
            const id = this.nextLinkId++;
            const rec: DossierFirmRecord = {
                id,
                temin_firma_id: id,
                temin_dosya_id: dosyaId,
                firma_id: pf.id,
                unvan: pf.unvan,
                vergi_no: pf.vergi_no ?? "",
                telefon: pf.telefon ?? "",
                email: pf.email ?? "",
                eposta: pf.email ?? "",
                davet_edildi_mi: 1,
                teklif_durumu: "Davet Edildi",
                aktif_mi: 1,
                offer_count: 0,
            };
            this.links.push(rec);
            added.push(rec);
        }
        return added;
    }

    async updateDossierFirm(
        dosyaId: number,
        teminFirmaId: number,
        patch: UpdateDossierFirmInput,
    ): Promise<DossierFirmRecord | null> {
        const target = await this.findDossierFirmById(dosyaId, teminFirmaId);
        if (!target) return null;
        Object.assign(target, patch);
        return { ...target };
    }

    async removeDossierFirm(dosyaId: number, teminFirmaId: number) {
        const idx = this.links.findIndex(
            (l) => l.temin_dosya_id === dosyaId && l.id === teminFirmaId,
        );
        if (idx === -1) {
            return { removedFirmaId: null, deletedOfferCount: 0, winnerCleared: false };
        }
        const [removed] = this.links.splice(idx, 1);
        const deletedOfferCount = this.offers.get(teminFirmaId) ?? 0;
        this.offers.delete(teminFirmaId);
        const winner = this.winnerByDosya.get(dosyaId) ?? null;
        const winnerCleared =
            winner !== null && (winner === teminFirmaId || winner === removed.firma_id);
        if (winnerCleared) this.winnerByDosya.set(dosyaId, null);
        return {
            removedFirmaId: removed.firma_id,
            deletedOfferCount,
            winnerCleared,
        };
    }
}

describe("DossierFirmService (Unit Tests)", () => {
    it("rejects invalid dosyaId and empty firmaIds on invite", async () => {
        const repo = new InMemoryDossierFirmRepo();
        const service = new DossierFirmService(repo);

        const badFile = await service.listDossierFirms(0);
        expect(badFile.success).toBe(false);

        const emptyInvite = await service.invitePoolFirms(42, []);
        expect(emptyInvite.success).toBe(false);
    });

    it("invites pool firms while skipping duplicates and unknown pool ids", async () => {
        const repo = new InMemoryDossierFirmRepo();
        const service = new DossierFirmService(repo);

        const firmA = repo.seedPool({ unvan: "Alfa Tedarik A.Ş.", vergi_no: "1111111111" });
        const firmB = repo.seedPool({ unvan: "Beta Kırtasiye Ltd.", vergi_no: "2222222222" });
        const dynamicDosyaId = 701;

        const first = await service.invitePoolFirms(dynamicDosyaId, [firmA.id, firmB.id]);
        expect(first.success).toBe(true);
        if (first.success) {
            expect(first.data.added).toHaveLength(2);
            expect(first.data.firms).toHaveLength(2);
        }

        const second = await service.invitePoolFirms(dynamicDosyaId, [firmA.id, 99999]);
        expect(second.success).toBe(true);
        if (second.success) {
            expect(second.data.added).toHaveLength(0);
            expect(second.data.skippedFirmaIds).toEqual([firmA.id, 99999]);
            expect(second.data.firms).toHaveLength(2);
        }
    });

    it("deduplicates pool firm by tax number or case-insensitive title on createAndInviteFirm", async () => {
        const repo = new InMemoryDossierFirmRepo();
        const service = new DossierFirmService(repo);
        const dynamicDosyaId = 702;

        const created = await service.createAndInviteFirm(dynamicDosyaId, {
            unvan: "Gama Bilişim Ltd.",
            vergi_no: "3333333333",
            telefon: "0312 000 00 00",
        });
        expect(created.success).toBe(true);
        if (!created.success) return;
        expect(created.data.createdPoolFirm).toBe(true);
        expect(created.data.alreadyLinked).toBe(false);
        expect(created.data.dossierFirm?.firma_id).toBe(created.data.poolFirm.id);

        // Same tax number, different casing -> reuses existing pool firm and does not duplicate dossier link
        const duplicate = await service.createAndInviteFirm(dynamicDosyaId, {
            unvan: "gama bilişim ltd.",
            vergi_no: "3333333333",
        });
        expect(duplicate.success).toBe(true);
        if (!duplicate.success) return;
        expect(duplicate.data.createdPoolFirm).toBe(false);
        expect(duplicate.data.alreadyLinked).toBe(true);
        expect(duplicate.data.poolFirm.id).toBe(created.data.poolFirm.id);
        expect(duplicate.data.firms).toHaveLength(1);
    });

    it("updates prohibition status and supports setting/clearing yasaklilik_belgesi to null", async () => {
        const repo = new InMemoryDossierFirmRepo();
        const service = new DossierFirmService(repo);
        const dynamicDosyaId = 703;

        const created = await service.createAndInviteFirm(dynamicDosyaId, {
            unvan: "Delta Medikal A.Ş.",
        });
        expect(created.success).toBe(true);
        if (!created.success || !created.data.dossierFirm) return;
        const linkId = created.data.dossierFirm.temin_firma_id;

        const setRes = await service.updateDossierFirm(dynamicDosyaId, linkId, {
            yasaklilik_durumu: "Temiz",
            yasaklilik_belgesi: "attachments/ekap-clean.pdf",
        });
        expect(setRes.success).toBe(true);
        if (setRes.success) {
            expect(setRes.data.yasaklilik_durumu).toBe("Temiz");
            expect(setRes.data.yasaklilik_belgesi).toBe("attachments/ekap-clean.pdf");
        }

        const clearRes = await service.updateDossierFirm(dynamicDosyaId, linkId, {
            yasaklilik_belgesi: null,
        });
        expect(clearRes.success).toBe(true);
        if (clearRes.success) {
            expect(clearRes.data.yasaklilik_belgesi).toBeNull();
        }
    });

    it("returns NotFoundError when updating or removing a firm missing from dossier", async () => {
        const repo = new InMemoryDossierFirmRepo();
        const service = new DossierFirmService(repo);

        const upd = await service.updateDossierFirm(704, 8888, { yasaklilik_durumu: "Temiz" });
        expect(upd.success).toBe(false);

        const rem = await service.removeDossierFirm(704, 8888);
        expect(rem.success).toBe(false);
    });

    it("removes firm from dossier, reports deleted offers & winner cleanup, preserves pool record", async () => {
        const repo = new InMemoryDossierFirmRepo();
        const service = new DossierFirmService(repo);
        const dynamicDosyaId = 705;

        const firmA = await service.createAndInviteFirm(dynamicDosyaId, { unvan: "Firma A" });
        const firmB = await service.createAndInviteFirm(dynamicDosyaId, { unvan: "Firma B" });
        if (!firmA.success || !firmB.success || !firmA.data.dossierFirm || !firmB.data.dossierFirm) {
            throw new Error("Setup failed");
        }

        repo.offers.set(firmA.data.dossierFirm.temin_firma_id, 3);
        repo.offers.set(firmB.data.dossierFirm.temin_firma_id, 2);
        repo.winnerByDosya.set(dynamicDosyaId, firmA.data.poolFirm.id);

        const removed = await service.removeDossierFirm(
            dynamicDosyaId,
            firmA.data.dossierFirm.temin_firma_id,
        );
        expect(removed.success).toBe(true);
        if (!removed.success) return;

        expect(removed.data.deletedOfferCount).toBe(3);
        expect(removed.data.winnerCleared).toBe(true);
        expect(removed.data.firms).toHaveLength(1);
        expect(removed.data.firms[0].unvan).toBe("Firma B");
        // Other firm's offers and pool firm remain intact
        expect(repo.offers.get(firmB.data.dossierFirm.temin_firma_id)).toBe(2);
        expect(await repo.findPoolFirmById(firmA.data.poolFirm.id)).not.toBeNull();
    });

    it("falls back to pool firma_id when caller passes TANIM_Firma.id instead of DATA_TeminFirma.id", async () => {
        const repo = new InMemoryDossierFirmRepo();
        const service = new DossierFirmService(repo);
        const dynamicDosyaId = 706;

        const created = await service.createAndInviteFirm(dynamicDosyaId, { unvan: "Havuz ID Firma" });
        if (!created.success || !created.data.dossierFirm) {
            throw new Error("Setup failed");
        }

        // Simulate caller passing TANIM_Firma.id (poolFirm.id = 1) while DATA_TeminFirma.id is 100
        const poolId = created.data.poolFirm.id;
        expect(poolId).not.toBe(created.data.dossierFirm.temin_firma_id);

        const removed = await service.removeDossierFirm(dynamicDosyaId, poolId);
        expect(removed.success).toBe(true);
        if (!removed.success) return;

        expect(removed.data.removedTeminFirmaId).toBe(created.data.dossierFirm.temin_firma_id);
        expect(removed.data.removedFirmaId).toBe(poolId);
        expect(removed.data.firms).toHaveLength(0);
    });
});
