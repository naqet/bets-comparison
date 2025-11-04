import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Browser, launch } from "puppeteer";

@Injectable()
export class BrowserProvider implements OnModuleDestroy {
  private browser: Browser | null = null;

  async getBrowser() {
    if (!this.browser) {
      this.browser = await launch();
    }
    return this.browser;
  }

  async onModuleDestroy() {
    if (this.browser) {
      await this.browser.close();
    }
  }
}
