import dbConfig from "./db.config";
import browserConfig from "./browser.config";
import sportsBlazeConfig from "./sports-blaze.config";
import valkeyConfig from "./valkey.config";
import queueConfig from "./queue.config";

export const configLoader = [
  dbConfig,
  browserConfig,
  sportsBlazeConfig,
  valkeyConfig,
  queueConfig,
];
