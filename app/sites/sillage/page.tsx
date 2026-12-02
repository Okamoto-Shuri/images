import type { Metadata } from "next";
import Site from "@/sites/sillage/Site";

export const metadata: Metadata = { title: "SILLAGE 香 — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
