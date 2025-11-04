import { Module } from "@nestjs/common";
import { LvbetService } from "./lvbet.service";
import { BrowserProvider } from "src/browser/browser.provider";

@Module({
  providers: [BrowserProvider, LvbetService],
})
export class LvbetModule {}
