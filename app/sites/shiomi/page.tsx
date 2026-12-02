import type { Metadata } from "next";
import Site from "@/sites/shiomi/Site";

export const metadata: Metadata = { title: "潮見新報 SHIOMI SHIMPO — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
