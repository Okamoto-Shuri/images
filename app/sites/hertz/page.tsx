import type { Metadata } from "next";
import Site from "@/sites/hertz/Site";

export const metadata: Metadata = { title: "HERTZ INSTRUMENTS — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
