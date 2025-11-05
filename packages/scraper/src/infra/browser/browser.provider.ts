import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Browser, launch } from "puppeteer";

@Injectable()
export class BrowserProvider implements OnModuleInit, OnModuleDestroy {
  private browser: Browser | null = null;
  private ready: Promise<void>;
  private resolveReady: () => void;

  constructor() {
    this.ready = new Promise((res) => (this.resolveReady = res));
  }

  async onModuleInit() {
    if (!this.browser) {
      this.browser = await launch();
    }
    this.resolveReady();
  }

  async getBrowser() {
    await this.ready;
    return this.browser!;
  }

  async onModuleDestroy() {
    if (this.browser) {
      await this.browser.close();
    }
  }
}
