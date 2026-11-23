// Appreciation poster shared by the mobile app and the web app. The image is
// rendered by the web API (POST /api/poster); the optional photo is sent with
// the request, used for that one render and never stored.

export const POSTER_PATH = '/api/poster';
export const POSTER_SIZE = { width: 1080, height: 1350 };

// Photos are resized on the device before upload to stay well under the
// 4.5 MB request limit on Vercel.
export const POSTER_PHOTO_MAX_PX = 720;
export const POSTER_PHOTO_MAX_BYTES = 3 * 1024 * 1024;

export type PosterRequest = {
  name: string;
  bloodType: string;
  // ISO date string (yyyy-mm-dd or full ISO).
  date: string;
  hospital?: string;
  // Total donations including this one.
  donationCount?: number;
  // data:image/jpeg;base64,... or data:image/png;base64,...
  photo?: string;
  language?: 'en' | 'ml';
};

// File name used when the poster is saved or shared.
export function posterFileName(name: string): string {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `thank-you-${slug || 'donor'}.png`;
}
