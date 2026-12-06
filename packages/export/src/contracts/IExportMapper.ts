export interface IExportMapper<TSource, TTarget> {
  map(source: TSource): TTarget;
}
