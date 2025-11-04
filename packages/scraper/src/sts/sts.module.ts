import { Module } from "@nestjs/common";
import { StsService } from "./sts.service";
import { BrowserProvider } from "src/browser/browser.provider";

@Module({
  providers: [BrowserProvider, StsService],
})
export class StsModule {}
