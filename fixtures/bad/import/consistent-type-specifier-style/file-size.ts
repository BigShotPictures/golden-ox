import { type Stats } from "node:fs";

export const fileSize = (stats: Stats) => stats.size;
