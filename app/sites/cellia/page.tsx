import type { Metadata } from "next";
import Site from "@/sites/cellia/Site";

export const metadata: Metadata = { title: "CELLIA CLINIC — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
