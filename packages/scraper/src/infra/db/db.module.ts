import { createDbClient } from "@comparison/database";
import { Global, Module } from "@nestjs/common";
import { ConfigType } from "@nestjs/config";
import dbConfig from "src/config/db.config";

export const DB_CLIENT = "DB_CLIENT";

@Global()
@Module({
  providers: [
    {
      provide: DB_CLIENT,
      inject: [dbConfig.KEY],
      useFactory: (config: ConfigType<typeof dbConfig>) => {
        return createDbClient(config.url);
      },
    },
  ],
  exports: [DB_CLIENT],
})
export class DbModule {}
