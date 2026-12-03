import { allowedMode, BadRequest, handle } from "../../../lib/http.ts";
import { sealed } from "../../../lib/mail/seal.ts";
import { parseInterviewForm, parseInterviewRequest, prepareInterview } from "../../../lib/interview/prepare-interview.ts";

async function readInterview(req: Request) {
  if (req.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => {
      throw new BadRequest("Send the interview details as a form", "badRequest");
    });
    return parseInterviewForm(form);
  }
  const body = await req.json().catch(() => {
    throw new BadRequest("Send the interview details as JSON", "badRequest");
  });
  return parseInterviewRequest(body);
}

export const interviewRoute = handle(async (req, smartAllowed: boolean) => {
  const input = await readInterview(req);
  return sealed("interview", await prepareInterview({ ...input, mode: allowedMode(input.mode, smartAllowed) }));
});
