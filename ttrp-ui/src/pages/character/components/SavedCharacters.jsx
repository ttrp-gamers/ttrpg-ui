import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CharacterService } from "../../../services/CharacterService";
import { useAuth } from "../../auth/AuthContext";
import { hpForCharacter, namedFields, rulesetForCharacter } from "../characterHelpers";
import { TokenAvatar } from "./TokenImage";

export default function SavedCharacters({
  characters: suppliedCharacters,
  loading: suppliedLoading,
  rulesets = {},
  onRefresh,
  onCharacterUpdated,
  onView,
  onEdit,
  onDelete,
  onExportPdf,
  draggable = false,
}) {
  const { user } = useAuth();
  const [loadedCharacters, setLoadedCharacters] = useState([]);
  const [characterOverrides, setCharacterOverrides] = useState({ source: undefined, characters: {} });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasSuppliedCharacters = suppliedCharacters !== undefined;
  const activeCharacterOverrides = characterOverrides.source === suppliedCharacters
    ? characterOverrides.characters
    : {};
  const characters = hasSuppliedCharacters
    ? suppliedCharacters.map((character) => activeCharacterOverrides[character.id] || character)
    : loadedCharacters;
  const loading = hasSuppliedCharacters ? suppliedLoading : isLoading;

  const fetchCharacters = useCallback(async () => {
    if (!user) {
      setLoadedCharacters([]);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      setLoadedCharacters(await CharacterService.getAll());
    } catch (fetchError) {
      console.error("Failed to load saved characters:", fetchError);
      setError("Failed to load character sheets.");
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (hasSuppliedCharacters || !user) return undefined;
    let active = true;
    CharacterService.getAll()
      .then((savedCharacters) => {
        if (active) setLoadedCharacters(savedCharacters);
      })
      .catch((fetchError) => {
        console.error("Failed to load saved characters:", fetchError);
        if (active) setError("Failed to load character sheets.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [hasSuppliedCharacters, user]);

  const saveCharacterHp = async (character, currentHp, maxHp) => {
    const updatedCharacter = await CharacterService.update(character.id, {
      name: character.name,
      characterClass: character.characterClass || "",
      species: character.species ?? "",
      background: character.background ?? "",
      alignment: character.alignment ?? "",
      notes: character.notes ?? "",
      level: Number(character.level) || 1,
      ruleset: character.ruleset || "",
      maxHp: Number(maxHp) || Number(character.maxHp) || 1,
      currentHp,
      attributes: character.attributes || {},
      tokenUrl: character.tokenUrl ?? null,
    });

    if (hasSuppliedCharacters) {
      if (onCharacterUpdated) {
        onCharacterUpdated(updatedCharacter);
      } else {
        setCharacterOverrides((previous) => {
          const previousCharacters = previous.source === suppliedCharacters
            ? previous.characters
            : {};
          return {
            source: suppliedCharacters,
            characters: {
              ...previousCharacters,
              [updatedCharacter.id]: updatedCharacter,
            },
          };
        });
        await onRefresh?.();
      }
    } else {
      setLoadedCharacters((previous) => previous.map((savedCharacter) =>
        savedCharacter.id === updatedCharacter.id ? updatedCharacter : savedCharacter,
      ));
    }

    return updatedCharacter;
  };

  return (
    <section className="card shadow-sm">
      <header className="card-header bg-dark text-white d-flex justify-content-between align-items-center">
        <h5 className="mb-0">Saved Characters</h5>
        <button
          className="btn btn-outline-light btn-sm"
          type="button"
          onClick={hasSuppliedCharacters ? onRefresh : fetchCharacters}
          disabled={loading || !user}
        >
          Refresh
        </button>
      </header>
      <div className="card-body">
        {!user ? (
          <div className="text-center py-4 text-muted">
            <p>Log in to view your saved character sheets.</p>
            <Link to="/" className="btn btn-outline-primary btn-sm">Go to Login</Link>
          </div>
        ) : error ? (
          <div className="alert alert-danger mb-0" role="alert">{error}</div>
        ) : loading ? (
          <div className="text-center py-4 text-muted">Loading characters...</div>
        ) : characters.length === 0 ? (
          <div className="text-center py-4 text-muted">
            <p className="mb-1">No characters saved yet.</p>
            <small>Create a character sheet to add one to your library.</small>
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {characters.map((character) => {
              const fieldNames = namedFields(rulesetForCharacter(character, rulesets));
              return (
                <SavedCharacterCard
                  key={character.id}
                  character={character}
                  fieldNames={fieldNames}
                  rulesets={rulesets}
                  draggable={draggable}
                  user={user}
                  onSaveHp={saveCharacterHp}
                  onView={onView}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onExportPdf={onExportPdf}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function SavedCharacterCard({
  character,
  fieldNames,
  rulesets,
  draggable,
  user,
  onSaveHp,
  onView,
  onEdit,
  onDelete,
  onExportPdf,
}) {
  const { currentHp, maxHp } = hpForCharacter(character, rulesets);
  const maximumHp = Number(maxHp) || Number(character.maxHp) || 1;
  const [isEditingHp, setIsEditingHp] = useState(false);
  const [hpDraft, setHpDraft] = useState(String(currentHp ?? 0));
  const [hpError, setHpError] = useState("");
  const [isSavingHp, setIsSavingHp] = useState(false);

  const beginHpEdit = () => {
    setHpDraft(String(currentHp ?? 0));
    setHpError("");
    setIsEditingHp(true);
  };

  const handleSaveHp = async (event) => {
    event.preventDefault();
    const nextCurrentHp = Number(hpDraft);
    if (!Number.isInteger(nextCurrentHp) || nextCurrentHp < 0 || nextCurrentHp > maximumHp) {
      setHpError(`Enter a whole number between 0 and ${maximumHp}.`);
      return;
    }

    setIsSavingHp(true);
    setHpError("");
    try {
      await onSaveHp(character, nextCurrentHp, maximumHp);
      setIsEditingHp(false);
    } catch (saveError) {
      console.error("Failed to update saved character HP:", saveError);
      setHpError(saveError.response?.data?.message || "Could not save HP. Please try again.");
    } finally {
      setIsSavingHp(false);
    }
  };

  return (
    <article
      className="card border"
      draggable={draggable && Boolean(character.tokenUrl) && !isEditingHp}
      onDragStart={(event) => {
        event.dataTransfer.setData("application/json", JSON.stringify({
          tokenType: "CHARACTER",
          tokenId: character.id,
          ownerUserId: character.userId ?? user?.id,
          tokenUrl: character.tokenUrl,
          name: character.name,
        }));
        event.dataTransfer.effectAllowed = "copy";
      }}
      title={draggable ? "Drag this character onto the map" : undefined}
    >
      <div className="card-body p-3">
        <div className="saved-character-summary mb-2">
          <div className="saved-character-identity">
            <TokenAvatar imageUrl={character.tokenUrl} name={character.name} />
            <div className="saved-character-identity-details">
              <h6 className="card-title mb-0 fw-bold">{character.name}</h6>
              <span className="badge bg-secondary me-1">
                {character.characterClass || "No Archetype"} Lvl {character.level || 1}
              </span>
              <span className="badge bg-info text-dark">{character.ruleset || "Unknown"}</span>
            </div>
          </div>
          <div className="saved-character-hp">
            {isEditingHp ? (
              <form className="saved-character-hp-editor" onSubmit={handleSaveHp}>
                <label htmlFor={`character-${character.id}-current-hp`}>Current HP</label>
                <input
                  id={`character-${character.id}-current-hp`}
                  className="saved-character-hp-input"
                  type="number"
                  min="0"
                  max={maximumHp}
                  step="1"
                  value={hpDraft}
                  onChange={(event) => setHpDraft(event.target.value)}
                  disabled={isSavingHp}
                  required
                />
                <span className="saved-character-hp-value">/ {maxHp ?? "—"}</span>
                <button className="saved-character-hp-button" type="submit" disabled={isSavingHp}>
                  {isSavingHp ? "Saving…" : "Save"}
                </button>
                <button
                  className="saved-character-hp-button"
                  type="button"
                  onClick={() => {
                    setIsEditingHp(false);
                    setHpError("");
                  }}
                  disabled={isSavingHp}
                >
                  Cancel
                </button>
                {hpError && <span className="saved-character-hp-error" role="alert">{hpError}</span>}
              </form>
            ) : (
              <>
                <span className="badge bg-success fs-6 saved-character-hp-value">
                  {currentHp ?? "—"} / {maxHp ?? "—"} HP
                </span>
                <button
                  className="saved-character-hp-button"
                  type="button"
                  onClick={beginHpEdit}
                  aria-label={`Edit ${character.name} current HP`}
                >
                  Edit HP
                </button>
              </>
            )}
          </div>
        </div>
        <div className="saved-character-attributes d-flex flex-wrap gap-2 text-muted small my-2">
          {Object.entries(character.attributes?.values || {}).slice(0, 6).map(([key, value]) => (
            <span key={key}><strong>{fieldNames.get(key) || "Attribute"}:</strong> {value}</span>
          ))}
        </div>
        {draggable ? (
          <small className="text-muted">
            {character.tokenUrl ? "Drag to the map to place this token." : "Add a token image to make this character placeable."}
          </small>
        ) : (
          <div className="saved-character-actions">
            {onView && <button className="btn btn-sm btn-outline-info" type="button" onClick={() => onView(character)}>View sheet</button>}
            {onEdit && <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => onEdit(character)}>Edit</button>}
            {onExportPdf && <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => onExportPdf(character)}>PDF</button>}
            {onDelete && <button className="btn btn-sm btn-outline-danger" type="button" onClick={() => onDelete(character.id, character.name)}>Delete</button>}
          </div>
        )}
      </div>
    </article>
  );
}