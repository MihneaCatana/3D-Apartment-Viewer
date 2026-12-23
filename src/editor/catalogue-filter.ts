import type { EditorState } from "./state.ts";

export function catalogueResults({
  catalog,
  collection,
  category,
  search,
}: Pick<EditorState, "catalog" | "collection" | "category" | "search">) {
  const query = search.trim().toLowerCase();
  return catalog.filter(
    (t) =>
      t.collection === collection &&
      (category === "All" || t.category === category) &&
      `${t.name} ${t.category}`.toLowerCase().includes(query),
  );
}
