import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Database,
  Edit2,
  FileText,
  FolderOpen,
  GripVertical,
  Package,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "../../../../../../../utils/cn";
import { useWorkspaceStore } from "../../../../../../../store/workspaceStore";
import { MalzemeDosyalariPopover } from "../../../../../../malzemeler/components/MalzemeDosyalariPopover";

interface MalzemeTablosuBodyProps {
  loading: boolean;
  items: any[];
  isYapim: boolean;
  isHizmet: boolean;
  selectedIds: Set<number>;
  handleToggleSelectAll: () => void;
  handleToggleSelectRow: (id: number) => void;
  editingId: number | null;
  setEditingId: (id: number | null) => void;
  editKalemAdi: string;
  setEditKalemAdi: (val: string) => void;
  editAciklama: string;
  setEditAciklama: (val: string) => void;
  editMiktar: number;
  setEditMiktar: (val: number) => void;
  editBirim: string;
  setEditBirim: (val: string) => void;
  editKdv: number;
  setEditKdv: (val: number) => void;
  units: any[];
  handleSaveEdit: (id: number) => void;
  handleStartEdit: (item: any) => void;
  handleDeleteItem: (id: number) => void;
  handleTriggerKatalogSync: (item?: any) => void;
  isExcelMode?: boolean;
  setIsExcelMode?: (val: boolean) => void;
  hasSnapshots?: boolean;
  handleMoveItem?: (fromIndex: number, toIndex: number) => Promise<void>;
  handleReorderItems?: (newItems: any[]) => Promise<void>;
  handleSyncItemFromLibrary?: (item: any) => Promise<boolean>;
  handleSaveAllExcelRows?: (updatedRows: any[]) => Promise<boolean>;
}

export function MalzemeTablosuBody({
  loading,
  items,
  isYapim,
  isHizmet,
  selectedIds,
  handleToggleSelectAll,
  handleToggleSelectRow,
  editingId,
  setEditingId,
  editKalemAdi,
  setEditKalemAdi,
  editAciklama,
  setEditAciklama,
  editMiktar,
  setEditMiktar,
  editBirim,
  setEditBirim,
  editKdv,
  setEditKdv,
  units,
  handleSaveEdit,
  handleStartEdit,
  handleDeleteItem,
  handleTriggerKatalogSync,
  isExcelMode = false,
  setIsExcelMode,
  hasSnapshots = false,
  handleMoveItem,
  handleSyncItemFromLibrary,
  handleSaveAllExcelRows,
}: MalzemeTablosuBodyProps): React.JSX.Element {
  // Aktif dosya ID (Dosya geçmişi & birlikte alınan kalemler popover'ında aktif dosyayı işaretlemek için)
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId);

  // Sürükle - Bırak (Drag and Drop) Durumu
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Excel Modu Satırları (items/isExcelMode ile senkronize taslak state)
  const [excelDraft, setExcelDraft] = useState<{
    items: MalzemeTablosuBodyProps["items"];
    isExcelMode: boolean;
    rows: MalzemeTablosuBodyProps["items"];
  } | null>(null);
  const [isExcelSaving, setIsExcelSaving] = useState(false);

  const excelRows = useMemo((): MalzemeTablosuBodyProps["items"] => {
    if (
      excelDraft &&
      excelDraft.items === items &&
      excelDraft.isExcelMode === isExcelMode
    ) {
      return excelDraft.rows;
    }
    return items.map((it) => ({ ...it }));
  }, [excelDraft, items, isExcelMode]);

  const handleUpdateExcelCell = (
    idx: number,
    field: string,
    val: string | number,
  ): void => {
    setExcelDraft((prev) => {
      const baseRows =
        prev && prev.items === items && prev.isExcelMode === isExcelMode
          ? prev.rows
          : items.map((it) => ({ ...it }));
      const clone = [...baseRows];
      clone[idx] = { ...clone[idx], [field]: val };
      return { items, isExcelMode, rows: clone };
    });
  };

  const handleSaveExcel = async (): Promise<void> => {
    if (!handleSaveAllExcelRows) return;
    setIsExcelSaving(true);
    const success = await handleSaveAllExcelRows(excelRows);
    setIsExcelSaving(false);
    if (success) {
      setExcelDraft(null);
      setIsExcelMode?.(false);
    }
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (
      draggedIndex !== null && draggedIndex !== targetIndex && handleMoveItem
    ) {
      await handleMoveItem(draggedIndex, targetIndex);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs text-slate-400 italic py-16">
        Kalemler yükleniyor...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-400 py-16">
        <Package className="w-12 h-12 text-slate-300 dark:text-slate-700 mb-2.5 stroke-[1.5]" />
        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
          {isYapim
            ? "Bu dosyada henüz herhangi bir imalat veya poz kalemi eklenmemiş."
            : isHizmet
            ? "Bu dosyada henüz herhangi bir hizmet kalemi eklenmemiş."
            : "Bu dosyada henüz herhangi bir ihtiyaç kalemi eklenmemiş."}
        </p>
        <p className="text-[11px] text-slate-400 mt-1">
          Yukarıdaki butonu kullanarak tekil veya hızlı toplu kalem
          ekleyebilirsiniz.
        </p>
      </div>
    );
  }

  // EXCEL DÜZENLEME MODU GÖRÜNÜMÜ
  if (isExcelMode) {
    return (
      <div className="flex flex-col flex-1 gap-2.5">
        {/* Tablo Düzenleme Bildirim ve Kaydetme Çubuğu */}
        <div className="flex items-center justify-between px-3.5 py-2 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              Tablo Düzenleme Modu Aktif
            </span>
            <span className="text-slate-500 text-[11px] hidden sm:inline">
              Tüm hücreleri doğrudan düzenleyebilir ve tek tıkla
              kaydedebilirsiniz.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveExcel}
              disabled={isExcelSaving}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs transition-all shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {isExcelSaving ? "Kaydediliyor..." : "Değişiklikleri Kaydet"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setExcelDraft(null);
                setIsExcelMode?.(false);
              }}
              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Vazgeç
            </button>
          </div>
        </div>

        {/* Excel Tablosu */}
        <div className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-320px)] min-h-[300px] custom-scrollbar rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-900 font-bold border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <th className="p-2.5 w-12 text-center"># Sıra</th>
                <th className="p-2.5 w-32">Taşınır / Poz No</th>
                <th className="p-2.5 min-w-[220px]">
                  Kalem / Malzeme Adı <span className="text-red-500">*</span>
                </th>
                <th className="p-2.5 min-w-[240px]">
                  Özellik / Teknik Şartname
                </th>
                <th className="p-2.5 w-24">Tür</th>
                <th className="p-2.5 w-20 text-center">Miktar</th>
                <th className="p-2.5 w-24">Birim</th>
                <th className="p-2.5 w-20 text-center">KDV (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              {excelRows.map((row, idx) => (
                <tr
                  key={row.id || idx}
                  className="hover:bg-blue-50/20 dark:hover:bg-slate-800/20"
                >
                  <td className="p-2 text-center font-mono text-[11px] text-slate-400 font-bold">
                    {idx + 1}
                  </td>
                  <td className="p-1.5">
                    <input
                      type="text"
                      value={row.tasinir_kodu || ""}
                      onChange={(e) =>
                        handleUpdateExcelCell(
                          idx,
                          "tasinir_kodu",
                          e.target.value,
                        )}
                      placeholder="Kod"
                      className="w-full px-2 py-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded font-mono text-[11px]"
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="text"
                      value={row.kalem_adi || ""}
                      onChange={(e) =>
                        handleUpdateExcelCell(idx, "kalem_adi", e.target.value)}
                      placeholder="Malzeme Adı"
                      className="w-full px-2.5 py-1 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded font-bold text-xs focus:ring-1 focus:ring-blue-500"
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="text"
                      value={row.aciklama || ""}
                      onChange={(e) =>
                        handleUpdateExcelCell(idx, "aciklama", e.target.value)}
                      placeholder="Özellik / Açıklama / Şartname"
                      className="w-full px-2.5 py-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-600 dark:text-slate-300"
                    />
                  </td>
                  <td className="p-1.5">
                    <select
                      value={row.tipi || "Mal"}
                      onChange={(e) =>
                        handleUpdateExcelCell(idx, "tipi", e.target.value)}
                      className="w-full p-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-xs"
                    >
                      <option value="Mal">Mal</option>
                      <option value="Hizmet">Hizmet</option>
                      <option value="Yapım">Yapım</option>
                      <option value="Danışmanlık">Danışmanlık</option>
                    </select>
                  </td>
                  <td className="p-1.5 text-center">
                    <input
                      type="number"
                      step="any"
                      value={row.miktar || 1}
                      onChange={(e) =>
                        handleUpdateExcelCell(
                          idx,
                          "miktar",
                          parseFloat(e.target.value) || 1,
                        )}
                      className="w-16 px-1.5 py-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-center font-bold text-xs"
                    />
                  </td>
                  <td className="p-1.5">
                    <select
                      value={row.birim || "Adet"}
                      onChange={(e) =>
                        handleUpdateExcelCell(idx, "birim", e.target.value)}
                      className="w-full p-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-xs"
                    >
                      {units.map((u: any, uIdx: number) => (
                        <option key={uIdx} value={u.ad}>
                          {u.ad}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-1.5 text-center">
                    <select
                      value={row.kdv_orani !== undefined ? row.kdv_orani : 20}
                      onChange={(e) =>
                        handleUpdateExcelCell(
                          idx,
                          "kdv_orani",
                          parseInt(e.target.value, 10),
                        )}
                      className="w-16 p-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-center text-xs"
                    >
                      <option value="0">%0</option>
                      <option value="1">%1</option>
                      <option value="10">%10</option>
                      <option value="20">%20</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // STANDART LİSTE GÖRÜNÜMÜ
  return (
    <div className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-320px)] min-h-[280px] custom-scrollbar flex-1 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="sticky top-0 z-10 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-xs text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800 shadow-2xs">
          <tr>
            <th className="p-3 pl-4 w-10">
              <input
                type="checkbox"
                checked={items.length > 0 && selectedIds.size === items.length}
                onChange={handleToggleSelectAll}
                className="rounded border-slate-350 text-blue-600 focus:ring-blue-500/20 cursor-pointer"
                title="Tümünü Seç"
              />
            </th>
            <th className="p-3 pl-2 w-16 text-center">Sıra</th>
            <th className="p-3 pl-4 w-32">
              {isYapim ? "Poz No" : isHizmet ? "Hizmet Kodu" : "Taşınır Kodu"}
            </th>
            <th className="p-3 pl-4 min-w-[280px]">
              {isYapim
                ? "İmalat / Poz Adı & Şartname"
                : isHizmet
                ? "Hizmet Kalemi Adı & Kapsamı"
                : "İhtiyaç Kalemi / Malzeme Adı & Teknik Özellik"}
            </th>
            <th className="p-3 w-20">Tür</th>
            <th className="p-3 text-center w-24">Miktar</th>
            <th className="p-3 w-24">Birim</th>
            <th className="p-3 text-center w-20">KDV (%)</th>
            <th className="p-3 text-right pr-4 w-44">İşlemler</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
          {items.map((item: any, index: number) => {
            const isEditing = editingId === item.id;
            const isDragged = draggedIndex === index;
            const isDragOver = dragOverIndex === index;

            return (
              <tr
                key={`kalem_${item.id ?? index}_${index}`}
                draggable={!isEditing}
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={handleDragEnd}
                className={cn(
                  "transition-colors group",
                  isEditing
                    ? "bg-blue-50/40 dark:bg-blue-950/20"
                    : "hover:bg-slate-50/50 dark:hover:bg-slate-800/10",
                  selectedIds.has(item.id) &&
                    "bg-blue-50/30 dark:bg-blue-955/15",
                  isDragged &&
                    "opacity-30 border-dashed border-2 border-blue-400",
                  isDragOver &&
                    "border-t-2 border-blue-600 bg-blue-100/30 dark:bg-blue-900/20",
                )}
              >
                {/* Checkbox */}
                <td className="p-3 pl-4 w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(item.id)}
                    onChange={() => handleToggleSelectRow(item.id)}
                    className="rounded border-slate-350 text-blue-600 focus:ring-blue-500/20 cursor-pointer"
                  />
                </td>

                {/* Sıra No & Taşıma Kontrolleri */}
                <td className="p-3 pl-2 text-center">
                  <div className="flex items-center justify-center gap-1">
                    <span
                      title="Sırayı değiştirmek için sürükleyip bırakabilirsiniz"
                      className="cursor-grab active:cursor-grabbing text-slate-350 dark:text-slate-600 hover:text-blue-500 opacity-60 group-hover:opacity-100 transition-opacity"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>

                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 font-bold w-4">
                      {index + 1}
                    </span>

                    {handleMoveItem && (
                      <div className="flex flex-col -space-y-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => handleMoveItem(index, index - 1)}
                          disabled={index === 0}
                          title="Yukarı Taşı"
                          className="text-slate-400 hover:text-blue-600 disabled:opacity-20 cursor-pointer"
                        >
                          <ChevronUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveItem(index, index + 1)}
                          disabled={index === items.length - 1}
                          title="Aşağı Taşı"
                          className="text-slate-400 hover:text-blue-600 disabled:opacity-20 cursor-pointer"
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </td>

                {/* Taşınır Kodu / Poz */}
                <td className="p-3 pl-4 font-mono text-[10px] text-slate-500 dark:text-slate-400 font-bold">
                  {item.tasinir_kodu || item.okas_kodu || "-"}
                </td>

                {/* Kalem Adı & Özellik / Teknik Şartname (DÜZENLEME DESTEĞİ) */}
                <td className="p-3 pl-4">
                  {isEditing
                    ? (
                      <div className="space-y-2 py-1 max-w-xl">
                        <div>
                          <div className="flex items-center justify-between mb-0.5">
                            <label className="text-[10px] font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
                              Malzeme / Kalem Adı{" "}
                              <span className="text-red-500">*</span>
                            </label>
                            {handleSyncItemFromLibrary && (
                              <button
                                type="button"
                                onClick={() => handleSyncItemFromLibrary(item)}
                                className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                                title="Bu kalemi malzeme kütüphanesindeki kayıtla karşılaştır ve kütüphane bilgilerini çek"
                              >
                                <Database className="w-3 h-3" />
                                <span>Kütüphaneden Eşitle</span>
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            value={editKalemAdi}
                            onChange={(e) => setEditKalemAdi(e.target.value)}
                            placeholder="Malzeme / Hizmet / İş Kalemi Adı"
                            className="w-full px-2.5 py-1.5 border border-blue-400 bg-white dark:bg-slate-900 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            autoFocus
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-0.5">
                            Teknik Özellik / Şartname / Açıklama
                          </label>
                          <input
                            type="text"
                            value={editAciklama}
                            onChange={(e) => setEditAciklama(e.target.value)}
                            placeholder="Örn: 80 gr/m², A4, TSE belgeli, beyaz renk..."
                            className="w-full px-2.5 py-1 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                    )
                    : (
                      <div className="py-0.5">
                        <MalzemeDosyalariPopover
                          malzeme={item}
                          currentDosyaId={activeDosyaId}
                          align="start"
                          trigger={
                            <button
                              type="button"
                              className="font-bold text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 text-xs text-left cursor-pointer hover:underline decoration-blue-400/70 underline-offset-2 transition-colors"
                              title="Bu kalemin hangi dosyalarda ve hangi kalemlerle birlikte geçtiğini gör"
                            >
                              {item.kalem_adi}
                            </button>
                          }
                        />

                        {/* Özellik Kısmı */}
                        {item.aciklama
                          ? (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-start gap-1 line-clamp-2">
                              <FileText className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                              <span>
                                <strong className="text-slate-600 dark:text-slate-300 font-semibold">
                                  Özellik:
                                </strong>{" "}
                                {item.aciklama}
                              </span>
                            </div>
                          )
                          : (
                            <div className="text-[10px] text-slate-400/60 italic mt-0.5">
                              (Teknik özellik / açıklama girilmemiş)
                            </div>
                          )}

                        {item.okas_kodu && (
                          <div className="text-[9px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                            OKAS: {item.okas_kodu}
                          </div>
                        )}
                      </div>
                    )}
                </td>

                {/* Tür */}
                <td className="p-3">
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase",
                      item.tipi === "Mal" &&
                        "bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400",
                      item.tipi === "Hizmet" &&
                        "bg-violet-50 text-violet-600 dark:bg-violet-900/20 dark:text-violet-400",
                      item.tipi === "Yapım" &&
                        "bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400",
                      item.tipi === "Danışmanlık" &&
                        "bg-pink-50 text-pink-600 dark:bg-pink-900/20 dark:text-pink-400",
                    )}
                  >
                    {item.tipi || "Mal"}
                  </span>
                </td>

                {/* Miktar */}
                <td className="p-3 text-center">
                  {isEditing
                    ? (
                      <input
                        type="number"
                        step="any"
                        value={editMiktar}
                        onChange={(e) =>
                          setEditMiktar(parseFloat(e.target.value) || 1)}
                        className="w-16 p-1 border border-blue-400 dark:border-blue-700 bg-white dark:bg-slate-950 rounded text-center text-xs font-bold"
                      />
                    )
                    : (
                      <span className="font-black text-slate-750 dark:text-slate-300">
                        {item.miktar}
                      </span>
                    )}
                </td>

                {/* Birim */}
                <td className="p-3">
                  {isEditing
                    ? (
                      <select
                        value={editBirim}
                        onChange={(e) => setEditBirim(e.target.value)}
                        className="p-1 border border-blue-400 dark:border-blue-700 bg-white dark:bg-slate-950 rounded text-xs"
                      >
                        {units.map((u: any, idx: number) => (
                          <option key={idx} value={u.ad}>
                            {u.ad}
                          </option>
                        ))}
                      </select>
                    )
                    : <span>{item.birim}</span>}
                </td>

                {/* KDV */}
                <td className="p-3 text-center">
                  {isEditing
                    ? (
                      <select
                        value={editKdv}
                        onChange={(e) =>
                          setEditKdv(parseInt(e.target.value, 10))}
                        className="p-1 border border-blue-400 dark:border-blue-700 bg-white dark:bg-slate-950 rounded text-xs"
                      >
                        <option value="0">%0</option>
                        <option value="1">%1</option>
                        <option value="10">%10</option>
                        <option value="20">%20</option>
                      </select>
                    )
                    : <span>%{item.kdv_orani}</span>}
                </td>

                {/* İşlemler */}
                <td className="p-3 text-right pr-4">
                  <div className="flex justify-end gap-1.5 items-center">
                    {isEditing
                      ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(item.id)}
                            className="p-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:hover:bg-emerald-900/30 border border-emerald-250 dark:border-emerald-900/40 hover:border-emerald-300 dark:hover:border-emerald-800 text-emerald-600 dark:text-emerald-450 rounded-lg transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 flex items-center justify-center"
                            title="Değişiklikleri Kaydet"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1.5 bg-red-50 hover:bg-red-100 dark:bg-red-955/20 dark:hover:bg-red-950/30 border border-red-250 dark:border-red-900/40 hover:border-red-300 dark:hover:border-red-800 text-red-500 dark:text-red-400 rounded-lg transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 flex items-center justify-center"
                            title="İptal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )
                      : (
                        <>
                          <MalzemeDosyalariPopover
                            malzeme={item}
                            currentDosyaId={activeDosyaId}
                            align="end"
                            trigger={
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 rounded-lg text-[11px] font-bold transition-all cursor-pointer shadow-2xs hover:scale-[1.02] active:scale-95 whitespace-nowrap"
                                title="Dosya Geçmişi & Birlikte Alınan Kalemler"
                              >
                                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                                <span>Geçmiş</span>
                              </button>
                            }
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (handleTriggerKatalogSync) {
                                handleTriggerKatalogSync(item);
                              } else if (handleSyncItemFromLibrary) {
                                handleSyncItemFromLibrary(item);
                              }
                            }}
                            className="p-1.5 bg-slate-50 hover:bg-sky-50 dark:bg-slate-950 dark:hover:bg-sky-955/30 border border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-900/50 text-slate-500 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-400 rounded-lg transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 flex items-center justify-center"
                            title="Kütüphane / Katalog ile Eşitle"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(item)}
                            className="p-1.5 bg-slate-50 hover:bg-blue-50 dark:bg-slate-950 dark:hover:bg-blue-955/30 border border-slate-200 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-900/50 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 rounded-lg transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 flex items-center justify-center"
                            title="Kalem Adı, Özellik, Miktar Düzenle"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="p-1.5 bg-slate-50 hover:bg-red-50 dark:bg-slate-950 dark:hover:bg-red-955/20 border border-slate-200 dark:border-slate-800 hover:border-red-300 dark:hover:border-red-900/50 text-slate-500 hover:text-red-500 dark:text-slate-400 dark:hover:text-red-400 rounded-lg transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95 flex items-center justify-center"
                            title="İhtiyaç Kalemi Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
