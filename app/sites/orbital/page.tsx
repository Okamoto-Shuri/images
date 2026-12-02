import type { Metadata } from "next";
import Site from "@/sites/orbital/Site";

export const metadata: Metadata = { title: "ORBITAL WORKS — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
