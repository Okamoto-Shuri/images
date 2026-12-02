import type { Metadata } from "next";
import Site from "@/sites/mebuki/Site";

export const metadata: Metadata = { title: "芽吹 MEBUKI FARMS — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
