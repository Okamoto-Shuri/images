import type { Metadata } from "next";
import Site from "@/sites/minato/Site";

export const metadata: Metadata = { title: "湊ロジスティクス MINATO — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
