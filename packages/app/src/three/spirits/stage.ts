import { useEffect, useLayoutEffect, useRef } from "react";
import { WebGLRenderer } from "three";
import { RENDER_BUDGET, RIG } from "@critter-crumbs/shared";
import { Asleep, Chewing, Count, Identity, Rig, Settings } from "../../world/index.js";
import { readAnimationTime } from "../../sim/ticker-host.js";
import { FLIERS } from "../../portraits/garden/draw.js";
import {
  appearanceFor,
  designs,
  foot,
  opticalScale,
  shadowFromBottom,
  type Spirit,
} from "../../spirits/appearance.js";
import type { SceneProps } from "../runtime.js";
import { createBite } from "./bite.js";
import { createSpirit } from "./model.js";

export function SpiritScene(props: SceneProps) {
  const latest = useRef(props);
  const { runtime, policy, antialias } = props;
  useLayoutEffect(() => {
    latest.current = props;
    runtime.ticker.invalidate();
  }, [props, runtime]);
  useEffect(
    () => mount(runtime, policy, antialias, () => latest.current),
    [runtime, policy, antialias]
  );
  return null;
}

// One canvas, one model per species. A slot holds only its own pose and identity.
// Updating which slots are on screen must not allocate another WebGL context.
function mount(
  runtime: SceneProps["runtime"],
  policy: SceneProps["policy"],
  antialias: boolean,
  current: () => SceneProps
) {
  const floor = current().stages[0]?.closest<HTMLElement>(".game-scene");
  if (!floor || !runtime.alive) return;
  const nodes = new Map(
    Array.from(floor.querySelectorAll<HTMLElement>(".stage[data-critter-id]"), (node) => [
      node.dataset.critterId,
      node,
    ])
  );
  const slots = runtime.critters.map((entity) => {
    const { id, parameters } = entity.get(Identity)!;
    const stage = nodes.get(id);
    const spot = stage?.closest<HTMLElement>(".circle-spot");
    if (parameters.version !== "2" || !spot || !stage)
      throw new Error("Missing Garden Spirit stage");
    const look = appearanceFor(parameters);
    return {
      entity,
      spot,
      stage,
      look,
      species: look.species,
      phase: look.phase,
      bite: createBite(entity.get(Count)!.given),
      shadow: shadowFromBottom(look.species),
    };
  });
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "spirit-scene";
  const models = new Map<Spirit, ReturnType<typeof createSpirit>>();
  let renderer: WebGLRenderer | undefined;
  let disposed = false,
    ready = false,
    failed = false;
  let previous: number | undefined, timeout: ReturnType<typeof setTimeout> | undefined;
  function showPortraits() {
    canvas.hidden = true;
    for (const { stage } of slots) delete stage.dataset.mesh;
    if (runtime.alive) runtime.ticker.invalidate();
  }
  function lost(event: Event) {
    event.preventDefault();
    const at = readAnimationTime();
    failed = true;
    showPortraits();
    if (!ready) {
      policy?.failed();
      return;
    }
    policy?.lost(at);
    timeout = setTimeout(
      () => policy?.check(at + RENDER_BUDGET.restoreMs),
      RENDER_BUDGET.restoreMs
    );
  }
  function restored() {
    clearTimeout(timeout);
    policy?.restored(readAnimationTime());
    if (policy?.snapshot().phase === "fallback") return;
    failed = false;
    previous = undefined;
    runtime.ticker.invalidate();
  }
  function connect() {
    const gl = new WebGLRenderer({ canvas, alpha: true, antialias });
    renderer = gl;
    gl.debug.onShaderError = () => {
      throw new Error("Could not compile the spirit shader");
    };
    gl.setClearColor(0, 0);
    gl.autoClear = false;
    gl.info.autoReset = false;
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    floor!.append(canvas);
    current().onRenderer?.(gl);
    return gl;
  }
  function modelFor(species: Spirit, gl: WebGLRenderer) {
    let model = models.get(species);
    if (!model) {
      model = createSpirit(gl, species);
      model.frame(1, 1, true);
      models.set(species, model);
    }
    return model;
  }
  function render(now: number) {
    if (failed) return;
    const settings = runtime.world.get(Settings)!;
    const gl = renderer ?? connect();
    const still = settings.still || settings.reducedMotion;
    const { stages, dpr, onFrame, onReady } = current();
    const feast = runtime.feastPresentation();
    const bounds = floor!.getBoundingClientRect();
    let countDrawn = 0;
    if (!bounds.width || !bounds.height) return;
    const width = Math.round(bounds.width * dpr),
      height = Math.round(bounds.height * dpr);
    if (canvas.width !== width || canvas.height !== height) gl.setSize(width, height, false);
    gl.setScissorTest(false);
    gl.clear();
    gl.info.reset();
    gl.setScissorTest(true);
    slots.sort((a, b) => Number(a.spot.style.zIndex) - Number(b.spot.style.zIndex));
    const huddle = slots.some(({ spot }) => Number(spot.style.zIndex) >= 3100);
    const depth = huddle ? "3099" : "1";
    if (canvas.style.zIndex !== depth) canvas.style.zIndex = depth;
    for (const slot of slots) {
      const { entity, stage, spot, species, phase } = slot;
      if (spot.dataset.away === "true" || !stages.includes(stage)) {
        delete stage.dataset.mesh;
        continue;
      }
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        delete stage.dataset.mesh;
        continue;
      }
      const rig = entity.get(Rig)!,
        count = entity.get(Count)!.given;
      const asleep = entity.has(Asleep);
      const { holding: bite, chew } = slot.bite(now, count, entity.get(Chewing), still || asleep);
      const bob =
        still || asleep || policy?.snapshot().idle === false
          ? 0
          : Math.sin(0.0025 * now + phase * 6.28);
      const scale = opticalScale;
      const w = rect.width * scale * slot.look.width * rig.scaleX * dpr,
        h = rect.width * scale * slot.look.height * rig.scaleY * dpr;
      const x = Math.round((rect.left + rect.width * 0.5 - bounds.left) * dpr - w * 0.5);
      const y = Math.round((bounds.bottom - rect.top - rect.height * foot) * dpr - h * slot.shadow);
      gl.setViewport(x, y, Math.round(w), Math.round(h));
      gl.setScissor(x, y, Math.round(w), Math.round(h));
      // Preserve the critters behind this one when their transparent margins overlap.
      gl.clearDepth();
      // During the feast turn through the front pose instead of flipping the
      // critter when its slot crosses the centreline.
      const side = (rect.left + rect.width / 2 - bounds.left) / bounds.width - 0.5;
      const yaw = designs[species].yaw * (feast ? Math.max(-1, Math.min(1, side * 5)) : 1);
      modelFor(species, gl).draw(
        {
          time:
            still || policy?.snapshot().idle === false
              ? 0
              : now * (asleep ? 0.28 : 1) + phase * 1500,
          yaw: yaw + 2.5 * bob,
          mirror: !feast && spot.dataset.face === "right",
          blink: asleep ? 1 : Math.min(1, (1 - rig.lids) / (1 - RIG.lid[0])),
          chew,
          holding: bite,
          lift: rig.liftY * 285 + (FLIERS.has(species) ? 14 : 3) * bob,
          tilt: rig.headTilt * 0.014 + 0.024 * bob - 0.07 * bite,
          lean: rig.leanZ,
          press: asleep ? 0.28 : Math.max(0, Math.min(0.6, (rig.scaleX - rig.scaleY) * 2.2)),
          spring: bite * 0.71,
          dusk: feast?.lighting.dusk ?? 0,
        },
        slot.look
      );
      countDrawn++;
      if (stage.dataset.mesh !== "ready") stage.dataset.mesh = "ready";
    }

    if (!countDrawn) return;
    if (!ready) {
      ready = true;
      onReady();
    }
    canvas.hidden = false;
    const interval = previous === undefined ? 0 : now - previous;
    if (runtime.ticker.mode() === "continuous") {
      if (previous !== undefined) policy?.sample(now, interval);
      previous = now;
    } else {
      previous = undefined;
      policy?.pause();
    }
    const { triangles, calls } = gl.info.render;
    if (import.meta.env.DEV) {
      canvas.dataset.triangles = String(triangles);
      canvas.dataset.calls = String(calls);
    }
    onFrame?.({ calls, triangles, interval, dpr, antialias, count: countDrawn });
  }
  // Read the rectangles after the world and circle have written their poses.
  const off = runtime.onFrame((now) =>
    queueMicrotask(() => {
      if (disposed || !runtime.alive) return;
      try {
        render(now);
      } catch (error) {
        failed = true;
        showPortraits();
        policy?.failed();
        console.error(error);
      }
    })
  );
  const resize = new ResizeObserver(() => runtime.ticker.invalidate());
  resize.observe(floor);
  runtime.ticker.invalidate();
  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(timeout);
    off();
    resize.disconnect();
    showPortraits();
    canvas.removeEventListener("webglcontextlost", lost);
    canvas.removeEventListener("webglcontextrestored", restored);
    canvas.remove();
    models.forEach((model) => model.dispose());
    renderer?.dispose();
    policy?.pause();
  }
  const detach = runtime.onDestroy(dispose);
  return () => {
    detach();
    dispose();
  };
}
