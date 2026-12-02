import type { Metadata } from "next";
import Site from "@/sites/kigi/Site";

export const metadata: Metadata = { title: "木々 KIGI FURNITURE — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
