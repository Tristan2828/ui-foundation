// Pictures on this site read back as bytes: the rich-text editor's copy
// (rich-text-copy.ts) carries them on the clipboard. Not a contract path:
// any address on this origin the editor shows a picture from.
import { fetchOwnPicture } from "../transport";

/** The picture at `url` (on this site), or `null` when it can't be read as an image. Never throws. */
export async function readOwnPicture(url: string): Promise<Blob | null> {
  try {
    return await fetchOwnPicture(url);
  } catch {
    return null;
  }
}
