import type { Metadata } from "next";
import Site from "@/sites/kasane/Site";

export const metadata: Metadata = { title: "かさね KASANE — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
