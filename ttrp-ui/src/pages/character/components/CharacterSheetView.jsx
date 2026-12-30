import { evaluateDerivedStats, evaluateFormula } from "../rulesets/formulaEngine";
import { TokenAvatar } from "./TokenImage";
import "./CharacterSheetView.css";

function displayValue(value) {
  return value === null || value === undefined || value === "" ? "—" : String(value);
}

function SheetSection({ title, children }) {
  return (
    <section className="character-sheet-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function SheetValue({ label, value, description, meta }) {
  return (
    <div className="character-sheet-value">
      <strong>{label}</strong>
      <span>{displayValue(value)}</span>
      {meta && <small>{meta}</small>}
      {description && <small>{description}</small>}
    </div>
  );
}

export default function CharacterSheetView({
  character,
  rulesets,
  loading,
  error,
  onRetry,
  onBack,
}) {
  if (loading) {
    return <div className="text-center py-4" role="status">Loading character sheet...</div>;
  }

  if (error) {
    return (
      <section className="character-sheet-view">
        <button className="btn btn-outline-light mb-3" type="button" onClick={onBack}>Back to characters</button>
        <div className="alert alert-danger" role="alert">
          {error}
          <button className="btn btn-sm btn-outline-danger ms-3" type="button" onClick={onRetry}>Retry</button>
        </div>
      </section>
    );
  }

  const attributes = character.attributes || {};
  const isCustomRuleset = attributes.rulesetKey === "CUSTOM";
  const ruleset = isCustomRuleset
    ? attributes.rulesetSchema
    : Object.values(rulesets || {}).find((definition) => definition.name === character.ruleset);

  if (!ruleset) {
    return (
      <section className="character-sheet-view">
        <button className="btn btn-outline-light mb-3" type="button" onClick={onBack}>Back to characters</button>
        <div className="alert alert-danger" role="alert">
          The ruleset definition for this character is unavailable.
          <button className="btn btn-sm btn-outline-danger ms-3" type="button" onClick={onRetry}>Retry</button>
        </div>
      </section>
    );
  }

  const isDndRuleset = attributes.rulesetKey?.startsWith("DND_5E");
  const sections = ruleset.sections || [];
  const derivedStats = {
    ...evaluateDerivedStats(ruleset, attributes.values || {}, character.level, attributes.hitDie),
    ...(attributes.derivedStats || {}),
  };
  const maximumHp = character.maxHp ?? derivedStats.hitPoints;
  const currentHp = character.currentHp ?? maximumHp;
  const terminology = ruleset.terminology || {};

  return (
    <main className="character-sheet-view">
      <div className="d-flex justify-content-between align-items-center gap-3 mb-3">
        <button className="btn btn-outline-light" type="button" onClick={onBack}>Back to characters</button>
        <span className="character-sheet-readonly">Read-only character sheet</span>
      </div>

      <article className="character-sheet-card">
        <header className="character-sheet-header">
          <TokenAvatar imageUrl={character.tokenUrl} name={character.name} className="character-sheet-token" />
          <div className="flex-grow-1">
            <p className="character-sheet-eyebrow">{ruleset.name || character.ruleset}</p>
            <h1>{character.name || "Unnamed Character"}</h1>
          </div>
          <div className="character-sheet-hp">
            <strong>{displayValue(currentHp)} / {displayValue(maximumHp)}</strong>
            <span>Current / Maximum HP</span>
          </div>
        </header>

        <SheetSection title="Identity">
          <div className="character-sheet-grid">
            <SheetValue label={terminology.archetype || "Archetype"} value={character.characterClass} />
            <SheetValue label={terminology.level || "Level"} value={character.level} />
            {isDndRuleset && (
              <>
                <SheetValue label="Species" value={character.species} />
                <SheetValue label="Alignment" value={character.alignment} />
                <SheetValue label="Background" value={character.background} />
              </>
            )}
            {(isDndRuleset || attributes.subclass) && (
              <SheetValue label="Subclass" value={attributes.subclass} />
            )}
            {isDndRuleset && attributes.hitDie && (
              <SheetValue label="Hit die" value={`d${attributes.hitDie}`} />
            )}
          </div>
        </SheetSection>

        {(ruleset.derivedStats || []).length > 0 && (
          <SheetSection title="Derived Statistics">
            <div className="character-sheet-grid">
              {ruleset.derivedStats.map((stat) => (
                <SheetValue
                  key={stat.id}
                  label={stat.label || stat.id}
                  value={derivedStats[stat.id]}
                  description={stat.formula}
                />
              ))}
            </div>
          </SheetSection>
        )}

        {(ruleset.resources || []).length > 0 && (
          <SheetSection title="Resources">
            <div className="character-sheet-grid">
              {ruleset.resources.map((resource) => (
                <SheetValue
                  key={resource.id}
                  label={resource.label || resource.id}
                  value={attributes.resources?.[resource.id] ?? resource.defaultValue}
                />
              ))}
            </div>
          </SheetSection>
        )}

        {sections.map((section) => (
          <SheetSection key={section.id} title={section.title || "Attributes"}>
            <div className="character-sheet-grid">
              {(section.fields || []).map((field) => {
                const value = attributes.values?.[field.id] ?? field.defaultValue;
                const percentile = field.model === "percentile" && value !== undefined && value !== null && value !== ""
                  ? `Half ${Math.floor(Number(value) / 2)} · Fifth ${Math.floor(Number(value) / 5)}`
                  : null;
                const modifier = field.modifier
                  ? evaluateFormula(field.modifier, attributes.values || {})
                  : null;
                return (
                  <SheetValue
                    key={field.id}
                    label={field.label || field.id}
                    value={value}
                    description={field.description}
                    meta={[
                      percentile,
                      modifier !== null ? `Modifier ${modifier >= 0 ? "+" : ""}${modifier}` : null,
                    ].filter(Boolean).join(" · ")}
                  />
                );
              })}
            </div>
          </SheetSection>
        ))}

        <SheetSection title="Notes">
          <p className="character-sheet-notes">{displayValue(character.notes)}</p>
        </SheetSection>
      </article>
    </main>
  );
}
