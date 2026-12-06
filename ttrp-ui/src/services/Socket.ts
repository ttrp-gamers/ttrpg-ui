import { Client } from "@stomp/stompjs";
import type { IMessage, StompSubscription } from "@stomp/stompjs";

export type SocketEvent = { source: string; body: unknown };
type EventListener = (event: SocketEvent) => void;
type StateListener = (connected: boolean) => void;

const WS_URL = "ws://localhost:8080/ws";
const USER_QUEUES = ["presence", "invites", "errors"];

const eventListeners = new Set<EventListener>();
const stateListeners = new Set<StateListener>();
const watched = new Map<number, StompSubscription | null>();

const emit = (source: string, body: unknown) => eventListeners.forEach((l) => l({ source, body }));
const setConnected = (connected: boolean) => stateListeners.forEach((l) => l(connected));

const parse = (message: IMessage): unknown => {
  try {
    return JSON.parse(message.body);
  } catch {
    return message.body;
  }
};

const subscribeTopic = (id: number) =>
  client.subscribe(`/topic/live-connection/${id}`, (m) => emit(`lc ${id}`, parse(m)));

const client = new Client({
  brokerURL: WS_URL,
  reconnectDelay: 5000,
  beforeConnect: () => {
    client.connectHeaders = { Authorization: `Bearer ${localStorage.getItem("accessToken") ?? ""}` };
  },
  onConnect: () => {
    USER_QUEUES.forEach((q) => client.subscribe(`/user/queue/${q}`, (m) => emit(q, parse(m))));
    [...watched.keys()].forEach((id) => watched.set(id, subscribeTopic(id)));
    setConnected(true);
  },
  onWebSocketClose: () => setConnected(false),
  onStompError: (frame) => emit("rejected", frame.headers.message),
});

const publish = (destination: string, body?: unknown) => {
  if (!client.connected) {
    emit("local", "not connected");
    return;
  }
  client.publish({ destination, body: body === undefined ? "" : JSON.stringify(body) });
};

export const Socket = {
  connect: () => {
    if (!client.active) client.activate();
  },
  disconnect: () => client.deactivate(),
  isConnected: () => client.connected,

  watch: (id: number) => {
    if (watched.has(id)) return;
    watched.set(id, client.connected ? subscribeTopic(id) : null);
  },
  unwatch: (id: number) => {
    watched.get(id)?.unsubscribe();
    watched.delete(id);
  },
  isWatching: (id: number) => watched.has(id),

  join: (id: number) => publish(`/app/live-connection/${id}/join`),
  leave: (id: number) => publish(`/app/live-connection/${id}/leave`),
  chat: (id: number, content: string) => publish(`/app/live-connection/${id}/chat`, { content }),

  onEvent: (listener: EventListener) => {
    eventListeners.add(listener);
    return () => eventListeners.delete(listener);
  },
  onState: (listener: StateListener) => {
    stateListeners.add(listener);
    return () => stateListeners.delete(listener);
  },
};
