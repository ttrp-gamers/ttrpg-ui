import { evaluateDerivedStats } from "./rulesets/formulaEngine";

export function namedFields(ruleset) {
  const seenNames = new Map();
  return new Map(
    (ruleset.sections || []).flatMap((section) => section.fields || []).map((field) => {
      const baseName = String(field.label || field.id || "Attribute").trim() || "Attribute";
      const occurrence = (seenNames.get(baseName) || 0) + 1;
      seenNames.set(baseName, occurrence);
      return [field.id, occurrence === 1 ? baseName : `${baseName} (${occurrence})`];
    }),
  );
}

export function rulesetForCharacter(character, rulesets) {
  if (character.attributes?.rulesetKey === "CUSTOM" && character.attributes?.rulesetSchema) {
    return character.attributes.rulesetSchema;
  }
  return Object.values(rulesets).find((ruleset) => ruleset.name === character.ruleset)
    || rulesets.CUSTOM
    || { sections: [], derivedStats: [] };
}

export function hpForCharacter(character, rulesets) {
  const ruleset = rulesetForCharacter(character, rulesets);
  const attributes = character.attributes || {};
  const calculatedHp = attributes.derivedStats?.hitPoints ?? evaluateDerivedStats(
    ruleset,
    attributes.values || {},
    character.level,
    attributes.hitDie,
  ).hitPoints;
  const maxHp = character.maxHp ?? calculatedHp;

  return {
    currentHp: character.currentHp ?? maxHp,
    maxHp,
  };
}
