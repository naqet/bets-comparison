import { Module } from "@nestjs/common";
import { QueueProcessor } from "./queue.processor";
import { StsModule } from "src/bookmaker/sts/sts.module";
import { LvbetModule } from "src/bookmaker/lvbet/lvbet.module";
import { SportsBlazeModule } from "src/domains/sports-blaze/sports-blaze.module";

@Module({
  imports: [StsModule, LvbetModule, SportsBlazeModule],
  providers: [QueueProcessor],
})
export class QueueModule {}
