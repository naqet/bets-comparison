import { Module } from "@nestjs/common";
import { ValkeyModule } from "./infra/valkey/valkey.module";
import { DbModule } from "./infra/db/db.module";
import { SportsBlazeModule } from "./domains/sports-blaze/sports-blaze.module";
import { ConfigModule, ConfigType } from "@nestjs/config";
import { BullModule } from "@nestjs/bullmq";
import { QueueModule } from "./infra/queue/queue.module";
import { BrowserModule } from "./infra/browser/browser.module";
import { ScheduleModule } from "@nestjs/schedule";
import { configLoader } from "./config/config.loader";
import queueConfig from "./config/queue.config";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: configLoader }),
    BullModule.forRootAsync({
      inject: [queueConfig.KEY],
      useFactory: (config: ConfigType<typeof queueConfig>) => config,
    }),
    ScheduleModule.forRoot(),
    ValkeyModule,
    DbModule,
    SportsBlazeModule,
    BrowserModule,
    QueueModule,
  ],
})
export class AppModule {}
