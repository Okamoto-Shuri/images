import type { Metadata } from "next";
import Site from "@/sites/gekko/Site";

export const metadata: Metadata = { title: "寝台特急 月光 — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
