import React, {useState} from "react";
import { LiveConnectionService, type LiveConnectionResponse} from "../../../services/LiveConnectionService";
import "./LobbyCreationComponent.css"


interface LobbyCreationComponentProps {
    onLobbyCreated: (lobby: LiveConnectionResponse) => void;

}


export const LobbyCreationComponent: React.FC<LobbyCreationComponentProps> = ({onLobbyCreated}) => {

    const [name, setName] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [createdLobby, setCreatedLobby] = useState<LiveConnectionResponse | null>(null);
    const [inviteUserId, setInviteUserId] = useState("");
    const [inviteStatus, setInviteStatus] = useState<string | null>(null);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;

        setSubmitting(true);
        setError(null);
        setInviteStatus(null);

        try {
            const lobby = await LiveConnectionService.create(trimmed);
            setCreatedLobby(lobby);
            setName("");
            onLobbyCreated?.(lobby);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to create lobby");
        } finally {
            setSubmitting(false);
        }
    };

    const handleSendInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!createdLobby) return;
        const receiverId = Number(inviteUserId);
        if (!Number.isInteger(receiverId) || receiverId <= 0) {
            setInviteStatus("Enter a valid user ID.");
            return;
        }

        try {
            await LiveConnectionService.sendInvite(createdLobby.id, receiverId);
            setInviteUserId("");
            setInviteStatus(`Invite sent to user #${receiverId}.`);
        } catch (err) {
            setInviteStatus(err instanceof Error ? err.message : "Failed to send invite");
        }
    };

    return (
        <div className="lobby-create">
            <h3 className="lobby-create__title" >Create Lobby</h3>
            <form className="lobby-create__form" onSubmit={handleCreate}>
                <input
                    type="text"
                    className={`lobby-create__input`}
                    placeholder="Lobby name..."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={submitting}
                />
                <button
                    type="submit"
                    className="lobby-create__btn"
                    disabled={submitting || !name.trim()}>
                    {submitting ? "Creating..." : "Create"}
                </button>
            </form>

            {error && <p className="lobby-create__error">{error}</p>}

            {createdLobby && (
                <div className={`lobby-create__created`}>
                    <p className="lobby-create__summary">
                        Created <strong>{createdLobby.name}</strong>{" "}
                        <span className="lobby-create__lobby-id">#{createdLobby.id}</span>
                    </p>
                    <form className="lobby-create__form" onSubmit={handleSendInvite}>
                        <input
                            type="number"
                            className={`lobby-create__input`}
                            placeholder="Invite user ID..."
                            value={inviteUserId}
                            onChange={(e) => setInviteUserId(e.target.value)}
                        />
                        <button className="lobby-create__btn" type="submit">Invite</button>
                    </form>

                    {inviteStatus && <p className="lobby-create__status">{inviteStatus}</p>}

                </div>
            )}
        </div>
    );
}