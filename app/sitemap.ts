import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/insights", "/model", "/docs"].map((path) => ({ url: `${siteUrl()}${path}` }));
}
