import { downloadPdf } from "./pdfExport";
import { MonsterSheetDocument } from "./MonsterSheetDocument";

export async function exportMonsterPdf(monster) {
  return downloadPdf(
    <MonsterSheetDocument monster={monster} />,
    monster.name,
    "monster-statblock",
  );
}
