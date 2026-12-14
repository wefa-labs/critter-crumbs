import { AppKit } from "@reown/appkit";
import { PACKAGE_VERSION } from "@reown/appkit/constants";
import {
  ApiController,
  ConnectionController,
  CoreHelperUtil,
  EventsController,
  RouterController,
  StorageUtil,
  TelemetryController,
} from "@reown/appkit-controllers";
import type { AccountOption } from "@critter-crumbs/core";
import { copy } from "@critter-crumbs/shared";
import { optionPicture } from "./connect-option.js";
import type { WalletConnectConnection } from "./walletconnect.js";

type Options = ConstructorParameters<typeof AppKit>[0];
const { fetchUsage, _fetchWalletImage: fetchImage } = ApiController;

// In 1.8.19 the connector list reads recommended apps but subscribes to the
// explorer list. Publish the same public results there as names and icons arrive.
function refreshDirectory() {
  ApiController.state.explorerFilteredWallets = [...ApiController.state.recommended];
}

// A restored session emits no display_uri. The browser sign client still
// needs the chosen app's link, which AppKit stores separately from the session.
function canResumePairing() {
  if (!CoreHelperUtil.isMobile()) return true;
  const wallet = RouterController.state.data?.wallet;
  if (!wallet?.mobile_link) return false;
  const saved = StorageUtil.getWalletConnectDeepLink();
  const { href } = CoreHelperUtil.formatNativeUrl(wallet.mobile_link, "");
  if (!saved || saved.name !== wallet.name || saved.href !== href) return false;
  ConnectionController.setWcLinking({ name: wallet.name, href });
  return true;
}

// The full Connect view needs a chain adapter. Use AppKit's built-in EVM adapter for
// presentation only. The account provider owns the one relay client and its storage.
export class ReownPicker extends AppKit {
  protected override async initialize(options: Options) {
    // In 1.8.19 analytics:false still queues initialization, success and impressions with the page URL.
    TelemetryController.disable();
    EventsController.sendEvent = () => {};
    EventsController.sendWalletImpressionEvent = () => {};
    // Usage only gates email and social login here. Let AppKit apply the real
    // response when it arrives without holding up the browser's own providers.
    ApiController.fetchUsage = async () => {
      void fetchUsage();
    };
    ApiController._fetchWalletImage = async (id) => {
      void fetchImage(id).then(refreshDirectory, () => {});
    };
    this.remoteFeatures = { reownBranding: true };
    await super.initialize({ ...options, adapters: [{ namespace: "eip155" }], basic: true });
  }

  protected override async createUniversalProviderForAdapter() {}

  constructor(options: Pick<Options, "projectId" | "networks" | "metadata">) {
    super({
      ...options,
      sdkVersion: `html-core-${PACKAGE_VERSION}`,
      features: {
        analytics: false,
        email: false,
        socials: [],
        swaps: false,
        onramp: false,
        send: false,
        receive: false,
        connectorTypeOrder: ["injected", "walletConnect"],
      },
      experimental_preferUniversalLinks: true,
      themeVariables: { "--apkt-font-family": "system-ui, sans-serif" },
    });
  }

  async choose(
    options: AccountOption[],
    pair: (
      signal: AbortSignal,
      resume: boolean,
      walletId?: string
    ) => Promise<WalletConnectConnection>
  ) {
    const client = this.connectionControllerClient;
    if (!client) throw new Error("Missing connection client");
    // Ranking connectors would send the names of installed extensions to the directory.
    // AppKit memoizes even a failed directory request. Retry an empty list on the next press.
    const directory =
      ApiController.state.promises.recommendedWallets && !ApiController.state.recommended.length
        ? ApiController.fetchRecommendedWallets()
        : ApiController.prefetch({
            fetchConnectorImages: false,
            fetchNetworkImages: false,
            fetchWalletRanks: false,
          });
    void directory.then(refreshDirectory, () => {});
    this.setConnectors([
      { id: "walletConnect", type: "WALLET_CONNECT", name: "WalletConnect", chain: "eip155" },
      ...options.map((option) => {
        const imageUrl = optionPicture(option);
        return {
          id: "browser:" + option.id,
          type: "ANNOUNCED" as const,
          name: option.name,
          chain: "eip155" as const,
          ...(imageUrl ? { imageUrl } : {}),
        };
      }),
    ]);
    const controller = new AbortController();
    const { signal } = controller;
    const root = document.getElementById("root");
    const confirmation = document.querySelector<HTMLDialogElement>("dialog:modal");
    // AppKit handles Escape on keydown. Its browser default would also dismiss
    // the confirmation restored during the same event.
    function keepConfirmation(event: KeyboardEvent) {
      if (event.key === "Escape") event.preventDefault();
    }
    let stopWatching = () => {};
    let stopRouting: (() => void) | undefined;
    ConnectionController.resetUri();
    ConnectionController.setWcLinking(undefined);
    ConnectionController.setRecentWallet(undefined);
    try {
      return await new Promise<AccountOption | WalletConnectConnection>((resolve, reject) => {
        let opened = false;
        stopWatching = this.subscribeState(({ open }) => {
          if (open && !opened) {
            opened = true;
            // A native modal makes everything outside it inert, including AppKit.
            confirmation?.close();
            if (confirmation) window.addEventListener("keydown", keepConfirmation, true);
            if (root) root.inert = true;
            requestAnimationFrame(() => {
              if (signal.aborted) return;
              const card = document
                .querySelector("w3m-modal")
                ?.shadowRoot?.querySelector<HTMLElement>("wui-card");
              if (!card) {
                reject(new Error("Connection picker unavailable"));
                return;
              }
              card.setAttribute("aria-label", copy["connect.title"]);
              card.focus();
            });
          } else if (!open && opened) controller.abort();
        });
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
        client.connectExternal = async ({ id }) => {
          const option = options.find((option) => "browser:" + option.id === id);
          if (option) resolve(option);
          else reject(new Error("Unknown browser provider"));
          return undefined;
        };
        client.connectWalletConnect = async () => {
          if (RouterController.state.view !== "ConnectingWalletConnect" || stopRouting) return;
          stopRouting = RouterController.subscribeKey("view", (view) => {
            if (view !== "ConnectingWalletConnect") controller.abort();
          });
          try {
            // Settle AppKit's request on close even if transport initialization is still pending.
            // Otherwise a late response can close a newly opened picker.
            const session = await Promise.race([
              pair(signal, canResumePairing(), RouterController.state.data?.wallet?.id),
              new Promise<void>((done) =>
                signal.addEventListener("abort", () => done(), { once: true })
              ),
            ]);
            if (!session || signal.aborted) return;
            if (!ConnectionController.state.wcLinking) StorageUtil.deleteWalletConnectDeepLink();
            ConnectionController.finalizeWcConnection();
            resolve(session);
          } catch (error) {
            reject(error);
          }
        };
        void this.open({ view: "Connect" }).catch(reject);
      });
    } finally {
      stopWatching();
      stopRouting?.();
      window.removeEventListener("keydown", keepConfirmation, true);
      if (root) root.inert = false;
      await this.close();
      if (confirmation?.isConnected && !confirmation.open) confirmation.showModal();
    }
  }
}
