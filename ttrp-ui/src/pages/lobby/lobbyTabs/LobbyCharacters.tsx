import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { CharacterService } from "../../../services/CharacterService";
import type { CharacterResponse } from "../../../services/CharacterService";
import CharacterSheetView from "../../character/components/CharacterSheetView";
import SavedCharacters from "../../character/components/SavedCharacters";

export default function LobbyCharacters() {
    const { lastViewedCharacter, setLastViewedCharacter } = useOutletContext<{
        lastViewedCharacter: CharacterResponse | null;
        setLastViewedCharacter: (character: CharacterResponse | null) => void;
    }>();
    const [rulesets, setRulesets] = useState({});
    const [rulesetsLoading, setRulesetsLoading] = useState(true);
    const [rulesetsError, setRulesetsError] = useState(null);

    const loadRulesets = useCallback(async () => {
        setRulesetsLoading(true);
        setRulesetsError(null);
        try {
            const definitions = await CharacterService.getRulesets();
            setRulesets(Object.fromEntries(definitions.map((ruleset) => [ruleset.id, ruleset])));
        } catch (error) {
            console.error("Failed to load character rulesets:", error);
            setRulesetsError("Could not load character sheet definitions.");
        } finally {
            setRulesetsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadRulesets();
    }, [loadRulesets]);

    if (lastViewedCharacter) {
        return (
            <CharacterSheetView
                character={lastViewedCharacter}
                rulesets={rulesets}
                loading={rulesetsLoading}
                error={rulesetsError}
                onRetry={loadRulesets}
                onBack={() => setLastViewedCharacter(null)}
            />
        );
    }

    return (
        <div className="lobby-characters-view">
            <SavedCharacters onView={setLastViewedCharacter} characters={undefined} loading={undefined} onRefresh={undefined} onCharacterUpdated={undefined} onEdit={undefined} onDelete={undefined} onExportPdf={undefined} />
        </div>
    );
}
