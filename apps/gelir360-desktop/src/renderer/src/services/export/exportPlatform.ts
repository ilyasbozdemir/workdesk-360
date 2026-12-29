import {
  CsvExporter,
  ExportRegistry,
  ExportService,
  ICalendarExporter,
  JsonExporter,
  OdsExporter,
  OdtExporter,
  VCardExporter,
} from '@worksuite-360/export'
import { ElectronFileAdapter } from './ElectronFileAdapter'

/**
 * TEMİN 360 Renderer Composition Root (Export Platform).
 */
export const exportRegistry = new ExportRegistry()
  .register(new VCardExporter())
  .register(new ICalendarExporter())
  .register(new CsvExporter())
  .register(new JsonExporter())
  .register(new OdtExporter())
  .register(new OdsExporter())

export const electronFileAdapter = new ElectronFileAdapter()
export const exportService = new ExportService(exportRegistry, electronFileAdapter)
