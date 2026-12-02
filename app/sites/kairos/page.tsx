import type { Metadata } from "next";
import Site from "@/sites/kairos/Site";

export const metadata: Metadata = { title: "KAIROS 刻 — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
