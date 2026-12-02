import type { Metadata } from "next";
import Site from "@/sites/picodo/Site";

export const metadata: Metadata = { title: "ピコ堂 PICODO — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
