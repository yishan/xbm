export const openapiCatalog = {
  id: "openapi-catalog",
  title: "OpenAPI Catalog",
  subtitle: "OpenAPI 3 render and validation (example data)",
  filename: "openapi.md",
  markdown: `# Preview Service OpenAPI（示例数据）

This is a fictional catalog API for the Preview Service. Numbers, paths and names are 示例数据.

The service is described in the [Preview Service notes][preview-notes]. Status art:

![Status mark（示例数据）][status-img]

<!-- This HTML comment must not appear in the preview. 示例数据: internal drafting note. -->

## Specification

\`\`\`openapi
openapi: 3.0.3
info:
  title: Preview Service（示例数据）
  version: 0.3.0
  description: Fictional API for listing and rendering sample documents.
servers:
  - url: https://preview.example.test/v1
    description: Example host
paths:
  /docs:
    get:
      summary: List sample documents
      operationId: listDocs
      parameters:
        - name: q
          in: query
          required: false
          description: Title search
          schema:
            type: string
      responses:
        "200":
          description: A page of documents
        "401":
          description: Missing bearer token
  /docs/{id}:
    get:
      summary: Fetch one document
      operationId: getDoc
      parameters:
        - name: id
          in: path
          required: true
          description: Document id
          schema:
            type: string
      responses:
        "200":
          description: The document
        "404":
          description: Unknown id
  /render:
    post:
      summary: Render markdown to HTML
      operationId: renderMarkdown
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
      responses:
        "200":
          description: Rendered HTML
        "422":
          description: Invalid markdown
\`\`\`

## Invalid example

The block below is also 示例数据. It is incomplete on purpose, so validation can report the missing fields.

\`\`\`openapi
openapi: 3.0.3
info:
  title: Broken Preview（示例数据）
paths: {}
\`\`\`

[preview-notes]: https://example.com/preview-notes
[status-img]: ./status-mark.svg
`,
}
