import { useCallback, useEffect, useState } from "react";
import { Socket } from "../../../services/Socket";
import { LiveConnectionService } from "../../../services/LiveConnectionService";
import { FriendService } from "../../../services/FriendService";
import { getProfile, updateStatus } from "../../../services/Api";

// Throwaway test page for websocket presence + live connections. No styling on purpose.

const errorText = (err) => {
  const data = err?.response?.data;
  if (typeof data === "string" && data) return data;
  return data?.detail || data?.message || err?.message || "Something went wrong";
};

function ConnectionRow({ connection, friends, onError }) {
  const [chatText, setChatText] = useState("");
  const [inviteTo, setInviteTo] = useState("");
  const [watching, setWatching] = useState(Socket.isWatching(connection.id));

  const watch = () => {
    Socket.watch(connection.id);
    setWatching(true);
  };

  const join = () => {
    watch(); // so we see our own JOINED event
    Socket.join(connection.id);
  };

  const sendChat = (e) => {
    e.preventDefault();
    Socket.chat(connection.id, chatText);
    setChatText("");
  };

  const invite = async (e) => {
    e.preventDefault();
    if (!inviteTo) return;
    try {
      await LiveConnectionService.sendInvite(connection.id, Number(inviteTo));
      setInviteTo("");
    } catch (err) {
      onError(errorText(err));
    }
  };

  return (
    <tr>
      <td>{connection.id}</td>
      <td>{connection.name}</td>
      <td>{connection.role}</td>
      <td>{connection.live ? "LIVE" : "offline"}</td>
      <td>
        <button onClick={watch} disabled={watching}>{watching ? "watching" : "watch"}</button>{" "}
        <button onClick={join}>join</button>{" "}
        <button onClick={() => Socket.leave(connection.id)}>leave</button>
        <form onSubmit={sendChat}>
          <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="chat message" />
          <button type="submit">send</button>
        </form>
        {connection.role === "GAME_MASTER" && (
          <form onSubmit={invite}>
            <select value={inviteTo} onChange={(e) => setInviteTo(e.target.value)}>
              <option value="">invite friend...</option>
              {friends.map((f) => (
                <option key={f.friendUserId} value={f.friendUserId}>{f.friendUsername}</option>
              ))}
            </select>
            <button type="submit">invite</button>
          </form>
        )}
      </td>
    </tr>
  );
}

export default function LiveConnectionPrototype() {
  const [connected, setConnected] = useState(Socket.isConnected());
  const [log, setLog] = useState([]);
  const [error, setError] = useState("");

  const [myStatus, setMyStatus] = useState(null);
  const [connections, setConnections] = useState([]);
  const [friends, setFriends] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [newName, setNewName] = useState("");

  const refresh = useCallback(
    () =>
      Promise.all([
        getProfile(),
        LiveConnectionService.list(),
        FriendService.getFriends(),
        LiveConnectionService.getIncomingInvites(),
        LiveConnectionService.getOutgoingInvites(),
      ])
        .then(([profile, conns, frs, inc, out]) => {
          setMyStatus(profile.playerStatus);
          setConnections(conns);
          setFriends(frs);
          setIncoming(inc);
          setOutgoing(out);
        })
        .catch((err) => setError(errorText(err))),
    [],
  );

  useEffect(() => {
    // the "upgrade on sign in": opening the app opens the socket (the real thing would live in AppLayout/AuthContext)
    Socket.connect();
    refresh();

    const offState = Socket.onState((isConnected) => {
      setConnected(isConnected);
      refresh();
    });
    const offEvent = Socket.onEvent(({ source, body }) => {
      const line = `${new Date().toLocaleTimeString()}  [${source}]  ${typeof body === "string" ? body : JSON.stringify(body)}`;
      setLog((current) => [line, ...current].slice(0, 200));
      // presence / invites / join / leave all change something the REST lists show
      if (!(body && typeof body === "object" && body.type === "CHAT")) refresh();
    });

    return () => {
      offState();
      offEvent();
    };
  }, [refresh]);

  const create = async (e) => {
    e.preventDefault();
    try {
      const created = await LiveConnectionService.create(newName);
      Socket.watch(created.id);
      setNewName("");
      refresh();
    } catch (err) {
      setError(errorText(err));
    }
  };

  const respond = (fn) => async (inviteId) => {
    try {
      await fn(inviteId);
      refresh();
    } catch (err) {
      setError(errorText(err));
    }
  };
  const accept = respond(LiveConnectionService.acceptInvite);
  const deny = respond(LiveConnectionService.denyInvite);
  const cancel = respond(LiveConnectionService.cancelInvite);

  const setStatusManually = async (status) => {
    try {
      await updateStatus(status);
      refresh();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <div>
      <h2>Live connection prototype</h2>

      <p>
        socket: <b>{connected ? "CONNECTED" : "DISCONNECTED"}</b>{" "}
        <button onClick={Socket.connect}>connect</button>{" "}
        <button onClick={Socket.disconnect}>disconnect</button>
        {" | "}my status (db): <b>{myStatus ?? "?"}</b>{" "}
        <select value="" onChange={(e) => e.target.value && setStatusManually(e.target.value)}>
          <option value="">set manually...</option>
          <option value="ONLINE">ONLINE</option>
          <option value="IN_GAME">IN_GAME</option>
          <option value="OFFLINE">OFFLINE</option>
        </select>{" "}
        <button onClick={refresh}>refresh</button>
      </p>

      {error && (
        <p>
          error: {error} <button onClick={() => setError("")}>x</button>
        </p>
      )}

      <h3>My live connections</h3>
      <form onSubmit={create}>
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="new live connection name" />
        <button type="submit">create</button>
      </form>
      <table border="1" cellPadding="4">
        <thead>
          <tr><th>id</th><th>name</th><th>my role</th><th>state</th><th>actions</th></tr>
        </thead>
        <tbody>
          {connections.map((c) => (
            <ConnectionRow key={c.id} connection={c} friends={friends} onError={setError} />
          ))}
        </tbody>
      </table>

      <h3>Friends (status from REST)</h3>
      <ul>
        {friends.map((f) => (
          <li key={f.friendUserId}>{f.friendUsername} (id {f.friendUserId}): {f.friendStatus ?? "?"}</li>
        ))}
      </ul>

      <h3>Incoming invites</h3>
      <ul>
        {incoming.map((i) => (
          <li key={i.id}>
            {i.sender.username} invited you to "{i.liveConnection.name}"{" "}
            <button onClick={() => accept(i.id)}>accept</button>{" "}
            <button onClick={() => deny(i.id)}>deny</button>
          </li>
        ))}
      </ul>

      <h3>Outgoing invites</h3>
      <ul>
        {outgoing.map((i) => (
          <li key={i.id}>
            {i.receiver.username} to "{i.liveConnection.name}" <button onClick={() => cancel(i.id)}>cancel</button>
          </li>
        ))}
      </ul>

      <h3>Socket log (newest first)</h3>
      <button onClick={() => setLog([])}>clear</button>
      <pre>{log.join("\n")}</pre>
    </div>
  );
}
