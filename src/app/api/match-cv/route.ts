import { signedInUserId } from "../../../lib/cv/store.ts";
import { routeSupabase } from "../../../lib/db/server.ts";
import { BadRequest, handle } from "../../../lib/http.ts";
import { matchCv, parseMatchForm } from "../../../lib/match/match.ts";

export const POST = handle(async (req) => {
  await signedInUserId(await routeSupabase());
  const form = await req.formData().catch(() => {
    throw new BadRequest("Send the job ad, CV and portfolio as a form");
  });
  return matchCv(parseMatchForm(form));
});
