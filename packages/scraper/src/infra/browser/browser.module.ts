import { Global, Module } from "@nestjs/common";
import { BrowserProvider } from "./browser.provider";

@Global()
@Module({
  providers: [BrowserProvider],
  exports: [BrowserProvider],
})
export class BrowserModule {}
