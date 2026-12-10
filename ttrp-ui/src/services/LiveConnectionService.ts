import { api } from "./Api";
import type { UserSummary } from "./FriendService";

export type LiveConnectionRole = "GAME_MASTER" | "PLAYER";
export type LiveConnectionInviteStatus = "PENDING" | "ACCEPTED" | "DENIED" | "CANCELED";

export interface LiveConnectionResponse {
  id: number;
  name: string;
  role: LiveConnectionRole;
  live: boolean;
}

export interface LiveConnection {
  id: number;
  name: string;
}

// someone currently in a live connection (joined over the socket)
export interface LiveConnectionParticipant {
  userId: number;
  username: string;
  role: LiveConnectionRole;
}

export interface LiveConnectionInviteResponse {
  id: number;
  liveConnection: LiveConnection;
  sender: UserSummary;
  receiver: UserSummary;
  status: LiveConnectionInviteStatus;
  createdAt: string;
  respondedAt: string | null;
}

export const LiveConnectionService = {
  list: async (): Promise<LiveConnectionResponse[]> => {
    const response = await api.get("/v1/live-connections");
    return response.data;
  },

  getParticipants: async (liveConnectionId: number): Promise<LiveConnectionParticipant[]> => {
    const response = await api.get(`/v1/live-connections/${liveConnectionId}/participants`);
    return response.data;
  },

  create: async (name: string): Promise<LiveConnectionResponse> => {
    const response = await api.post("/v1/live-connections", { name });
    return response.data;
  },

  // game master only; ends the session if it's live
  delete: async (liveConnectionId: number): Promise<void> => {
    await api.delete(`/v1/live-connections/${liveConnectionId}`);
  },

  sendInvite: async (liveConnectionId: number, receiverId: number): Promise<LiveConnectionInviteResponse> => {
    const response = await api.post("/v1/live-connection-invites", { liveConnectionId, receiverId });
    return response.data;
  },

  getIncomingInvites: async (): Promise<LiveConnectionInviteResponse[]> => {
    const response = await api.get("/v1/live-connection-invites/incoming");
    return response.data;
  },

  getOutgoingInvites: async (): Promise<LiveConnectionInviteResponse[]> => {
    const response = await api.get("/v1/live-connection-invites/outgoing");
    return response.data;
  },

  acceptInvite: async (inviteId: number): Promise<LiveConnectionInviteResponse> => {
    const response = await api.post(`/v1/live-connection-invites/${inviteId}/accept`);
    return response.data;
  },

  denyInvite: async (inviteId: number): Promise<LiveConnectionInviteResponse> => {
    const response = await api.post(`/v1/live-connection-invites/${inviteId}/deny`);
    return response.data;
  },

  cancelInvite: async (inviteId: number): Promise<LiveConnectionInviteResponse> => {
    const response = await api.delete(`/v1/live-connection-invites/${inviteId}`);
    return response.data;
  },
};
