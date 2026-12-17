import { api, plainApi } from "../../../shared/api/axios";
import type {
  ApiResponse,
  LeaderboardData,
  LeaderboardEntry,
} from "../types/leaderboard";

// Base URL, token, refresh and retry all come from shared/api/axios.
async function get<T>(
  client: typeof api,
  url: string,
  signal?: AbortSignal,
  params?: Record<string, number>,
): Promise<T> {
  const { data: body } = await client.get<ApiResponse<T>>(url, {
    signal,
    params,
  });
  if (!body?.success) throw new Error(body?.message || "Request failed");
  return body.data;
}

export const getPublicLeaderboard = (page: number, signal?: AbortSignal) =>
  get<LeaderboardData>(plainApi, "/api/v1/leaderboard/rank", signal, {
    page,
    limit: 20,
  });

export const getAuthLeaderboard = (page: number, signal?: AbortSignal) =>
  get<LeaderboardData>(api, "/api/v1/leaderboard/auth-rank", signal, {
    page,
    limit: 20,
  });

// The response nests the entry: { data: { myRank } }
export const getMyRank = (signal?: AbortSignal) =>
  get<{ myRank: LeaderboardEntry | null }>(
    api,
    "/api/v1/leaderboard/my-rank",
    signal,
  ).then((data) => data.myRank);
