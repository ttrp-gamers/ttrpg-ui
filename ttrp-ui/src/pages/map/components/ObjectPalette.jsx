import { useState } from "react";

const BACKEND_BASE_URL = "http://localhost:8080";

export default function ObjectPalette({ objects, onSelect }) {
    const [activeCategory, setActiveCategory] = useState(null);

    const grouped = objects.reduce((acc, obj) => {
        const key = obj.objectCategory ?? "OTHER";
        (acc[key] ||= []).push(obj);
        return acc;
    }, {});

    const categories = Object.keys(grouped);
    const current = activeCategory ?? categories[0];

    if (categories.length === 0) return <p>No objects yet.</p>;

    return (
        <div style={{ padding: "8px 16px", position: "relative", zIndex: 10 }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                {categories.map((cat) => (
                    <button
                        key={cat}
                        className="btn btn-primary"
                        disabled={cat === current}
                        onClick={() => setActiveCategory(cat)}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {grouped[current].map((obj) => (
                    <img
                        key={obj.id}
                        src={`${BACKEND_BASE_URL}${obj.assetPath}`}
                        alt={obj.name}
                        title={obj.name}
                        width={48}
                        height={48}
                        style={{ cursor: "pointer", objectFit: "contain" }}
                        onClick={() => onSelect && onSelect(obj)}
                    />
                ))}
            </div>
        </div>
    );
}