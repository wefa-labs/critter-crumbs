import { ConnectionController } from "@reown/appkit-controllers";
import { ReownPicker } from "./reown-picker.js";
import { base, baseSepolia } from "@reown/appkit/networks";
import { EthereumProvider } from "@walletconnect/ethereum-provider";
import { copy } from "@critter-crumbs/shared";
import type { AccountOption, AccountProvider, BaseChainId } from "@critter-crumbs/core";
import {
  walletConnectOption,
  type WalletConnectConnection,
  type WalletConnectPicker,
} from "./walletconnect.js";

const signingMethods = ["personal_sign", "eth_signTypedData_v4"];
const sessionPrefixKey = "critter-crumbs:walletconnect-session";
type Provider = Awaited<ReturnType<typeof EthereumProvider.init>>;

export async function loadWalletConnect(
  projectId: string,
  chainId: BaseChainId,
  injected: AccountProvider,
  waiting: (option: AccountOption) => void
): Promise<WalletConnectPicker> {
  const origin = window.location.origin;
  const network = chainId === base.id ? base : baseSepolia;
  const metadata = {
    name: copy["app.name"],
    description: copy["app.tagline"],
    url: origin,
    icons: [`${origin}/icons/critter-192.png`],
  };
  const picker = new ReownPicker({ projectId, networks: [network], metadata });
  let deadline: number | undefined;
  try {
    await Promise.race([
      picker.ready(),
      new Promise<never>((_, reject) => {
        deadline = window.setTimeout(() => reject(new Error("AppKit did not start")), 10000);
      }),
    ]);
  } finally {
    window.clearTimeout(deadline);
  }
  const init = (customStoragePrefix: string) =>
    EthereumProvider.init({
      projectId,
      customStoragePrefix,
      metadata,
      showQrModal: false,
      telemetryEnabled: false,
      chains: [chainId],
      methods: signingMethods,
      events: ["accountsChanged", "chainChanged"],
      optionalChains: [chainId],
      optionalMethods: [
        "eth_sendTransaction",
        "wallet_switchEthereumChain",
        "wallet_addEthereumChain",
      ],
    });
  const sessions = new Map<string, { provider: Provider; connection: WalletConnectConnection }>();

  function savedPrefix(key: string) {
    try {
      const stored = localStorage.getItem(key);
      return stored && /^[0-9a-f-]{36}$/.test(stored) ? stored : undefined;
    } catch {
      return undefined;
    }
  }

  function usableSession(provider: Provider) {
    const { session } = provider;
    return (
      session &&
      Object.values(session.namespaces).some(
        (namespace) =>
          namespace.accounts.some((account) => account.startsWith(`eip155:${chainId}:`)) &&
          signingMethods.every((method) => namespace.methods.includes(method))
      )
    );
  }
  return {
    async pair() {
      const choice = await picker.choose(await injected.discover(), pairRemote);
      if ("transport" in choice) {
        waiting(walletConnectOption);
        return choice;
      }
      waiting(choice);
      return injected.connect(choice);
    },
  };
  async function pairRemote(signal: AbortSignal, resume: boolean, walletId?: string) {
    // A QR pairing or a legacy prefix with no app identity cannot stand in for a named choice.
    const key = `${sessionPrefixKey}:${chainId}:${walletId ? "app:" + walletId : "qr"}`;
    const current = resume ? sessions.get(key) : undefined;
    if (current && usableSession(current.provider)) return current.connection;
    const prefix =
      !resume || current ? crypto.randomUUID() : (savedPrefix(key) ?? crypto.randomUUID());
    const provider = await init(prefix);
    if (signal.aborted) throw signal.reason;
    function forget() {
      if (savedPrefix(key) === prefix) {
        try {
          localStorage.removeItem(key);
        } catch {}
      }
    }
    const connection: WalletConnectConnection = {
      transport: provider as unknown as WalletConnectConnection["transport"],
      async disconnect() {
        if (sessions.get(key)?.provider === provider) sessions.delete(key);
        forget();
        if (provider.session) await provider.disconnect();
      },
    };
    if (usableSession(provider)) {
      sessions.set(key, { provider, connection });
      return connection;
    }
    if (provider.session) await provider.disconnect();
    if (signal.aborted) throw signal.reason;
    let paired = false;
    let topic: string | undefined, observeProposal!: () => void;
    const proposed = new Promise<void>((resolve) => {
      observeProposal = resolve;
    });
    const onUri = (uri: string) => {
      topic = /^wc:([a-f0-9]{64})@2\?/.exec(uri)?.[1];
      observeProposal();
      if (topic && !signal.aborted) ConnectionController.setUri(uri);
    };
    const discardCancelledSession = async () => {
      if (topic && provider.session?.pairingTopic === topic) await provider.disconnect();
    };
    provider.on("display_uri", onUri);
    const pending = provider.connect().finally(observeProposal);
    try {
      const cancelled = new Promise<never>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        if (signal.aborted) reject(signal.reason);
      });
      await Promise.race([pending, cancelled]);
      if (!usableSession(provider)) throw new Error("Connection cannot sign on the selected chain");
      sessions.set(key, { provider, connection });
      try {
        localStorage.setItem(key, prefix);
      } catch {}
      paired = true;
      return connection;
    } finally {
      if (signal.aborted) {
        // The relay may settle an abandoned proposal later. Its provider owns a separate SDK
        // storage namespace so cleanup cannot disconnect a subsequent choice.
        forget();
        void proposed.then(async () => {
          provider.removeListener("display_uri", onUri);
          if (!topic) return;
          await provider.signer.client.core.pairing.disconnect({ topic }).catch(() => {});
          await discardCancelledSession().catch(() => {});
        });
        void pending.then(discardCancelledSession, () => {}).catch(() => {});
      } else {
        provider.removeListener("display_uri", onUri);
        if (!paired) await connection.disconnect().catch(() => {});
      }
      if (!paired) ConnectionController.resetUri();
    }
  }
}
