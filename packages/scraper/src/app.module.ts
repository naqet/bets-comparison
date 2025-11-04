import { Module } from "@nestjs/common";
import { AppService } from "./app.service";
import { ServeStaticModule } from "@nestjs/serve-static";
import { join } from "path";
import { ValkeyModule } from "./valkey/valkey.module";
import { DbModule } from "./db/db.module";
import { SportsBlazeModule } from "./sports-blaze/sports-blaze.module";
import { SportsBlazeService } from "./sports-blaze/sports-blaze.service";
import { ConfigModule } from "@nestjs/config";
import { StsModule } from "./sts/sts.module";
import { LvbetModule } from "./lvbet/lvbet.module";

@Module({
  imports: [
    ConfigModule.forRoot(),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, "..", "static"),
    }),
    ValkeyModule,
    DbModule,
    SportsBlazeModule,
    StsModule,
    LvbetModule,
  ],
  providers: [AppService, SportsBlazeService],
})
export class AppModule {}
