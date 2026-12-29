import type { DocumentStorageAdapter } from "@worksuite-360/document-engine";

/**
 * Electron masaüstü ortamı için IPC tabanlı Belge Depolama Adaptörü.
 * DocumentEngine'e enjekte edilir (IoC).
 */
export function createElectronStorageAdapter(): DocumentStorageAdapter {
  return {
    async getDocument({ documentId, dosyaId, templateKey, scopeType, scopeId, scopeKey }) {
      if (
        typeof window === "undefined" || !(window as any).electron?.ipcRenderer
      ) {
        return { success: false, error: "Electron ortamı bulunamadı" };
      }
      const ipc = (window as any).electron.ipcRenderer;
      const res = await ipc.invoke("belge:get-document", {
        documentId,
        dosyaId,
        templateKey,
        scopeType,
        scopeId,
        scopeKey,
      });
      if (res?.success && res.exists && res.record) {
        return {
          success: true,
          exists: true,
          record: {
            id: res.record.id,
            documentId: res.record.documentId,
            scopeType: res.record.scopeType,
            scopeId: res.record.scopeId,
            scopeKey: res.record.scopeKey,
            title: res.record.title,
            version: res.record.version,
            isLocked: res.record.isLocked,
            data: res.record.data,
            sablonVersiyon: res.record.sablonVersiyon,
            createdAt: res.record.createdAt,
            updatedAt: res.record.updatedAt,
          },
        };
      }
      if (res?.success === false) {
        return { success: false, code: res.code, error: res.error || "Belge yüklenemedi" };
      }
      return { success: true, exists: false };
    },

    async saveDocument({
      documentId,
      dosyaId,
      templateKey,
      scopeType,
      scopeId,
      scopeKey,
      title,
      data,
      expectedVersion,
      sablonVersiyon,
      allowUnlock,
      lockAfterSave,
      revisionReason,
    }) {
      if (
        typeof window === "undefined" || !(window as any).electron?.ipcRenderer
      ) {
        return { success: false, error: "Electron ortamı bulunamadı" };
      }
      const ipc = (window as any).electron.ipcRenderer;
      return await ipc.invoke("belge:save-document", {
        documentId,
        dosyaId,
        templateKey,
        scopeType,
        scopeId,
        scopeKey,
        title,
        data,
        expectedVersion,
        sablonVersiyon,
        allowUnlock,
        lockAfterSave,
        revisionReason,
      });
    },

    async resetDocument({ documentId, dosyaId, templateKey, scopeType, scopeId, scopeKey }) {
      if (
        typeof window === "undefined" || !(window as any).electron?.ipcRenderer
      ) {
        return { success: false, error: "Electron ortamı bulunamadı" };
      }
      const ipc = (window as any).electron.ipcRenderer;
      return await ipc.invoke("belge:reset-document", {
        documentId,
        dosyaId,
        templateKey,
        scopeType,
        scopeId,
        scopeKey,
      });
    },

    async deleteDocument({ documentId, dosyaId, templateKey, scopeType, scopeId, scopeKey }) {
      if (
        typeof window === "undefined" || !(window as any).electron?.ipcRenderer
      ) {
        return { success: false, error: "Electron ortamı bulunamadı" };
      }
      const ipc = (window as any).electron.ipcRenderer;
      return await ipc.invoke("belge:delete-document", {
        documentId,
        dosyaId,
        templateKey,
        scopeType,
        scopeId,
        scopeKey,
      });
    },

    async executeQuery(sql, params = []) {
      if (
        typeof window === "undefined" || !(window as any).electron?.ipcRenderer
      ) {
        throw new Error(
          "[ElectronStorageAdapter] Electron ortamı (window.electron.ipcRenderer) bulunamadı. Veritabanı sorgusu yürütülemez.",
        );
      }
      const ipc = (window as any).electron.ipcRenderer;

      // settings veya TANIM_Ayar tablosuna yönelik sorguları sqlGuard kısıtlamasına takılmadan
      // yetkili ve güvenli `db:get-settings` IPC işleyicisi üzerinden çözümle
      if (/\bFROM\s+(?:settings|TANIM_Ayar)\b/i.test(sql)) {
        try {
          const settingsObj = await ipc.invoke("db:get-settings");
          if (settingsObj && typeof settingsObj === "object") {
            return Object.entries(settingsObj).map(([key, value]) => ({
              key,
              value: typeof value === "string" ? value : JSON.stringify(value),
            }));
          }
        } catch {
          return [];
        }
      }

      const res = await ipc.invoke("db:query", sql, params);
      if (res && res.success === false) {
        throw new Error(res.error || "Sorgu başarısız");
      }
      return res && res.data ? res.data : Array.isArray(res) ? res : [];
    },
  };
}
