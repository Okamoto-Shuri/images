import type { Metadata } from "next";
import Site from "@/sites/sorairo/Site";

export const metadata: Metadata = { title: "そらいろモバイル SORAIRO — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
