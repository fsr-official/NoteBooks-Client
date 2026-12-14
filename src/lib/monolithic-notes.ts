// Re-exports the shared monolithic-notes parser owned by NoteBooks-Local.
//
// NoteBooks-Client consumes the shared `@notebooks/monolithic-notes-parser`
// package (version 1.0.0). NoteBooks-Electron receives the parser through the
// Client build; there is no duplicate parser implementation in Electron.
export { parseMonolithicNote, headingPresentation } from "@notebooks/monolithic-notes-parser";
