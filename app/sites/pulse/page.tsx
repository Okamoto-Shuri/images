import type { Metadata } from "next";
import Site from "@/sites/pulse/Site";

export const metadata: Metadata = { title: "PULSE FEST — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
