import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { CreateTradeModal } from "../src/components/CreateTradeModal";
import { DetailTradeModal } from "../src/components/DetailTradeModal";

const mocks = vi.hoisted(() => ({
  user: { token: "first-account" },
  owned: vi.fn(),
  create: vi.fn(),
  accept: vi.fn(),
}));
vi.mock("../src/context/UserContext", () => ({ useUser: () => ({ user: mocks.user }) }));
vi.mock("wagmi", () => ({ useAccount: () => ({}) }));
vi.mock("../src/lib/chainUtils", () => ({}));
vi.mock("@privy-io/react-auth", () => ({
  usePrivy: () => ({}), useWallets: () => ({ wallets: [] }),
}));
vi.mock("../src/api/auraServer", () => ({
  getOwnedCards: mocks.owned,
  getUserDeck: vi.fn().mockResolvedValue([]),
  getUserTradeOrders: vi.fn().mockResolvedValue({ orders: [] }),
}));
vi.mock("../src/hooks/useTradeOrder", () => ({
  useCreateTradeOrder: () => ({ createTradeOrder: mocks.create }),
  useAcceptTradeOrder: () => ({ acceptTradeOrder: mocks.accept }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.token = "first-account";
  mocks.owned.mockImplementation(async (token: string) => [{
    definition: { legacyGemId: token === "first-account" ? 104 : 7 },
  }]);
});
afterEach(cleanup);

test.each(["create", "detail"])("%s clears the real chooser's highlighted card on token change", async (kind) => {
  const view = () => kind === "create"
    ? <CreateTradeModal isOpen onClose={() => {}} />
    : <DetailTradeModal isOpen onClose={() => {}} tradeData={{
      orderId: "1", originalOrder: {
        orderId: "1", offeredTokenId: 2, wantedTokenIds: [104, 7], owner: "0xowner", status: "active",
      },
    }} />;
  const { rerender } = render(view());
  fireEvent.click(screen.getAllByRole("button", { name: "Choose" })[0]);
  fireEvent.click(await screen.findByRole("button", { name: /Card #104/ }));
  expect((screen.getByRole("button", { name: /^Confirm$/ }) as HTMLButtonElement).disabled).toBe(false);

  mocks.user.token = "second-account";
  rerender(view());
  expect(screen.queryByRole("heading", { name: "Choose a Card" })).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: "Choose" })[0]);
  await screen.findByRole("button", { name: /Card #7/ });
  const confirm = screen.getByRole("button", { name: /^Confirm$/ });
  expect((confirm as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(confirm);
  expect(screen.queryByAltText("Card #104")).toBeNull();
  expect(screen.getByRole("heading", { name: "Choose a Card" })).toBeTruthy();
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.accept).not.toHaveBeenCalled();
});
