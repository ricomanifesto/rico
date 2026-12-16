import { defineConfig } from "astro/config";
import { machineEndpoints } from "./src/endpoints/index.mjs";
import react from "@astrojs/react";
import { satteri } from "@astrojs/markdown-satteri";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const writingImagesDir = path.join(projectRoot, "public", "images", "writing");
const writingSvgSrcPattern = /^\/images\/writing\/([a-z0-9-]+)\.svg$/;

function readSvgDimensions(svgPath) {
  if (!fs.existsSync(svgPath)) {
    return null;
  }

  const svgSource = fs.readFileSync(svgPath, "utf8");
  const rootTag = svgSource.match(/<svg\b[^>]*>/i)?.[0];
  if (!rootTag) {
    return null;
  }

  const width = rootTag.match(/\bwidth="(\d+)"/i)?.[1];
  const height = rootTag.match(/\bheight="(\d+)"/i)?.[1];
  if (!width || !height) {
    return null;
  }

  return {
    width: Number(width),
    height: Number(height),
  };
}

function createResponsiveWritingDiagramsPlugin() {
  return {
    name: "responsive-writing-diagrams",
    element: {
      filter: ["img"],
      visit(node, ctx) {
        const props = node.properties ?? {};
        const src = typeof props.src === "string" ? props.src : "";
        const match = src.match(writingSvgSrcPattern);
        if (!match) {
          return;
        }

        const stem = match[1];
        const desktopSvgPath = path.join(writingImagesDir, `${stem}.svg`);
        const dimensions = readSvgDimensions(desktopSvgPath);
        if (!dimensions) {
          return;
        }

        const darkMobileSvgPath = path.join(writingImagesDir, `${stem}-dark-mobile.svg`);
        const darkSvgPath = path.join(writingImagesDir, `${stem}-dark.svg`);
        const mobileSvgPath = path.join(writingImagesDir, `${stem}-mobile.svg`);
        const sources = [];

        if (fs.existsSync(darkMobileSvgPath)) {
          sources.push({
            type: "element",
            tagName: "source",
            properties: {
              "data-theme-media": "dark",
              "data-viewport-media": "(max-width: 680px)",
              media: "(max-width: 680px) and (prefers-color-scheme: dark)",
              srcSet: `/images/writing/${stem}-dark-mobile.svg`,
            },
            children: [],
          });
        }

        if (fs.existsSync(darkSvgPath)) {
          sources.push({
            type: "element",
            tagName: "source",
            properties: {
              "data-theme-media": "dark",
              media: "(prefers-color-scheme: dark)",
              srcSet: `/images/writing/${stem}-dark.svg`,
            },
            children: [],
          });
        }

        if (fs.existsSync(mobileSvgPath)) {
          sources.push({
            type: "element",
            tagName: "source",
            properties: {
              media: "(max-width: 680px)",
              srcSet: `/images/writing/${stem}-mobile.svg`,
            },
            children: [],
          });
        }

        if (sources.length > 0) {
          return {
            type: "element",
            tagName: "picture",
            properties: {
              className: ["writing-diagram"],
            },
            children: [
              ...sources,
              {
                type: "element",
                tagName: "img",
                properties: {
                  ...props,
                  width: dimensions.width,
                  height: dimensions.height,
                  loading: "lazy",
                  decoding: "async",
                },
                children: [],
              },
            ],
          };
        }

        ctx.setProperty(node, "width", dimensions.width);
        ctx.setProperty(node, "height", dimensions.height);
        ctx.setProperty(node, "loading", "lazy");
        ctx.setProperty(node, "decoding", "async");
      },
    },
  };
}

export default defineConfig({
  site: "https://ricomanifesto.com",
  trailingSlash: "always",
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "hover",
  },
  integrations: [react(), machineEndpoints],
  markdown: {
    processor: satteri({
      mdastPlugins: [{
        name: "writing-diagram-paths",
        image(node) {
          const url = node.url.replace(/^\.\.\/\.\.\/\.\.\/public/, "");
          if (url !== node.url && writingSvgSrcPattern.test(url)) return { ...node, url };
        },
      }, {
        name: "raw-html-as-text",
        html: (node) => ({ type: "text", value: node.value }),
      }],
      hastPlugins: [createResponsiveWritingDiagramsPlugin()],
    }),
  },
  vite: {
    resolve: {
      alias: {
        "@": path.resolve(projectRoot, "src"),
      },
    },
  },
});
