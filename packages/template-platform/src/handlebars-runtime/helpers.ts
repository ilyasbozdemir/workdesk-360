import Handlebars from "handlebars";
import { registerAllHelpers } from "../helpers/index.js";

export function registerHelpers(hbs: typeof Handlebars = Handlebars) {
  registerAllHelpers(hbs);

  hbs.registerHelper("currencyTRY", (value: number) =>
    new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(
      Number(value) || 0,
    ),
  );

  hbs.registerHelper("defaultVal", (value: unknown, fallback: unknown) => {
    if (value === undefined || value === null || String(value).trim() === "") {
      return fallback ?? "";
    }
    return value;
  });

  hbs.registerHelper("inc", (value: unknown) => {
    const num = Number(value);
    return Number.isNaN(num) ? 1 : num + 1;
  });

  hbs.registerHelper("hasValue", (value: unknown) => {
    if (Array.isArray(value)) return value.length > 0;
    if (value === undefined || value === null) return false;
    return String(value).trim().length > 0;
  });

  hbs.registerHelper(
    "layout",
    function (
      this: Record<string, unknown>,
      layoutName: string,
      options: Handlebars.HelperOptions,
    ) {
      const key = layoutName.startsWith("layouts/") ? layoutName : `layouts/${layoutName}`;
      const partial = hbs.partials[key] ?? hbs.partials[layoutName];
      if (!partial) {
        throw new Error(`Layout partial not found: ${key}`);
      }

      const body = options.fn(this);
      const layoutContext = {
        ...(this && typeof this === "object" ? this : {}),
        ...(options.hash ?? {}),
        body,
      };

      const templateFn =
        typeof partial === "function" ? partial : hbs.compile(String(partial));
      return new hbs.SafeString(templateFn(layoutContext));
    },
  );
}
