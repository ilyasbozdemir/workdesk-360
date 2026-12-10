import type { ValidationIssue } from "@worksuite-360/core";
import type {
  ExportValidationResult,
  ExportWarning,
  IExportValidator,
} from "../../contracts";
import type { VCardContact } from "./types";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_DIGIT_REGEX = /[0-9]/;

export class VCardValidator
  implements IExportValidator<VCardContact | VCardContact[]>
{
  public validate(
    input: VCardContact | VCardContact[],
  ): ExportValidationResult {
    const contacts = Array.isArray(input) ? input : [input];
    const errors: ValidationIssue[] = [];
    const warnings: ExportWarning[] = [];

    if (contacts.length === 0) {
      errors.push({
        field: "contacts",
        code: "EMPTY_VCARD_LIST",
        message: "Dışa aktarılacak en az bir iletişim kartı bulunmalıdır.",
      });
      return { valid: false, errors, warnings };
    }

    contacts.forEach((contact, index) => {
      const prefix = `contacts[${index}]`;
      if (!contact || typeof contact !== "object") {
        errors.push({
          field: prefix,
          code: "INVALID_CONTACT",
          message: `${index + 1}. iletişim kartı geçersiz.`,
        });
        return;
      }

      if (!contact.formattedName || !contact.formattedName.trim()) {
        errors.push({
          field: `${prefix}.formattedName`,
          code: "MISSING_FN",
          message: `${index + 1}. kart için tam ad / unvan (FN) zorunludur.`,
        });
      }

      for (const email of contact.emails ?? []) {
        const addr = String(email.address ?? "").trim();
        if (!addr) {
          warnings.push({
            field: `${prefix}.emails`,
            code: "EMPTY_EMAIL",
            message: `${contact.formattedName || index + 1}: Boş e-posta adresi atlandı.`,
          });
        } else if (!EMAIL_REGEX.test(addr)) {
          errors.push({
            field: `${prefix}.emails`,
            code: "INVALID_EMAIL",
            message: `${contact.formattedName || index + 1}: Geçersiz e-posta adresi (${addr}).`,
          });
        }
      }

      for (const phone of contact.phones ?? []) {
        const num = String(phone.number ?? "").trim();
        if (!num) {
          warnings.push({
            field: `${prefix}.phones`,
            code: "EMPTY_PHONE",
            message: `${contact.formattedName || index + 1}: Boş telefon numarası atlandı.`,
          });
        } else if (!PHONE_DIGIT_REGEX.test(num)) {
          errors.push({
            field: `${prefix}.phones`,
            code: "INVALID_PHONE",
            message: `${contact.formattedName || index + 1}: Geçersiz telefon numarası (${num}).`,
          });
        }
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }
}
