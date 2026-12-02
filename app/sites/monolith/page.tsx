import type { Metadata } from "next";
import Site from "@/sites/monolith/Site";

export const metadata: Metadata = { title: "MONOLITH — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
