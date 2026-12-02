import type { Metadata } from "next";
import Site from "@/sites/flowline/Site";

export const metadata: Metadata = { title: "FLOWLINE — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
