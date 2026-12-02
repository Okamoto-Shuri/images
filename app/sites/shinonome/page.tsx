import type { Metadata } from "next";
import Site from "@/sites/shinonome/Site";

export const metadata: Metadata = { title: "東雲美術館 SHINONOME — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
