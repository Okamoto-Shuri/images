import type { Metadata } from "next";
import Site from "@/sites/sukashi/Site";

export const metadata: Metadata = { title: "透 SUKASHI — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
