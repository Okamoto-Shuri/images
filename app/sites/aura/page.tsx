import type { Metadata } from "next";
import Site from "@/sites/aura/Site";

export const metadata: Metadata = { title: "AURA SKIN — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
