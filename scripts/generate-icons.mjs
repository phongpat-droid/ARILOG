// Home-screen PNGs: the ARILOG mark on a full square, inside the maskable safe zone.
import path from "node:path";
import sharp from "sharp";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="512" height="512">
  <rect width="40" height="40" fill="#0b1215"/>
  <g transform="translate(4 4) scale(0.8)">
    <path d="M11 2H29L38 11V29L29 38H11L2 29V11L11 2Z" fill="#121d22" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.2"/>
    <path d="M20 8.5L30.8 30.5H25.1L20 19.3L14.9 30.5H9.2L20 8.5Z" fill="#14c5bd"/>
    <path d="M14.2 24.4H25.8L24.2 28.2H15.8L14.2 24.4Z" fill="#ffffff"/>
  </g>
</svg>`;

const outDir = path.resolve(process.cwd(), "public", "icons");
for (const [name, size] of [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["apple-touch-icon.png", 180],
]) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(path.join(outDir, name));
}
console.log("Generated icon-192.png, icon-512.png, apple-touch-icon.png");
