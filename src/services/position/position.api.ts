import { http } from '@/services/http';
import type { ApiResponse } from '@/types/api.types';
import type {
  PositionCreateRequest,
  PositionListParams,
  PositionResponse,
  PositionUpdateRequest,
} from './type';

const CORE_BASE_URL = (
  process.env.NEXT_PUBLIC_CORE_API_BASE_URL ?? ''
).replace(/\/+$/, '');

const POSITION_PREFIX = CORE_BASE_URL
  ? `${CORE_BASE_URL}/api/v1/positions`
  : '/api/v1/positions';

function buildListQuery(params?: PositionListParams): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  if (params.skip !== undefined) searchParams.set('skip', String(params.skip));
  if (params.limit !== undefined) searchParams.set('limit', String(params.limit));
  if (params.is_active !== undefined) {
    searchParams.set('is_active', String(params.is_active));
  }
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

export const positionApi = {
  list(params?: PositionListParams): Promise<ApiResponse<PositionResponse[]>> {
    return http.get<ApiResponse<PositionResponse[]>>(
      `${POSITION_PREFIX}${buildListQuery(params)}`
    );
  },

  getById(positionId: string): Promise<ApiResponse<PositionResponse>> {
    return http.get<ApiResponse<PositionResponse>>(`${POSITION_PREFIX}/${positionId}`);
  },

  create(payload: PositionCreateRequest): Promise<ApiResponse<PositionResponse>> {
    return http.post<ApiResponse<PositionResponse>>(POSITION_PREFIX, payload);
  },

  update(
    positionId: string,
    payload: PositionUpdateRequest
  ): Promise<ApiResponse<PositionResponse>> {
    return http.patch<ApiResponse<PositionResponse>>(
      `${POSITION_PREFIX}/${positionId}`,
      payload
    );
  },

  remove(positionId: string): Promise<void> {
    return http.delete<void>(`${POSITION_PREFIX}/${positionId}`);
  },
};
