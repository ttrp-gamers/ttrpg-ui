import { useState } from "react";
import { resolveMapAssetUrl } from "../../../services/MapAssetService";

export default function ObjectPalette({ objects, onSelect }) {
  const [activeCategory, setActiveCategory] = useState(null);

  const grouped = objects.reduce((acc, obj) => {
    const key = obj.objectCategory ?? "OTHER";
    (acc[key] ||= []).push(obj);
    return acc;
  }, {});

  const categories = Object.keys(grouped);
  const current = activeCategory ?? categories[0];

  if (categories.length === 0) {
    return <p className="text-muted mb-0">No objects yet.</p>;
  }

  return (
    <div style={{ position: "relative", zIndex: 10 }}>
      <div className="d-flex flex-wrap gap-2 mb-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className={
              cat === current
                ? "btn btn-sm btn-primary"
                : "btn btn-sm btn-outline-primary"
            }
            onClick={() => setActiveCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="d-flex flex-wrap gap-2">
        {grouped[current].map((obj) => (
          <img
            key={obj.id}
            src={resolveMapAssetUrl(obj.assetPath)}
            alt={obj.name}
            title={obj.name}
            width={48}
            height={48}
            className="border rounded p-1 bg-light"
            style={{ cursor: "pointer", objectFit: "contain" }}
            onClick={() => onSelect && onSelect(obj)}
          />
        ))}
      </div>
    </div>
  );
}