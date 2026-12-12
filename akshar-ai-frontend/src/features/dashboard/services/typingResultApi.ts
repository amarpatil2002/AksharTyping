import { api } from "../../../shared/api/axios";
import type {
  Dashboard,
  PageParams,
  ResultDetail,
  ResultList,
  ResultRowList,
} from "../types/typingResults.types";

const BASE_PATH = "/api/v1";
const DASHBOARD_PATH = `${BASE_PATH}/dashboard`;
const HISTORY_PATH = `${BASE_PATH}/history`;
const RESULTS_PATH = `${BASE_PATH}/results`;

export const typingResultsApi = {
  async getDashboard(): Promise<Dashboard> {
    const response = await api.get<Dashboard>(DASHBOARD_PATH);
    return response.data;
  },

  async getHistory(params: PageParams = {}): Promise<ResultRowList> {
    const response = await api.get<ResultRowList>(HISTORY_PATH, { params });
    return response.data;
  },

  async getResults(params: PageParams = {}): Promise<ResultList> {
    const response = await api.get<ResultList>(RESULTS_PATH, { params });
    return response.data;
  },

  async getResultById(resultId: string): Promise<ResultDetail> {
    const response = await api.get<ResultDetail>(
      `${RESULTS_PATH}/${encodeURIComponent(resultId)}`,
    );
    return response.data;
  },
};
