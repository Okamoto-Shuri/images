import type { Metadata } from "next";
import Site from "@/sites/marumaru/Site";

export const metadata: Metadata = { title: "まるまる生命 MARUMARU — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
