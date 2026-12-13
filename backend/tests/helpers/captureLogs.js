import { logDestination } from "../../utils/logger.js";

// Capture the serialized Pino records, including the effects of redaction and error serializers.
export const captureLogs = (mock) => {
  const records = [];
  mock.method(logDestination, "write", (line) => {
    records.push(JSON.parse(line));
    return true;
  });
  return records;
};
