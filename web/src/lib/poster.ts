import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import * as hb from "harfbuzzjs";
import { BLOOD_TYPES } from "@shared/constants";
import { MONTHS } from "@shared/i18n/common";
import { POSTER_PHOTO_MAX_BYTES, POSTER_SIZE, type PosterRequest } from "@shared/poster";

// The poster is drawn as SVG and rasterised with resvg. Text is shaped with
// HarfBuzz and emitted as glyph paths, because resvg's own text layout breaks
// Malayalam conjuncts and spacing.

type Weight = 500 | 700 | 800;

const FONT_DIR = join(process.cwd(), "src/assets/fonts");
const fonts = new Map<Weight, { font: hb.Font; upem: number }>();

function fontFor(weight: Weight) {
  let entry = fonts.get(weight);
  if (!entry) {
    const face = new hb.Face(new hb.Blob(readFileSync(join(FONT_DIR, `AnekMalayalam-${weight}.ttf`))));
    entry = { font: new hb.Font(face), upem: face.upem };
    fonts.set(weight, entry);
  }
  return entry;
}

type TextOptions = {
  x: number;
  y: number; // baseline
  size: number;
  weight: Weight;
  fill: string;
  opacity?: number;
  anchor?: "start" | "middle" | "end";
  // Shrinks the font size until the line fits this width.
  maxWidth?: number;
};

function text(value: string, opts: TextOptions): string {
  const { font, upem } = fontFor(opts.weight);
  const buffer = new hb.Buffer();
  buffer.addText(value);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  const infos = buffer.getGlyphInfos();
  const positions = buffer.getGlyphPositions();

  const advance = positions.reduce((sum, p) => sum + p.xAdvance, 0);
  let size = opts.size;
  if (opts.maxWidth && (advance * size) / upem > opts.maxWidth) size = (opts.maxWidth * upem) / advance;
  const scale = size / upem;
  const width = advance * scale;
  const startX = opts.anchor === "middle" ? opts.x - width / 2 : opts.anchor === "end" ? opts.x - width : opts.x;

  let pen = 0;
  const paths: string[] = [];
  infos.forEach((glyph, i) => {
    const p = positions[i];
    const d = font.glyphToPath(glyph.codepoint);
    if (d) {
      const gx = (pen + p.xOffset) * scale;
      const gy = p.yOffset * scale;
      paths.push(`<path transform="translate(${(startX + gx).toFixed(2)} ${(opts.y - gy).toFixed(2)}) scale(${scale.toFixed(5)} ${(-scale).toFixed(5)})" d="${d}"/>`);
    }
    pen += p.xAdvance;
  });
  const opacity = opts.opacity !== undefined ? ` fill-opacity="${opts.opacity}"` : "";
  return `<g fill="${opts.fill}"${opacity}>${paths.join("")}</g>`;
}

const C = {
  blood: "#A3142B",
  bloodDark: "#7C0E20",
  kasavu: "#D9B45A",
  cream: "#F6EFDF",
  white: "#FFFFFF",
};

const COPY = {
  en: {
    brand: "Blood Bank Kerala",
    thanks: "Thank you",
    gave: "for donating blood",
    nth: (n: number) => `${ordinal(n)} donation`,
    first: "First donation",
    footer: "One donation can save up to three lives.",
  },
  ml: {
    brand: "ബ്ലഡ് ബാങ്ക് കേരള",
    thanks: "നന്ദി",
    gave: "രക്തം നൽകിയതിന്",
    nth: (n: number) => `${n}-ാമത്തെ രക്തദാനം`,
    first: "ആദ്യ രക്തദാനം",
    footer: "ഒരു രക്തദാനം മൂന്ന് ജീവൻ വരെ രക്ഷിക്കും.",
  },
};

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

function clip(value: string, max: number): string {
  const chars = Array.from(value.trim());
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : chars.join("");
}

export class PosterInputError extends Error {}

export type PosterInput = {
  name: string;
  bloodType: string;
  date: string;
  hospital: string;
  donationCount: number;
  photo: string | null;
  language: "en" | "ml";
};

export function validatePoster(body: Partial<PosterRequest>): PosterInput {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) throw new PosterInputError("Add the donor's name.");
  if (!BLOOD_TYPES.includes(body.bloodType as never)) throw new PosterInputError("Unknown blood group.");
  const date = typeof body.date === "string" ? body.date : "";
  if (!/^\d{4}-\d{2}-\d{2}/.test(date) || Number.isNaN(new Date(date).getTime())) {
    throw new PosterInputError("Invalid donation date.");
  }

  let photo: string | null = null;
  if (body.photo) {
    if (typeof body.photo !== "string" || !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(body.photo)) {
      throw new PosterInputError("The photo must be a JPEG or PNG.");
    }
    if (body.photo.length * 0.75 > POSTER_PHOTO_MAX_BYTES) throw new PosterInputError("The photo is too large.");
    photo = body.photo;
  }

  const count = Number(body.donationCount);
  return {
    name: clip(name, 40),
    bloodType: body.bloodType as string,
    date,
    hospital: typeof body.hospital === "string" ? clip(body.hospital, 60) : "",
    donationCount: Number.isInteger(count) && count > 0 && count < 1000 ? count : 0,
    photo,
    language: body.language === "ml" ? "ml" : "en",
  };
}

function formatDate(iso: string, language: "en" | "ml"): string {
  // Read the calendar day as sent (the client sends its local date).
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[language][m - 1]} ${y}`;
}

// Same drop as the app icon, in a 64x64 box.
const DROP = "M32 11c-1 0-1.9.5-2.4 1.3C24.5 20 17 29.6 17 37.5 17 45.8 23.7 52 32 52s15-6.2 15-14.5c0-7.9-7.5-17.5-12.6-25.2-.5-.8-1.4-1.3-2.4-1.3z";

export function posterSvg(input: PosterInput): string {
  const { width: W, height: H } = POSTER_SIZE;
  const copy = COPY[input.language];
  const cx = W / 2;
  const maxText = W - 160;
  const detail = [formatDate(input.date, input.language), input.hospital].filter(Boolean).join("  ·  ");
  const milestone = input.donationCount > 1 ? copy.nth(input.donationCount) : input.donationCount === 1 ? copy.first : "";

  // Centre piece: the donor's photo in a gold ring with a blood group badge,
  // or a big drop carrying the group.
  const cy = 500;
  const r = 230;
  const ring = `
    <circle cx="${cx}" cy="${cy}" r="${r + 18}" fill="none" stroke="${C.kasavu}" stroke-width="8"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${C.bloodDark}"/>`;
  const centre = input.photo
    ? `${ring}
      <clipPath id="photo"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
      <image href="${input.photo}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}"
        preserveAspectRatio="xMidYMid slice" clip-path="url(#photo)"/>
      <circle cx="${cx + r * 0.7}" cy="${cy + r * 0.7}" r="82" fill="${C.white}" stroke="${C.kasavu}" stroke-width="6"/>
      ${text(input.bloodType, { x: cx + r * 0.7, y: cy + r * 0.7 + 22, size: 66, weight: 800, fill: C.blood, anchor: "middle", maxWidth: 130 })}`
    : `${ring}
      <path d="${DROP}" transform="translate(${cx - 32 * 9} ${cy - 284}) scale(9)" fill="${C.white}"/>
      ${text(input.bloodType, { x: cx, y: cy + 92, size: 112, weight: 800, fill: C.blood, anchor: "middle", maxWidth: 220 })}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.blood}"/>
      <stop offset="1" stop-color="${C.bloodDark}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${text(input.bloodType, { x: W + 40, y: H - 120, size: 560, weight: 800, fill: C.white, opacity: 0.05, anchor: "end" })}

  <path d="${DROP}" transform="translate(${cx - 32 * 1.2} 34) scale(1.2)" fill="${C.white}"/>
  ${text(copy.brand, { x: cx, y: 150, size: 40, weight: 700, fill: C.white, anchor: "middle" })}
  <rect x="${cx - 60}" y="180" width="120" height="4" rx="2" fill="${C.kasavu}"/>

  ${centre}

  ${text(copy.thanks, { x: cx, y: 862, size: 56, weight: 500, fill: C.cream, anchor: "middle" })}
  ${text(input.name, { x: cx, y: 962, size: 92, weight: 800, fill: C.white, anchor: "middle", maxWidth: maxText })}
  ${text(copy.gave, { x: cx, y: 1030, size: 44, weight: 500, fill: C.cream, anchor: "middle" })}

  ${milestone ? `
  <rect x="${cx - 220}" y="1070" width="440" height="72" rx="36" fill="${C.kasavu}"/>
  ${text(milestone, { x: cx, y: 1118, size: 36, weight: 700, fill: C.bloodDark, anchor: "middle", maxWidth: 400 })}` : ""}

  ${text(detail, { x: cx, y: 1200, size: 34, weight: 500, fill: C.cream, anchor: "middle", maxWidth: maxText })}
  <rect x="80" y="1240" width="${W - 160}" height="2" fill="${C.white}" fill-opacity="0.2"/>
  ${text(copy.footer, { x: cx, y: 1298, size: 32, weight: 500, fill: C.white, opacity: 0.85, anchor: "middle", maxWidth: maxText })}
</svg>`;
}

export function renderPoster(input: PosterInput): Buffer {
  const resvg = new Resvg(posterSvg(input), { font: { loadSystemFonts: false }, fitTo: { mode: "original" } });
  return resvg.render().asPng();
}
