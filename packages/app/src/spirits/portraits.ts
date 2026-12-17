import { GROWTH } from "@critter-crumbs/shared";
import { registerGardenRenderer } from "../portraits/garden-registry.js";
import { portraitState, rememberPortrait } from "../portraits/state.js";
import { paintGarden } from "../portraits/garden/species.js";
import {
  appearanceFor,
  portraitPath,
  designs,
  foot,
  opticalScale,
  shadowFromBottom,
  type Spirit,
} from "./appearance.js";
import "./styles.css";

const tops: Record<Spirit, number> = {
  fox: 770,
  squirrel: 734,
  moth: 713,
  turtle: 467,
  koi: 676,
  phoenix: 768,
  lemur: 700,
  lamb: 647,
};
const ns = "http://www.w3.org/2000/svg";
registerGardenRenderer({
  metrics(params, fed) {
    const { species, width, height } = appearanceFor(params);
    const { span, face, yaw, centre } = designs[species];
    const scale = (opticalScale * (1 + fed * GROWTH.scaleGain)) / span;
    return {
      extent: {
        left: 0.5 - 0.465 * width,
        right: 0.5 + 0.465 * width,
        top: Math.max(0, foot - (tops[species] - 12) * scale * height * 0.8),
        headX: 0.5 + ((17 + face[1]) * Math.sin((yaw * Math.PI) / 180) - centre) * width * scale,
        headY: foot - (463 + face[0] - 12) * scale * height * 0.8,
        headRadius: 174 * scale * width,
      },
    };
  },
  paint(doc, params, options) {
    const look = appearanceFor(params);
    const id = look.species;
    const svg = doc.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 120 150");
    svg.classList.add("portrait", "portrait-v2", "garden-spirit");
    if (typeof options.size === "number") {
      svg.setAttribute("width", String(options.size));
      svg.setAttribute("height", String(options.size * 1.25));
    }
    svg.dataset.size = String(options.size ?? "stage");
    svg.dataset.species = id;
    const { extent } = this.metrics(params, options.fed ?? 0);
    svg.dataset.left = String(extent.left);
    svg.dataset.right = String(extent.right);
    svg.dataset.top = String(extent.top);
    svg.dataset.asleep = String(!!options.asleep);
    if (options.decorative) svg.setAttribute("aria-hidden", "true");
    else {
      svg.setAttribute("role", "img");
      const title = doc.createElementNS(ns, "title");
      title.textContent = options.name;
      svg.append(title);
    }
    // One file per coat contains both eye states. The inner viewport clips to one at a time.
    const square = doc.createElementNS(ns, "svg"),
      image = doc.createElementNS(ns, "image");
    const size = 120 * opticalScale;
    square.setAttribute("width", String(size));
    square.setAttribute("height", String(size));
    square.setAttribute("x", String(60 - size / 2));
    square.setAttribute("y", String(140 - size * (1 - shadowFromBottom(id))));
    square.setAttribute("overflow", "hidden");
    image.setAttribute("width", "1");
    image.setAttribute("height", "2");
    square.append(image);
    svg.append(square);
    let fallback: SVGSVGElement | undefined;
    image.addEventListener(
      "error",
      () => {
        fallback = paintGarden(doc, params, { ...options, decorative: true, finish: "painted" });
        fallback.removeAttribute("width");
        fallback.removeAttribute("height");
        square.replaceWith(fallback);
      },
      { once: true }
    );
    image.setAttribute("href", portraitPath(look));
    let lastClosed: boolean | undefined;
    function pose(closed: boolean, x: number, y: number, lean: number, lift: number) {
      if (closed !== lastClosed) {
        square.setAttribute("viewBox", closed ? "0 1 1 1" : "0 0 1 1");
        lastClosed = closed;
      }
      square.setAttribute(
        "transform",
        `translate(60 ${140 - lift * 55}) rotate(${lean}) scale(${x * look.width} ${y * look.height}) translate(-60 -140)`
      );
    }
    const initial = 1 + (options.fed ?? 0) * GROWTH.scaleGain;
    pose(!!options.asleep, initial, initial, 0, 0);
    rememberPortrait(svg, {
      headRadius: (174 * size) / designs[id].span,
      eyeRadius: (54 * size) / designs[id].span,
      applyRig(state) {
        if (fallback) {
          fallback.dataset.asleep = String(state.asleep);
          portraitState(fallback)?.applyRig?.(state);
          return;
        }
        const { rig, asleep } = state;
        pose(asleep || rig.lids < 0.32, rig.scaleX, rig.scaleY, rig.leanZ, rig.liftY);
      },
    });
    return svg;
  },
});
