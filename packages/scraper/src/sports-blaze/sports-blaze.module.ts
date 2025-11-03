import { Module } from "@nestjs/common";
import { SportsBlazeService } from "./sports-blaze.service";

@Module({
  providers: [SportsBlazeService],
  exports: [SportsBlazeService],
})
export class SportsBlazeModule {}
