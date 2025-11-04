import { Module } from "@nestjs/common";
import { LvbetService } from "./lvbet.service";

@Module({
  providers: [LvbetService],
})
export class LvbetModule {}
