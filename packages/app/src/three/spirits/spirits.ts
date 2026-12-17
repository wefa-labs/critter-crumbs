import type { Spirit } from "../../spirits/appearance.js";
import {
  sculpt,
  section,
  coat as c,
  joints as j,
  type Point,
  type Ring,
  type Sculpt,
} from "./sculpt.js";
type Other = Exclude<Spirit, "fox">;
import { designs } from "../../spirits/appearance.js";
const sides = [-1, 1];
const wing = (side: number) => (side < 0 ? j.left : j.right);
const { sin, cos, PI } = Math;

function face({ oval, loft }: Sculpt, species: Other) {
  const [dy, dz] = designs[species].face;
  const aquatic = species === "turtle" || species === "koi";
  const width =
    species === "moth"
      ? 165
      : species === "lamb"
        ? 173
        : species === "turtle"
          ? 161
          : species === "lemur"
            ? 176
            : 184;
  if (species === "turtle" || species === "lemur") {
    // A full brow tapering into cheeks. The turtle carries its chin forward.
    const turtle = species === "turtle";
    const height = turtle ? 130 : 151;
    const knots: [number, number, number][] = [
      [-1, 0, 0],
      [-0.91, 0.54, 0.59],
      [-0.68, 0.83, 0.82],
      [-0.4, 0.98, 0.96],
      [-0.08, 1, 1],
      [0.24, 0.96, 0.98],
      [0.57, 0.83, 0.87],
      [0.81, 0.61, 0.67],
      [0.96, 0.31, 0.35],
      [1, 0, 0],
    ];
    const profile: Ring[] = knots.map(([h, w, d]) => [
      0,
      463 + dy + height * h,
      17 + dz - (turtle ? 28 : 11) * h,
      width * w,
      165 * d,
    ]);
    loft(j.head, c.head, 18, profile);
  } else {
    oval(
      j.head,
      c.head,
      [0, 463 + dy, 17 + dz],
      [width, aquatic ? 147 : 155, 165],
      18,
      10,
      1,
      0,
      0,
      0.04
    );
  }
  for (const s of sides) {
    const turtle = species === "turtle",
      lemur = species === "lemur";
    oval(
      j.head,
      c.eye,
      [width * 0.48, 474 + dy, (turtle ? 151 : 147) + dz],
      [lemur ? 55 : turtle ? 46 : 51, turtle ? 52 : 58, 27],
      turtle || lemur ? 12 : 14,
      7,
      s,
      lemur ? -0.12 : -0.04,
      0.52
    );
  }
  if (species === "squirrel" || species === "lamb" || species === "lemur") {
    oval(
      j.head,
      c.muzzle,
      [0, 403 + dy, 157 + dz],
      [species === "lemur" ? 56 : 65, 42, 48],
      species === "lemur" ? 10 : 12,
      6
    );
    oval(j.head, c.nose, [0, 418 + dy, 205 + dz], [16, 11, 11], 8, 4, 1, 0, 0, -0.27);
  }
}

function squirrel({ oval, loft, blade }: Sculpt) {
  oval(j.body, c.body, [0, 249, 0], [162, 187, 151], 16, 9, 1, 0, 0, 0.24);
  // The plume curves back towards the head and ends in an oak bough.
  loft(j.tail, c.skin, 14, [
    [55, 76, -79, 0, 0],
    [91, 92, -92, 87, 66],
    [149, 122, -132, 111, 79],
    [193, 182, -172, 104, 91],
    [237, 257, -181, 94, 94],
    [225, 355, -187, 117, 116],
    [225, 432, -190, 137, 130],
    [192, 504, -195, 140, 126],
    [149, 562, -186, 114, 96],
    [105, 578, -162, 73, 63],
    [80, 587, -131, 0, 0],
  ]);
  for (const s of sides) {
    const ear = wing(s);
    oval(ear, c.skin, [126, 577, 6], [58, 82, 43], 10, 6, s, -0.42);
    oval(ear, c.inner, [128, 581, 28], [41, 56, 28], 8, 5, s, -0.42);
    oval(j.body, c.sole, [97, 104, 95], [51, 63, 58], 10, 5, s, -0.44);
    oval(j.paws, c.arm, [49, 266, 140], [43, 72, 50], 10, 6, s, -0.85);
    blade(j.head, c.leaf, [0, 661, 2], [42, 736, 4], [104, 711, 0], 24, 10, s);
  }
  blade(j.head, c.leaf, [0, 580, 2], [0, 630, 9], [0, 680, 3], 7, 7, 1, 5, 4);
  for (const [dx, dy, tilt] of [
    [255, 585, -0.43],
    [330, 509, -1.1],
    [190, 612, 0.69],
  ] as const) {
    const x = dx - 96 * sin(tilt),
      y = dy + 96 * cos(tilt);
    blade(
      j.tail,
      c.leaf,
      [dx + 53 * sin(tilt), dy - 53 * cos(tilt), -151],
      [dx, dy, -106],
      [x, y, -116],
      43,
      15,
      1,
      8,
      8
    );
  }
  for (const [x, y] of [
    [287, 474],
    [350, 422],
  ] as const) {
    blade(
      j.tail,
      c.cap,
      [x - 35, y + 90, -96],
      [x - 24, y + 65, -79],
      [x, y + 20, -64],
      5,
      6,
      1,
      5,
      4
    );
    oval(j.tail, c.acorn, [x, y, -71], [29, 39, 30], 8, 5, 1, 0.14, 0, -0.11);
    oval(j.tail, c.cap, [x - 3, y + 22, -70], [34, 18, 35], 8, 4, 1, 0.13);
  }
}

function moth({ oval, blade }: Sculpt) {
  oval(j.body, c.skin, [0, 303, -4], [123, 166, 129], 14, 9);
  oval(j.body, c.ivory, [0, 318, 5], [145, 82, 137], 14, 6);
  for (let k = -2; k <= 2; k++) {
    oval(j.body, c.cloud, [53 * k, 292 + 7 * k * k, 125 - 13 * k * k], [48, 44, 49], 8, 5);
  }
  for (const s of sides) {
    const w = wing(s);
    blade(w, c.moth, [42, 329, -66], [338, 494, -116], [426, 630, -47], 153, 32, s, 12, 10, 0.56);
    blade(w, c.moth, [49, 351, -74], [289, 303, -99], [315, 164, -30], 95, 28, s, 10, 8, 0.27);
    // Fern-like feelers, each tip curling back on itself.
    blade(j.head, c.ink, [63, 549, 0], [55, 684, 2], [153, 698, 4], 7, 7, s, 5, 5);
    blade(j.head, c.leaf, [130, 694, 4], [201, 702, 0], [177, 643, 4], 10, 9, s, 5, 5);
    oval(j.head, c.glow, [169, 662, 5], [23, 24, 19], 8, 5, s);
    for (let k = 0; k < 2; k++) {
      oval(j.paws, c.skin, [55 + 34 * k, 221 + 45 * k, 100], [23, 42, 27], 8, 4, s, 0.34);
    }
  }
}

function turtle({ oval, blade, surface, loft }: Sculpt) {
  // The rim and the raised plates share a continuous oval dome.
  const shell: Ring[] = [
    [26, 104, -91, 0, 0],
    [28, 110, -93, 139, 169],
    [30, 124, -97, 209, 248],
    [31, 148, -100, 248, 276],
    [31, 169, -101, 257, 279],
    [31, 182, -102, 242, 266],
    [32, 236, -107, 233, 249],
    [34, 308, -115, 202, 214],
    [36, 370, -120, 145, 153],
    [38, 394, -126, 95, 103],
    [39, 391, -129, 60, 65],
    [39, 381, -129, 0, 0],
  ];
  surface(j.body, c.shell, 24, shell.length - 1, (u, t, v, a) => {
    const [cx, y, cz, rx, rz] = section(shell, t);
    const bevel = 1 + 0.014 * cos(8 * a + 0.4) * sin(PI * t);
    return [cx + rx * u * bevel, y - 16 * v + 7 * sin(2 * a) * sin(PI * t), cz + rz * v * bevel];
  });
  // The neck extends out below the shell, then curves up into the jaw.
  loft(j.head, c.throat, 13, [
    [0, 93, 51, 0, 0],
    [0, 114, 78, 85, 91],
    [0, 143, 101, 109, 89],
    [0, 174, 131, 103, 88],
    [0, 208, 159, 93, 77],
    [0, 263, 172, 67, 68],
    [0, 292, 170, 0, 0],
  ]);
  oval(j.head, c.bill, [0, 252, 316], [64, 35, 42], 12, 5, 1, 0, 0, 0.14);
  blade(j.body, c.skin, [36, 139, -267], [86, 103, -329], [132, 154, -369], 32, 38, 1, 7, 5);
  for (const s of sides) {
    for (const back of [false, true]) {
      const x = back ? 139 : 132,
        z = back ? -242 : 91;
      // The front elbows come outside the rim. The webbed toes fan away from the chest.
      loft(
        j.body,
        c.turtleFoot,
        10,
        [
          [x + 40, 14, z + 51, 0, 0],
          [x + 44, 19, z + 44, 55, 64],
          [x + 48, 37, z + 29, 65, 79],
          [x + 51, 64, z + 9, 60, 59],
          [x + 38, 104, z - 7, 56, 57],
          [x + 5, 141, z - 14, 52, 48],
          [x - 22, 176, z - 24, 0, 0],
        ],
        s
      );
      for (let k = -1; k <= 1; k++) {
        oval(
          j.body,
          c.toe,
          [x + 65 + k * 24, 27, z + 92 - 13 * k - 11 * k * k],
          [16, 12, 26],
          6,
          4,
          s,
          -0.12,
          0.4 + 0.32 * k
        );
      }
    }
    blade(wing(s), c.fin, [100, 280, 196], [198, 331, 163], [188, 419, 113], 32, 14, s, 7, 6, -0.6);
    blade(wing(s), c.fin, [121, 292, 178], [174, 268, 137], [203, 365, 119], 24, 12, s, 6, 5, -0.6);
  }
  // A shallow pool is recessed into the crown. The pad rests on its surface.
  surface(j.body, c.pool, 14, 5, (u, t, v) => {
    const w = sin(PI * t);
    return [41 + u * w * 97, 388 - 14 * v * w - 9 * cos(PI * t), -125 + 103 * v * w];
  });
  surface(j.body, c.leaf, 12, 4, (u, t, v) => {
    const w = sin(PI * t);
    return [88 + u * w * 83, 396 - 12 * v * w - 6 * cos(PI * t), -137 + 75 * v * w];
  });
  for (let i = 0; i < 7; i++) {
    const a = (2 * PI * i) / 7;
    blade(
      j.body,
      c.pink,
      [90, 401, -137],
      [90 + 27 * cos(a), 415, -137 + 27 * sin(a)],
      [90 + 57 * cos(a), 456 + 10 * sin(a * 3), -137 + 52 * sin(a)],
      18,
      15,
      1,
      6,
      5,
      0.06
    );
  }
  oval(j.body, c.gold, [90, 422, -137], [20, 29, 20], 7, 4);
}

function koi({ oval, blade }: Sculpt) {
  oval(j.body, c.skin, [102, 350, -99], [212, 149, 157], 16, 9, 1, 0.09, 0, 0.29);
  blade(j.body, c.fin, [24, 419, -33], [85, 644, -128], [230, 622, -180], 56, 21, 1, 10, 9);
  blade(j.tail, c.fin, [166, 328, -143], [382, 370, -188], [406, 631, -225], 80, 30, 1, 10, 10);
  blade(j.tail, c.fin, [190, 352, -170], [372, 250, -201], [462, 193, -174], 67, 26, 1, 10, 9);
  blade(j.tail, c.fin, [210, 327, -140], [414, 341, -161], [471, 429, -176], 47, 18, 1, 8, 8);
  for (const s of sides) {
    blade(wing(s), c.fin, [105, 344, 54], [226, 273, 130], [240, 143, 146], 55, 17, s, 10, 8);
    blade(wing(s), c.fin, [80, 298, 20], [187, 243, 75], [169, 132, 90], 31, 12, s, 8, 7);
    const tip: Point = [105, 242, 217];
    blade(j.head, c.gold, [30, 330, 186], [107, 304, 235], tip, 3.8, 4, s, 5, 7);
    oval(j.head, c.water, tip, [14, 23, 15], 7, 4, s, 0, 0, 0.33);
  }
  for (const [x, y] of [
    [415, 654],
    [469, 616],
    [399, 143],
  ] as const) {
    oval(j.tail, c.water, [x, y, -198], [13, 21, 14], 8, 5, 1, -0.35, 0, 0.38);
  }
}

function phoenix({ oval, blade }: Sculpt) {
  oval(j.body, c.body, [0, 293, 0], [171, 166, 159], 16, 8);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 39;
    blade(
      j.body,
      c.feather,
      [x, 355, 110],
      [x * 1.12, 323, 164],
      [x * 1.26, 252 + Math.abs(x) * 0.56, 162],
      35,
      20,
      1,
      6,
      5
    );
  }
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const spread = i / 4;
      blade(
        wing(s),
        c.feather,
        [96, 271, -21],
        [246, 198 + 118 * spread, -91],
        [229 + 147 * spread, 194 + 323 * spread, -65],
        45,
        26,
        s,
        7,
        6,
        -0.13
      );
    }
    oval(j.body, c.gold, [61, 144, 64], [34, 37, 35], 8, 4, s);
    blade(j.head, c.feather, [39, 554, 13], [92, 591, 44], [110, 675, 0], 28, 24, s);
    oval(j.head, c.glow, [105, 660, 2], [17, 25, 16], 6, 4, s);
  }
  blade(j.head, c.feather, [0, 560, 3], [-26, 651, 47], [32, 725, 5], 42, 33, 1, 8, 7);
  oval(j.head, c.glow, [19, 704, 18], [22, 28, 20], 7, 5);
  oval(j.head, c.gold, [0, 389, 194], [33, 26, 29], 10, 5, 1, 0, 0, -0.6);
  oval(j.head, c.gold, [0, 409, 189], [43, 22, 38], 10, 5);
  for (let i = 0; i < 3; i++) {
    blade(
      j.tail,
      c.feather,
      [50, 246, -63],
      [130 + i * 42, 98, -165],
      [205 + 57 * i, 69 + i * 20, -178],
      30,
      17,
      1,
      6,
      6
    );
  }
}

function lemur({ oval, blade, surface, loft }: Sculpt) {
  // Taper the ribcage into the hips, leaving room for two flexed hind legs.
  loft(j.body, c.body, 14, [
    [0, 130, -40, 0, 0],
    [0, 145, -36, 75, 84],
    [0, 181, -27, 110, 92],
    [0, 245, -6, 119, 109],
    [0, 309, 4, 135, 117],
    [0, 368, 16, 127, 89],
    [0, 405, 24, 0, 0],
  ]);
  for (const s of sides) {
    const w = wing(s);
    // The top of each membrane shares the forearm's arc. Its trailing edge
    // bows inward from wrist to ankle instead of hanging off the arm.
    const shoulder: Point = [59, 325, 7],
      elbow: Point = [215, 249, 13];
    const wrist: Point = [359 - s * 9, 433 + s * 28, 62];
    surface(
      w,
      c.patagium,
      10,
      10,
      (u, t, v) => {
        const a = 1 - t,
          bow = sin(PI * t);
        const arm = (i: 0 | 1 | 2) => a * a * shoulder[i] + 2 * a * t * elbow[i] + t * t * wrist[i];
        const drop = 166 * a ** 0.75 + 70 * bow;
        const edge = (u + 1) * 0.5;
        return [s * arm(0), arm(1) - edge * drop, arm(2) - 11 - 69 * edge * bow + 15 * v * bow];
      },
      s
    );
    blade(w, c.skin, shoulder, elbow, wrist, 35, 35, s, 9, 8, -0.64);
    oval(w, c.mitten, [wrist[0] - 7, wrist[1] - 9, wrist[2]], [35, 33, 34], 7, 5, s, -0.46);
    for (let k = -1; k <= 1; k++) {
      oval(
        w,
        c.mitten,
        [wrist[0] + 9 + k * 17, wrist[1] + 12 - 10 * k - 7 * k * k, 73],
        [12, 23 - 3 * k * k, 12],
        5,
        3,
        s,
        -0.37 - 0.35 * k
      );
    }
    oval(j.body, c.skin, [102, 196, 7], [63, 73, 77], 9, 5, s, -0.45);
    oval(j.body, c.mitten, [118, 141, 59], [39, 55, 47], 8, 5, s, -0.65);
    for (let k = -1; k <= 1; k++) {
      oval(
        j.body,
        c.mitten,
        [133 + k * 19, 109 + 10 * k + 5 * k * k, 79],
        [12, 19, 17],
        5,
        3,
        s,
        0.66
      );
    }
    // Cup the ears with a thick outer fold and a soft lavender interior.
    surface(
      j.head,
      c.pinna,
      13,
      7,
      (u, t, v) => {
        const form = sin(t * PI) ** 0.68,
          ear = 67 * form * (1.17 - 0.36 * t);
        const fold = Math.max(0, v) ** 4 * form * 47;
        return [
          s * (98 + 123 * t + ear * u + 11 * sin(PI * t)),
          539 + 158 * t - 37 * u * form - 11 * t ** 4,
          16 - 43 * t + 52 * v * form - fold + 18 * u * form + 38 * t ** 4,
        ];
      },
      s
    );
    for (let layer = 0; layer < 2; layer++) {
      blade(
        j.head,
        c.ruff,
        [57, 414 + 10 * layer, 156],
        [130, 360 + 15 * layer, 141],
        [169 + 17 * layer, 429 + 19 * layer, 102],
        24,
        18,
        s,
        6,
        4,
        -0.6
      );
    }
  }
  blade(j.head, c.ruff, [-54, 596, 83], [-4, 639, 74], [39, 650, 18], 21, 22, 1, 5, 4, -0.4);
  // The tail leaves the pelvis behind the body and rises in a single swept curl.
  surface(j.tail, c.bands, 10, 17, (u, t, v) => {
    const a = 1 - t;
    const x = 92 * t + 633 * t * t - 385 * t * t * t;
    const y = 190 - 570 * t + 780 * t * t - 139 * t * t * t;
    const dx = 111 + 1208 * t - 1125 * t * t,
      dy = -672 + 1858 * t - 558 * t * t;
    const r = (43 - 20 * t) * sin(t * PI) ** 0.32;
    const across = (u * r) / Math.hypot(dx, dy);
    return [x + across * dy, y - across * dx, -111 - 34 * sin(PI * t) - 30 * a + v * r];
  });
  blade(
    j.tail,
    c.plume,
    [299, 173, -119],
    [339, 313, -103],
    [409, 287, -106],
    31,
    27,
    1,
    7,
    7,
    -0.6
  );
}

function lamb({ oval, blade, surface }: Sculpt) {
  oval(j.body, c.cloud, [0, 299, -76], [186, 173, 190], 14, 8);
  for (let i = 0; i < 10; i++) {
    const a = (2 * PI * i) / 10;
    oval(j.body, c.cloud, [197 * cos(a), 327 + 133 * sin(a), -32], [99, 98, 129], 9, 5);
  }
  for (const s of sides) {
    oval(j.body, c.ink, [103, 139, 56], [30, 54, 31], 8, 4, s);
    oval(j.body, c.ink, [161, 162, -98], [26, 42, 30], 8, 4, s);
    blade(wing(s), c.ivory, [90, 472, 66], [196, 468, 128], [254, 366, 170], 43, 22, s, 7, 6);
    blade(wing(s), c.pink, [131, 456, 102], [200, 435, 166], [240, 387, 181], 23, 10, s, 6, 5);
    // A pair of curled horns with a pale wool forelock between them.
    surface(
      j.head,
      c.gold,
      8,
      13,
      (u, t, v) => {
        const a = PI * (1.12 - 2.24 * t),
          r = 82 - 63 * t,
          thickness = sin(t * PI) ** 0.24 * (36 - 22 * t);
        return [
          s * (168 + cos(a) * (r - u * thickness)),
          537 + sin(a) * (r - u * thickness),
          69 + 50 * t + v * thickness,
        ];
      },
      s
    );
    oval(j.head, c.cloud, [86, 544, 115], [76, 66, 79], 9, 5, s);
  }
  oval(j.head, c.cloud, [0, 568, 139], [85, 71, 81], 10, 6);
}

const builders = { squirrel, moth, turtle, koi, phoenix, lemur, lamb };
export function gardenGeometry(species: Other, marketing: boolean) {
  const model = sculpt(marketing);
  face(model, species);
  builders[species](model);
  return model.finish();
}
