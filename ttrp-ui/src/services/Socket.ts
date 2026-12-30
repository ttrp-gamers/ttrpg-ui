import { Client } from "@stomp/stompjs";
import type { IMessage, StompSubscription } from "@stomp/stompjs";
import { BACKEND_BASE_URL, getAccessToken } from "./Api";

export type SocketEvent = { source: string; body: unknown };
export type UserQueueNames = "presence" | "invites" | "errors";


type EventListener = (event: SocketEvent) => void;
type StateListener = (connected: boolean) => void;

interface Watcher {
  count: number;
  subscription: StompSubscription | null;
}

const socketUrl = new URL(BACKEND_BASE_URL);
socketUrl.protocol = socketUrl.protocol === "https:" ? "wss:" : "ws:";
socketUrl.pathname = `${socketUrl.pathname.replace(/\/+$/, "")}/ws`;
const WS_URL = socketUrl.toString();
const USER_QUEUES: UserQueueNames[] = ["presence", "invites", "errors"];

const eventListeners = new Set<EventListener>();
const stateListeners = new Set<StateListener>();
const watched = new Map<number, Watcher>();



const emit = (source: string, body: unknown) => eventListeners.forEach((l) => l({ source, body }));
const setConnected = (connected: boolean) => stateListeners.forEach((l) => l(connected));

const parse = (message: IMessage): unknown => {
  try {
    return JSON.parse(message.body);
  } catch {
    return message.body;
  }
};




const subscribeToLobby = (id: number): StompSubscription =>
  client.subscribe(`/topic/live-connection/${id}`, (m) => {
    emit(`lc:${id}`, parse(m))
  });




const client = new Client({
  brokerURL: WS_URL,
  reconnectDelay: 5000,
  beforeConnect: () => {
    const token = getAccessToken();
    client.connectHeaders = { Authorization: `Bearer ${token}` };
  },


  onConnect: () => {
    USER_QUEUES.forEach((queue) => {
      client.subscribe(`/user/queue/${queue}`, (message) => {
        emit(`queue:${queue}`, parse(message));
      });
    });

    watched.forEach((watcher, id) => {
      watcher.subscription?.unsubscribe();
      watcher.subscription = subscribeToLobby(id);
    });
    setConnected(true);
  },

  onWebSocketClose: () => {
    watched.forEach((watcher, id) => {
      watcher.subscription = null;
    })
    setConnected(false)
  },


  onStompError: (frame) => {
    emit("queue:errors", {
      message: frame.headers["message"] ?? "STOMP error",
      body: frame.body
    })
  },
});






const publish = (destination: string, body?: unknown) => {
  if (!client.connected) {
    emit("local", "not connected");
    return;
  }
  client.publish({
    destination,
    body: body === undefined ? "" : JSON.stringify(body)
  });
};





export const Socket = {
  connect: () => {
    if (!client.active) {
      client.activate();
    }
  },


  disconnect: () => client.deactivate(),



  isConnected: () => client.connected,

  watch: (id: number) => {
    const existing = watched.get(id);
    if (existing) {
      existing.count += 1;
      if(client.connected && !existing.subscription) {
        existing.subscription = subscribeToLobby(id);
      }
      return;
    }
    watched.set(id, {
      count: 1,
      subscription: client.connected ? subscribeToLobby(id) : null,
    });
  },


  unwatch: (id: number) => {
    const existing = watched.get(id);
    if (!existing) {
      return;
    }

    existing.count -= 1;
    if(existing.count <= 0) {
      existing.subscription?.unsubscribe();
      watched.delete(id);
    }
  },


  isWatching: (id: number) => (watched.get(id)?.count ?? 0) > 0,


  join: (id: number) => publish(`/app/live-connection/${id}/join`),
  leave: (id: number) => publish(`/app/live-connection/${id}/leave`),
  chat: (id: number, content: string) => publish(`/app/live-connection/${id}/chat`, { content }),



  onEvent: (listener: EventListener) => {
    eventListeners.add(listener);
    return () => eventListeners.delete(listener);
  },


  onLobbyEvent: <T = unknown>(lobbyId: number, handler: (body: T) => void) => {
    const targetSource = `lc:${lobbyId}`;
    return Socket.onEvent(({ source, body }) => {
      if(source === targetSource){
        handler(body as unknown as T);
      }
    });
  },

  onQueueEvent:<T = unknown>(queueName: UserQueueNames, handler: (body: T) => void) => {
    const targetSource = `queue:${queueName}`;
    return Socket.onEvent(({ source, body }) => {
      if(source === targetSource){
        handler(body as unknown as T);
      }
    });
  },

  onState: (listener: StateListener) => {
    stateListeners.add(listener);
    return () => stateListeners.delete(listener);
  },
};
