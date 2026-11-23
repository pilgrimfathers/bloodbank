import { verifyCaller } from "@/lib/firebase-admin";
import { PosterInputError, renderPoster, validatePoster } from "@/lib/poster";
import { posterFileName, type PosterRequest } from "@shared/poster";

// Renders a thank-you poster PNG for a logged donation. Any signed-in user can
// make one; the optional photo is only used for this render and not stored.
export async function POST(request: Request) {
  try {
    const caller = await verifyCaller(request);
    if (!caller) return Response.json({ error: "Log in again: your session could not be verified." }, { status: 401 });

    const body = (await request.json().catch(() => ({}))) as Partial<PosterRequest>;
    const input = validatePoster(body);
    const png = renderPoster(input);

    return new Response(new Uint8Array(png), {
      headers: {
        "content-type": "image/png",
        "content-disposition": `inline; filename="${posterFileName(input.name)}"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof PosterInputError) return Response.json({ error: error.message }, { status: 400 });
    console.error("Poster error:", error);
    return Response.json({ error: "Could not make the poster. Try again in a minute." }, { status: 500 });
  }
}
