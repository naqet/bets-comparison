import { registerAs } from "@nestjs/config";
import { GlideClientConfiguration } from "@valkey/valkey-glide";
import z from "zod";

const vkSchema = z.object({
  VALKEY_HOST: z.string().nonempty().default("localhost"),
  VALKEY_PORT: z.int().default(6379),
});

export default registerAs("valkey", () => {
  const parsed = vkSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error(
      "❌ Invalid valkey configuration:",
      parsed.error.issues.map(
        (issue) => `${issue.path.join(".")}: ${issue.message}`,
      ),
    );
    process.exit(1);
  }

  return {
    addresses: [
      {
        host: parsed.data.VALKEY_HOST,
        port: parsed.data.VALKEY_PORT,
      },
    ],
  } satisfies GlideClientConfiguration;
});
