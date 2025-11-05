import { Test, TestingModule } from "@nestjs/testing";
import { LvbetService } from "./lvbet.service";

describe("LvbetService", () => {
  let service: LvbetService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LvbetService],
    }).compile();

    service = module.get<LvbetService>(LvbetService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });
});
