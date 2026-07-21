import type { Metadata } from "next";

import { PrivateGallery } from "@/components/PrivateGallery";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Your Private Vexle Gallery",
  description: "Review, organize, and export flag drawings stored in your private Vexle profile.",
  robots: { index: false, follow: false },
};

export default function GalleryPage() {
  return (
    <>
      <SiteHeader active="gallery" />
      <main className="collection-page" id="main-content">
        <header className="collection-hero collection-hero-private">
          <p>Your work, not a public feed</p>
          <h1>Private Gallery</h1>
          <p>Browse, hide, restore, or privately export the latest saved Draw result for each flag and context. You choose if a result leaves this page.</p>
        </header>
        <PrivateGallery />
      </main>
      <SiteFooter />
    </>
  );
}
