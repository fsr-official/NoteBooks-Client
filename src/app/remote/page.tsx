"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteNavigation } from "@/components/site-navigation";
import { RemoteNotesClient } from "@/components/remote-notes-client";
import { NoteSourceTabs } from "@/components/note-source-tabs";

export default function RemoteLibraryPage() {
  const router = useRouter();
  return (
    <main className="library-view">
      <SiteNavigation activePage="remote" />
      <header className="library-heading">
        <div>
          <p className="eyebrow"><Link href="/">NoteBooks</Link> <b>/</b> Remote library</p>
          <h1>Remote library</h1>
          <p>Notes from connected GitHub repositories.</p>
        </div>
      </header>
      <NoteSourceTabs
        activeSource="remote"
        onChange={(source) => { if (source === "local") void router.push("/local"); }}
      />
      <RemoteNotesClient />
    </main>
  );
}
