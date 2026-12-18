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
  onView,
  onEdit,
  onDelete,
  onExportPdf,
  draggable = false,
}) {
  const { user } = useAuth();
  const [loadedCharacters, setLoadedCharacters] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasSuppliedCharacters = suppliedCharacters !== undefined;
  const characters = hasSuppliedCharacters ? suppliedCharacters : loadedCharacters;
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

  const startDrag = (event, character) => {
    if (!character.tokenUrl) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData("application/json", JSON.stringify({
      tokenType: "CHARACTER",
      tokenId: character.id,
      ownerUserId: character.userId ?? user?.id,
      tokenUrl: character.tokenUrl,
      name: character.name,
    }));
    event.dataTransfer.effectAllowed = "copy";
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
              const { currentHp, maxHp } = hpForCharacter(character, rulesets);
              return (
                <article
                  key={character.id}
                  className="card border"
                  draggable={draggable && Boolean(character.tokenUrl)}
                  onDragStart={(event) => startDrag(event, character)}
                  title={draggable ? "Drag this character onto the map" : undefined}
                >
                  <div className="card-body p-3">
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <div className="d-flex align-items-center gap-2 min-w-0">
                        <TokenAvatar imageUrl={character.tokenUrl} name={character.name} />
                        <div>
                          <h6 className="card-title mb-0 fw-bold">{character.name}</h6>
                          <span className="badge bg-secondary me-1">
                            {character.characterClass || "No Archetype"} Lvl {character.level || 1}
                          </span>
                          <span className="badge bg-info text-dark">{character.ruleset || "Unknown"}</span>
                        </div>
                      </div>
                      <span className="badge bg-success fs-6">{currentHp ?? "—"} / {maxHp ?? "—"} HP</span>
                    </div>
                    <div className="d-flex flex-wrap gap-2 text-muted small my-2">
                      {Object.entries(character.attributes?.values || {}).slice(0, 6).map(([key, value]) => (
                        <span key={key}><strong>{fieldNames.get(key) || "Attribute"}:</strong> {value}</span>
                      ))}
                    </div>
                    {draggable ? (
                      <small className="text-muted">
                        {character.tokenUrl ? "Drag to the map to place this token." : "Add a token image to make this character placeable."}
                      </small>
                    ) : (
                      <div className="d-flex justify-content-end gap-2">
                        {onView && <button className="btn btn-sm btn-outline-info" type="button" onClick={() => onView(character)}>View sheet</button>}
                        {onEdit && <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => onEdit(character)}>Edit</button>}
                        {onExportPdf && <button className="btn btn-sm btn-outline-secondary" type="button" onClick={() => onExportPdf(character)}>PDF</button>}
                        {onDelete && <button className="btn btn-sm btn-outline-danger" type="button" onClick={() => onDelete(character.id, character.name)}>Delete</button>}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}