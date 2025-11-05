import { Module } from "@nestjs/common";
import { StsService } from "./sts.service";
import { QUEUE } from "src/infra/queue/queue.consts";
import { BullModule } from "@nestjs/bullmq";

@Module({
  imports: [BullModule.registerQueue({ name: QUEUE })],
  providers: [StsService],
  exports: [StsService],
})
export class StsModule {}
