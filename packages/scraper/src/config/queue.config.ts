import { registerAs } from "@nestjs/config";
import { QueueOptions } from "bullmq";
import { z } from "zod";

const queueSchema = z.object({
  QUEUE_HOST: z.string().nonempty().default("localhost"),
  QUEUE_PORT: z.int().default(6379),
});

export type QueueConfig = z.infer<typeof queueSchema>;

export default registerAs("queue", () => {
  const parsed = queueSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error(
      "❌ Invalid queue configuration:",
      parsed.error.issues.map(
        (issue) => `${issue.path.join(".")}: ${issue.message}`,
      ),
    );
    process.exit(1);
  }

  const env = parsed.data;
  return {
    connection: {
      host: env.QUEUE_HOST,
      port: env.QUEUE_PORT,
    },
  } satisfies QueueOptions;
});
