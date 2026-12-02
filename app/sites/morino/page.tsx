import type { Metadata } from "next";
import Site from "@/sites/morino/Site";

export const metadata: Metadata = { title: "森ノ書房 MORINO — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
