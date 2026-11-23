import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { auth } from '@/src/config/firebase';
import { PRODUCTION_API_URL } from '@/shared/notifications';
import { POSTER_PATH, POSTER_PHOTO_MAX_PX, posterFileName, type PosterRequest } from '@/shared/poster';
import { translate } from '@/src/i18n';

// Shrinks a picked photo to a small JPEG data URL for the poster request.
export async function photoToDataUrl(uri: string, width: number, height: number): Promise<string> {
  const scale = Math.min(1, POSTER_PHOTO_MAX_PX / Math.max(width, height));
  const context = ImageManipulator.manipulate(uri);
  if (scale < 1) context.resize({ width: Math.round(width * scale), height: Math.round(height * scale) });
  const image = await context.renderAsync();
  const result = await image.saveAsync({ base64: true, compress: 0.85, format: SaveFormat.JPEG });
  return `data:image/jpeg;base64,${result.base64}`;
}

// Renders the poster on the web API and saves it to a fresh cache file
// (a new name each time so <Image> doesn't show a stale copy).
export async function makePoster(request: PosterRequest, previous?: File | null): Promise<File> {
  const user = auth.currentUser;
  if (!user) throw new Error(translate('push.loginNeeded'));
  const token = await user.getIdToken();

  const response = await fetch(`${process.env.EXPO_PUBLIC_API_URL ?? PRODUCTION_API_URL}${POSTER_PATH}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(request),
  });
  if (!response.ok) {
    const json = await response.json().catch(() => ({}));
    throw new Error(json.error ?? translate('poster.couldNotMake'));
  }
  const bytes = new Uint8Array(await response.arrayBuffer());

  const file = new File(Paths.cache, `${Date.now()}-${posterFileName(request.name)}`);
  file.create({ overwrite: true });
  file.write(bytes);
  if (previous?.exists) previous.delete();
  return file;
}
