import { createAppKit } from "@reown/appkit/core";
import { base, baseSepolia } from "@reown/appkit/networks";
import { EthereumProvider } from "@walletconnect/ethereum-provider";
import { copy } from "@critter-crumbs/shared";
import type { BaseChainId } from "@critter-crumbs/core";
import type { WalletConnectConnection } from "./walletconnect.js";

const signingMethods = ["personal_sign", "eth_signTypedData_v4"];
const deepLinkChoice = "WALLETCONNECT_DEEPLINK_CHOICE";
const sessionPrefixKey = "critter-crumbs:walletconnect-session";
type Provider = Awaited<ReturnType<typeof EthereumProvider.init>>;

export interface ReownPickerState {
  open: boolean;
  cancel(): void;
}

export async function loadWalletConnect(
  projectId: string,
  chainId: BaseChainId,
  showPicker: (state: ReownPickerState | null) => void
): Promise<WalletConnectConnection> {
  const origin = window.location.origin;
  const network = chainId === base.id ? base : baseSepolia;
  const metadata = {
    name: copy["app.name"],
    description: copy["app.tagline"],
    url: origin,
    icons: [`${origin}/icons/critter-192.png`],
  };
  // AppKit renders and opens wallet links. The provider owns signing and cancellation.
  const picker = createAppKit({
    projectId,
    networks: [network],
    metadata,
    manualWCControl: true,
    features: { analytics: false, email: false, socials: [], swaps: false, onramp: false },
    experimental_preferUniversalLinks: true,
    themeVariables: { "--apkt-font-family": "system-ui, sans-serif" },
  });
  await picker.ready();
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
  let active: { provider: Provider; prefix: string } | undefined;

  function savedPrefix(prefix?: string) {
    try {
      if (prefix !== undefined) localStorage.setItem(sessionPrefixKey, prefix);
      const stored = localStorage.getItem(sessionPrefixKey);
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
  async function disconnect() {
    const connection = active;
    active = undefined;
    if (!connection) return;
    if (savedPrefix() === connection.prefix) {
      try {
        localStorage.removeItem(sessionPrefixKey);
      } catch {}
    }
    if (connection.provider.session) await connection.provider.disconnect();
  }
  return {
    get transport() {
      if (!active) throw new Error("No active connection");
      return active.provider as unknown as WalletConnectConnection["transport"];
    },
    async pair() {
      if (!active) {
        const prefix = savedPrefix() ?? crypto.randomUUID();
        active = { prefix, provider: await init(prefix) };
      }
      const connection = active;
      const { provider } = connection;
      if (usableSession(provider)) return;
      if (provider.session) await provider.disconnect();
      const controller = new AbortController();
      const signal = controller.signal;
      const cancel = () => controller.abort();
      let opened = false;
      const stopWatching = picker.subscribeState(({ open }) => {
        if (open && !opened) {
          opened = true;
          showPicker({ open: true, cancel });
        } else if (!open && opened && !usableSession(provider)) {
          cancel();
        }
      });
      let opening: ReturnType<typeof picker.open> | undefined;
      showPicker({ open: false, cancel });
      try {
        localStorage.removeItem(deepLinkChoice);
      } catch {
        // The QR code and mobile links also work with storage disabled.
      }
      let topic: string | undefined, observeProposal!: () => void;
      const proposed = new Promise<void>((resolve) => {
        observeProposal = resolve;
      });
      const onUri = (uri: string) => {
        topic = /^wc:([a-f0-9]{64})@2\?/.exec(uri)?.[1];
        observeProposal();
        if (!topic || signal.aborted || opening) return;
        opening = picker.open({ uri });
        void opening.catch((error: unknown) => controller.abort(error));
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
        if (!usableSession(provider))
          throw new Error("Connection cannot sign on the selected chain");
        savedPrefix(connection.prefix);
      } finally {
        if (signal.aborted) {
          // The relay may settle an abandoned proposal later. Its provider owns a separate SDK
          // storage namespace so cleanup cannot disconnect a subsequent choice.
          active = undefined;
          if (savedPrefix() === connection.prefix) {
            try {
              localStorage.removeItem(sessionPrefixKey);
            } catch {}
          }
          void proposed.then(async () => {
            provider.removeListener("display_uri", onUri);
            if (!topic) return;
            await provider.signer.client.core.pairing.disconnect({ topic }).catch(() => {});
            await discardCancelledSession().catch(() => {});
          });
          void pending.then(discardCancelledSession, () => {}).catch(() => {});
        } else {
          provider.removeListener("display_uri", onUri);
        }
        stopWatching();
        try {
          if (opening) {
            await opening.catch(() => {});
            await picker.close();
          }
        } finally {
          showPicker(null);
        }
      }
    },
    disconnect,
  };
}
