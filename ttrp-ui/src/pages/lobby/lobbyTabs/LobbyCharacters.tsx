import { useCallback, useEffect, useState } from "react";
import { CharacterService } from "../../../services/CharacterService";
import CharacterSheetView from "../../character/components/CharacterSheetView";
import SavedCharacters from "../../character/components/SavedCharacters";

export default function LobbyCharacters() {
    const [selectedCharacter, setSelectedCharacter] = useState(null);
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

    if (selectedCharacter) {
        return (
            <CharacterSheetView
                character={selectedCharacter}
                rulesets={rulesets}
                loading={rulesetsLoading}
                error={rulesetsError}
                onRetry={loadRulesets}
                onBack={() => setSelectedCharacter(null)}
            />
        );
    }

    return (
        <div className="lobby-characters-view">
            <SavedCharacters onView={setSelectedCharacter} />
        </div>
    );
}
