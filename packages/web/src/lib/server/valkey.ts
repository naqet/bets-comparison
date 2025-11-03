import { GlideClient, GlideClientConfiguration } from "@valkey/valkey-glide";

const config: GlideClientConfiguration = {
  addresses: [
    {
      host: "localhost",
      port: 6379,
    },
  ],
  requestTimeout: 5000,
};

let vk: GlideClient | null = null;

export async function getValkeyClient(): Promise<GlideClient> {
  if (vk) {
    return vk;
  }

  vk = await GlideClient.createClient(config);
  return vk;
}

export function closeValkeyClient() {
  if (vk) {
    vk.close();
    vk = null;
  }
}
