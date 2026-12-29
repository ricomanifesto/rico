import { readFileSync } from "node:fs";
import { relative, sep } from "node:path";

const undrawnMarkup = /<!--[\s\S]*?-->|<(head|script|style)\b[\s\S]*?<\/\1>|<(?:"[^"]*"|'[^']*'|[^'">])*>/gi;

function readFontFaces(css) {
  return Array.from(css.matchAll(/@font-face\s*\{([^}]*)\}/g), ([, body]) => {
    const read = (name) => body.match(new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`))?.[1].trim() ?? "";
    return {
      url: body.match(/url\(["']?([^"')]+)/)?.[1] ?? "",
      descriptors: ["font-family", "font-weight", "font-style", "font-stretch"].map(read).join(" / "),
      ranges: read("unicode-range").split(",").map((part) => {
        const [first, last = first] = part.trim().slice(2).split("-");
        return [Number.parseInt(first.replaceAll("?", "0"), 16), Number.parseInt(last.replaceAll("?", "F"), 16)];
      }),
    };
  });
}

const covers = ({ ranges }, code) => ranges.some(([first, last]) => code >= first && code <= last);

function drawnText(html) {
  return html.replace(undrawnMarkup, "")
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(Number.parseInt(code, hex ? 16 : 10)));
}

export function checkSiteFonts(dist, files) {
  const failures = [];
  const label = (path) => relative(dist, path).split(sep).join("/");
  const bundled = (extension) => files.filter((path) => label(path).startsWith("_astro/") && path.endsWith(extension));
  const faces = bundled(".css").flatMap((path) => readFontFaces(readFileSync(path, "utf8")));
  const siteFaces = faces.filter(({ url }) => url.includes("-latin-site-"));
  const fullFaces = faces.filter(({ url }) => /-latin-(?!site-|ext-)/.test(url));
  if (siteFaces.length === 0) return ["Built CSS declares no -latin-site- font files"];

  // A browser combines faces of one family only when these descriptors are equal, and tries the last one first.
  for (const face of siteFaces) {
    const full = fullFaces.find(({ descriptors }) => descriptors === face.descriptors);
    if (!full || faces.indexOf(full) > faces.indexOf(face)) {
      failures.push(`${face.url} must follow a full Latin face with the same descriptors: ${face.descriptors}`);
    }
  }

  // Bundled scripts hold text that the interactive figures draw later.
  for (const path of [...files.filter((file) => file.endsWith(".html")), ...bundled(".js")]) {
    const source = readFileSync(path, "utf8");
    const outside = Array.from(new Set(path.endsWith(".html") ? drawnText(source) : source)).filter((character) => {
      const code = character.codePointAt(0);
      return code > 0x1f && fullFaces.some((face) => covers(face, code)) && !siteFaces.every((face) => covers(face, code));
    });
    if (outside.length > 0) {
      failures.push(`${label(path)} would download a full Latin font file for ${outside.join(" ")}. Add each character to scripts/generate-site-fonts.py and run it`);
    }
  }
  return failures;
}
