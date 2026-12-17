import { nightfall } from "../game/nightfall.js";
import { phaseAt } from "@critter-crumbs/core";
import type {
  BurrowHome,
  CopyId,
  FeastClock,
  MemberRemoval,
  Phase,
  Profile,
} from "@critter-crumbs/shared";
import type { MemberFeast } from "./feast-view.js";
import type { RowFace } from "./place-screen.js";
import { displayName, shortAddress } from "./ui.js";

/** A member as the burrow's view gives them: their profile, and when they joined and left. A pre-added member has not joined. */
export interface BurrowMember extends Profile {
  membershipVersion: number;
  joinedAt: number | null;
  leftAt: number | null;
}
/** A feast as the burrow's view lists it. `participants` is empty until scattering opens and freezes them. */
export interface BurrowFeast extends FeastClock {
  id: string;
  title: string;
  participantsFrozenAt: number | null;
  participants: string[];
}
/** The burrow as `GET /api/burrows/:id` gives it to a member. Drafts are listed only to the member who made them. */
export interface BurrowView {
  home?: BurrowHome | null;
  id: string;
  name: string;
  createdBy: string;
  removals: MemberRemoval[];
  serverNow: number;
  members: BurrowMember[];
  feasts: BurrowFeast[];
}

export function burrowSky(view: BurrowView, now: number) {
  const next = feastsUnderWay(view.feasts, now).find(({ phase }) => phase === "scattering");
  return { home: view.home, night: next ? nightfall(next.feast, now) : 0 };
}

export const sameAddress = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** The members a burrow has now, pre-added ones among them; those who left or were removed are its past members. */
export const activeMembers = (view: BurrowView) =>
  view.members.filter((member) => member.leftAt === null);
/** The burrow's members in its own order, with you last, so that on its floor you stand at its right (burrow-scenes.ts, burrowFloor). */
export const youLast = (members: readonly BurrowMember[], you: string) => [
  ...members.filter((member) => !sameAddress(member.address, you)),
  ...members.filter((member) => sameAddress(member.address, you)),
];

export type OpenPhase = "gathering" | "scattering";
const isOpen = (phase: Phase): phase is OpenPhase =>
  phase === "gathering" || phase === "scattering";
export interface UnderWay {
  feast: BurrowFeast;
  phase: OpenPhase;
  closes: number;
}
/** The burrow's feasts under way at `now`, gathering or scattering, the one that closes next first. */
export function feastsUnderWay(feasts: readonly BurrowFeast[], now: number): UnderWay[] {
  return feasts
    .flatMap((feast) => {
      const phase = phaseAt(feast, now);
      return isOpen(phase)
        ? [
            {
              feast,
              phase,
              closes: phase === "gathering" ? feast.gatheringEndsAt : feast.scatteringEndsAt,
            },
          ]
        : [];
    })
    .sort((a, b) => a.closes - b.closes);
}
/** The phase of each of the burrow's feasts at `now`, as one key: it changes when a deadline passes. */
export const phasesKey = (feasts: readonly FeastClock[], now: number) =>
  feasts.map((feast) => phaseAt(feast, now)).join();
/** The burrow's other feasts, the latest first: a creator's drafts, and those that have feasted, been cancelled or ended. */
export const otherFeasts = (feasts: readonly BurrowFeast[], now: number) =>
  feasts
    .filter((feast) => !isOpen(phaseAt(feast, now)))
    .sort((a, b) => b.scatteringEndsAt - a.scatteringEndsAt);
/** The day a feast's row gives: when scattering closed, for one that feasted; else when its gathering closed, or would. */
export const feastDay = (feast: FeastClock, phase: Phase) =>
  phase === "feast" ? feast.scatteringEndsAt : feast.gatheringEndsAt;
/** A day as a feast's row gives it, "Sat 12 Apr", and as the membership history does, "2 Sep", each in the viewer's own way. Formatting reads no clock. */
export const weekdayDate = (at: number) =>
  new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" }).format(
    at
  );
export const shortDate = (at: number) =>
  new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(at);

/** One critter in a feast's progress: whose, and whether they have done this phase's part. */
export interface Progress {
  address: string;
  done: boolean;
}
/**
 * Who has done the feast's work so far, as the burrow sees it (PRD R5 and P3). While scattering, everyone taking part,
 * in the order the feast froze them, and whether they have scattered. While gathering a people feast, everyone it has
 * a critter for, and whether their statement is written. An options feast's statements are its creator's to write, so
 * while it gathers there is nobody's progress to show.
 */
export function feastProgress(
  feast: Pick<MemberFeast, "kind" | "participants" | "participation" | "targets">,
  phase: OpenPhase
): Progress[] | null {
  if (phase === "scattering")
    return feast.participants.map((address) => ({
      address,
      done: feast.participation.scattered.some((scatterer) => sameAddress(scatterer, address)),
    }));
  if (feast.kind !== "people") return null;
  return feast.targets.flatMap((target) =>
    target.ownerAddress
      ? [{ address: target.ownerAddress, done: feast.participation.written.includes(target.id) }]
      : []
  );
}
/**
 * Each critter in a feast's progress as a face for FaceRow (place-screen.tsx): the burrow's member, by name and drawing,
 * or the short address of one the burrow no longer lists.
 */
export const progressFaces = (
  progress: readonly Progress[],
  members: readonly BurrowMember[]
): RowFace[] =>
  progress.map(({ address, done }) => {
    const member = members.find((one) => sameAddress(one.address, address));
    return {
      key: address,
      address,
      variant: member?.variant ?? 0,
      name: member ? displayName(member) : shortAddress(address),
      done,
    };
  });
/**
 * The action on a feast's card, which leads to the feast's page: Scatter crumbs while scattering, for those taking
 * part, and nothing for a member who joined after the set froze (they are in the next feast); while gathering, your
 * statement in a people feast, and the option statements for the creator of an options feast, whose other members
 * have nothing to do until scattering opens. Until the feast's own view arrives, its kind and who takes part are not
 * known: a gathering feast is taken to be a people feast, and a scattering one to include you.
 */
export function feastAction(
  phase: OpenPhase,
  feast: Pick<MemberFeast, "kind" | "createdBy" | "participants"> | null,
  you: string
): CopyId | null {
  if (phase === "scattering")
    return feast?.participants.length && !feast.participants.some((one) => sameAddress(one, you))
      ? null
      : "scatter.title";
  if (!feast || feast.kind === "people") return "gathering.yours.title";
  return sameAddress(feast.createdBy, you) ? "gathering.options.title" : null;
}
