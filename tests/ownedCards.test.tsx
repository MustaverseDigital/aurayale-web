import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CreateTradeModal } from "../src/components/CreateTradeModal";
import { DetailTradeModal } from "../src/components/DetailTradeModal";
import PlatformPage from "../src/pages/platform";
import DeckPage from "../src/pages/deck";
import { WalletInfo } from "../src/components/WalletInfo";
import type { GemItem, OwnedCard } from "../src/types/auraServer";

const mocks = vi.hoisted(() => ({
  activeOrders: vi.fn(), userOrders: vi.fn(), legacyDeck: vi.fn(), owned: vi.fn(), deck: vi.fn(), save: vi.fn(),
  user: { token: "test-jwt", userId: 42, chainId: "soneium-testnet" },
}));
vi.mock("../src/context/UserContext", () => ({ useUser: () => ({ user: mocks.user }) }));
vi.mock("next/router", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("wagmi", () => ({ useAccount: () => ({}) }));
vi.mock("@privy-io/react-auth", () => ({ usePrivy: () => ({ ready: true, authenticated: true }), useWallets: () => ({ wallets: [] }) }));
vi.mock("../src/context/ViewportRequirementsContext", () => ({ useViewportRequirements: () => ({ safeAreaInsetBottom: 0 }) }));
vi.mock("../src/api/auraServer", () => ({
  getActiveTradeOrders: mocks.activeOrders, getUserTradeOrders: mocks.userOrders, getUserDeck: mocks.legacyDeck,
  getOwnedCards: mocks.owned, getUserDeckView: mocks.deck, editGemDeck: mocks.save,
  DeckRevisionConflict: class extends Error {},
}));
vi.mock("../src/components/DeckComponent", () => ({ default: () => null }));
vi.mock("../src/components/CardSelectionComponent", () => ({
  default: ({ gems }: { gems: GemItem[] }) => <output data-testid="collection">{JSON.stringify(gems)}</output>,
}));

const owned: OwnedCard[] = Array.from({ length: 10 }, (_, index) => ({
  id: 1000 + index,
  cardId: index === 0 ? 7 : 500 + index,
  definition: { gameKey: `game-${index}`, legacyGemId: index === 0 ? null : 7 + index },
  level: 1, slots: [], sameCardShards: "0",
}));
const deck = Array.from({ length: 10 }, (_, index) => 7 + index);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.token = "test-jwt";
  mocks.user.chainId = "soneium-testnet";
  mocks.legacyDeck.mockResolvedValue([]);
  mocks.userOrders.mockResolvedValue({ orders: [] });
  mocks.owned.mockResolvedValue(owned);
  mocks.save.mockResolvedValue({ deck, deckRevision: 4 });
});
afterEach(cleanup);

test.each([undefined, 3])("loads owned cards and safely saves with deckRevision %s", async (deckRevision) => {
  if (deckRevision === undefined) {
    mocks.owned.mockResolvedValue(owned.map((card, index) => ({
      ...card, definition: { ...card.definition, legacyGemId: 7 + index },
    })));
  }
  mocks.deck.mockResolvedValue({ deck, deckRevision });
  render(<DeckPage />);
  await waitFor(() => expect(screen.getByTestId("collection").textContent).toBe(JSON.stringify(
    owned.map((card, index) => ({ id: 7 + index, quantity: 1, metadata: { name: card.definition.gameKey, image: "", description: "" } })),
  )));
  expect(mocks.owned).toHaveBeenCalledExactlyOnceWith("test-jwt");
  expect(mocks.deck.mock.invocationCallOrder[0]).toBeLessThan(mocks.owned.mock.invocationCallOrder[0]);
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledExactlyOnceWith("test-jwt", deckRevision === undefined
    ? { gems: deck }
    : { userCardIds: owned.map((card) => card.id), expectedRevision: deckRevision }));
});

test.each([null, 104])("wallet counts owned cards and uses the first card's display id (%s)", async (legacyGemId) => {
  mocks.owned.mockResolvedValue([{ ...owned[0], definition: { gameKey: "first", legacyGemId } }, owned[1]]);
  render(<WalletInfo />);
  await screen.findByText("2 cards");
  expect(screen.getByAltText("card").getAttribute("src")).toBe(legacyGemId === null
    ? "/img/card-img/007_00.png" : "/img/card-img/004_01.png");
});

test("wallet renders no thumbnail for an empty collection", async () => {
  mocks.owned.mockResolvedValue([]);
  render(<WalletInfo />);
  await waitFor(() => expect(mocks.owned).toHaveBeenCalledExactlyOnceWith("test-jwt"));
  expect(screen.getByText("0 cards")).toBeTruthy();
  expect(screen.queryByAltText("card")).toBeNull();
});

vi.mock("../src/lib/chainUtils", () => ({}));
vi.mock("../src/hooks/useTradeOrder", () => ({
  useCreateTradeOrder: () => ({}), useAcceptTradeOrder: () => ({}),
}));
vi.mock("../src/components/Header", () => ({ Header: () => null }));
vi.mock("../src/components/TradeFilters", () => ({ TradeFilters: () => null }));
vi.mock("../src/components/TabNavigation", () => ({
  TabNavigation: ({ setActiveTab }: any) => <button onClick={() => setActiveTab("market")}>Market</button>,
}));
vi.mock("../src/components/TradeCard", () => ({
  TradeCard: ({ youGet, youGive }: any) => <output data-testid="trade">{JSON.stringify({ youGet, youGive })}</output>,
}));
vi.mock("../src/components/ChooseCardModal", () => ({
  ChooseCardModal: ({ isOpen, availableCards, onConfirm, onClose }: any) => isOpen ? <>
    <output data-testid="choices">{JSON.stringify(availableCards)}</output>
    <button onClick={() => { onConfirm(availableCards[0]); onClose(); }}>Select first</button>
  </> : null,
}));

const tradeData = { orderId: "1", originalOrder: {
  orderId: "1", offeredTokenId: 2, wantedTokenIds: [7, 104], owner: "0xowner", status: "active",
} };

function renderTrade(kind: string, isOpen = true) {
  return kind === "create"
    ? <CreateTradeModal isOpen={isOpen} onClose={() => {}} />
    : <DetailTradeModal isOpen={isOpen} onClose={() => {}} tradeData={tradeData} />;
}

test.each(["create", "detail"])("%s trade uses legacy ids, unit quantities, and excludes cards without legacy tokens", async (kind) => {
  mocks.owned.mockResolvedValue([owned[0], { ...owned[1], definition: { gameKey: "legacy", legacyGemId: 104 } }]);
  render(renderTrade(kind));
  await waitFor(() => expect(mocks.owned).toHaveBeenCalledExactlyOnceWith("test-jwt"));
  fireEvent.click(screen.getAllByRole("button", { name: "Choose" })[0]);
  await waitFor(() => expect(JSON.parse(screen.getByTestId("choices").textContent!)).toEqual([
    { id: "104", name: "Card #104", image: "/img/card-img/004_01.png", quantity: 1, ...(kind === "detail" ? { owned: true } : {}) },
  ]));
  if (kind === "create") {
    fireEvent.click(screen.getByRole("button", { name: "Select first" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose" }));
    const choices = JSON.parse(screen.getByTestId("choices").textContent!);
    expect(choices).toHaveLength(23);
    expect(choices[0]).toMatchObject({ id: "101", name: "Card #101" });
  }
});

test.each(["wallet", "create", "detail"])("%s resets cards on token changes and ignores late responses", async (kind) => {
  let resolveOld!: (cards: OwnedCard[]) => void;
  mocks.owned.mockImplementationOnce(() => new Promise<OwnedCard[]>(resolve => { resolveOld = resolve; }));
  const view = () => kind === "wallet" ? <WalletInfo /> : renderTrade(kind);
  const { rerender } = render(view());
  mocks.user.token = "next-jwt";
  mocks.owned.mockResolvedValue([]);
  rerender(view());
  await waitFor(() => expect(mocks.owned).toHaveBeenLastCalledWith("next-jwt"));
  await act(async () => { resolveOld(owned); });
  if (kind === "wallet") {
    expect(screen.getByText("0 cards")).toBeTruthy();
    expect(screen.queryByAltText("card")).toBeNull();
  } else {
    fireEvent.click(screen.getAllByRole("button", { name: "Choose" })[0]);
    expect(JSON.parse(screen.getByTestId("choices").textContent!)).toEqual([]);
  }
});

test("market names tokens and refetches on chain changes without waiting for deck loading", async () => {
  let resolveDeck!: (deck: number[]) => void;
  mocks.legacyDeck.mockImplementationOnce(() => new Promise<number[]>(resolve => { resolveDeck = resolve; }));
  mocks.activeOrders.mockResolvedValue({ orders: [tradeData.originalOrder] });
  const { rerender } = render(<PlatformPage />);
  fireEvent.click(screen.getByRole("button", { name: "Market" }));
  await screen.findByTestId("trade");
  expect(JSON.parse(screen.getByTestId("trade").textContent!)).toMatchObject({
    youGet: { name: "Card #2", quantity: 1 }, youGive: [{ name: "Card #7" }, { name: "Card #104" }],
  });
  expect(mocks.activeOrders).toHaveBeenCalledExactlyOnceWith({ page: 1, limit: 50, chain_id: "soneium-testnet" });
  await act(async () => { resolveDeck([]); });
  expect(mocks.activeOrders).toHaveBeenCalledTimes(1);
  mocks.user.chainId = "avax-fuji";
  rerender(<PlatformPage />);
  await waitFor(() => expect(mocks.activeOrders).toHaveBeenCalledTimes(2));
  expect(mocks.activeOrders).toHaveBeenLastCalledWith({ page: 1, limit: 50, chain_id: "avax-fuji" });
});

test("wallet clears the previous account's cards while the next account loads", async () => {
  const { rerender } = render(<WalletInfo />);
  await screen.findByText("10 cards");
  mocks.owned.mockImplementationOnce(() => new Promise(() => {}));
  mocks.user.token = "next-jwt";
  rerender(<WalletInfo />);
  expect(screen.getByText("0 cards")).toBeTruthy();
  expect(screen.queryByAltText("card")).toBeNull();
});


test("legacy deck excludes owned cards without a legacy gem id", async () => {
  mocks.deck.mockResolvedValue({ deck, deckRevision: undefined });
  render(<DeckPage />);
  await waitFor(() => expect(JSON.parse(screen.getByTestId("collection").textContent!)).toEqual(
    owned.slice(1).map(card => ({
      id: card.definition.legacyGemId, quantity: 1,
      metadata: { name: card.definition.gameKey, image: "", description: "" },
    })),
  ));
});

test.each(["create", "detail"])("%s retains owned cards on reopening and failed refetch", async (kind) => {
  mocks.owned.mockResolvedValue([{ ...owned[1], definition: { gameKey: "legacy", legacyGemId: 104 } }]);
  const { rerender } = render(renderTrade(kind));
  fireEvent.click(screen.getAllByRole("button", { name: "Choose" })[0]);
  await waitFor(() => expect(JSON.parse(screen.getByTestId("choices").textContent!).length).toBeGreaterThan(0));
  const previous = screen.getByTestId("choices").textContent;
  rerender(renderTrade(kind, false));
  let rejectRefetch!: (error: Error) => void;
  mocks.owned.mockImplementationOnce(() => new Promise((_, reject) => { rejectRefetch = reject; }));
  rerender(renderTrade(kind));
  expect(screen.getByTestId("choices").textContent).toBe(previous);
  await act(async () => { rejectRefetch(new Error("Refetch failed")); });
  expect(screen.getByTestId("choices").textContent).toBe(previous);
});

test.each(["create", "detail"])("%s clears the previous account's selected cards", async (kind) => {
  mocks.owned.mockResolvedValue([{ ...owned[1], definition: { gameKey: "legacy", legacyGemId: 104 } }]);
  const { rerender } = render(renderTrade(kind));
  fireEvent.click(screen.getAllByRole("button", { name: "Choose" })[0]);
  await waitFor(() => expect(JSON.parse(screen.getByTestId("choices").textContent!).length).toBeGreaterThan(0));
  fireEvent.click(screen.getByRole("button", { name: "Select first" }));
  if (kind === "create") {
    fireEvent.click(screen.getByRole("button", { name: "Choose" }));
    fireEvent.click(screen.getByRole("button", { name: "Select first" }));
  }
  expect(screen.getAllByRole("img").length).toBeGreaterThan(kind === "create" ? 1 : 0);
  mocks.user.token = "next-jwt";
  mocks.owned.mockImplementationOnce(() => new Promise(() => {}));
  rerender(renderTrade(kind));
  expect(screen.queryByAltText("Card #104")).toBeNull();
  if (kind === "create") {
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Choose" })).toHaveLength(2);
  } else {
    expect(screen.getByRole("button", { name: "Choose" })).toBeTruthy();
  }
});
