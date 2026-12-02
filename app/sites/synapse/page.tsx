import type { Metadata } from "next";
import Site from "@/sites/synapse/Site";

export const metadata: Metadata = { title: "SYNAPSE AI — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
