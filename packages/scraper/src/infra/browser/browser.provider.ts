import {
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { type ConfigType } from "@nestjs/config";
import { Browser, launch } from "puppeteer";
import browserConfig from "src/config/browser.config";

@Injectable()
export class BrowserProvider implements OnModuleInit, OnModuleDestroy {
  private browser: Browser | null = null;
  private ready: Promise<void>;
  private resolveReady: () => void;

  constructor(
    @Inject(browserConfig.KEY)
    private readonly config: ConfigType<typeof browserConfig>,
  ) {
    this.ready = new Promise((res) => (this.resolveReady = res));
  }

  async onModuleInit() {
    if (!this.browser) {
      this.browser = await launch(this.config);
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
