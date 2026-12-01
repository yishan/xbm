import { techReadme } from "./tech-readme"
import { apiNotes } from "./api-notes"
import { architecture } from "./architecture"
import { openapiCatalog } from "./openapi-catalog"

export type SampleDoc = {
  id: string
  title: string
  subtitle: string
  filename: string
  markdown: string
}

export const DOCS: SampleDoc[] = [techReadme, apiNotes, architecture, openapiCatalog]

export function getDoc(id: string): SampleDoc {
  return DOCS.find((d) => d.id === id) ?? DOCS[0]!
}
