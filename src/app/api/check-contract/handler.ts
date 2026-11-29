import { analyzeContract } from "../../../lib/ai/analyze.ts";
import { allowedMode, BadRequest, checkFile, handle, langOf, modeOf } from "../../../lib/http.ts";

export const checkContractRoute = handle(async (req, smartAllowed: boolean) => {
  const form = await req.formData().catch(() => {
    throw new BadRequest("Upload the contract as a form with a file");
  });
  const mode = allowedMode(modeOf(form.get("mode")), smartAllowed);
  return analyzeContract(checkFile(form.get("file"), "Contract"), langOf(form.get("lang")), mode);
});
