"use client";

import "@/app/workspace-styles";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteNavigation } from "@/components/site-navigation";
import { LocalNotesClient } from "@/components/local-notes-client";
import { NoteSourceTabs } from "@/components/note-source-tabs";

export default function LocalLibraryPage() {
  const router = useRouter();
  return (
    <main className="library-view">
      <SiteNavigation activePage="local" />
      <header className="library-heading">
        <div>
          <p className="eyebrow"><Link href="/">NoteBooks</Link> <b>/</b> Local library</p>
          <h1>Local library</h1>
          <p>Your local notes and reading activity stay on this device.</p>
        </div>
      </header>
      <NoteSourceTabs
        activeSource="local"
        onChange={(source) => { if (source === "remote") void router.push("/remote"); }}
      />
      <LocalNotesClient />
    </main>
  );
}
