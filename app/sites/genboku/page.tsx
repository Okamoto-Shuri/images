import type { Metadata } from "next";
import Site from "@/sites/genboku/Site";

export const metadata: Metadata = { title: "玄墨 GENBOKU — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
