import type { Metadata } from "next";
import Site from "@/sites/hiraku/Site";

export const metadata: Metadata = { title: "株式会社ひらく HIRAKU — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
