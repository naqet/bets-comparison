import { Global, Module } from "@nestjs/common";
import { type ConfigType } from "@nestjs/config";
import { GlideClient } from "@valkey/valkey-glide";
import valkeyConfig from "src/config/valkey.config";

export const VALKEY_CLIENT = "VALKEY_CLIENT";

@Global()
@Module({
  providers: [
    {
      provide: VALKEY_CLIENT,
      inject: [valkeyConfig.KEY],
      useFactory: async (config: ConfigType<typeof valkeyConfig>) => {
        const client = await GlideClient.createClient(config);
        return client;
      },
    },
  ],
  exports: [VALKEY_CLIENT],
})
export class ValkeyModule {}
