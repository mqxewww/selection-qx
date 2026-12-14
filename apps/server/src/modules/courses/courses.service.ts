import { rm } from "node:fs/promises";
import { join } from "node:path";
import { HTTPException } from "hono/http-exception";

// The type the browser declares is not trusted: the format is read from the first bytes.
async function imageExtension(file: File) {
  const head = Buffer.from(await file.slice(0, 12).arrayBuffer()).toString("latin1");
  if (head.startsWith("\xff\xd8\xff")) return "jpg";
  if (head.startsWith("\x89PNG\r\n\x1a\n")) return "png";
  if (head.startsWith("RIFF") && head.slice(8) === "WEBP") return "webp";
  return null;
}

export async function removeImage(uploadsDir: string, name: string | null | undefined) {
  if (name) await rm(join(uploadsDir, name), { force: true });
}

/**
 * Saves the uploaded image under a new random name, then runs the database write with that name;
 * removes the file again if the write fails.
 */
export async function writeWithImage<T>(
  uploadsDir: string,
  file: File | undefined,
  write: (image: string | undefined) => T,
) {
  let image: string | undefined;
  if (file) {
    const extension = await imageExtension(file);
    if (!extension) {
      throw new HTTPException(400, { message: "L'image doit être au format JPEG, PNG ou WebP." });
    }
    image = `${crypto.randomUUID()}.${extension}`;
    await Bun.write(join(uploadsDir, image), file);
  }
  try {
    return write(image);
  } catch (err) {
    await removeImage(uploadsDir, image);
    throw err;
  }
}
