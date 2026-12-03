import { allowedMode, BadRequest, handle } from "../../../lib/http.ts";
import { sealed } from "../../../lib/mail/seal.ts";
import { analyzeAd, parseAdRequest } from "../../../lib/ad/analyze-ad.ts";

export const checkAdRoute = handle(async (req, smartAllowed: boolean) => {
  const multipart = req.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data");
  const body = await (multipart ? req.formData().then((form) => Object.fromEntries(form)) : req.json()).catch(() => {
    throw new BadRequest("Send the job ad as JSON or a form", "badRequest");
  });
  const request = parseAdRequest(body);
  return sealed("ad", await analyzeAd({ ...request, mode: allowedMode(request.mode, smartAllowed) }));
});
