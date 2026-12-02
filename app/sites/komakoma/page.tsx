import type { Metadata } from "next";
import Site from "@/sites/komakoma/Site";

export const metadata: Metadata = { title: "コマコマ KOMAKOMA — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
