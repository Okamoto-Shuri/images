import type { Metadata } from "next";
import Site from "@/sites/kohi/Site";

export const metadata: Metadata = { title: "KŌHĪ ROASTERS — Dynamic Web Showcase" };

export default function Page() {
  return <Site />;
}
