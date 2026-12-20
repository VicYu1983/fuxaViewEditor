export class TestElement {
  readonly localName: string
  namespaceURI: string
  readonly attributes: Record<string, string>
  readonly children: TestElement[]
  parentNode: TestElement | null = null
  parentElement: TestElement | null = null
  textContent: string
  ownerDocument?: TestDocument

  constructor(
    localNameOrAttributes: string | Record<string, string> = '',
    attributesOrNamespace: Record<string, string> | string | TestDocument = {},
    textContent = '',
    children: TestElement[] = [],
  ) {
    if (typeof localNameOrAttributes === 'string') {
      this.localName = localNameOrAttributes
      if (typeof attributesOrNamespace === 'string') {
        this.attributes = {}
        this.namespaceURI = attributesOrNamespace
      } else if (attributesOrNamespace instanceof TestDocument) {
        this.attributes = {}
        this.namespaceURI = 'http://www.w3.org/2000/svg'
        this.ownerDocument = attributesOrNamespace
      } else {
        this.attributes = { ...attributesOrNamespace }
        this.namespaceURI = 'http://www.w3.org/2000/svg'
      }
    } else {
      this.localName = ''
      this.attributes = { ...localNameOrAttributes }
      this.namespaceURI = 'http://www.w3.org/2000/svg'
    }
    this.textContent = textContent
    this.children = children
    for (const child of children) {
      child.parentNode = this
      child.parentElement = this
    }
  }

  getAttribute(name: string): string | null {
    return this.attributes[name] ?? null
  }

  hasAttribute(name: string): boolean {
    return Object.hasOwn(this.attributes, name)
  }

  setAttribute(name: string, value: string): void {
    this.attributes[name] = value
  }

  setAttributeNS(_namespace: string, name: string, value: string): void {
    this.attributes[name] = value
  }

  removeAttribute(name: string): void {
    delete this.attributes[name]
  }

  appendChild(child: TestElement): TestElement {
    child.parentNode = this
    child.parentElement = this
    this.children.push(child)
    return child
  }

  append(...nodes: TestElement[]): void {
    nodes.forEach((node) => this.appendChild(node))
  }

  insertBefore(node: TestElement, before: TestElement): TestElement {
    const index = this.children.indexOf(before)
    if (index < 0) return this.appendChild(node)
    node.parentNode = this
    node.parentElement = this
    this.children.splice(index, 0, node)
    return node
  }

  removeChild(node: TestElement): TestElement {
    const index = this.children.indexOf(node)
    if (index >= 0) this.children.splice(index, 1)
    node.parentNode = null
    node.parentElement = null
    return node
  }

  contains(node: TestElement): boolean {
    return this === node || this.children.some((child) => child.contains(node))
  }

  closest(selector: string): TestElement | null {
    if (matchesSelector(this, selector)) return this
    return this.parentNode?.closest(selector) ?? null
  }

  querySelector(selector: string): TestElement | null {
    for (const child of this.children) {
      if (matchesSelector(child, selector)) return child
      const nested = child.querySelector(selector)
      if (nested) return nested
    }
    return null
  }

  querySelectorAll(selector: string): TestElement[] {
    const matches: TestElement[] = []
    const visit = (node: TestElement): void => {
      for (const child of node.children) {
        if (matchesSelector(child, selector)) matches.push(child)
        visit(child)
      }
    }
    visit(this)
    return matches
  }

  getElementsByTagName(name = '*'): TestElement[] {
    const result: TestElement[] = []
    const visit = (node: TestElement): void => {
      for (const child of node.children) {
        if (name === '*' || name === '' || child.localName === name) result.push(child)
        visit(child)
      }
    }
    visit(this)
    return result
  }
}

export class TestDocument {
  readonly documentElement: TestElement | null

  constructor(documentElement: TestElement | null = null) {
    this.documentElement = documentElement
    if (documentElement) {
      documentElement.ownerDocument = this
    }
  }

  createElementNS(_namespace: string, name: string): TestElement {
    const element = new TestElement(name)
    element.ownerDocument = this
    return element
  }

  getElementsByTagName(name = '*'): TestElement[] {
    const root = this.documentElement
    if (!root) return []
    const matchesRoot = name === '*' || name === '' || root.localName === name
    return [
      ...(matchesRoot ? [root] : []),
      ...root.getElementsByTagName(name),
    ]
  }
}

function matchesSelector(element: TestElement, selector: string): boolean {
  if (selector === 'image[data-fuxa-icon-id]') {
    return element.localName === 'image' && Boolean(element.getAttribute('data-fuxa-icon-id'))
  }
  const attributeMatch = /^\[([^\]]+)\]$/.exec(selector)
  if (attributeMatch) return element.getAttribute(attributeMatch[1]!) !== null
  return element.localName === selector
}
