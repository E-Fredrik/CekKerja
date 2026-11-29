import { allowedMode, BadRequest, handle } from "../../../lib/http.ts";
import { sealed } from "../../../lib/mail/seal.ts";
import { analyzeAd, parseAdRequest } from "./analyze-ad.ts";

export const checkAdRoute = handle(async (req, smartAllowed: boolean) => {
  const body = await req.json().catch(() => {
    throw new BadRequest("Send the job ad as JSON");
  });
  const request = parseAdRequest(body);
  return sealed("ad", await analyzeAd({ ...request, mode: allowedMode(request.mode, smartAllowed) }));
});
