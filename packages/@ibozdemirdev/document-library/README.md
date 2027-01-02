# @ibozdemirdev/document-library

Standalone canonical HTML template compiler, placeholder scope resolver (`belge > grup > genel`), safe condition evaluator (no `eval`), and pluggable document renderer.

## Exports
- `compileToMustache(html)`
- `evaluateSingleRule`, `evaluateCondition`, `evaluateAllConditions`
- `resolvePlaceholders`, `extractUsedPlaceholderKeys`, `extractUsedConditionFlags`
- `renderDocument(rawHtml, context, conditions, options)` (pass DOMPurify / Mustache via `options` if desired)
