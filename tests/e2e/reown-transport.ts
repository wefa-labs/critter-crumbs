// The browser tests load the real AppKit UI. No proposal or signature goes to a relay.
export class EthereumProvider {
  static async init(options: {
    customStoragePrefix: string;
    chains: number[];
    showQrModal: boolean;
    telemetryEnabled: boolean;
    metadata: { url: string };
  }) {
    if (options.showQrModal || options.telemetryEnabled || options.metadata.url !== location.origin)
      throw new Error("Unexpected transport settings");
    return new EthereumProvider(options.customStoragePrefix, options.chains[0]!);
  }
  constructor(
    private prefix: string,
    private chainId: number
  ) {
    const saved = sessionStorage.getItem(prefix);
    if (saved) this.session = JSON.parse(saved);
  }
  private listeners = new Set<(uri: string) => void>();
  session?: { pairingTopic: string; app: string; namespaces: Record<string, unknown> };
  signer = { client: { core: { pairing: { disconnect: async () => {} } } } };
  on(event: string, listener: (uri: string) => void) {
    if (event === "display_uri") this.listeners.add(listener);
  }
  removeListener(_event: string, listener: (uri: string) => void) {
    this.listeners.delete(listener);
  }
  async connect() {
    const topic = "a".repeat(64);
    for (const show of this.listeners) show(`wc:${topic}@2?relay-protocol=irn`);
    await new Promise<void>((resolve) =>
      window.addEventListener("approve-pairing", () => resolve(), { once: true })
    );
    this.session = {
      pairingTopic: topic,
      app: document.body.dataset.pairedApp ?? "remote",
      namespaces: {
        eip155: {
          accounts: [`eip155:${this.chainId}:0x${"1".repeat(40)}`],
          methods: ["personal_sign", "eth_signTypedData_v4"],
        },
      },
    };
    sessionStorage.setItem(this.prefix, JSON.stringify(this.session));
  }
  async request({ method }: { method: string }) {
    if (method === "eth_requestAccounts") return ["0x" + "1".repeat(40)];
    if (method === "personal_sign") {
      document.body.dataset.signer = this.session?.app ?? "remote";
      // The browser sign client reads AppKit's link separately from the relay
      // session. A restored session can send a request without opening the app.
      const link = JSON.parse(localStorage.getItem("WALLETCONNECT_DEEPLINK_CHOICE") ?? "null");
      if (typeof link?.href === "string" && this.session) {
        const href = link.href.replace(/\/$/, "");
        window.open(`${href}/wc?requestId=1&sessionTopic=${this.session.pairingTopic}`, "_self");
      }
      await new Promise<void>((resolve) =>
        window.addEventListener("decline-signature", () => resolve(), { once: true })
      );
    }
    throw new Error("Rejected");
  }
  async disconnect() {
    sessionStorage.removeItem(this.prefix);
    if (this.session?.app) document.body.dataset.disconnected = this.session.app;
    delete this.session;
  }
}
