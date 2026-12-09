import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import { pdfTokenImageSource, printable } from "./pdfUtils";
import styles from "./MonsterSheetDocument.styles";

const ABILITIES = [
  ["Strength", "strength"],
  ["Dexterity", "dexterity"],
  ["Constitution", "constitution"],
  ["Intelligence", "intelligence"],
  ["Wisdom", "wisdom"],
  ["Charisma", "charisma"],
];

function formatSpeed(speed) {
  if (!speed || typeof speed !== "object") return printable(speed);
  const unit = speed.unit || "feet";
  return ["walk", "burrow", "climb", "fly", "swim"]
    .filter((movement) => Number(speed[movement]) > 0)
    .map((movement) => `${movement === "walk" ? "" : `${movement} `}${speed[movement]} ${unit}`)
    .join(", ") || "—";
}

function MonsterSection({ title, children }) {
  if (!children) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.sectionHeader}>{title}</Text>
      <Text style={styles.bodyText}>{children}</Text>
    </View>
  );
}

export function MonsterSheetDocument({ monster }) {
  const statblock = monster.statblock || {};
  const tokenUrl = pdfTokenImageSource(monster.tokenUrl);

  return (
    <Document title={monster.name || "Monster Statblock"} author="TTRP">
      <Page size="A4" style={styles.page} wrap>
        <View style={styles.header}>
          <Image src={tokenUrl} style={styles.tokenImage} />
          <View style={styles.titleBlock}>
            <Text style={styles.eyebrow}>TTRP · Monster Record · {printable(monster.version)}</Text>
            <Text style={styles.title}>{monster.name || "Unnamed Monster"}</Text>
            <Text style={styles.subtitle}>
              {[monster.size, monster.monsterType, monster.alignment].filter(Boolean).join(" · ")
                || printable(monster.source)}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Vital Statistics</Text>
          <View style={styles.statRow}>
            <View style={styles.statBox}>
              <Text style={styles.label}>Hit points</Text>
              <Text style={styles.statValue}>{printable(monster.currentHp)} / {printable(monster.maxHp)}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.label}>Armor class</Text>
              <Text style={styles.statValue}>{printable(statblock.armorClass)}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.label}>Challenge rating</Text>
              <Text style={styles.statValue}>{printable(monster.challengeRating)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Speed</Text>
          <Text style={styles.bodyText}>{formatSpeed(statblock.speed)}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeader}>Ability Scores</Text>
          <View style={styles.grid}>
            {ABILITIES.map(([label, key]) => (
              <View style={styles.ability} key={key}>
                <View style={styles.abilityCard}>
                  <Text style={styles.label}>{label}</Text>
                  <Text style={styles.abilityValue}>{printable(statblock.abilityScores?.[key])}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <MonsterSection title="Traits">{statblock.traits}</MonsterSection>
        <MonsterSection title="Actions">{statblock.actions}</MonsterSection>
        <MonsterSection title="Notes">{statblock.notes}</MonsterSection>
        <MonsterSection title="Source">{monster.source}</MonsterSection>
      </Page>
    </Document>
  );
}
