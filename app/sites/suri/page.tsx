import type { Metadata } from "next";
import Site from "@/sites/suri/Site";

export const metadata: Metadata = { title: "刷 SURI — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
