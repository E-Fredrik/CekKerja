import { analyzeContract } from "../../../lib/ai/analyze.ts";
import { allowedMode, BadRequest, checkFile, handle, langOf, modeOf } from "../../../lib/http.ts";
import { sealed } from "../../../lib/mail/seal.ts";

export const checkContractRoute = handle(async (req, smartAllowed: boolean) => {
  const form = await req.formData().catch(() => {
    throw new BadRequest("Upload the contract as a form with a file", "badRequest");
  });
  const mode = allowedMode(modeOf(form.get("mode")), smartAllowed);
  return sealed("contract", await analyzeContract(checkFile(form.get("file"), "Contract"), langOf(form.get("lang")), mode));
});
