import "@/app/workspace-styles";
import Link from "next/link";
import { SiteNavigation } from "@/components/site-navigation";
import { LocalNotesClient } from "@/components/local-notes-client";

export default function LocalLibraryPage() {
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
      <LocalNotesClient />
    </main>
  );
}
