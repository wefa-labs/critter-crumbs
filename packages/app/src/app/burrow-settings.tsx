import { useState } from "react";
import { BURROW_HOMES, copy, formatCopy, type BurrowHome } from "@critter-crumbs/shared";
import { homeLights, type HomeLight } from "../game/art.js";
import { GameIcon } from "../game/icons.js";
import { useNotification } from "./announcements.js";
import { BurrowFloor, viewerOf, type ScreenProps } from "./burrow-parts.js";
import { burrowPainting } from "./burrow-scenes.js";
import { sameAddress, type BurrowView } from "./burrow-view.js";
import { PlaceScreen } from "./place-screen.js";
import { Link, navigate } from "./ui.js";

export function HomePicker({
  home,
  choose,
  disabled,
}: {
  home: BurrowHome | null | undefined;
  choose: (choice: BurrowHome) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="home-choices" disabled={disabled}>
      <legend>{copy["burrow.home.label"]}</legend>
      <div className="home-options">
        {BURROW_HOMES.map((choice) => (
          <label key={choice}>
            <img src={`/scenes/homes/${choice}-preview.webp`} alt="" />
            {copy[`element.${choice}`]}
            <input
              type="radio"
              name="home"
              value={choice}
              checked={home === choice}
              onChange={() => choose(choice)}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function BurrowSettingsLink({ view, you }: { view: BurrowView; you: string }) {
  if (!sameAddress(view.createdBy, you)) return null;
  return (
    <Link href={`/burrows/${view.id}/settings`} className="burrow-link home-settings-link">
      <img
        src={
          view.home
            ? `/scenes/homes/${view.home}-preview.webp`
            : burrowPainting(view.feasts) === "entrance"
              ? "/scenes/canopy.webp"
              : "/scenes/harvest-desktop.webp"
        }
        alt=""
      />
      <span className="burrow-link-words">
        <b>{copy["burrow.settings"]}</b>
        <span>{view.home ? copy[`element.${view.home}`] : copy["burrow.home.label"]}</span>
      </span>
      <GameIcon name="right" />
    </Link>
  );
}

export function BurrowSettings({ view, ...screen }: ScreenProps & { view: BurrowView }) {
  const [choice, setChoice] = useState<BurrowHome>();
  const [light, setLight] = useState<HomeLight>(homeLights.day);
  const home = choice ?? view.home;
  const notify = useNotification();
  const back = () => navigate(`/burrows/${view.id}`);
  const save = () => {
    if (!home || home === view.home || screen.busy) return;
    void screen.run(async () => {
      await screen.api.write(`/api/burrows/${view.id}`, "PUT", { home });
      back();
      notify(formatCopy("burrow.home.saved", { home: copy[`element.${home}`] }));
    });
  };
  return (
    <PlaceScreen
      title={copy["burrow.settings"]}
      burrow={view.name}
      href={`/burrows/${view.id}`}
      back={back}
      viewer={viewerOf(screen)}
      painting={burrowPainting(view.feasts)}
      home={home}
      night={light === homeLights.night ? 1 : 0}
      previewFeast={light === homeLights.feast}
      sheetHeight={456}
      className="burrow-screen burrow-settings"
      floor={<BurrowFloor view={view} you={screen.me.address} />}
      actions={
        <>
          <button type="button" className="quiet" disabled={screen.busy} onClick={back}>
            {copy["action.cancel"]}
          </button>
          <button
            type="button"
            className="pill"
            disabled={!home || home === view.home || screen.busy}
            onClick={save}
          >
            {copy["burrow.home.save"]}
          </button>
        </>
      }
    >
      <HomePicker home={home} choose={setChoice} disabled={screen.busy} />
      <div className="home-preview" role="group" aria-label={copy["burrow.home.preview"]}>
        {Object.values(homeLights).map((mode) => (
          <button
            key={mode}
            type="button"
            disabled={!home || screen.busy}
            aria-pressed={mode === light}
            onClick={() => setLight(mode)}
          >
            {copy[`burrow.preview.${mode}`]}
          </button>
        ))}
      </div>
      <p className="burrow-help">
        {view.home
          ? formatCopy("burrow.home.current", { home: copy[`element.${view.home}`] })
          : copy["burrow.home.choose"]}
      </p>
    </PlaceScreen>
  );
}
