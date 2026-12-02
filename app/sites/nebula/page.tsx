import type { Metadata } from "next";
import Site from "@/sites/nebula/Site";

export const metadata: Metadata = { title: "NEBULA VOYAGE — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
