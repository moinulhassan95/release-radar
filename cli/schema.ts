import { writeFileSync } from "node:fs";
import { z } from "zod";
import { reportSchema } from "./validate";

writeFileSync(
  "docs/report-v1.schema.json",
  JSON.stringify(z.toJSONSchema(reportSchema), null, 2) + "\n",
);
