// This entry is built only by the asset script.
import { WebGLRenderer } from "three";
import { generate2 } from "@critter-crumbs/core";
import {
  appearanceFor,
  designs,
  patterns,
  portraitPath,
  type Spirit,
  type Pattern,
} from "../../spirits/appearance.js";
import { createSpirit } from "./model.js";
import { SPECIES_NAMES } from "../../portraits/garden/draw.js";

export function studio() {
  const canvas = document.createElement("canvas");
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  gl.autoClear = false;
  gl.setClearColor(0, 0);
  let model: ReturnType<typeof createSpirit> | undefined;
  let last: Spirit | undefined;
  const cast = Object.keys(designs) as Spirit[];

  function draw(
    p: Pattern,
    size: number,
    time: number,
    asleep: boolean,
    paired = false,
    pressed = false
  ) {
    if (last !== p.species) {
      model?.dispose();
      last = p.species;
      model = createSpirit(gl, p.species, true);
      model.frame(1, 1, true);
    }
    const height = paired ? 2 * size : size;
    if (canvas.width !== size || canvas.height !== height) gl.setSize(size, height, false);
    if (!paired || !asleep) gl.clear();
    gl.setViewport(0, paired && !asleep ? size : 0, size, size);
    const angle = (time * Math.PI) / (pressed ? 1000 : 2000);
    const push = pressed ? Math.exp(-(((time - 425) / 155) ** 2)) : 0;
    const release = pressed ? Math.exp(-(((time - 710) / 175) ** 2)) : 0;
    const blink = asleep ? 1 : Math.max(push, 0, 1 - Math.abs(time - 1550) / 95);
    model!.draw(
      {
        yaw: designs[p.species].yaw + 5 * Math.sin(angle),
        time,
        blink,
        lift: 6 * Math.sin(angle * 2),
        press: asleep ? 0.28 : push,
        spring: release,
        tilt: 0.032 + 0.03 * Math.sin(angle),
        dusk: 0,
        holding: 0,
        chew: 0,
      },
      p
    );
  }
  // Find real generator inputs for each design without assigning a species to any member.
  function examples(id: Spirit) {
    const matches = new Map<string, string>();
    for (let n = 1; n <= 20000 && matches.size < 12; n++) {
      const address = "0x" + n.toString(16).padStart(40, "0");
      const look = appearanceFor(generate2(address, 0));
      if (look.species === id && !matches.has(portraitPath(look)))
        matches.set(portraitPath(look), address);
    }
    return patterns(id).map((p) => {
      const path = portraitPath(p),
        address = matches.get(path);
      if (!address) throw new RangeError(path);
      return { path, address, ...appearanceFor(generate2(address, 0)) };
    });
  }
  return {
    cast,
    names: SPECIES_NAMES,
    examples,
    sprite(p: Pattern) {
      draw(p, 352, 0, false, true);
      draw(p, 352, 0, true, true);
      return canvas.toDataURL("image/webp", 0.91);
    },
    image(p: Pattern, size: number, time: number) {
      draw(p, size, time, false);
      return canvas.toDataURL();
    },
    frame(p: Pattern, time: number, pressed: boolean) {
      const period = pressed ? 2000 : 4000;
      draw(p, 512, time, false, false, pressed);
      // Blend only the last 300 ms of secondary motion across the seam.
      const mix = (time - period + 300) / 300;
      if (mix <= 0) return canvas.toDataURL();
      const buffer = document.createElement("canvas");
      buffer.width = buffer.height = 512;
      const brush = buffer.getContext("2d")!;
      brush.globalAlpha = 1 - mix;
      brush.drawImage(canvas, 0, 0);
      draw(p, 512, time - period, false, false, pressed);
      brush.globalCompositeOperation = "lighter";
      brush.globalAlpha = mix;
      brush.drawImage(canvas, 0, 0);
      return buffer.toDataURL();
    },
    finish() {
      model?.dispose();
      gl.dispose();
    },
  };
}
