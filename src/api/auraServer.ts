import type {
  RegisterRequest,
  RegisterResponse,
  LoginRequest,
  LoginResponse,
  PrivyLoginRequest,
  PrivyLoginResponse,
  BindWalletRequestRequest,
  BindWalletRequestResponse,
  BindWalletConfirmRequest,
  BindWalletConfirmResponse,
  UnbindWalletResponse,
  UserGemsResponse,
  UserGemDeckResponse,
  UpdateGemDeckRequest,
  OwnedCard,
  OwnedCardPage,
  ActiveOrdersQueryParams,
  ActiveOrdersResponse,
  OrderDetailResponse,
  UserOrdersQueryParams,
  UserOrdersResponse,
  GemItem,
  SimulateAdCallbackRequest,
  SimulateAdCallbackResponse,
  ClaimRewardResponse,
} from '../types/auraServer';

// 重新導出 GemItem 以保持向後兼容
export type { GemItem } from '../types/auraServer';

// Matches GameServerApi.DefaultBaseUrl and the Title scene in gemfi-gaming.
// Use a new variable so a legacy NEXT_PUBLIC_API_URL cannot silently select
// the old server, whose sessions/progress belong to a different deployment.
const BASE_URL = (process.env.NEXT_PUBLIC_GAME_API_URL || 'https://aurayale.mustaversegames.xyz/api').replace(/\/$/, '');

export async function loginWithPassword(
  username: string,
  password: string,
  chain_id?: string
): Promise<LoginResponse> {
  const response = await fetch(`${BASE_URL}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, chain_id } as LoginRequest),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Login failed');
  return data;
}

export async function registerWithPassword(
  username: string,
  password: string
): Promise<RegisterResponse> {
  const response = await fetch(`${BASE_URL}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password } as RegisterRequest),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Register failed');
  return data;
}

export async function requestBindWallet(
  jwt: string,
  walletAddress: string
): Promise<BindWalletRequestResponse> {
  const response = await fetch(`${BASE_URL}/bind-wallet/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify({ walletAddress } as BindWalletRequestRequest),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request bind wallet failed');
  return data;
}

export async function confirmBindWallet(
  jwt: string,
  walletAddress: string,
  signature: string
): Promise<BindWalletConfirmResponse> {
  const response = await fetch(`${BASE_URL}/bind-wallet/confirm`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify({
      walletAddress,
      signature,
    } as BindWalletConfirmRequest),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Confirm bind wallet failed');
  return data;
}

export async function unbindWallet(jwt: string): Promise<UnbindWalletResponse> {
  const response = await fetch(`${BASE_URL}/unbind-wallet`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jwt}`,
    },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Unbind wallet failed');
  return data;
}

export async function getUserGems(jwt: string): Promise<UserGemsResponse> {
  const response = await fetch(`${BASE_URL}/user/gems`, {
    signal: AbortSignal.timeout(30_000),
    headers: { Authorization: `Bearer ${jwt}` },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Failed to get gems');
  return data;
}

export async function getUserDeckView(jwt: string): Promise<UserGemDeckResponse> {
  const response = await fetch(`${BASE_URL}/user/gem-deck`, {
    signal: AbortSignal.timeout(30_000),
    headers: { Authorization: `Bearer ${jwt}` },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Failed to get gem deck');
  return data;
}

export async function getUserDeck(jwt: string): Promise<number[]> {
  return (await getUserDeckView(jwt)).deck;
}

export async function getOwnedCards(jwt: string): Promise<OwnedCard[]> {
  const cards: OwnedCard[] = [];
  for (let page = 1; ; page++) {
    const response = await fetch(`${BASE_URL}/cards?page=${page}&limit=100`, {
      signal: AbortSignal.timeout(30_000),
      headers: { Authorization: `Bearer ${jwt}` },
    });
    if (!response.ok) throw new Error(`Failed to get owned cards (HTTP ${response.status})`);
    const data = (await response.json()) as OwnedCardPage;
    cards.push(...data.items);
    if (!data.hasNextPage) return cards;
  }
}

export class DeckRevisionConflict extends Error {
  constructor(readonly current: UserGemDeckResponse) {
    super('DECK_REVISION_CONFLICT');
  }
}

export async function editGemDeck(
  jwt: string,
  request: UpdateGemDeckRequest
): Promise<UserGemDeckResponse> {
  const ids = 'gems' in request ? request.gems : request.userCardIds;
  if (ids.length !== 10 || new Set(ids).size !== 10 ||
      ids.some(id => !Number.isSafeInteger(id) || id <= 0)) {
    throw new Error('Select 10 distinct owned cards.');
  }

  const response = await fetch(`${BASE_URL}/user/gem-deck`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify(request),
  });
  const data = await response.json();
  if (response.status === 409 && data.error === 'DECK_REVISION_CONFLICT') {
    throw new DeckRevisionConflict(data);
  }
  if (!response.ok) throw new Error(data.error || 'Failed to update gem deck');
  return data;
}

/**
 * 使用 Privy Access Token 登入（適用於所有 Privy 登入方式：Google、Email、Wallet）
 * @param privyAccessToken Privy Access Token
 * @param chain_id 鏈 ID，選填，預設為 "soneium-testnet"
 * @returns 登入回應
 */
export async function loginWithPrivy(
  privyAccessToken: string,
  chain_id?: string
): Promise<PrivyLoginResponse> {
  const requestBody: PrivyLoginRequest = {
    privyAccessToken,
    chain_id: chain_id || 'soneium-testnet', // 預設為 soneium-testnet
  };

  const response = await fetch(`${BASE_URL}/privy-login`, {
    signal: AbortSignal.timeout(30_000),
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Privy login failed');
  return data;
}

// 註：loginWithFarcaster（錢包簽名登入）已移除。
// 它送的是 walletAddress + signature，但後端 /privy-login 只接受
// privyAccessToken；且專案未啟用 Farcaster，此函式已無呼叫者。

/**
 * 獲取活躍交易訂單 (公開 API)
 * @param options 查詢參數，可選: page, limit, tier
 * @returns 返回活躍交易訂單列表和分頁資訊
 * @throws Error 若獲取失敗則丟出錯誤
 */
export async function getActiveTradeOrders(
  options?: ActiveOrdersQueryParams
): Promise<ActiveOrdersResponse> {
  const params = new URLSearchParams();
  if (options?.page) params.append('page', String(options.page));
  if (options?.limit) params.append('limit', String(options.limit));
  if (options?.tier !== undefined) params.append('tier', String(options.tier));
  if (options?.chain_id) params.append('chain_id', options.chain_id);

  const url = `${BASE_URL}/orders/active?${params.toString()}`;
  const response = await fetch(url, { method: 'GET' });
  if (!response.ok) {
    const errorText = await response.text();
    try {
      const errorData = JSON.parse(errorText);
      throw new Error(errorData.error || 'Failed to fetch active orders');
    } catch {
      throw new Error(
        `Failed to fetch active orders: ${response.status} ${response.statusText}`
      );
    }
  }
  const data = await response.json();
  return data;
}

/**
 * 獲取特定訂單 (公開 API)
 * @param orderId 訂單 ID (BigInt 字串或數字)
 * @returns 返回訂單詳情
 * @throws Error 若獲取失敗則丟出錯誤
 */
export async function getTradeOrder(
  orderId: string | number
): Promise<OrderDetailResponse> {
  const url = `${BASE_URL}/orders/${orderId}`;
  const response = await fetch(url, { method: 'GET' });
  if (!response.ok) {
    const errorText = await response.text();
    try {
      const errorData = JSON.parse(errorText);
      throw new Error(errorData.error || 'Failed to fetch order');
    } catch {
      throw new Error(
        `Failed to fetch order: ${response.status} ${response.statusText}`
      );
    }
  }
  const data = await response.json();
  return data;
}

/**
 * 獲取用戶的訂單 (公開 API)
 * @param address 以太坊地址 (0x...)
 * @param options 可選查詢參數: status, page, limit
 * @returns 返回該地址訂單列表與分頁資訊
 * @throws Error 若獲取失敗則丟出錯誤
 */
export async function getUserTradeOrders(
  address: string,
  options?: UserOrdersQueryParams
): Promise<UserOrdersResponse> {
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    throw new Error('Invalid Ethereum address');
  }
  const params = new URLSearchParams();
  if (options?.status) params.append('status', options.status);
  if (options?.page) params.append('page', String(options.page));
  if (options?.limit) params.append('limit', String(options.limit));
  if (options?.chain_id) params.append('chain_id', options.chain_id);
  const url = `${BASE_URL}/orders/user/${address}${
    params.toString() ? '?' + params.toString() : ''
  }`;
  const response = await fetch(url, { method: 'GET' });
  if (!response.ok) {
    const errorText = await response.text();
    try {
      const errorData = JSON.parse(errorText);
      throw new Error(errorData.error || 'Failed to fetch user orders');
    } catch {
      throw new Error(
        `Failed to fetch user orders: ${response.status} ${response.statusText}`
      );
    }
  }
  const data = await response.json();
  return data;
}

/**
 * 模擬廣告 SSV 回調（測試用，略過驗簽）
 *
 * 優先讀取 NEXT_PUBLIC_AD_CALLBACK_SIMULATE_SECRET；有值才帶 Authorization: Bearer <secret>，
 * 無值時依賴 server 為非 production 模式。
 */
export async function simulateAdCallback(
  payload: SimulateAdCallbackRequest
): Promise<SimulateAdCallbackResponse> {
  const secret = process.env.NEXT_PUBLIC_AD_CALLBACK_SIMULATE_SECRET;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (secret) headers.Authorization = `Bearer ${secret}`;

  const response = await fetch(`${BASE_URL}/ad/simulate-callback`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || 'Simulate ad callback failed');
  return data;
}

/**
 * 領取已建立的 PendingReward（需帶登入 JWT）
 */
export async function claimReward(
  jwt: string,
  { pendingRewardIds, idempotencyKey = crypto.randomUUID() }:
    { pendingRewardIds?: number[]; idempotencyKey?: string } = {}
): Promise<ClaimRewardResponse> {
  const response = await fetch(`${BASE_URL}/reward/claim`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${jwt}`,
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({ pendingRewardIds }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Claim reward failed');
  return data;
}
