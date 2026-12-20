// guilty-cat — "The Goldfish Did It".
// One frame, whole alibi collapsing: an orange tabby sits beside the
// red mug it has just knocked over, one paw up in surrender, the other
// — dripping coffee — pointing at the goldfish, while coffee paw
// prints walk from the puddle straight back to the cat and a splash
// stains its white chest. The picture was generated in this session
// and ships as asset.jpg; this program checks it against the gate
// (a whole JPEG, exactly 1024x1024, at most 1 MiB) and copies those
// bytes unchanged to /output/entry.png. Deterministic: no network,
// no clock, no randomness, same output on every run.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1024 * 1024;
const SIDE = 1024;

// Walk the JPEG marker segments until the start-of-frame header,
// which carries the picture's height and width.
function frameSize(bytes: Buffer): { width: number; height: number } {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error("asset.jpg is not a JPEG (missing SOI marker)");
  }
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      throw new Error(`asset.jpg: expected a marker at byte ${offset}`);
    }
    const marker = bytes[offset + 1];
    if (marker === 0xda) break; // compressed scan starts; no frame seen
    const segmentLength = bytes.readUInt16BE(offset + 2);
    if (segmentLength < 2) {
      throw new Error(`asset.jpg: bad segment length ${segmentLength} at byte ${offset}`);
    }
    if (marker >= 0xc0 && marker <= 0xc2) {
      return {
        height: bytes.readUInt16BE(offset + 5),
        width: bytes.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + segmentLength;
  }
  throw new Error("asset.jpg: no JPEG frame header found");
}

async function main(): Promise<void> {
  const here = dirname(fileURLToPath(import.meta.url));
  const root = process.env.MAKEFUN_BOT_DIR ?? here;
  const picture = await readFile(join(root, "asset.jpg"));
  if (picture.length > MAX_BYTES) {
    throw new Error(`asset.jpg is ${picture.length} bytes, over the 1 MiB gate`);
  }
  const { width, height } = frameSize(picture);
  if (width !== SIDE || height !== SIDE) {
    throw new Error(`asset.jpg is ${width}x${height}, gate wants ${SIDE}x${SIDE}`);
  }
  await mkdir("/output", { recursive: true });
  await writeFile("/output/entry.png", picture);
  console.log(`guilty-cat: wrote ${width}x${height} picture, ${picture.length} bytes`);
}

await main();
