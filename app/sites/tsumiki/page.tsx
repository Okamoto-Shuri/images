import type { Metadata } from "next";
import Site from "@/sites/tsumiki/Site";

export const metadata: Metadata = { title: "TSUMIKI — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
