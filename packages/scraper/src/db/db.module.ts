import { createDbClient } from "@comparison/database";
import { Global, Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";

export const DB_CLIENT = "DB_CLIENT";

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: DB_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const databaseUrl = configService.get<string>("DATABASE_URL");
        if (!databaseUrl) {
          throw new Error("DATABASE_URL environment variable is not set");
        }
        const client = createDbClient(databaseUrl);
        return client;
      },
    },
  ],
  exports: [DB_CLIENT],
})
export class DbModule {}
