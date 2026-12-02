import type { Metadata } from "next";
import Site from "@/sites/volt/Site";

export const metadata: Metadata = { title: "VOLT MOTORS — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
