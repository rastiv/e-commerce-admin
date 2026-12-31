// The package has no types of its own. Only what /docs uses.
interface Window {
  SwaggerUIBundle: (options: {
    url: string
    domNode: HTMLElement | null
    validatorUrl: string | null
    docExpansion: 'list' | 'full' | 'none'
    defaultModelsExpandDepth: number
    displayRequestDuration: boolean
    plugins: Array<{
      wrapComponents: Record<string, () => () => null>
    }>
  }) => unknown
}
