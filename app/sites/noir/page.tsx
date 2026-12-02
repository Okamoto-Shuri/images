import type { Metadata } from "next";
import Site from "@/sites/noir/Site";

export const metadata: Metadata = { title: "MAISON NOIR — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
