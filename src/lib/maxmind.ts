import maxmind, { CityResponse } from "maxmind";
import path from "node:path";

const maxmindDbPath =
  process.env.MAXMIND_DB_PATH ??
  path.resolve(process.cwd(), ".maxmind", "GeoLite2-City.mmdb");

export const openMaxmind = () => maxmind.open<CityResponse>(maxmindDbPath);
