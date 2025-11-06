import { registerAs } from "@nestjs/config";

export default registerAs("browser", () => {
  return {
    headless: true,
  };
});
