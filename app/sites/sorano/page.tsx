import type { Metadata } from "next";
import Site from "@/sites/sorano/Site";

export const metadata: Metadata = { title: "空乃レジデンス SORANO — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
