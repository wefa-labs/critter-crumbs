import "../styles/gallery.css";
import { AudioProvider } from "../audio/context.js";
import { createAudio } from "../audio/index.js";
import { useScenes } from "../game/scenes.js";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { WorldProvider, useTrait } from "koota/react";
import { copy, devCopy, FEAST, type DevCopyId } from "@critter-crumbs/shared";
import { Count, Feast, Pile, type GameSettings } from "../world/index.js";
import { createStageRuntime, type StageRuntime } from "../sim/stage-runtime.js";
import { GameFrame, GameScene } from "../game/parts.js";
import { ScatterMiddle } from "../game/dock.js";
import { FeastSheet, scatterSummary, SignDialog, statementSurfaces } from "../game/sheets.js";
import { Toast } from "../game/surface.js";
import { stateControls, stateToast } from "../game/composition.js";
import { Reveal } from "../app/read.js";
import { ScatterControls } from "../app/scatter.js";
import { FeastResults, WaitingScene, feastHeapGlyphs } from "../app/results.js";
import PublicResults from "../app/public-results.js";
import { RecordReceipt, ResultRecord } from "../app/result-record.js";
import { absoluteDeadline, closingLine, scatteringDeadline } from "../app/time.js";
import type { AppApi, Me } from "../app/session.js";
import {
  gameStates,
  resultsViews,
  type GameScreenState,
  type MemberFeast,
} from "../app/feast-view.js";
import type { OpenedFeast } from "../app/feast-session.js";
import { sculpted } from "../portraits/version.js";
import { Renderer } from "../app/renderer.js";
import { NoticeProvider } from "../app/notices.js";
import { browserSettings } from "../sim/settings.js";
import {
  fixtureAllocation,
  fixtureFeast,
  fixtureOpened,
  fixturePublic,
  fixtureRecord,
  galleryQuery,
  galleryUrl,
  scatteringStates,
  screenStates,
  stillFrame,
} from "./game-fixtures.js";
import { defaultScene } from "../game/art.js";

/**
 * Every core state from fixtures, through the same components the live screens render: the reveal, the waiting sheet
 * and the results are the live ones; the scattering moments and the feast's still frame are built from the same dock,
 * sheet, statement and dialog pieces over a fixture world. The allocation is the review pages' own (game-fixtures.ts).
 */
const animated = sculpted && new URLSearchParams(location.search).get("critters") === "spirits";
const settings: GameSettings = animated
  ? { ...browserSettings(window).settings, effects: false, music: false }
  : {
      effects: false,
      music: false,
      still: true,
      simple: true,
      reducedMotion: true,
    };
const quiet = () => {};
const family = sculpted && new URLSearchParams(location.search).get("cast") === "family";

export function FixtureScreen({
  state,
  count,
  scene,
}: {
  state: GameScreenState;
  count: number;
  scene: string;
}) {
  const [confirmed, setConfirmed] = useState<number[]>();
  const moment = confirmed ? gameStates.feast : state;
  const feast = useMemo(() => fixtureFeast(count, moment, family), [count, moment]);
  const opened = useMemo(() => fixtureOpened(feast, moment, confirmed), [feast, moment, confirmed]);
  const frame = (children: ReactNode, when?: string) => (
    <GameFrame
      feast={feast}
      viewer={{ address: feast.createdBy, variant: 0 }}
      onProfile={quiet}
      {...(when ? { when } : {})}
    >
      {children}
    </GameFrame>
  );
  const closes = scatteringDeadline(feast.scatteringEndsAt, feast.serverNow);
  if (state === "public")
    return (
      <GameFrame feast={feast} onConnect={quiet}>
        <PublicResults feast={fixturePublic(feast, opened)} settings={settings} announce={quiet} />
      </GameFrame>
    );
  if (state === "reveal")
    return frame(
      <Reveal
        feast={feast}
        viewer={feast.createdBy}
        settings={settings}
        announce={quiet}
        read={quiet}
      />,
      closes
    );
  if (state === "waiting" || state === "key")
    return frame(
      <WaitingScene
        feast={feast}
        settings={settings}
        announce={quiet}
        error={state === "key" ? "feast.keyNotYet" : null}
        retry={quiet}
      />
    );
  if (moment === "feast" && animated)
    return frame(
      <FeastResults
        feast={feast}
        opened={opened}
        settings={settings}
        announce={quiet}
        viewer={feast.createdBy}
        initialPlaying
      />
    );
  if (state === "feast") return frame(<FeastStill feast={feast} opened={opened} scene={scene} />);
  if (scatteringStates.includes(state))
    return frame(
      <ScatterFixture
        confirm={setConfirmed}
        state={state}
        count={count}
        scene={scene}
        feast={feast}
      />,
      closes
    );
  const record =
    state === "recording" ? (
      <ResultRecord
        feast={feast}
        result={opened.result}
        api={{} as AppApi}
        me={{ address: feast.createdBy } as Me}
        account={() => null}
        run={async () => {}}
        busy={false}
      />
    ) : state === "recorded" ? (
      <RecordReceipt record={fixtureRecord(feast, opened)} feast={feast} />
    ) : undefined;
  return frame(
    <FeastResults
      feast={feast}
      opened={opened}
      settings={settings}
      announce={quiet}
      viewer={feast.createdBy}
      initialPlaying={false}
      initialView={
        state === "feasted"
          ? resultsViews.closed
          : state === "givers"
            ? resultsViews.givers
            : resultsViews.results
      }
      {...(record ? { record } : {})}
    />
  );
}

/** The scattering moments over a fixture world: the reference allocation, Moss in focus, the dock's middle per state. */
function ScatterFixture({
  confirm,
  state,
  count,
  scene,
  feast,
}: {
  confirm: (amounts: number[]) => void;
  state: GameScreenState;
  count: number;
  scene: string;
  feast: MemberFeast;
}) {
  const [runtime] = useState(() => {
    const game = createStageRuntime({
      issued: 100,
      viewer: feast.createdBy,
      settings,
      critters: feast.targets.map((t) => ({
        id: t.id,
        address: t.ownerAddress!,
        ownerAddress: t.ownerAddress,
        name: t.name,
        variant: 0,
      })),
    });
    fixtureAllocation(state, count).forEach((amount, index) => {
      if (amount) game.actions.setCount(game.critters[index]!, amount);
    });
    game.tick(0);
    return game;
  });
  useEffect(() => {
    const stop = runtime.start();
    return () => {
      stop();
      queueMicrotask(() => runtime.destroy());
    };
  }, [runtime]);
  return (
    <WorldProvider world={runtime.world}>
      <ScatterMoment
        confirm={confirm}
        state={state}
        scene={scene}
        feast={feast}
        runtime={runtime}
      />
    </WorldProvider>
  );
}
function ScatterMoment({
  confirm,
  state,
  scene,
  feast,
  runtime,
}: {
  confirm: (amounts: number[]) => void;
  state: GameScreenState;
  scene: string;
  feast: MemberFeast;
  runtime: StageRuntime;
}) {
  const surface = useRef<HTMLElement>(null);
  const [mode, setMode] = useState(state),
    [focus, setFocus] = useState(0),
    [reading, setReading] = useState(state === "reading"),
    heap = useRef<HTMLDivElement>(null);
  const pile = useTrait(runtime.heap, Pile)!;
  /* giving and taking back in the gallery moves between scattering and all given, as it does live */
  const moment: GameScreenState =
    mode === "scatter" || mode === "done" || mode === "reading"
      ? pile.remaining
        ? gameStates.scatter
        : gameStates.done
      : mode;
  const view = reading ? gameStates.reading : moment,
    message = stateToast(view),
    target = feast.targets[focus]!;
  const middle = (
    <ScatterMiddle
      state={view}
      remaining={pile.remaining}
      closes={closingLine(feast.scatteringEndsAt, feast.serverNow)}
      until={absoluteDeadline(feast.scatteringEndsAt)}
      onGo={() => setMode(gameStates.signing)}
    />
  );
  return (
    <>
      <section className="game-flow" ref={surface}>
        {animated ? (
          <Renderer settings={settings} runtime={runtime} announce={quiet} surface={surface} />
        ) : null}
        <GameScene
          runtime={runtime}
          feast={feast}
          focus={focus}
          turnTo={setFocus}
          state={view}
          sceneId={scene}
          reading={reading}
          editable={view !== "closed" && view !== "saving" && view !== "signing"}
          onRead={() => setReading(true)}
          onClose={() => setReading(false)}
          announce={quiet}
          heapHost={heap}
          surfaces={{
            focusRow: (
              <ScatterControls
                key={target.id}
                entity={runtime.critters[focus]!}
                runtime={runtime}
                target={target}
                announce={quiet}
                busy={view === "saving" || view === "signing" || view === "closed"}
                closed={stateControls(view) === "disabled"}
              />
            ),
            middle,
            statement: statementSurfaces({ feast, runtime, focus, close: () => setReading(false) }),
            toast: message ? <Toast>{copy[message]}</Toast> : null,
            dialog:
              view === "signing" ? (
                <SignDialog
                  summary={scatterSummary(
                    feast.targets,
                    runtime.critters.map((critter) => critter.get(Count)!.given)
                  )}
                  busy={false}
                  cancel={() => setMode(gameStates.done)}
                  confirm={() =>
                    animated
                      ? confirm(runtime.critters.map((c) => c.get(Count)!.given))
                      : setMode(gameStates.scattered)
                  }
                />
              ) : null,
          }}
        />
      </section>
    </>
  );
}

/** Flow 44 as a still: the feast part-way through its wave, six critters woken beside what they received. */
function FeastStill({
  feast,
  opened,
  scene,
}: {
  feast: MemberFeast;
  opened: OpenedFeast;
  scene: string;
}) {
  const [runtime] = useState(() => {
    const game = createStageRuntime({
      issued: 100,
      viewer: feast.createdBy,
      asleep: true,
      settings: { ...settings, still: false, reducedMotion: false },
      critters: feast.targets.map((t) => ({
        id: t.id,
        address: t.ownerAddress!,
        ownerAddress: t.ownerAddress,
        name: t.name,
        variant: 0,
      })),
    });
    game.actions.beginFeast(opened.result);
    game.tick(0);
    game.world
      .query(Feast)[0]!
      .set(Feast, { startedAt: -(FEAST.waveStartMs + FEAST.waveStaggerMs * 5 + 300) });
    game.tick(0);
    game.ticker.setMode(stillFrame);
    return game;
  });
  useEffect(() => () => queueMicrotask(() => runtime.destroy()), [runtime]);
  const shown = runtime.feastPresentation();
  return (
    <WorldProvider world={runtime.world}>
      <section className="game-flow feast-results">
        <GameScene
          runtime={runtime}
          feast={feast}
          focus={0}
          turnTo={quiet}
          state={gameStates.feast}
          sceneId={scene}
          editable={false}
          announce={quiet}
          counts={shown?.counts ?? []}
          remaining={feastHeapGlyphs(shown?.heapFraction ?? 0)}
          issued={FEAST.glyphs}
          surfaces={{ sheet: <FeastSheet skip={quiet} /> }}
        />
      </section>
    </WorldProvider>
  );
}

export function ScreenGallery() {
  const [audio] = useState(() => createAudio(settings));
  useEffect(() => () => audio.destroy(), [audio]);
  return (
    <AudioProvider value={audio}>
      <NoticeProvider notices={[]}>
        <GalleryBody />
      </NoticeProvider>
    </AudioProvider>
  );
}
function GalleryBody() {
  const scenes = useScenes();
  const query = new URLSearchParams(location.search),
    raw = query.get(galleryQuery.state);
  const [state, setState] = useState<GameScreenState>(
      screenStates.includes(raw as GameScreenState) ? (raw as GameScreenState) : gameStates.scatter
    ),
    [count, setCount] = useState(Number(query.get(galleryQuery.count) ?? 8)),
    [scene, setScene] = useState(query.get(galleryQuery.scene) ?? defaultScene),
    capture = query.has(galleryQuery.capture);
  if (capture)
    return (
      <div className="gallery-frame">
        <FixtureScreen key={state + count + scene} state={state} count={count} scene={scene} />
      </div>
    );
  const source = galleryUrl(state, count, scene, sculpted, family);
  return (
    <>
      <div className="gallery-toolbar">
        <h1>{devCopy["preview.game.title"]}</h1>
        <label>
          {devCopy["preview.game.state"]}
          <select
            value={state}
            onChange={(event) => setState(event.target.value as GameScreenState)}
          >
            {screenStates.map((value) => (
              <option key={value} value={value}>
                {devCopy[`preview.game.${value}`]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {devCopy["preview.game.size"]}
          <select value={count} onChange={(event) => setCount(Number(event.target.value))}>
            {[4, 6, 8, 10].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          {devCopy["preview.game.scene"]}
          <select value={scene} onChange={(event) => setScene(event.target.value)}>
            {scenes.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {devCopy[`preview.game.${entry.id}` as DevCopyId] ?? entry.id}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="gallery-frame">
        <div className="gallery-previews">
          <iframe className="gallery-phone" title={devCopy["preview.game.phone"]} src={source} />
          <div className="gallery-desktop">
            <iframe title={devCopy["preview.game.desktop"]} src={source} />
          </div>
        </div>
      </div>
    </>
  );
}
