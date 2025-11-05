import { Module } from "@nestjs/common";
import { ValkeyModule } from "./infra/valkey/valkey.module";
import { DbModule } from "./infra/db/db.module";
import { SportsBlazeModule } from "./domains/sports-blaze/sports-blaze.module";
import { ConfigModule } from "@nestjs/config";
import { BullModule } from "@nestjs/bullmq";
import { QueueModule } from "./infra/queue/queue.module";
import { BrowserModule } from "./infra/browser/browser.module";
import { ScheduleModule } from "@nestjs/schedule";

@Module({
  imports: [
    ConfigModule.forRoot(),
    BullModule.forRoot({ connection: { host: "localhost", port: 6379 } }),
    ScheduleModule.forRoot(),
    ValkeyModule,
    DbModule,
    SportsBlazeModule,
    BrowserModule,
    QueueModule,
  ],
})
export class AppModule {}
