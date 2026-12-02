import type { Metadata } from "next";
import Site from "@/sites/yumori/Site";

export const metadata: Metadata = { title: "湯守 YUMORI — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
