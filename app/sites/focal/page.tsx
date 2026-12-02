import type { Metadata } from "next";
import Site from "@/sites/focal/Site";

export const metadata: Metadata = { title: "FOCAL OPTICS — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
