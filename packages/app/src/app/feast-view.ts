import type {
  BurrowHome,
  Feast,
  FeastClock,
  FeastKind,
  ParticipantName,
  Phase,
  ResultView,
  Statement,
  Target,
} from "@critter-crumbs/shared";
import type { MusicTrack } from "../audio/index.js";
import { screenMusic } from "./screen-music.js";
export interface PublicFeast extends FeastClock, Partial<ResultView> {
  home?: BurrowHome | null;
  id: string;
  burrowName: string;
  title: string;
  context: string;
  kind: FeastKind;
  aggregatePublic: boolean;
  targets: Target[];
  portraits: { targetId: string; variant: number }[];
  phase: Phase;
  serverNow: number;
}
export interface MemberFeast extends Feast, ResultView {
  home?: BurrowHome | null;
  burrowName: string;
  portraits: PublicFeast["portraits"];
  phase: Phase;
  serverNow: number;
  participantNames: ParticipantName[];
  statements: Statement[];
  participation: { written: string[]; scattered: string[] };
  ownBallotUids: string[];
  ownReceipts: { uid: string; seq: string }[];
}
export const isMemberFeast = (feast: PublicFeast | MemberFeast): feast is MemberFeast =>
  "participants" in feast;
export const portraitVariant = (feast: PublicFeast, target: Target) =>
  feast.portraits.find((portrait) => portrait.targetId === target.id)?.variant ?? 0;

/** Presentation state only; the scatter session still owns signing, receipts and replacement. */
export type GameScreenState =
  | "reveal"
  | "scatter"
  | "reading"
  | "done"
  | "scattered"
  | "signing"
  | "saving"
  | "rejected"
  | "failed"
  | "closed"
  | "waiting"
  | "key"
  | "feast"
  | "feasted"
  | "results"
  | "nobody"
  | "unreadable"
  | "tie"
  | "givers"
  | "recording"
  | "recorded"
  | "public";
export interface GameViewInput {
  phase: Phase;
  remaining: number;
  receipt?: boolean;
  dirty?: boolean;
  reveal?: boolean;
  reading?: boolean;
  signing?: boolean;
  saving?: boolean;
  failure?: "rejected" | "failed" | "closed";
  opened?: boolean;
  playing?: boolean;
  keyPending?: boolean;
  resultState?: "nobody" | "unreadable" | "tie" | "givers" | "recording" | "recorded";
  resultsOpen?: boolean;
}
export function gameView(input: GameViewInput) {
  const editable = input.phase === "scattering" && input.failure !== "closed";
  const state: GameScreenState = !editable
    ? input.failure === "closed"
      ? "closed"
      : input.opened
        ? input.playing
          ? "feast"
          : input.resultsOpen === false &&
              input.resultState !== "nobody" &&
              input.resultState !== "unreadable"
            ? "feasted"
            : (input.resultState ?? "results")
        : input.keyPending
          ? "key"
          : "waiting"
    : input.saving
      ? "saving"
      : input.signing
        ? "signing"
        : (input.failure ??
          (input.reveal
            ? "reveal"
            : input.receipt && !input.dirty
              ? "scattered"
              : input.reading
                ? "reading"
                : input.remaining === 0
                  ? "done"
                  : "scatter"));
  return {
    state,
    editable,
    // Reading can continue while the dock confirms the latest saved scatter.
    reading: state === "reading" || (state === "scattered" && !!input.reading),
    results: isResultState(state),
    remaining: input.remaining,
  };
}

export const isResultState = (state: GameScreenState) =>
  ["results", "nobody", "unreadable", "tie", "givers", "recording", "recorded", "public"].includes(
    state
  );

export const scatterFailure = { closed: "closed", rejected: "rejected", failed: "failed" } as const;
export type ScatterFailure = keyof typeof scatterFailure;
/** Errors from a confirmation that are the app's own notices, not a state of the scatter screen. */
const appNotices = [
  "err.saveUnverified",
  "err.notParticipant",
  "err.sessionExpired",
  "scatter.submit.help",
];
const rejections = [
  "scatter.sign.rejected",
  "scatter.sign.locked",
  "scatter.sign.otherAccount",
  "scatter.sign.expired",
] as const;
export type Rejection = (typeof rejections)[number];
/**
 * The state a failed confirmation leaves the scatter screen in (flow 39–41): scattering closed, the scatter
 * not signed (a rejection), or a save that could not be made. A scatter saved but not yet confirmed, a reconnect (401) and the app's
 * own notices leave the screen as it was, and their message reaches the app's alert unchanged.
 */
export function scatterFailureOf(
  copyId: string | undefined,
  status: number | undefined
): ScatterFailure | undefined {
  if (status === 401 || (copyId && appNotices.includes(copyId))) return undefined;
  if (copyId === "scatter.closed") return scatterFailure.closed;
  if (rejections.some((id) => id === copyId)) return scatterFailure.rejected;
  return scatterFailure.failed;
}

/** The results' own states: no crumbs counted because nobody scattered, or because no scatter saved could be read at the feast (QA copy-01); who gave what. */
export const resultStates = {
  nobody: "nobody",
  unreadable: "unreadable",
  givers: "givers",
} as const;

/**
 * The music under a feast's pages outside the game: the launcher's for someone who is not in the burrow, the town square
 * while the feast is set up or gathered for, or was cancelled or void. Undefined leaves playing whatever was: while the
 * page loads, and wherever a game screen shows, since those name their own (game/composition.ts).
 */
export function feastPageMusic(
  feast: PublicFeast | MemberFeast | null,
  phase: Phase | undefined,
  connected: boolean
): MusicTrack | undefined {
  if (!feast || phase !== feast.phase) return undefined;
  if (phase === "cancelled" || phase === "void") return screenMusic.burrow;
  if (!isMemberFeast(feast))
    return phase === "feast" && feast.aggregatePublic ? undefined : screenMusic.launcher;
  if (!connected) return screenMusic.launcher;
  return phase === "draft" || phase === "gathering" ? screenMusic.gathering : undefined;
}

/** Each state by name, for the screens that pick one. */
export const gameStates = {
  reveal: "reveal",
  scatter: "scatter",
  reading: "reading",
  done: "done",
  scattered: "scattered",
  signing: "signing",
  saving: "saving",
  rejected: "rejected",
  failed: "failed",
  closed: "closed",
  waiting: "waiting",
  key: "key",
  feast: "feast",
  feasted: "feasted",
  results: "results",
  nobody: "nobody",
  unreadable: "unreadable",
  tie: "tie",
  givers: "givers",
  recording: "recording",
  recorded: "recorded",
  public: "public",
} as const satisfies Record<GameScreenState, GameScreenState>;
/** After the feast: the results open, who gave what, or the results folded back into the bar. */
export const resultsViews = { results: "results", givers: "givers", closed: "closed" } as const;
export type ResultsView = keyof typeof resultsViews;

/** Reading from the reveal: a bubble opens its own critter's statement (`?at=`), Start reading the first. */
export const readPath = (feastId: string, at?: number) =>
  `/feasts/${feastId}/read${at === undefined ? "" : `?at=${at}`}`;
export function readingAt(search: string, count: number) {
  const at = Number(new URLSearchParams(search).get("at"));
  return Number.isInteger(at) && at >= 0 && at < count ? at : 0;
}
