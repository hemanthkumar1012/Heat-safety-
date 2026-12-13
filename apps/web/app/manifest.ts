import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "HeatSafe India", short_name: "HeatSafe", description: "Heat-safety guidance for outdoor workers", start_url: "/", display: "standalone", background_color: "#f5f7f3", theme_color: "#10251e", icons: [] };
}
