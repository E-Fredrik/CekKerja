import { allowedMode, BadRequest, handle } from "../../../lib/http.ts";
import { parseInterviewForm, parseInterviewRequest, prepareInterview } from "./prepare-interview.ts";

async function readInterview(req: Request) {
  if (req.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => {
      throw new BadRequest("Send the interview details as a form");
    });
    return parseInterviewForm(form);
  }
  const body = await req.json().catch(() => {
    throw new BadRequest("Send the interview details as JSON");
  });
  return parseInterviewRequest(body);
}

export const interviewRoute = handle(async (req, smartAllowed: boolean) => {
  const input = await readInterview(req);
  return prepareInterview({ ...input, mode: allowedMode(input.mode, smartAllowed) });
});
