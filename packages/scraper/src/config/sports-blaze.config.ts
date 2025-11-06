import { registerAs } from "@nestjs/config";
import z from "zod";

const sbSchema = z.object({
  SPORTS_BLAZE_API_KEY: z.string().nonempty(),
});

export default registerAs("sports-blaze", () => {
  const parsed = sbSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error(
      "❌ Invalid Sports Blaze configuration:",
      parsed.error.issues.map(
        (issue) => `${issue.path.join(".")}: ${issue.message}`,
      ),
    );
    process.exit(1);
  }
  const env = parsed.data;

  return {
    apiKey: env.SPORTS_BLAZE_API_KEY,
  };
});
