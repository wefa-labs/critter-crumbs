// Run from the repository root. --foxes renders the first comparison only.
// --marketing also exports transparent art and --motion adds idle and press loops.
import { build } from "vite";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const foxes = process.argv.includes("--foxes");
const motion = process.argv.includes("--motion");
const marketing = motion || process.argv.includes("--marketing");
const out = resolve(".scratch/spirits");
await mkdir(out, { recursive: true });
const [bundle] = await build({
  configFile: false,
  publicDir: false,
  logLevel: "error",
  build: {
    write: false,
    target: "es2022",
    lib: {
      entry: resolve("packages/app/src/three/spirits/export.ts"),
      formats: ["iife"],
      name: "Studio",
    },
  },
});
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader", "--disable-gpu-compositing", "--disable-gpu-rasterization"],
});
const bytes = (uri) => Buffer.from(uri.split(",")[1], "base64");
try {
  const p = await browser.newPage({ offline: true });
  const errors = [];
  p.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await p.addScriptTag({ content: bundle.output.find((chunk) => chunk.type === "chunk").code });
  const cast = await p.evaluate(() => {
    window.studio = window.Studio.studio();
    return window.studio.cast;
  });
  const examples = [],
    heroes = [];
  for (const id of foxes ? ["fox"] : cast) {
    const rows = await p.evaluate((id) => window.studio.examples(id), id);
    const pictures = [];
    for (const row of rows) {
      const uri = await p.evaluate((p) => window.studio.sprite(p), row);
      if (errors.length || !uri.startsWith("data:image/webp"))
        throw new Error(errors[0] || "Cannot encode WebP");
      const target = resolve("packages/app/public", "." + row.path);
      if (!foxes && !motion) {
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, bytes(uri));
      }
      pictures.push({ ...row, uri });
      examples.push(row);
    }
    await p.setViewportSize({ width: 1440, height: 1200 });
    await p.evaluate(
      async ({ id, pictures }) => {
        document.body.replaceChildren();
        document.body.style.cssText =
          "margin:0;padding:34px 38px 42px;background:radial-gradient(#fff9eb,#f3e5ca);color:#472d22;text-align:center;font:22px Georgia,Liberation Serif,serif";
        const h = document.createElement("h1");
        h.style.cssText = "font:italic 42px Georgia,Liberation Serif,serif;margin:0 0 22px";
        h.textContent = "Critter Crumbs   /   " + window.studio.names[id];
        const grid = document.createElement("div");
        grid.style.cssText = "display:grid;grid-template-columns:repeat(4,1fr);gap:10px 20px";
        document.body.append(h, grid);
        for (const { address, uri, width, height } of pictures) {
          const tile = document.createElement("div"),
            frame = document.createElement("div"),
            img = document.createElement("img");
          frame.style.cssText = "width:312px;height:312px;margin:auto;overflow:hidden";
          img.style.cssText = "width:100%;transform-origin:50% 42%";
          img.style.transform = "scale(" + width + "," + height + ")";
          img.src = uri;
          frame.append(img);
          tile.append(frame, "0x…" + address.slice(-4));
          grid.append(tile);
        }
        await Promise.all([...document.images].map((img) => img.decode()));
      },
      { id, pictures }
    );
    await p.screenshot({ path: resolve(out, id + "-twelve.png") });
    console.log("Rendered", id, rows.length);
    if (marketing) {
      const hero = rows[0];
      const image = await p.evaluate((hero) => window.studio.image(hero, 1536, 0), hero);
      await writeFile(resolve(out, id + ".png"), bytes(image));
      heroes.push({ uri: image, name: await p.evaluate((id) => window.studio.names[id], id) });
      if (motion)
        for (const pressed of [false, true]) {
          const folder = resolve(out, id + (pressed ? "-press" : ""));
          await mkdir(folder, { recursive: true });
          for (let i = 0; i < (pressed ? 40 : 80); i++) {
            const uri = await p.evaluate(
              ({ hero, i, pressed }) => window.studio.frame(hero, i * 50, pressed),
              { hero, i, pressed }
            );
            if (errors.length) throw new Error(errors[0]);
            await writeFile(resolve(folder, String(i).padStart(3, "0") + ".png"), bytes(uri));
          }
        }
    }
  }
  if (marketing && !foxes) await family(p, heroes);
  await p.evaluate(() => window.studio.finish());
  await writeFile(resolve(out, "addresses.json"), JSON.stringify(examples, null, 2));
} finally {
  await browser.close();
}

async function family(page, entries) {
  await page.setViewportSize({ width: 1800, height: 1200 });
  await page.evaluate(async (entries) => {
    document.body.replaceChildren();
    document.body.style.cssText =
      "margin:0;color:#40291d;background:radial-gradient(ellipse at 48% 33%,#fffdf2,#f3e2c4);padding:56px 65px;text-align:center;font:32px Georgia,Liberation Serif,serif";
    const caption = document.createElement("div"),
      title = document.createElement("h1"),
      grid = document.createElement("section");
    caption.style.cssText = "font:700 20px Arial,sans-serif;color:#9e5d35;letter-spacing:7px";
    caption.textContent = "CRITTER CRUMBS";
    title.style.cssText = "font:italic 74px Georgia,Liberation Serif,serif;margin:10px auto 26px";
    title.textContent = "Garden Spirits";
    grid.style.cssText = "display:grid;grid-template-columns:repeat(4,1fr);gap:36px 4px";
    document.body.append(caption, title, grid);
    for (const { name, uri } of entries) {
      const item = document.createElement("div"),
        pic = document.createElement("img");
      pic.style.cssText = "display:block;width:385px;height:385px;margin:auto";
      pic.src = uri;
      item.append(pic, name);
      grid.append(item);
    }
    await Promise.all([...document.images].map((image) => image.decode()));
  }, entries);
  await page.screenshot({ path: resolve(out, "family.png") });
}
