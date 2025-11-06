import { registerAs } from "@nestjs/config";
import z from "zod";

const dbSchema = z.object({
  DATABASE_URL: z.string().nonempty(),
});

export default registerAs("db", () => {
  const parsed = dbSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error(
      "❌ Invalid database configuration:",
      parsed.error.issues.map(
        (issue) => `${issue.path.join(".")}: ${issue.message}`,
      ),
    );
    process.exit(1);
  }
  const env = parsed.data;

  return {
    url: env.DATABASE_URL,
  };
});
