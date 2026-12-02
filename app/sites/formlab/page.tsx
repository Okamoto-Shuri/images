import type { Metadata } from "next";
import Site from "@/sites/formlab/Site";

export const metadata: Metadata = { title: "FORM LAB — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
