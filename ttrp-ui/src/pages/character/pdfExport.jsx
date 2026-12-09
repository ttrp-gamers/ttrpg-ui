import { pdf } from "@react-pdf/renderer";
import { CharacterSheetDocument } from "./CharacterSheetDocument";

function safeFileName(value, fallback) {
  const name = String(value || fallback)
    .trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return `${name || fallback}.pdf`;
}

export async function downloadPdf(pdfDocument, name, fallbackName) {
  const blob = await pdf(pdfDocument).toBlob();
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = safeFileName(name, fallbackName);
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export async function exportCharacterPdf(character, ruleset, derivedStats = {}) {
  return downloadPdf(
    <CharacterSheetDocument character={character} ruleset={ruleset} derivedStats={derivedStats} />,
    character.name,
    "character-sheet",
  );
}
