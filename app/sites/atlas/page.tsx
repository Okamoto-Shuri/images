import type { Metadata } from "next";
import Site from "@/sites/atlas/Site";

export const metadata: Metadata = { title: "ATLAS SCHOOL — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
