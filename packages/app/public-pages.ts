import { copy, formatCopy, seoCopy, whyCopy } from "@critter-crumbs/shared";
import type { Plugin } from "vite";

const site = "https://crittercrumbs.app";
const image = `${site}/scenes/social-preview.jpg`;
const portraitsModule = /(?:^|\/)spirits\/portraits\.ts$/;

const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const paragraph = (value: string) => `<p>${escape(value)}</p>`;

const pages = [
  {
    path: "/",
    label: copy["app.name"],
    file: "index.html",
    title: copy["seo.home.title"],
    description: seoCopy["seo.home.description"],
    body: paragraph(seoCopy["seo.home.description"]),
  },
  {
    path: "/how-it-works",
    label: copy["launch.learn"],
    file: "how-it-works.html",
    title: formatCopy("app.pageTitle", { title: copy["launch.learn"] }),
    description: seoCopy["seo.learn.description"],
    body: `${paragraph(copy["learn.handful.body"])}
      <ul>
        <li><strong>${escape(copy["phase.gathering"])}</strong> ${escape(copy["learn.phases.gathering"])}</li>
        <li><strong>${escape(copy["phase.scattering"])}</strong> ${escape(copy["learn.phases.scattering"])}</li>
        <li><strong>${escape(copy["phase.feast"])}</strong> ${escape(copy["learn.phases.feast"])}</li>
      </ul>
      ${paragraph(copy["learn.private.body"])}`,
  },
  {
    path: "/how-it-works/why",
    label: copy["why.title"],
    file: "how-it-works/why.html",
    title: formatCopy("app.pageTitle", { title: copy["why.title"] }),
    description: seoCopy["seo.why.description"],
    body: `${paragraph(whyCopy["why.promise.read.body"])}
      <h2>${escape(whyCopy["why.limit.title"])}</h2>
      ${paragraph(whyCopy["why.limit.body"])}`,
  },
];

type PublicPage = (typeof pages)[number];
type BundleChunk = {
  type: "chunk";
  fileName: string;
  imports: readonly string[];
  modules: Record<string, unknown>;
};
type BundleEntry = BundleChunk | { type: "asset" };
type Bundle = Record<string, BundleEntry>;

const isPortraitsModule = (id: string) => portraitsModule.test(id.replaceAll("\\", "/"));

function isPortraitsChunk(item: BundleEntry): item is BundleChunk {
  return item.type === "chunk" && Object.keys(item.modules).some(isPortraitsModule);
}

function loadedModules(html: string): Set<string> {
  const urls = new Set<string>();
  for (const match of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
    if (match[1]) urls.add(match[1]);
  }
  for (const match of html.matchAll(/<link\b([^>]*)>/g)) {
    const attrs = match[1] ?? "";
    if (!/\brel="modulepreload"/.test(attrs)) continue;
    const href = /\bhref="([^"]+)"/.exec(attrs)?.[1];
    if (href) urls.add(href);
  }
  return urls;
}

function portraitPreloads(bundle: Bundle, html: string, base: string): string[] {
  const portraits = Object.values(bundle).find(isPortraitsChunk);
  if (!portraits) return [];
  const loaded = loadedModules(html);
  const visited = new Set<string>();
  const links: string[] = [];
  const visit = (chunk: BundleChunk) => {
    if (visited.has(chunk.fileName)) return;
    visited.add(chunk.fileName);
    const href = `${base}${chunk.fileName.replace(/^\/+/, "")}`;
    if (!loaded.has(href)) {
      loaded.add(href);
      links.push(`<link rel="modulepreload" crossorigin href="${escape(href)}">`);
    }
    for (const imported of chunk.imports) {
      const next = bundle[imported];
      if (next?.type === "chunk") visit(next);
    }
  };
  visit(portraits);
  return links;
}

function renderShell(shell: string, page?: PublicPage) {
  const title = page?.title ?? copy["app.name"];
  const description = page?.description ?? seoCopy["seo.home.description"];
  const url = page && `${site}${page.path}`;
  const head = [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}">`,
    url ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">',
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${escape(copy["app.name"])}">`,
    `<meta property="og:title" content="${escape(title)}">`,
    `<meta property="og:description" content="${escape(description)}">`,
    ...(url ? [`<meta property="og:url" content="${url}">`] : []),
    `<meta property="og:image" content="${image}">`,
    '<meta property="og:image:type" content="image/jpeg">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${escape(seoCopy["seo.imageAlt"])}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:image:alt" content="${escape(seoCopy["seo.imageAlt"])}">`,
  ];
  const html = shell.replace("</head>", `  ${head.join("\n    ")}\n  </head>`);
  if (!page) return html;
  const otherPages = pages
    .filter((link) => link.path !== page.path)
    .map((link) => `<li><a href="${link.path}">${escape(link.label)}</a></li>`)
    .join("");
  return html.replace(
    '<div id="root"></div>',
    `<div id="root">
      <main class="public-page">
        <h1>${escape(page.label)}</h1>
        ${page.body}
        <nav><ul>${otherPages}</ul></nav>
      </main>
    </div>`
  );
}

export function publicPages(): Plugin {
  let base = "/";
  return {
    name: "critter-crumbs-public-pages",
    configResolved(config) {
      base = config.base.endsWith("/") ? config.base : `${config.base}/`;
    },
    transformIndexHtml(html, { originalUrl, server }) {
      if (!server) return html;
      const path = originalUrl?.split("?")[0];
      return renderShell(
        html,
        pages.find((page) => page.path === path)
      );
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const entry = bundle["index.html"];
        if (entry?.type !== "asset" || typeof entry.source !== "string")
          throw new Error("Expected Vite to emit index.html before generating the public pages.");
        const preloads = portraitPreloads(bundle, entry.source, base);
        let shell = entry.source;
        if (preloads.length) {
          const links = `  ${preloads.join("\n    ")}\n  </head>`;
          shell = shell.replace("</head>", () => links);
        }
        for (const page of pages) {
          const source = renderShell(shell, page);
          if (page.file === "index.html") entry.source = source;
          else this.emitFile({ type: "asset", fileName: page.file, source });
        }
        this.emitFile({ type: "asset", fileName: "app.html", source: renderShell(shell) });
        const urls = pages.map(({ path }) => `  <url><loc>${site}${path}</loc></url>`).join("\n");
        this.emitFile({
          type: "asset",
          fileName: "sitemap.xml",
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        });
      },
    },
  };
}
