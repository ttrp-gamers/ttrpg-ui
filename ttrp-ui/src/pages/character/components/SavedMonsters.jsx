import { useCallback, useEffect, useState } from "react";
import { MonsterService } from "../../../services/MonsterService";
import { useAuth } from "../../auth/AuthContext";
import { TokenAvatar } from "./TokenImage";

export default function SavedMonsters({ draggable = false }) {
  const { user } = useAuth();
  const [monsters, setMonsters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchMonsters = useCallback(async () => {
    if (!user) {
      setMonsters([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setMonsters(await MonsterService.getAll());
    } catch (fetchError) {
      console.error("Failed to load saved monsters:", fetchError);
      setError("Failed to load monster statblocks.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    MonsterService.getAll()
      .then((savedMonsters) => {
        if (active) setMonsters(savedMonsters);
      })
      .catch((fetchError) => {
        console.error("Failed to load saved monsters:", fetchError);
        if (active) setError("Failed to load monster statblocks.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user]);

  const startDrag = (event, monster) => {
    if (!monster.tokenUrl) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData("application/json", JSON.stringify({
      tokenType: "MONSTER",
      tokenId: monster.id,
      ownerUserId: monster.userId ?? user?.id,
      tokenUrl: monster.tokenUrl,
      name: monster.name,
    }));
    event.dataTransfer.effectAllowed = "copy";
  };

  return (
    <section className="card shadow-sm">
      <header className="card-header bg-dark text-white d-flex justify-content-between align-items-center">
        <h5 className="mb-0">Saved Monsters</h5>
        <button className="btn btn-outline-light btn-sm" type="button" onClick={fetchMonsters} disabled={loading || !user}>
          Refresh
        </button>
      </header>
      <div className="card-body">
        {!user ? <p className="text-muted mb-0">Log in to view saved monsters.</p>
          : error ? <div className="alert alert-danger mb-0" role="alert">{error}</div>
            : loading ? <p className="text-muted mb-0">Loading monsters...</p>
              : monsters.length === 0 ? <p className="text-muted mb-0">No monsters saved yet.</p>
                : <div className="d-flex flex-column gap-2">
                  {monsters.map((monster) => (
                    <article
                      className="card"
                      key={monster.id}
                      draggable={draggable && Boolean(monster.tokenUrl)}
                      onDragStart={(event) => startDrag(event, monster)}
                      title={draggable ? "Drag this monster onto the map" : undefined}
                    >
                      <div className="card-body p-2 d-flex align-items-center gap-2">
                        <TokenAvatar imageUrl={monster.tokenUrl} name={monster.name} />
                        <div className="min-w-0">
                          <h6 className="mb-1 text-truncate">{monster.name}</h6>
                          <div className="small text-muted">{monster.monsterType || "Monster"} · CR {monster.challengeRating || "—"}</div>
                          <div className="small text-muted">{monster.currentHp} / {monster.maxHp} HP</div>
                        </div>
                        {draggable && !monster.tokenUrl && <span className="small text-muted">Token image required</span>}
                      </div>
                    </article>
                  ))}
                </div>}
      </div>
    </section>
  );
}
