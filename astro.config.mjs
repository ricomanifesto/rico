import { defineConfig } from "astro/config";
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

        const mobileSvgPath = path.join(writingImagesDir, `${stem}-mobile.svg`);
        if (fs.existsSync(mobileSvgPath)) {
          return {
            type: "element",
            tagName: "picture",
            properties: {
              className: ["writing-diagram"],
            },
            children: [
              {
                type: "element",
                tagName: "source",
                properties: {
                  media: "(max-width: 680px)",
                  srcSet: `/images/writing/${stem}-mobile.svg`,
                },
                children: [],
              },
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
  integrations: [react()],
  markdown: {
    processor: satteri({
      mdastPlugins: [{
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
