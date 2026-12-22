import Link from "next/link";
import { RemoteNotesClient } from "@/components/remote-notes-client";

export default function RemoteLibraryPage() {
  return (
    <main className="library-view">
      <header className="library-heading">
        <div>
          <p className="eyebrow"><Link href="/">NoteBooks</Link> <b>/</b> Remote library</p>
          <h1>Remote library</h1>
          <p>Notes from connected GitHub repositories.</p>
        </div>
      </header>
      <RemoteNotesClient />
    </main>
  );
}
