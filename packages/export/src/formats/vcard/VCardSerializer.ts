import {
  CRLF,
  escapeRfcText,
  foldRfcLine,
} from "../../shared/rfcTextUtils";
import type {
  VCardAddress,
  VCardContact,
  VCardEmail,
  VCardPhone,
  VCardVersion,
} from "./types";

function formatRevUtc(input?: Date | string): string {
  const dt = input ? (input instanceof Date ? input : new Date(input)) : new Date();
  const safe = Number.isNaN(dt.getTime()) ? new Date() : dt;
  const y = safe.getUTCFullYear();
  const m = String(safe.getUTCMonth() + 1).padStart(2, "0");
  const d = String(safe.getUTCDate()).padStart(2, "0");
  const hh = String(safe.getUTCHours()).padStart(2, "0");
  const mm = String(safe.getUTCMinutes()).padStart(2, "0");
  const ss = String(safe.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

function buildPhoneLine(phone: VCardPhone, version: VCardVersion): string | null {
  const num = String(phone.number ?? "").trim();
  if (!num) return null;

  const types = (phone.types ?? ["WORK"]).map((t) => t.toLowerCase());
  if (version === "4.0") {
    const params: string[] = [`TYPE=${types.join(",")}`, "VALUE=uri"];
    if (phone.preferred) params.push("PREF=1");
    const cleanTel = num.replace(/\s+/g, "");
    return `TEL;${params.join(";")}:tel:${cleanTel}`;
  }

  const upperTypes = types.map((t) => t.toUpperCase());
  if (phone.preferred) upperTypes.push("PREF");
  return `TEL;TYPE=${upperTypes.join(",")}:${num}`;
}

function buildEmailLine(email: VCardEmail, version: VCardVersion): string | null {
  const addr = String(email.address ?? "").trim();
  if (!addr) return null;

  const types = (email.types ?? ["WORK"]).map((t) =>
    version === "4.0" ? t.toLowerCase() : t.toUpperCase(),
  );
  if (version === "4.0") {
    const params = [`TYPE=${types.join(",")}`];
    if (email.preferred) params.push("PREF=1");
    return `EMAIL;${params.join(";")}:${addr}`;
  }

  const params = [`TYPE=INTERNET,${types.join(",")}`];
  if (email.preferred) params.push("TYPE=PREF");
  return `EMAIL;${params.join(";")}:${addr}`;
}

function buildAddressLine(addr: VCardAddress, version: VCardVersion): string | null {
  const parts = [
    "",
    "",
    escapeRfcText(addr.street ?? ""),
    escapeRfcText(addr.city ?? ""),
    escapeRfcText(addr.region ?? ""),
    escapeRfcText(addr.postalCode ?? ""),
    escapeRfcText(addr.country ?? ""),
  ];
  if (parts.every((p) => p === "")) return null;

  const types = (addr.types ?? ["WORK"]).map((t) =>
    version === "4.0" ? t.toLowerCase() : t.toUpperCase(),
  );
  const params = [`TYPE=${types.join(",")}`];
  if (addr.preferred) {
    params.push(version === "4.0" ? "PREF=1" : "TYPE=PREF");
  }
  return `ADR;${params.join(";")}:${parts.join(";")}`;
}

export class VCardSerializer {
  public serializeCard(
    contact: VCardContact,
    version: VCardVersion = "4.0",
  ): string {
    const lines: string[] = ["BEGIN:VCARD", `VERSION:${version}`];

    if (version === "4.0") {
      const kindValue =
        contact.kind === "company" || contact.kind === "institution"
          ? "org"
          : "individual";
      lines.push(`KIND:${kindValue}`);
    }

    if (contact.uid?.trim()) {
      lines.push(`UID:${escapeRfcText(contact.uid.trim())}`);
    }

    lines.push(`FN:${escapeRfcText(contact.formattedName.trim())}`);

    if (contact.nameParts) {
      const n = contact.nameParts;
      lines.push(
        `N:${escapeRfcText(n.familyName ?? "")};${escapeRfcText(n.givenName ?? "")};${escapeRfcText(n.additionalNames ?? "")};${escapeRfcText(n.honorificPrefixes ?? "")};${escapeRfcText(n.honorificSuffixes ?? "")}`,
      );
    } else if (contact.kind === "company" || contact.kind === "institution") {
      lines.push("N:;;;;");
    } else {
      const tokens = contact.formattedName.trim().split(/\s+/);
      const family = tokens.length > 1 ? tokens[tokens.length - 1] : "";
      const given =
        tokens.length > 1 ? tokens.slice(0, -1).join(" ") : tokens[0] ?? "";
      lines.push(`N:${escapeRfcText(family)};${escapeRfcText(given)};;;`);
    }

    if (contact.organization?.trim()) {
      const orgParts = [escapeRfcText(contact.organization.trim())];
      if (contact.department?.trim()) {
        orgParts.push(escapeRfcText(contact.department.trim()));
      }
      lines.push(`ORG:${orgParts.join(";")}`);
    }

    if (contact.title?.trim()) {
      lines.push(`TITLE:${escapeRfcText(contact.title.trim())}`);
    }

    if (contact.role?.trim()) {
      lines.push(`ROLE:${escapeRfcText(contact.role.trim())}`);
    }

    for (const phone of contact.phones ?? []) {
      const line = buildPhoneLine(phone, version);
      if (line) lines.push(line);
    }

    for (const email of contact.emails ?? []) {
      const line = buildEmailLine(email, version);
      if (line) lines.push(line);
    }

    for (const addr of contact.addresses ?? []) {
      const line = buildAddressLine(addr, version);
      if (line) lines.push(line);
    }

    for (const url of contact.urls ?? []) {
      const trimmed = String(url ?? "").trim();
      if (trimmed) lines.push(`URL:${trimmed}`);
    }

    if (contact.categories && contact.categories.length > 0) {
      const cats = contact.categories
        .map((c) => escapeRfcText(c.trim()))
        .filter(Boolean);
      if (cats.length > 0) {
        lines.push(`CATEGORIES:${cats.join(",")}`);
      }
    }

    if (contact.note?.trim()) {
      lines.push(`NOTE:${escapeRfcText(contact.note.trim())}`);
    }

    lines.push(`REV:${formatRevUtc(contact.rev)}`);
    lines.push("END:VCARD");

    return lines.map((line) => foldRfcLine(line)).join(CRLF);
  }

  public serialize(
    input: VCardContact | VCardContact[],
    version: VCardVersion = "4.0",
  ): string {
    const contacts = Array.isArray(input) ? input : [input];
    return `${contacts.map((c) => this.serializeCard(c, version)).join(CRLF)}${CRLF}`;
  }
}
