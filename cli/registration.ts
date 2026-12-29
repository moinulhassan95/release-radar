import ts from "typescript";

// Only narrow the review when the module is entirely declarative. A callback
// containing decisions, writes or independent work remains an implementation.
export function isActionRegistry(filename: string, source?: string) {
  if (!source || !/\.[jt]sx?$/i.test(filename) || !/\b(?:label|title)\s*:/.test(source)) return false;
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest);
  const imported = new Set<string>();
  let count = 0;

  function handler(value: ts.Expression) {
    if (ts.isIdentifier(value)) return imported.has(value.text);
    if (!ts.isArrowFunction(value) || !ts.isCallExpression(value.body)) return false;
    const callee = value.body.expression;
    if (!ts.isIdentifier(callee) || !imported.has(callee.text)) return false;
    return value.body.arguments.every(passive);
  }

  function passive(node: ts.Expression): boolean {
    if (ts.isParenthesizedExpression(node)) return passive(node.expression);
    if (ts.isLiteralExpression(node) || ts.isIdentifier(node) ||
        [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind)) return true;
    if (ts.isArrayLiteralExpression(node)) return node.elements.every(passive);
    if (ts.isObjectLiteralExpression(node)) return node.properties.every(p =>
      ts.isShorthandPropertyAssignment(p) ||
      (ts.isPropertyAssignment(p) && !ts.isComputedPropertyName(p.name) && passive(p.initializer)));
    if (ts.isArrowFunction(node)) return !ts.isBlock(node.body) && passive(node.body);
    if (ts.isNewExpression(node)) return ts.isIdentifier(node.expression) &&
      ["Set", "Map"].includes(node.expression.text) && (node.arguments ?? []).every(passive);
    return ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "map" && ts.isArrayLiteralExpression(node.expression.expression) &&
      passive(node.expression.expression) && node.arguments.every(passive);
  }

  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      if (!clause) return false; // Side-effect imports may execute business logic.
      if (clause.name) imported.add(clause.name.text);
      if (clause.namedBindings && ts.isNamedImports(clause.namedBindings))
        for (const element of clause.namedBindings.elements) imported.add(element.name.text);
      continue;
    }
    if (!ts.isVariableStatement(statement)) return false;
    for (const declaration of statement.declarationList.declarations) {
      const list = declaration.initializer;
      if (!list || !ts.isArrayLiteralExpression(list)) return false;
      for (const entry of list.elements) {
        if (!ts.isObjectLiteralExpression(entry)) return false;
        let labeled = false;
        let bound = false;
        for (const field of entry.properties) {
          if (!ts.isPropertyAssignment(field) || ts.isComputedPropertyName(field.name)) return false;
          const name = field.name.getText(file);
          if (/^(?:action|handler|run|onPress|onClick|onSelect|callback)$/.test(name)) {
            if (!handler(field.initializer)) return false;
            bound = true;
          } else {
            if (!passive(field.initializer)) return false;
            if (name === "title" || name === "label") labeled = true;
          }
        }
        if (!labeled || !bound) return false;
        count++;
      }
    }
  }
  return count > 0;
}
