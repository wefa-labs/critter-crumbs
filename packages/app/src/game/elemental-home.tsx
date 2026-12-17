import type { BurrowHome } from "@critter-crumbs/shared";
import "../styles/elemental-home.css";
import { homeLights, homePainting, type HomeLight } from "./art.js";

function Painting({
  home,
  light,
  opacity,
}: {
  home: BurrowHome;
  light: HomeLight;
  opacity?: number;
}) {
  const art = homePainting(home, light);
  return (
    <picture className={`home-${light}`} style={{ opacity }}>
      <source {...art.portrait} />
      <img alt="" src={art.desktop} />
    </picture>
  );
}

interface Props {
  home: BurrowHome;
  night?: number;
  feast?: boolean;
  playing?: boolean;
  bottom?: number;
}

export function ElementalHome({
  home,
  night = 0,
  feast = false,
  playing = false,
  bottom = 0,
}: Props) {
  return (
    <div
      className="scene-backdrop elemental-home"
      data-home={home}
      aria-hidden="true"
      style={{ bottom }}
    >
      {night < 1 && !feast && <Painting home={home} light={homeLights.day} />}
      {(night > 0 || playing) && (
        <Painting home={home} light={homeLights.night} opacity={playing ? 1 : night} />
      )}
      {feast && <Painting home={home} light={homeLights.feast} />}
      {playing && (
        <div className="home-motes">
          {Array.from({ length: 16 }, (_, index) => (
            <i
              key={index}
              style={{
                left: 4 + ((index * 37) % 92) + "%",
                animationDelay: -(index * 0.37) + "s",
                animationDuration: 2 + (index % 5) * 0.45 + "s",
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
