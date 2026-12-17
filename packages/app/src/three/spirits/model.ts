// WEFA critter artwork. The rig is in bind space, +Y up, +Z forward.
import {
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
  PlaneGeometry,
  Vector3,
} from "three";
import { vertexShader, fragmentShader, fireShader } from "./paint.js";

import { gardenGeometry } from "./spirits.js";
import {
  cameraHeight,
  designs,
  speciesId,
  type Pattern,
  type Spirit,
} from "../../spirits/appearance.js";
import { coat, joints, sculpt, section, type Ring } from "./sculpt.js";
const { sin, cos, PI } = Math;

export function emberGeometry(marketing = false) {
  const { surface, loft, oval, finish } = sculpt(marketing);
  // Rounded roots and swept tips. The fur lays along each cheek, then lifts at the edge.
  function cheek(side: number) {
    for (let layer = 0; layer < 3; layer++) {
      surface(
        joints.head,
        coat.ruff,
        6,
        4,
        (u, t, v) => {
          const sweep = sin(t * PI) * (1.22 - 0.72 * t);
          const x = 68 + (105 + 11 * layer) * t;
          const y = 378 + 10 * layer - 9 * sin(t * PI) + (12 + layer * 3) * t * t * t;
          return [
            side * (x + 7 * u * sweep),
            y - u * (20 - layer * 2) * sweep,
            154 - 69 * t + 22 * v * sweep,
          ];
        },
        side
      );
    }
  }

  // Seat, brow, muzzle and little brown nose.
  oval(0, coat.body, [0, 260, 0], [188, 181, 165], 18, 10, 1, 0, 0, 0.12);
  loft(joints.head, coat.head, 22, [
    [0, 303, 23, 0, 0],
    [0, 317, 24, 85, 90],
    [0, 338, 24, 133, 122],
    [0, 365, 23, 170, 144],
    [0, 398, 21, 185, 154],
    [0, 435, 20, 185, 162],
    [0, 477, 17, 182, 164],
    [0, 517, 14, 172, 157],
    [0, 556, 12, 146, 134],
    [0, 587, 10, 107, 102],
    [0, 608, 8, 60, 57],
    [0, 616, 7, 0, 0],
  ]);
  oval(1, coat.muzzle, [0, 403, 151], [63, 39, 50], 14, 6, 1, 0, 0, 0.11);
  oval(1, coat.nose, [0, 417, 201], [15, 10, 10], 8, 4, 1, 0, 0, -0.34);
  for (const s of [-1, 1]) {
    const ear = s < 0 ? joints.left : joints.right;
    // Concave ears. The nearer rim occludes the recess at an oblique angle.
    const earRings: Ring[] = [
      [110, 479, -10, 0, 0],
      [115, 537, -8, 62, 44],
      [119, 581, 1, 71, 50],
      [137, 632, -5, 57, 38],
      [149, 669, -9, 30, 18],
      [161, 707, -10, 0, 0],
    ];
    surface(
      ear,
      coat.ear,
      14,
      5,
      (u, t, v) => {
        const [x, y, z, w, d] = section(earRings, t);
        const recess = Math.pow(Math.max(0, v), 6) * d * 0.91;
        return [s * (x + w * u), y, z + d * v - recess + u * 14 * sin(t * PI)];
      },
      s
    );
    oval(1, coat.eye, [90, 474, 145], [53, 59, 25], 16, 8, s, -0.05, 0.55);

    cheek(s);
    if (marketing) {
      for (let i = 0; i < 68; i++) {
        const layer = i / 67;
        surface(
          joints.head,
          coat.ruff,
          3,
          4,
          (u, t, v) => {
            const thickness = sin(t * PI);
            const x = 95 + t * (71 + 32 * layer + 6 * sin(i * 25));
            const h = 360 + 41 * layer + 3 * cos(i * 15) + 17 * t * t * t;
            return [
              s * x,
              h - 2.3 * u * thickness - 8 * sin(t * PI),
              152 - 65 * t + v * 2.4 * thickness + 5 * sin(i * 7),
            ];
          },
          s
        );
      }
    }
    // Front paws curl around the crumb, feet are splayed outwards.
    loft(
      5,
      coat.arm,
      12,
      [
        [78, 223, 169, 0, 0],
        [76, 233, 172, 43, 29],
        [81, 253, 163, 60, 46],
        [93, 279, 146, 62, 50],
        [103, 315, 116, 53, 48],
        [96, 345, 76, 47, 43],
        [87, 362, 62, 0, 0],
      ],
      s
    );
    oval(0, coat.sole, [104, 132, 127], [44, 62, 45], 12, 6, s, -0.47, 0.18, -0.075);
  }
  oval(5, coat.crumb, [0, 252, 188], [36, 35, 36], 10, 6);
  loft(1, coat.wick, 6, [
    [0, 580, 28, 0, 0],
    [0, 596, 28, 18, 16],
    [0, 616, 29, 6, 5],
    [4, 661, 27, 0, 0],
  ]);
  // The brush sweeps around the right hip and curls away from the body.
  const brush: Ring[] = [
    [45, 135, -78, 0, 0],
    [125, 132, -126, 60, 60],
    [171, 146, -154, 91, 84],
    [197, 173, -173, 111, 99],
    [219, 214, -184, 121, 107],
    [230, 268, -188, 124, 104],
    [231, 321, -191, 119, 98],
    [226, 371, -190, 105, 88],
    [217, 414, -180, 88, 76],
    [214, 455, -175, 72, 59],
    [222, 490, -169, 48, 39],
    [237, 534, -164, 0, 0],
  ];
  loft(joints.tail, coat.tail, 15, brush);
  // Tufts overlap the main brush and curl up from the flanks. They rotate with the tail.
  for (let i = 0; i < 8; i++) {
    const phi = (i * PI) / 4 + 0.05,
      high = i % 2;
    surface(joints.tail, coat.tuft, 5, 4, (u, t, v) => {
      const w = sin(t * PI);
      const y = (high ? 299 : 198) + t * (high ? 169 : 163) + 13 * sin(i * 7);
      const dx = 226 - 13 * Math.max(0, Math.min(1, (y - 309) / 141));
      const radius = 122 - 0.00152 * (y - 267) ** 2 - 55 * (1 - t) ** 3 + 6 * t + v * 11 * w;
      const angle = phi + 0.14 * sin(t * PI) - u * w * 0.21;
      return [dx + cos(angle) * radius, y, -184 + sin(angle) * radius * 0.83];
    });
  }
  if (marketing) {
    // Tapered, overlapping guard hairs grow along the same centreline as the brush.
    // The golden angle spaces their roots evenly without introducing run-to-run noise.
    for (let i = 0; i < 760; i++) {
      const a = i * 2.399963,
        root = 0.21 + (0.59 * (i % 47)) / 47,
        spread = 0.8 + 0.2 * sin(i * 54);
      surface(joints.tail, coat.tuft, 4, 5, (u, t, v) => {
        const [x, y, z, w, d] = section(brush, root + t * (0.11 + 0.082 * spread));
        const theta = a + 0.19 * t + 0.065 * sin(i * 0.832 + t * 3);
        const radius = 0.91 + t * (0.132 + 0.054 * sin(i * 14.3));
        const taper = sin(t * PI) * (1 - 0.59 * t) * spread;
        const offset = radius + v * taper * 0.045;
        return [
          x + cos(theta) * w * offset + sin(theta) * u * taper * 6,
          y + 10 * t * t * spread,
          z + sin(theta) * d * offset - cos(theta) * u * taper * 6,
        ];
      });
    }
  }
  return finish();
}

export interface Pose {
  time: number;
  yaw: number;
  blink: number;
  lift: number;
  tilt: number;
  chew: number;
  dusk: number;
  holding: number;
  press: number;
  spring: number;
  mirror?: boolean;
  lean?: number;
}

export function createSpirit(renderer: WebGLRenderer, species: Spirit, marketing = false) {
  const design = designs[species],
    foxModel = species === "fox";
  const [dy, dz] = design.face;
  const rgb = (color: number) =>
    new Vector3(color >> 16, (color >> 8) & 255, color & 255).divideScalar(255);
  const [low, mid, high, glow] = design.colors;
  const camera = new OrthographicCamera(-400, 400, 450, -450, 1, 3500);
  const scene = new Scene();
  const bones = Object.values(joints).map(() => new Matrix4());
  const uniforms = {
    coatIndex: { value: 0 },
    blaze: { value: 0 },
    species: { value: speciesId[species] },
    faceOffset: { value: new Vector3(0, dy, dz) },
    low: { value: rgb(low) },
    mid: { value: rgb(mid) },
    high: { value: rgb(high) },
    glow: { value: rgb(glow) },
    bones: { value: bones },
    clock: { value: 0 },
    dusk: { value: 0 },
    blink: { value: 0 },
    holding: { value: 1 },
    press: { value: 0 },
    spring: { value: 0 },
    chew: { value: 0 },
  };
  const geometry =
    species === "fox" ? emberGeometry(marketing) : gardenGeometry(species, marketing);
  const material = new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    alphaToCoverage: true,
  });
  const body = new Mesh(geometry, material);
  scene.add(body);
  // Four local glows for the flame tips. Their anchors follow the rig, even in profile.
  const lights = new BufferGeometry();
  const points: number[] = [],
    corners: number[] = [],
    faces: number[] = [];
  const plumes =
    species === "phoenix"
      ? ([
          [-105, 681, 1, 45, joints.head],
          [105, 681, 1, 45, joints.head],
          [19, 731, 17, 56, joints.head],
        ] as const)
      : ([
          [-160, 709, -6, 85, joints.left],
          [160, 709, -6, 85, joints.right],
          [5, 680, 26, 68, joints.head],
          [228, 523, -154, 130, joints.tail],
        ] as const);
  for (const [x, y, z, size, joint] of plumes) {
    const i = points.length / 3;
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      points.push(x, y, z);
      corners.push(u!, v!, size, joint);
    }
    faces.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  lights.setAttribute("position", new Float32BufferAttribute(points, 3));
  lights.setAttribute("corner", new Float32BufferAttribute(corners, 4));
  lights.setIndex(faces);
  const embers = new Mesh(
    lights,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform mat4 bones[6]; attribute vec4 corner; varying vec2 st;
      uniform float spring, press; varying float seed;
      void main(){
        vec4 c=modelViewMatrix*bones[int(corner.w)]*vec4(position,1.);
        st=corner.xy;
        seed=corner.w;
        c.xy+=vec2(st.x,st.y+(st.y+.4)*(.19*spring-.1*press))*corner.z;
        gl_Position=projectionMatrix*c;
      }`,
      fragmentShader: fireShader,
    })
  );
  if (foxModel || species === "phoenix") body.add(embers);
  const shadow = new Mesh(
    new PlaneGeometry(592, 94),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 st;
      void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;
      void main(){
        vec2 uv=st;
        float marks=fract(sin(dot(floor(vec2(st.x*22.,st.y*78.)),vec2(37.1,91.7)))*4231.);
        uv.x+=.16*st.y+.122*(marks-.5);
        float a=max(0.,1.-dot(uv,uv));
        gl_FragColor=vec4(.135,.175,.161,(.38+.075*marks)*pow(a,1.55));
      }`,
    })
  );
  shadow.position.set(0, 12, -380);
  scene.add(shadow);
  const pivot = new Matrix4(),
    offset = new Matrix4(),
    target = new Vector3();
  function rotate(index: number, x: number, y: number, z: number, angle: number, parent: number) {
    const transform = bones[index]!.makeTranslation(x, y, z);
    transform.multiply(pivot.makeRotationZ(angle)).multiply(offset.makeTranslation(-x, -y, -z));
    transform.premultiply(bones[parent]!);
  }
  function draw(p: Pose, pattern: Pattern) {
    if (pattern.species !== species) throw new RangeError("Mismatched spirit appearance");
    uniforms.coatIndex.value = pattern.coat;
    uniforms.blaze.value = pattern.mark;
    const t = p.time / 1000;
    uniforms.clock.value = t;
    uniforms.dusk.value = p.dusk;
    uniforms.blink.value = p.blink;
    uniforms.holding.value = p.holding;
    uniforms.press.value = p.press;
    uniforms.spring.value = p.spring;
    uniforms.chew.value = p.chew;
    const squash = 0.065 * p.press - 0.03 * p.spring;
    const spread = (pattern.mark - 1) * 0.145;
    const rise = p.lift + 29 * p.spring - 21 * p.press;
    bones[0]!
      .makeScale(1 + squash * 0.55, 1 - squash, 1 + squash * 0.4)
      .setPosition(0, rise + 90 * squash, 0);
    const neck = species === "turtle" ? 165 : 370;
    rotate(joints.head, 0, neck, 0, p.tilt - 0.075 * p.press + 0.048 * p.spring, joints.body);
    for (const s of [-1, 1]) {
      const ear = s < 0 ? joints.left : joints.right;
      if (species === "moth" || species === "phoenix" || species === "lemur" || species === "koi") {
        const speed = species === "moth" ? 4.6 : species === "phoenix" ? 3.6 : 1.9;
        const flutter = (species === "lemur" ? 0.07 : 0.15) * sin(t * speed);
        const glide = species === "lemur";
        rotate(
          ear,
          86 * s,
          glide ? 327 : 313,
          0,
          s *
            (flutter -
              0.4 * spread -
              (glide ? 0.17 : 0.26) * p.press +
              (glide ? 0.15 : 0.22) * p.spring),
          joints.body
        );
      } else {
        rotate(
          ear,
          122 * s,
          535 + dy,
          dz,
          -s * (spread + 0.035 * sin(2 * t) + 0.08 * p.chew + 0.25 * p.press - 0.13 * p.spring),
          joints.head
        );
      }
    }
    if (species === "lemur") {
      rotate(
        joints.tail,
        0,
        189,
        -140,
        0.066 * sin(t * 1.85) - 0.052 * p.press + 0.11 * p.spring,
        joints.body
      );
    } else {
      rotate(
        joints.tail,
        104,
        158,
        -130,
        0.053 * sin(1.8 * t) + spread * 0.85 + 0.08 * p.chew - 0.11 * p.press + 0.14 * p.spring,
        0
      );
    }
    bones[joints.paws]!.makeTranslation(0, 45 * p.chew, 7 * p.chew).premultiply(bones[0]!);
    shadow.scale.setScalar(design.shadow * (1 - 0.15 * p.spring + 0.075 * p.press));
    const direction = p.mirror ? -1 : 1;
    body.scale.x = direction;
    body.rotation.y = (direction * p.yaw * PI) / 180;
    body.rotation.z = ((p.lean ?? 0) * PI) / 180;
    const turn = ((p.yaw - design.yaw) * PI) / 180;
    // The turtle's extended neck and tail balance one another in profile.
    const depth = species === "turtle" ? 5 : dz - 42;
    const centre = foxModel
      ? 76 * cos((p.yaw * PI) / 180 + 0.35) - 54 * sin((p.yaw * PI) / 180 + 0.35)
      : design.centre * cos(turn) + depth * sin(turn);
    const height = cameraHeight(species);
    camera.position.set(direction * centre, height, 1800);
    camera.lookAt(target.set(direction * centre, height, 0));
    renderer.render(scene, camera);
    return renderer.info.render;
  }
  return {
    draw,
    geometry,
    frame(width: number, height: number, lineup = false) {
      const half = lineup
        ? (design.span / 2) * Math.max(1, height / width)
        : Math.max(marketing ? 478 : 450, (349 * height) / width);
      camera.top = half;
      camera.bottom = -half;
      camera.right = (half * width) / height;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
    },

    dispose() {
      geometry.dispose();
      material.dispose();
      lights.dispose();
      embers.material.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
    },
  };
}
