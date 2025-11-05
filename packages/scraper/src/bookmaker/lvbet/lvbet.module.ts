import { Module } from "@nestjs/common";
import { LvbetService } from "./lvbet.service";
import { BullModule } from "@nestjs/bullmq";
import { QUEUE } from "src/infra/queue/queue.consts";

@Module({
  imports: [BullModule.registerQueue({ name: QUEUE })],
  providers: [LvbetService],
  exports: [LvbetService],
})
export class LvbetModule {}
