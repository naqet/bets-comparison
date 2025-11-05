import { Global, Module } from "@nestjs/common";
import { GlideClient, GlideClientConfiguration } from "@valkey/valkey-glide";

export const VALKEY_CLIENT = "VALKEY_CLIENT";

@Global()
@Module({
  providers: [
    {
      provide: VALKEY_CLIENT,
      useFactory: async () => {
        const config: GlideClientConfiguration = {
          addresses: [
            {
              host: "localhost",
              port: 6379,
            },
          ],
          requestTimeout: 5000,
        };

        const client = await GlideClient.createClient(config);
        return client;
      },
    },
  ],
  exports: [VALKEY_CLIENT],
})
export class ValkeyModule {}
