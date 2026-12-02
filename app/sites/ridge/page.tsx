import type { Metadata } from "next";
import Site from "@/sites/ridge/Site";

export const metadata: Metadata = { title: "RIDGE CYCLES — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
