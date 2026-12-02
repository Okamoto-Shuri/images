import type { Metadata } from "next";
import Site from "@/sites/kazenami/Site";

export const metadata: Metadata = { title: "風波 KAZENAMI ENERGY — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
