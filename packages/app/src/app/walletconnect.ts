import {
  connectEip1193Account,
  type Account,
  type AccountOption,
  type AccountProvider,
  type BaseChainId,
} from "@critter-crumbs/core";
import { copy } from "@critter-crumbs/shared";
import { walletConnectOptionId } from "./connect-option.js";

export const walletConnectOption = {
  id: walletConnectOptionId,
  name: copy["connect.walletConnect"],
};

export interface WalletConnectConnection {
  transport: Parameters<typeof connectEip1193Account>[0];
  disconnect(): Promise<void>;
}
export interface WalletConnectPicker {
  pair(): Promise<Account | WalletConnectConnection>;
}

export function createWalletConnectAccountProvider(
  load: () => Promise<WalletConnectPicker>,
  chainId: BaseChainId
): AccountProvider & { picker: AccountOption } {
  let connection: Promise<WalletConnectPicker> | undefined;
  const accounts = new WeakMap<WalletConnectConnection, number>();
  return {
    picker: walletConnectOption,
    async discover() {
      return [walletConnectOption];
    },
    async connect(choice) {
      if (choice.id !== walletConnectOption.id) throw new Error("Unknown account provider");
      connection ??= load().catch((error) => {
        connection = undefined;
        throw error;
      });
      const remote = await (await connection).pair();
      if ("signMessage" in remote) return remote;
      accounts.set(remote, (accounts.get(remote) ?? 0) + 1);
      const release = async () => {
        const remaining = accounts.get(remote)! - 1;
        if (remaining) accounts.set(remote, remaining);
        else {
          accounts.delete(remote);
          await remote.disconnect().catch(() => {});
        }
      };
      try {
        return await connectEip1193Account(remote.transport, chainId, "walletconnect", release);
      } catch (error) {
        await release();
        throw error;
      }
    },
  };
}
