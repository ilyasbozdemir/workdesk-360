/**
 * @deprecated Doğrudan temin aşama ve şablon filtreleme tanımları tekil otorite olan
 * `@temin360/direct-procurement-core` paketine taşınmıştır.
 * Bu dosya geriye dönük uyumluluk (backward compatibility) köprüsü olarak korunmaktadır.
 */
export {
  type StageDocumentItem,
  type DocumentStageInfo,
  type StageTemplateItem,
  STAGE_DOCUMENT_ITEMS,
  REQUIREMENTS_REPORT_STAGE,
  DOCUMENT_STAGES,
  getStageDocumentItems,
  getStageToolbarItems,
  getStageById,
  getStageForTemplate,
  filterTemplatesByStage,
  getAdjacentStageTemplate
} from '@temin360/direct-procurement-core'
