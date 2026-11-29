'use strict';

let _tiDeps = null;
function _ti() { return _tiDeps; }

const _nullInferExprTypeCache = new Map();
const _nullInferExprTypeActive = new Set();

function inferExprType(node, compileContext = null) {
  if (!node || node.kind !== 'nonterminal') { return 'any'; }
  const cache = compileContext
    ? (compileContext._inferExprTypeCache || (compileContext._inferExprTypeCache = new Map()))
    : _nullInferExprTypeCache;
  const active = compileContext
    ? (compileContext._inferExprTypeActive || (compileContext._inferExprTypeActive = new Set()))
    : _nullInferExprTypeActive;
  if (!compileContext && cache.size > 65536) {
    cache.clear();
  }
  if (cache.has(node)) return cache.get(node);
  if (active.has(node)) return 'any';
  active.add(node);
  const result = _inferExprTypeUncached(node, compileContext);
  active.delete(node);
  cache.set(node, result);
  return result;
}

function _inferExprTypeUncached(node, compileContext = null) {
  if (!node || node.kind !== 'nonterminal') { return 'any'; }
  const staticModel = compileContext
    ? _ti().resolveStaticModelFromExpression(node, node, compileContext)
    : null;
  if (staticModel) {
    if (staticModel.kind === 'string') { return 'string'; }
    if (staticModel.kind === 'number') { return 'number'; }
    if (staticModel.kind === 'bool') { return 'bool'; }
    if (staticModel.kind === 'array') { return 'array'; }
    if (staticModel.kind === 'object' || staticModel.kind === 'catch-param') { return 'object'; }
  }
  if (node.name === 'identifier') {
    const identifierValue = _ti().findFirstIdentifierValue(node);
    if (identifierValue && compileContext && compileContext.tree && compileContext.callableParameterTypesByNode) {
      const path = _ti().findNodePath(compileContext.tree, node);
      for (let i = path.length - 2; i >= 0; i -= 1) {
        const ancestor = path[i];
        if (!ancestor || ancestor.kind !== 'nonterminal') {
          continue;
        }

        let callableNode = null;
        if (ancestor.name === 'functionDeclaration' || ancestor.name === 'functionExpression'
          || ancestor.name === 'arrowFunction' || ancestor.name === 'asyncArrowFunction') {
          callableNode = ancestor;
        }
        if (!callableNode) {
          continue;
        }

        const paramTypes = compileContext.callableParameterTypesByNode.get(callableNode);
        const cppType = paramTypes ? paramTypes.get(identifierValue) : null;
        if (cppType === 'const char*') { return 'string'; }
        if (cppType === 'double' || cppType === 'int') { return 'number'; }
        if (cppType === 'void*') { return 'object'; }
        break;
      }
    }
    if (compileContext) {
      const initializerExpr = _ti().findBoundVariableInitializerExpressionAtNode(identifierValue, node, compileContext);
      if (initializerExpr && initializerExpr !== node) {
        return inferExprType(initializerExpr, compileContext);
      }
    }
  }
  if (node.name === 'arrowFunction' || node.name === 'asyncArrowFunction') {
    return 'function';
  }
  if (node.name === 'conditionalExpression' || node.name === 'conditionalExpressionNoIn') {
    const children = node.children || [];
    const hasTernary = children.some((child) => child && child.kind === 'terminal' && child.value === '?');
    if (!hasTernary) {
      const ntc = children.filter((child) => child && child.kind === 'nonterminal');
      return ntc.length === 1 ? inferExprType(ntc[0], compileContext) : 'any';
    }

    const branchTypes = children
      .filter((child) => child && child.kind === 'nonterminal' && child.name === 'assignmentExpression')
      .map((child) => inferExprType(child, compileContext));
    if (branchTypes.every((type) => type === 'number' || type === 'bool')) {
      return 'number';
    }
    if (branchTypes.some((type) => type === 'string') && branchTypes.every((type) => type === 'string' || type === 'any')) {
      return 'string';
    }
    return 'any';
  }
  if (_ti().INFIX_EXPRESSION_NODES.has(node.name) || node.name === 'unaryExpression' || node.name === 'postfixExpression') {
    if (_ti().INFIX_EXPRESSION_NODES.has(node.name)) {
      const operatorTokens = (node.children || [])
        .filter((child) => child && child.kind === 'terminal')
        .map((child) => _ti().mapInfixOperator(String(child.value || '').trim()))
        .filter((v) => Boolean(v));
      if (operatorTokens.includes('instanceof')) {
        return 'bool';
      }
      if (operatorTokens.some((token) => ['==', '!=', '<', '<=', '>', '>='].includes(token))) {
        return 'bool';
      }
      if (operatorTokens.some((token) => _ti().INT_ONLY_INFIX_OPERATORS.has(token))) {
        return 'number';
      }
    }

    const loweredKinds = (node.children || []).filter((child) => child && child.kind === 'nonterminal');
    const childTypes = loweredKinds.map((child) => inferExprType(child, compileContext));
    if (childTypes.includes('string')) {
      return 'string';
    }
    if (childTypes.every((type) => String(type) === 'number' || String(type) === 'bool')) {
      return 'number';
    }
  }
  if (node.name === 'exponentiationExpression' || node.name === 'exponentiationExpressionNoIn') {
    const childTypes = (node.children || [])
      .filter((child) => child && child.kind === 'nonterminal')
      .map((child) => inferExprType(child, compileContext));
    if (childTypes.includes('string')) {
      return 'string';
    }
    if (childTypes.every((type) => String(type) === 'number' || String(type) === 'bool')) {
      return 'number';
    }
  }
  if (node.name === 'memberExpression' || node.name === 'memberExpressionNoIn') {
    const memberChildren = node.children || [];
    const directPropertyIndex = memberChildren.findIndex(
      (child) => child && child.kind === 'terminal' && child.value === '.'
    );
    const baseExpressionNode = directPropertyIndex > 0 ? memberChildren[0] : null;
    const baseBindingName = baseExpressionNode ? _ti().findFirstIdentifierValue(baseExpressionNode) : null;
    if (baseBindingName && _ti().findBoundClassInstanceTypeAtNode(baseBindingName, node, compileContext)) {
      return 'number';
    }
  }
  if (_ti().EXPR_PASSTHROUGH_NODES.has(node.name)) {
    const ntc = (node.children || []).filter((c) => c.kind === 'nonterminal');
    if (ntc.length === 1 && !(node.children || []).some((c) => c && c.kind === 'terminal' && (c.value === '.' || c.value === '['))) {
      return inferExprType(ntc[0], compileContext);
    }
    if (node.name !== 'memberExpression' && node.name !== 'memberExpressionNoIn') {
      return 'any';
    }
  }
  if (node.name === 'callExpression') {
    const { memberExprNode, argExprs } = _ti().extractCallExpressionMemberAndArgs(node);
    const pathSegments = memberExprNode ? _ti().extractPathFromMemberExpression(memberExprNode) : null;
    const memberChildren = memberExprNode ? (memberExprNode.children || []) : [];
    let directPropertyIndex = -1;
    for (let i = memberChildren.length - 1; i >= 0; i -= 1) {
      if (memberChildren[i] && memberChildren[i].kind === 'terminal' && memberChildren[i].value === '.') {
        directPropertyIndex = i;
        break;
      }
    }
    const directPropertyNode = directPropertyIndex >= 0 ? memberChildren[directPropertyIndex + 1] : null;
    const directPropertyName = directPropertyNode ? _ti().findFirstIdentifierValue(directPropertyNode) : null;
    if (directPropertyName === 'padStart' || directPropertyName === 'padEnd' || directPropertyName === 'join' || directPropertyName === 'slice' || directPropertyName === 'substring' || directPropertyName === 'replace' || directPropertyName === 'trim') {
      return 'string';
    }
    if (Array.isArray(pathSegments)) {
      const fullPath = pathSegments.join('.');
      if (fullPath === 'JSON.stringify' || fullPath === 'String' || fullPath === 'String.fromCharCode') return 'string';
      if (fullPath === 'Math.min' || fullPath === 'Math.max' || fullPath === 'Number') return 'number';
      if (fullPath === 'Array.isArray' || fullPath === 'Number.isInteger' || fullPath === 'Object.prototype.hasOwnProperty.call') return 'bool';
    }
    if (Array.isArray(pathSegments) && pathSegments.join('.') === 'Array.prototype.slice.call') {
      return 'array';
    }
    if (Array.isArray(pathSegments) && pathSegments.length === 2
      && !['console', 'Math', 'Object', 'Reflect', 'Promise', 'Atomics', 'Array', 'JSON', 'String', 'Number', 'this'].includes(pathSegments[0])
      && compileContext && !_ti().isIdentifierBoundAtNode(pathSegments[0], node, compileContext)
      && !(compileContext.localFunctionNames && compileContext.localFunctionNames.has(pathSegments[0]))
      && !(compileContext.functionReturnTypes && compileContext.functionReturnTypes.has(pathSegments[0]))) {
      return 'number';
    }
    if (directPropertyName === 'includes' || directPropertyName === 'has' || directPropertyName === 'test') {
      return 'bool';
    }
    if (directPropertyName === 'map' || directPropertyName === 'filter' || directPropertyName === 'match') {
      return 'array';
    }
    if (directPropertyName === 'reduce' || directPropertyName === 'reduceRight') {
      if (argExprs.length >= 2) {
        return inferExprType(argExprs[1], compileContext);
      }
      return 'any';
    }
    if (directPropertyName === 'indexOf' || directPropertyName === 'lastIndexOf' || directPropertyName === 'findIndex' || directPropertyName === 'charCodeAt') {
      return 'number';
    }
    const hasChainedDot = (node.children || []).some((c) => c && c.kind === 'terminal' && c.value === '.');
    if (!directPropertyName && !hasChainedDot && Array.isArray(pathSegments) && pathSegments.length === 1 && compileContext) {
      const calleeName = pathSegments[0];
      const returnTypeCpp = compileContext.functionReturnTypes && compileContext.functionReturnTypes.get(calleeName);
      if (returnTypeCpp === 'const char*') { return 'string'; }
      if (returnTypeCpp === 'double' || returnTypeCpp === 'int') { return 'number'; }
      if (returnTypeCpp === 'void*') { return 'object'; }
      if (_ti().isIdentifierBoundAtNode(calleeName, node, compileContext)) { return 'number'; }
    }

    if (Array.isArray(pathSegments) && pathSegments.length === 2 && compileContext && compileContext.topLevelAssignedFunctionExpressionSymbols) {
      const directAssignedSymbol = compileContext.topLevelAssignedFunctionExpressionSymbols.get(pathSegments.join('.'));
      const directAssignedReturnType = directAssignedSymbol
        ? compileContext.functionReturnTypes && compileContext.functionReturnTypes.get(directAssignedSymbol)
        : null;
      if (directAssignedReturnType === 'const char*') { return 'string'; }
      if (directAssignedReturnType === 'double' || directAssignedReturnType === 'int') { return 'number'; }
      if (directAssignedReturnType === 'void*') { return 'object'; }
    }

    if (Array.isArray(pathSegments) && pathSegments.length >= 2 && compileContext && _ti().isIdentifierBoundAtNode(pathSegments[0], node, compileContext)) {
        const instanceType = _ti().findBoundClassInstanceTypeAtNode(pathSegments[0], node, compileContext);
      const prototypeMethodSymbol = _ti().findPrototypeMethodSymbolForInstanceType(
        instanceType,
        pathSegments[pathSegments.length - 1],
        compileContext
      );
      const prototypeReturnType = prototypeMethodSymbol
        ? (compileContext.functionReturnTypes && compileContext.functionReturnTypes.get(prototypeMethodSymbol))
        : null;
      if (prototypeReturnType === 'const char*') { return 'string'; }
      if (prototypeReturnType === 'double' || prototypeReturnType === 'int') { return 'number'; }
      if (prototypeReturnType === 'void*') { return 'object'; }
      return instanceType ? 'number' : 'any';
    }
    return 'any';
  }
  if (node.name === 'updateExpression') {
    const hasIncDec = (node.children || []).some((c) => c && c.kind === 'terminal' && (c.value === '++' || c.value === '--'));
    if (hasIncDec) {
      return 'number';
    }
    const ntc = (node.children || []).filter((c) => c && c.kind === 'nonterminal');
    if (ntc.length === 1) {
      return inferExprType(ntc[0], compileContext);
    }
  }
  if (node.name === 'leftHandSideExpression') {
    const ntc = (node.children || []).filter((c) => c && c.kind === 'nonterminal');
    if (ntc.length === 1) {
      return inferExprType(ntc[0], compileContext);
    }
  }
  if (node.name === 'newExpression' || node.name === 'memberExpression') {
    const hasNewToken = (node.children || []).some((c) => c && c.kind === 'terminal' && c.value === 'new');
    if (hasNewToken) {
      return 'object';
    }
    if (node.name === 'newExpression') {
      const ntc = (node.children || []).filter((c) => c && c.kind === 'nonterminal');
      if (ntc.length === 1) {
        return inferExprType(ntc[0], compileContext);
      }
    }
  }
  if (node.name === 'memberExpression') {
    const staticModel = _ti().resolveStaticModelFromExpression(node, node, compileContext);
    if (staticModel) {
      if (staticModel.kind === 'string') { return 'string'; }
      if (staticModel.kind === 'number') { return 'number'; }
      if (staticModel.kind === 'bool') { return 'bool'; }
      if (staticModel.kind === 'array') { return 'array'; }
      if (staticModel.kind === 'object' || staticModel.kind === 'catch-param') { return 'object'; }
    }

    const memberChildren = node.children || [];
    let directPropertyIndex = -1;
    for (let i = memberChildren.length - 1; i >= 0; i -= 1) {
      if (memberChildren[i] && memberChildren[i].kind === 'terminal' && memberChildren[i].value === '.') {
        directPropertyIndex = i;
        break;
      }
    }
    const directPropertyNode = directPropertyIndex >= 0 ? memberChildren[directPropertyIndex + 1] : null;
    const directPropertyName = directPropertyNode ? _ti().findFirstIdentifierValue(directPropertyNode) : null;
    const baseExpressionNode = directPropertyIndex > 0 ? memberChildren[0] : null;
    if (directPropertyName === 'length' || directPropertyName === 'byteLength') {
      return 'number';
    }
    if (directPropertyName === 'message') {
      return 'string';
    }
    if (baseExpressionNode && directPropertyName) {
      const baseIsThis = Boolean(_ti().findFirstTerminalByToken(baseExpressionNode, 'TOKEN_this'));
      if (baseIsThis && compileContext && compileContext.objectLiteralPropertyTypesByFunctionNode) {
        const enclosingCallableNode = _ti().findEnclosingCallableNode(node, compileContext);
        const propertyTypes = enclosingCallableNode
          ? compileContext.objectLiteralPropertyTypesByFunctionNode.get(enclosingCallableNode)
          : null;
        const propertyType = propertyTypes ? propertyTypes.get(directPropertyName) : null;
        if (propertyType) {
          return propertyType;
        }
      }
      if (baseIsThis && compileContext && compileContext.classFieldTypes) {
        const enclosingClass = compileContext._enclosingClassName;
        if (enclosingClass && compileContext.classFieldTypes.get(`${enclosingClass}.${directPropertyName}`) === 'int') {
          return 'number';
        }
      }

      const basePath = baseExpressionNode && baseExpressionNode.name === 'memberExpression'
        ? _ti().extractPathFromMemberExpression(baseExpressionNode, null)
        : null;
      const baseBindingName = Array.isArray(basePath) && basePath.length === 1
        ? basePath[0]
        : _ti().findFirstIdentifierValue(baseExpressionNode);
      if (baseBindingName) {
        const instanceType = _ti().findBoundClassInstanceTypeAtNode(baseBindingName, node, compileContext);
        if (instanceType) {
          // Class fields emitted by the current C++98 class wrapper are int.
          // Method calls use the callExpression branch above, so a direct
          // instance property access can safely retain numeric formatting.
          return 'number';
        }
        const propertyType = _ti().inferConstObjectLiteralPropertyTypeAtNode(
          baseBindingName,
          directPropertyName,
          node,
          compileContext
        );
        if (propertyType) {
          return propertyType;
        }
      }
      if (baseIsThis && compileContext && compileContext.classFieldTypes) {
        const enclosingClass = compileContext._enclosingClassName;
        if (enclosingClass && compileContext.classFieldTypes.get(`${enclosingClass}.${directPropertyName}`) === 'int') {
          return 'number';
        }
      }
    }
  }
  if (node.name === 'identifierReference') { return _ti().lowerIdentifierValue(_ti().findFirstIdentifierValue(node), compileContext); }
  if (node.name === 'primaryExpression') {
    const thisToken = (node.children || []).find((c) => c && c.kind === 'terminal' && c.token === 'TOKEN_this');
    if (thisToken) {
      return 'object';
    }
    const litChild = (node.children || []).find((c) => c.kind === 'nonterminal' && c.name === 'literal');
    if (litChild) {
      return inferExprType(litChild, compileContext);
    }
    const objectChild = (node.children || []).find((c) => c.kind === 'nonterminal' && c.name === 'objectLiteral');
    if (objectChild) {
      return 'object';
    }
    const arrayChild = (node.children || []).find((c) => c.kind === 'nonterminal' && c.name === 'arrayLiteral');
    if (arrayChild) {
      return 'array';
    }
    const directChildren = (node.children || []).filter((c) => c && c.kind === 'nonterminal');
    if (directChildren.length === 1) {
      return inferExprType(directChildren[0], compileContext);
    }
    return 'any';
  }
  if (node.name === 'templateLiteral') { return 'string'; }
  if (node.name === 'literal') {
    for (const child of (node.children || [])) {
      if (child.kind !== 'nonterminal') { continue; }
      if (child.name === 'stringLiteral') { return 'string'; }
      if (child.name === 'numericLiteral') { return 'number'; }
      if (child.name === 'booleanLiteral') { return 'bool'; }
      if (child.name === 'nullLiteral') { return 'null'; }
      if (child.name === 'objectLiteral') { return 'object'; }
      if (child.name === 'arrayLiteral') { return 'array'; }
    }
  }
  return 'any';
}

function inferPreciseCppTypeFromExpression(expressionNode, compileContext = null, localBindingCppTypes = new Map()) {
  if (!expressionNode || expressionNode.kind !== 'nonterminal') {
    return null;
  }

  if (expressionNode.name === 'newExpression' || expressionNode.name === 'memberExpression') {
    const hasNewToken = (expressionNode.children || []).some((c) => c && c.kind === 'terminal' && c.value === 'new');
    if (hasNewToken) {
      return 'void*';
    }
  }

  const staticModel = compileContext
    ? _ti().resolveStaticModelFromExpression(expressionNode, expressionNode, compileContext)
    : null;
  if (staticModel) {
    if (staticModel.kind === 'string') { return 'const char*'; }
    if (staticModel.kind === 'bool') { return 'int'; }
    if (staticModel.kind === 'null' || staticModel.kind === 'object' || staticModel.kind === 'array' || staticModel.kind === 'catch-param') {
      return 'void*';
    }
    if (staticModel.kind === 'number') {
      if (staticModel.raw && new RegExp("[.eE]").test(String(staticModel.raw))) {
        return 'double';
      }
      return Number.isInteger(Number(staticModel.value)) ? 'int' : 'double';
    }
  }

  if (_ti().hasNonterminal(expressionNode, 'stringLiteral')) {
    return 'const char*';
  }
  if (_ti().hasNonterminal(expressionNode, 'nullLiteral')) {
    return 'void*';
  }
  if (_ti().hasNonterminal(expressionNode, 'booleanLiteral')) {
    return 'int';
  }
  if (_ti().hasNonterminal(expressionNode, 'numericLiteral')) {
    const decimalToken = _ti().findFirstTerminalByToken(expressionNode, 'DecimalLiteral');
    return decimalToken && new RegExp("[.eE]").test(String(decimalToken.value || '')) ? 'double' : 'int';
  }
  const memberExprForLen = expressionNode.name === 'memberExpression'
    ? expressionNode
    : _ti().findFirstNonterminal(expressionNode, 'memberExpression');
  if (memberExprForLen && !(memberExprForLen.children || []).some((c) => c && c.kind === 'terminal' && c.value === '[')) {
    const mSegs = _ti().extractPathFromMemberExpression(memberExprForLen, null);
    const lastSeg = Array.isArray(mSegs) && mSegs.length >= 2 ? mSegs[mSegs.length - 1] : null;
    if ((lastSeg === 'length' || lastSeg === 'byteLength') && inferExprType(memberExprForLen, compileContext) === 'number') {
      return 'int';
    }
    if (Array.isArray(mSegs) && mSegs.length === 2 && mSegs[0] === 'this' && compileContext && compileContext.classFieldTypes) {
      const enclosingClass = _ti().findEnclosingClassNameAtNode ? _ti().findEnclosingClassNameAtNode(memberExprForLen, compileContext) : compileContext._enclosingClassName;
      if (enclosingClass && compileContext.classFieldTypes.get(`${enclosingClass}.${mSegs[1]}`) === 'int') {
        return 'int';
      }
    }
  }

  const directIdentifierNode = _ti().unwrapDirectIdentifierExpression(expressionNode);
  const directIdentifierName = directIdentifierNode ? _ti().findFirstIdentifierValue(directIdentifierNode) : null;
  if (directIdentifierName && localBindingCppTypes.has(directIdentifierName)) {
    return localBindingCppTypes.get(directIdentifierName);
  }
  if (directIdentifierName && compileContext && compileContext.tree && compileContext.callableParameterTypesByNode) {
    const path = _ti().findNodePath(compileContext.tree, directIdentifierNode);
    for (let i = path.length - 2; i >= 0; i -= 1) {
      const ancestor = path[i];
      if (!ancestor || ancestor.kind !== 'nonterminal') {
        continue;
      }
      if (ancestor.name !== 'functionDeclaration'
        && ancestor.name !== 'functionExpression'
        && ancestor.name !== 'arrowFunction'
        && ancestor.name !== 'asyncArrowFunction') {
        continue;
      }
      const paramTypes = compileContext.callableParameterTypesByNode.get(ancestor);
      const cppType = paramTypes ? paramTypes.get(directIdentifierName) : null;
      if (cppType) {
        return cppType;
      }
      break;
    }
  }

  const callExpressionNode = expressionNode.name === 'callExpression'
    ? expressionNode
    : _ti().findFirstNonterminal(expressionNode, 'callExpression');
  if (callExpressionNode) {
    const memberExpressionNode = _ti().extractOutermostCallMemberExpression(callExpressionNode);
    const pathSegments = memberExpressionNode ? _ti().extractPathFromMemberExpression(memberExpressionNode, null) : null;
    if (Array.isArray(pathSegments) && pathSegments.length === 1 && compileContext && compileContext.functionReturnTypes) {
      const returnType = compileContext.functionReturnTypes.get(pathSegments[0]);
      if (returnType) {
        return returnType;
      }
    }
    if (Array.isArray(pathSegments) && pathSegments.join('.') === 'Array.prototype.slice.call') {
      return 'void*';
    }
    if (Array.isArray(pathSegments) && pathSegments.length === 2
      && !['console', 'Math', 'Object', 'Reflect', 'Promise', 'Atomics', 'Array', 'JSON', 'String', 'Number'].includes(pathSegments[0])
      && compileContext && !_ti().isIdentifierBoundAtNode(pathSegments[0], callExpressionNode, compileContext)) {
      return 'int';
    }
  }

  const nonterminalChildren = (expressionNode.children || []).filter((child) => child && child.kind === 'nonterminal');
  if (nonterminalChildren.length > 0) {
    const childTypes = nonterminalChildren
      .map((child) => inferPreciseCppTypeFromExpression(child, compileContext, localBindingCppTypes))
      .filter((v) => Boolean(v));
    if (childTypes.includes('const char*')) {
      return 'const char*';
    }
    if (childTypes.includes('void*')) {
      return 'void*';
    }
    if (childTypes.includes('double')) {
      return 'double';
    }
    if (childTypes.length > 0 && childTypes.every((type) => type === 'int')) {
      return 'int';
    }
  }

  const inferredExprType = inferExprType(expressionNode, compileContext);
  if (inferredExprType === 'string') { return 'const char*'; }
  if (inferredExprType === 'bool') { return 'int'; }
  if (inferredExprType === 'number') { return 'double'; }
  if (inferredExprType === 'object' || inferredExprType === 'array' || inferredExprType === 'function' || inferredExprType === 'null') {
    return 'void*';
  }
  return null;
}

function cppArgType(jsType) {
  const typeMap = { string: 'const char*', number: 'double', int: 'int', bool: 'int', null: 'void*', object: 'void*', array: 'void*', function: 'void*' };
  return typeMap[jsType] || 'void*';
}

function inferDirectNewClassCppType(node, compileContext) {
  if (!compileContext || !compileContext.topLevelClassNames) {
    return null;
  }

  let current = node;
  while (current && current.kind === 'nonterminal' && _ti().EXPR_PASSTHROUGH_NODES.has(current.name)) {
    const ntc = (current.children || []).filter((child) => child && child.kind === 'nonterminal');
    if (ntc.length !== 1) {
      break;
    }
    current = ntc[0];
  }

  if (!current || current.kind !== 'nonterminal' || current.name !== 'memberExpression') {
    return null;
  }

  const loweredNewCall = _ti().lowerMemberExpressionNewCallValue(current, compileContext);
  if (!loweredNewCall || !new RegExp("^new\\s+[A-Za-z_][A-Za-z0-9_]*\\(").test(loweredNewCall)) {
    return null;
  }

  const match = loweredNewCall.match(new RegExp("^new\\s+([A-Za-z_][A-Za-z0-9_]*)\\("));
  return match ? `${match[1]}*` : null;
}

function inferInitializerCppType(initializerExpr, compileContext) {
  const classPtrType = inferDirectNewClassCppType(initializerExpr, compileContext);
  if (classPtrType) {
    return classPtrType;
  }

  // Bitwise/shift expressions must be materialized as integers in C++98.
  let normalizedExpr = initializerExpr;
  while (normalizedExpr && normalizedExpr.kind === 'nonterminal' && _ti().EXPR_PASSTHROUGH_NODES.has(normalizedExpr.name)) {
    const ntc = (normalizedExpr.children || []).filter((child) => child && child.kind === 'nonterminal');
    if (ntc.length !== 1) {
      break;
    }
    normalizedExpr = ntc[0];
  }
  if (normalizedExpr && normalizedExpr.kind === 'nonterminal' && _ti().INFIX_EXPRESSION_NODES.has(normalizedExpr.name)) {
    const operatorTokens = (normalizedExpr.children || [])
      .filter((child) => child && child.kind === 'terminal')
      .map((child) => String(child.value || '').trim())
      .filter((v) => Boolean(v));
    if (operatorTokens.some((token) => _ti().INT_ONLY_INFIX_OPERATORS.has(_ti().mapInfixOperator(token)))) {
      return 'int';
    }
  }

  const inferredType = initializerExpr ? inferExprType(initializerExpr, compileContext) : 'any';
  if (inferredType === 'any' && initializerExpr) {
    const loweredExpr = _ti().lowerExpressionValue(initializerExpr, compileContext);
    if (loweredExpr && new RegExp("^\"(?:[^\"\\\\]|\\\\.)*\"$").test(loweredExpr)) {
      return 'const char*';
    }
    if (loweredExpr && /^(?:true|false)$/.test(loweredExpr)) {
      return 'int';
    }
    if (loweredExpr && /^-?\d+(?:\.\d+)?$/.test(loweredExpr)) {
      return loweredExpr.includes('.') ? 'double' : 'int';
    }
  }
  return cppArgType(inferredType);
}

function defaultCppValue(cppType) {
  if (cppType === 'const char*') {
    return '""';
  }
  if (cppType === 'double') {
    return '0.0';
  }
  if (cppType === 'int') {
    return '0';
  }
  return '0';
}

function castReturnExpression(expression, returnTypeCpp) {
  if (returnTypeCpp === 'double') {
    return `(double)(${expression})`;
  }
  if (returnTypeCpp === 'const char*') {
    return `(const char*)(${expression})`;
  }
  if (returnTypeCpp === 'void*') {
    return `(void*)(${expression})`;
  }
  return `(int)(${expression})`;
}

function isStringLikeLoweredReturnExpression(expr) {
  if (typeof expr !== 'string' || !expr.trim()) {
    return false;
  }

  const normalizedExpr = expr.replace(new RegExp("\\((?:const\\s+char\\s*\\*|char\\s*\\*|void\\s*\\*|double|int)\\)", "g"), '');

  if (normalizedExpr.includes('__maia_console_concat2(') || normalizedExpr.includes('(const char*)')) {
    return true;
  }

  const strippedLogicalOr = normalizedExpr.replace(/\|\|/g, '');
  const readsPropertyLikeValue = normalizedExpr.includes('__maia_runtime_value_get_property(')
    || new RegExp("(?:\\bthis\\b|\\bself\\b)(?:->|\\.)[A-Za-z_][A-Za-z0-9_]*").test(normalizedExpr);
  if (!readsPropertyLikeValue) {
    return false;
  }

  const operatorNormalized = strippedLogicalOr
    .replace(/->/g, '')
    .replace(/\./g, '');
  if (new RegExp("[+\\-*\\/%<>=&^]").test(operatorNormalized)) {
    return false;
  }

  if (/\b\d+(?:\.\d+)?\b/.test(normalizedExpr)) {
    return false;
  }

  return true;
}

function buildFlattenedWeakMapPropertyWrites(hiddenKey, loweredKeyExpr, objectLiteralNode, compileContext) {
  if (!hiddenKey || !loweredKeyExpr || !objectLiteralNode) {
    return [];
  }

  const flattenedWrites = [];
  for (const property of _ti().extractObjectLiteralProperties(objectLiteralNode)) {
    const loweredPropertyValue = _ti().lowerExpressionValue(property.valueExprNode, compileContext);
    if (loweredPropertyValue === null) {
      continue;
    }
    flattenedWrites.push(
      `__Reflect((void*)(${loweredKeyExpr}), ${JSON.stringify(`${hiddenKey}__${property.key}`)}, (long)(${loweredPropertyValue}))`
    );
  }
  return flattenedWrites;
}

function collectFunctionBodyStatementNodes(functionNode) {
  let functionBody = (functionNode && functionNode.children) ? (functionNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && (child.name === 'functionBody' || child.name === 'asyncFunctionBody' || child.name === 'generatorBody')
  ) : null;
  if (!functionBody && functionNode && functionNode.children) {
    const arrowBody = (functionNode.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'arrowFunctionBody'
    );
    if (arrowBody && arrowBody.children) {
      functionBody = arrowBody.children.find(
        (child) => child && child.kind === 'nonterminal' && (child.name === 'functionBody' || child.name === 'asyncFunctionBody')
      ) || null;
    }
  }
  if (functionBody && (functionBody.name === 'asyncFunctionBody' || functionBody.name === 'generatorBody') && functionBody.children) {
    functionBody = functionBody.children.find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'functionBody'
    ) || functionBody;
  }

  return (functionBody && functionBody.children
    ? functionBody.children
        .filter((child) => child && child.kind === 'nonterminal' && child.name === 'sourceElement')
        .map((sourceElement) => (sourceElement.children || []).find(
          (child) => child && child.kind === 'nonterminal' && child.name === 'statement'
        ))
        .filter((v) => Boolean(v))
    : []);
}

function collectReturnExpressionNodesFromStatement(statementNode, out = []) {
  if (!statementNode || statementNode.kind !== 'nonterminal' || statementNode.name !== 'statement') {
    return out;
  }

  const returnStmtNode = (statementNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'returnStatement'
  );
  if (returnStmtNode) {
    const returnExpr = (returnStmtNode.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'expression'
    );
    if (returnExpr) {
      out.push(returnExpr);
    }
    return out;
  }

  const ifStmtNode = (statementNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'ifStatement'
  );
  if (ifStmtNode) {
    const nestedStatements = (ifStmtNode.children || []).filter(
      (child) => child && child.kind === 'nonterminal' && child.name === 'statement'
    );
    for (const nested of nestedStatements) {
      collectReturnExpressionNodesFromStatement(nested, out);
    }
    return out;
  }

  const blockNode = (statementNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'block'
  );
  if (blockNode) {
    const nestedStatements = (blockNode.children || []).filter(
      (child) => child && child.kind === 'nonterminal' && child.name === 'statement'
    );
    for (const nested of nestedStatements) {
      collectReturnExpressionNodesFromStatement(nested, out);
    }
    }

    // while / do-while / for / for-in — descend into body statement(s)
    const iterationNode = (statementNode.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'iterationStatement'
    );
    if (iterationNode) {
      const bodyStatements = (iterationNode.children || []).filter(
        (child) => child && child.kind === 'nonterminal' && child.name === 'statement'
      );
      for (const nested of bodyStatements) {
        collectReturnExpressionNodesFromStatement(nested, out);
      }
    }

    return out;
  }

  function mergeReturnCppTypes(cppTypes) {
    if (!cppTypes || cppTypes.length === 0) {
      return 'int';
    }

    const uniqueTypes = new Set(cppTypes);
    if (uniqueTypes.size === 1) {
      return cppTypes[0];
    }

    if (uniqueTypes.has('void*')) {
      return 'void*';
    }

    if (uniqueTypes.has('const char*')) {
      return 'void*';
    }

    if (uniqueTypes.has('double')) {
      return 'double';
    }

    return 'int';
  }




function inferReturnExpressionCppType(expressionNode, returnTypeMap = new Map(), localBindingCppTypes = new Map(), analysisContext = null) {
  if (!expressionNode || expressionNode.kind !== 'nonterminal') {
    return 'int';
  }

  const analysisCompileContext = (analysisContext && analysisContext.tree)
    ? (analysisContext._analysisCompileContext || (analysisContext._analysisCompileContext = {
      tree: analysisContext.tree,
      strictLowering: false,
      loweringWarnings: [],
      loweringWarningKeys: new Set(),
      functionReturnTypes: returnTypeMap,
      objectLiteralPropertyTypesByFunctionNode: analysisContext.objectLiteralPropertyTypesByFunctionNode || null,
      callableParameterTypesByNode: analysisContext.callableParameterTypesByNode || null,
      _visibleVariableBindingsCache: analysisContext._visibleVariableBindingsCache || null,
      _stmtBindingsCache: analysisContext._stmtBindingsCache || null,
      _staticModelCache: analysisContext._staticModelCache || null,
      _staticModelSelfCache: analysisContext._staticModelSelfCache || null,
      _staticModelNullSentinel: analysisContext._staticModelNullSentinel || null,
      _inferExprTypeCache: analysisContext._inferExprTypeCache || null,
      _inferExprTypeActive: analysisContext._inferExprTypeActive || null
    }))
    : null;
  if (analysisCompileContext) {
    analysisCompileContext.functionReturnTypes = returnTypeMap;
    analysisCompileContext.callableParameterTypesByNode = analysisContext.callableParameterTypesByNode || null;
  }

  let loweredExprForTypeHint = null;
  let isSmallExprForHint = true;
  {
    let count = 0;
    const stack = [expressionNode];
    for (let si = 0; si < stack.length; si += 1) {
      const cur = stack[si];
      if (!cur) continue;
      count += 1;
      if (count > 80) {
        isSmallExprForHint = false;
        break;
      }
      if (cur.children) {
        for (let ci = 0; ci < cur.children.length; ci += 1) stack.push(cur.children[ci]);
      }
    }
  }

  const nestedLogicalNode = expressionNode.name === 'logicalORExpression' || expressionNode.name === 'logicalANDExpression'
    ? expressionNode
    : (_ti().findFirstNonterminal(expressionNode, 'logicalORExpression') || _ti().findFirstNonterminal(expressionNode, 'logicalANDExpression'));
  if (nestedLogicalNode && nestedLogicalNode.children && analysisCompileContext && isSmallExprForHint) {
    const logicalChildren = nestedLogicalNode.children;
    let hasLogicalOp = false;
    for (let li = 0; li < logicalChildren.length; li += 1) {
      const child = logicalChildren[li];
      if (child && child.kind === 'terminal') {
        const tok = String(child.value || '').trim();
        if (tok === '||' || tok === '&&') {
          hasLogicalOp = true;
          break;
        }
      }
    }
    if (hasLogicalOp) {
      let operandCount = 0;
      let allStringLike = true;
      for (let li = 0; li < logicalChildren.length; li += 1) {
        const child = logicalChildren[li];
        if (child && child.kind === 'nonterminal') {
          operandCount += 1;
          const expr = _ti().lowerExpressionValue(child, analysisCompileContext);
          if (!isStringLikeLoweredReturnExpression(expr)) {
            allStringLike = false;
            break;
          }
        }
      }
      if (operandCount >= 2 && allStringLike) {
        return 'const char*';
      }
    }
  }

  const directIdentifierNode = _ti().unwrapDirectIdentifierExpression(expressionNode);
  const directIdentifierName = directIdentifierNode ? _ti().findFirstIdentifierValue(directIdentifierNode) : null;
  if (directIdentifierName && localBindingCppTypes.has(directIdentifierName)) {
    return localBindingCppTypes.get(directIdentifierName);
  }

  const preciseCppType = inferPreciseCppTypeFromExpression(
    expressionNode,
    analysisCompileContext || {
      tree: analysisContext && analysisContext.tree ? analysisContext.tree : null,
      functionReturnTypes: returnTypeMap,
      objectLiteralPropertyTypesByFunctionNode: analysisContext && analysisContext.objectLiteralPropertyTypesByFunctionNode
        ? analysisContext.objectLiteralPropertyTypesByFunctionNode
        : null,
      callableParameterTypesByNode: analysisContext && analysisContext.callableParameterTypesByNode
        ? analysisContext.callableParameterTypesByNode
        : null
    },
    localBindingCppTypes
  );
  if (preciseCppType) {
    return preciseCppType;
  }

  const inferredExprType = inferExprType(expressionNode, analysisCompileContext || {
      tree: analysisContext && analysisContext.tree ? analysisContext.tree : null,
      functionReturnTypes: returnTypeMap,
      objectLiteralPropertyTypesByFunctionNode: analysisContext && analysisContext.objectLiteralPropertyTypesByFunctionNode
        ? analysisContext.objectLiteralPropertyTypesByFunctionNode
        : null
    });
  const trimmedInferredType = inferredExprType ? inferredExprType.trim() : '';
  if (trimmedInferredType === 'string') {
    return 'const char*';
  }
  if (trimmedInferredType === 'number') {
    return 'double';
  }
  if (trimmedInferredType === 'bool') {
    return 'int';
  }
  if (trimmedInferredType === 'object' || trimmedInferredType === 'array' || trimmedInferredType === 'function') {
    return 'void*';
  }

  if (analysisContext && analysisContext.tree && trimmedInferredType === 'any') {
    if (loweredExprForTypeHint === null && analysisCompileContext && isSmallExprForHint) {
      loweredExprForTypeHint = _ti().lowerExpressionValue(expressionNode, analysisCompileContext);
    }
    const loweredExpr = loweredExprForTypeHint;
    if (isStringLikeLoweredReturnExpression(loweredExpr)) {
      return 'const char*';
    }
  }

  if (analysisContext
    && analysisContext.currentFunctionNode
    && analysisContext.objectLiteralPropertyTypesByFunctionNode
    && analysisContext.objectLiteralPropertyTypesByFunctionNode.has(analysisContext.currentFunctionNode)) {
    const propertyTypes = analysisContext.objectLiteralPropertyTypesByFunctionNode.get(analysisContext.currentFunctionNode);
    let readsKnownStringProperty = false;
    _ti().walk(expressionNode, (node) => {
      if (readsKnownStringProperty || !node || node.kind !== 'nonterminal' || node.name !== 'memberExpression') {
        return;
      }
      const memberChildren = node.children || [];
      const directPropertyIndex = memberChildren.findIndex((child) => child && child.kind === 'terminal' && child.value === '.');
      const directPropertyNode = directPropertyIndex >= 0 ? memberChildren[directPropertyIndex + 1] : null;
      const directPropertyName = directPropertyNode ? _ti().findFirstIdentifierValue(directPropertyNode) : null;
      const baseExpressionNode = directPropertyIndex > 0 ? memberChildren[0] : null;
      const baseIsThis = Boolean(baseExpressionNode && _ti().findFirstTerminalByToken(baseExpressionNode, 'TOKEN_this'));
      if (baseIsThis && directPropertyName && propertyTypes && propertyTypes.get(directPropertyName) === 'string') {
        readsKnownStringProperty = true;
      }
    });
    if (readsKnownStringProperty) {
      return 'const char*';
    }
  }

  if (_ti().hasNonterminal(expressionNode, 'stringLiteral')) {
    return 'const char*';
  }

  if (_ti().hasNonterminal(expressionNode, 'nullLiteral')) {
    return 'void*';
  }

  if (_ti().hasNonterminal(expressionNode, 'booleanLiteral')) {
    return 'int';
  }

  if (_ti().hasNonterminal(expressionNode, 'numericLiteral')) {
    const decimalToken = _ti().findFirstTerminalByToken(expressionNode, 'DecimalLiteral');
    if (decimalToken && new RegExp("[.eE]").test(String(decimalToken.value || ''))) {
      return 'double';
    }
    return 'int';
  }

  if (_ti().hasNonterminal(expressionNode, 'callExpression')) {
    const callExpressionNode = _ti().findFirstNonterminal(expressionNode, 'callExpression');
    const memberExpressionNode = callExpressionNode
      ? _ti().extractOutermostCallMemberExpression(callExpressionNode)
      : null;
    const pathSegments = memberExpressionNode ? _ti().extractPathFromMemberExpression(memberExpressionNode) : null;

    if (Array.isArray(pathSegments) && pathSegments.length === 1) {
      const calleeName = pathSegments[0];
      const calleeReturnType = returnTypeMap.get(calleeName);
      if (calleeReturnType) {
        return calleeReturnType;
      }
    }
    if (Array.isArray(pathSegments) && pathSegments.join('.') === 'Array.prototype.slice.call') {
      return 'void*';
    }

    return 'int';
  }

  if (_ti().hasNonterminal(expressionNode, 'identifier')) {
    const identifierName = _ti().findFirstIdentifierValue(expressionNode);
    if (identifierName && localBindingCppTypes.has(identifierName)) {
      return localBindingCppTypes.get(identifierName);
    }
    return 'int';
  }

  return 'int';
}

function inferFunctionReturnCppType(functionDeclarationNode, returnTypeMap = new Map(), analysisContext = null) {
  let scanCache = analysisContext && analysisContext._fnReturnScanCache;
  let cachedScan = scanCache ? scanCache.get(functionDeclarationNode) : null;
  let retExprNodes;
  let localBindingCppTypes;
  if (cachedScan) {
    retExprNodes = cachedScan.returnExprNodes;
    localBindingCppTypes = cachedScan.localBindingCppTypes;
  } else {
    const statementNodes = collectFunctionBodyStatementNodes(functionDeclarationNode);
    retExprNodes = [];
    localBindingCppTypes = new Map();

  for (let si = 0; si < statementNodes.length; si += 1) {
    const statementNode = statementNodes[si];
    collectReturnExpressionNodesFromStatement(statementNode, retExprNodes);
    const stmtChildren = statementNode.children;
    let declarationNode = null;
    if (stmtChildren) {
      for (let ci = 0; ci < stmtChildren.length; ci += 1) {
        const child = stmtChildren[ci];
        if (child && child.kind === 'nonterminal' && (child.name === 'variableStatement' || child.name === 'letDeclaration' || child.name === 'constDeclaration')) {
          declarationNode = child;
          break;
        }
      }
    }
    let declarationListNode = null;
    if (declarationNode && declarationNode.children) {
      const declChildren = declarationNode.children;
      for (let ci = 0; ci < declChildren.length; ci += 1) {
        const child = declChildren[ci];
        if (child && child.kind === 'nonterminal' && child.name === 'variableDeclarationList') {
          declarationListNode = child;
          break;
        }
      }
    }
    const varDecls = _ti().extractVariableDeclarations(declarationListNode);
    for (let vi = 0; vi < varDecls.length; vi += 1) {
      const variableDeclaration = varDecls[vi];
      const variableName = _ti().extractVariableDeclarationName(variableDeclaration);
      const initializerExpr = _ti().extractVariableDeclarationInitializer(variableDeclaration);
      if (!variableName || !initializerExpr) {
        continue;
      }
      const callExpressionNode = _ti().findFirstNonterminal(initializerExpr, 'callExpression');
      const callMemberExpressionNode = callExpressionNode
        ? _ti().extractOutermostCallMemberExpression(callExpressionNode)
        : null;
      const callPathSegments = callMemberExpressionNode ? _ti().extractPathFromMemberExpression(callMemberExpressionNode, null) : null;
      if (Array.isArray(callPathSegments) && callPathSegments.join('.') === 'Array.prototype.slice.call') {
        localBindingCppTypes.set(variableName, 'void*');
        continue;
      }
      const nullCacheCtx = analysisContext ? (analysisContext._nullInferCtx || (analysisContext._nullInferCtx = { _inferExprTypeCache: new Map(), _inferExprTypeActive: new Set() })) : null;
      const inferredType = cppArgType(inferExprType(initializerExpr, nullCacheCtx));
      localBindingCppTypes.set(variableName, inferredType);
    }
  }

  if (retExprNodes.length === 0) {
    const directReturnExpr = _ti().extractCallableReturnExpressionNode(functionDeclarationNode);
    if (directReturnExpr) {
      retExprNodes.push(directReturnExpr);
    }
  }
  if (scanCache) {
    scanCache.set(functionDeclarationNode, { returnExprNodes: retExprNodes, localBindingCppTypes });
  }
  }

  const returnCppTypes = [];
  if (analysisContext) {
    const prevFnNode = analysisContext.currentFunctionNode;
    analysisContext.currentFunctionNode = functionDeclarationNode;
    for (let ri = 0; ri < retExprNodes.length; ri += 1) {
      returnCppTypes.push(inferReturnExpressionCppType(
        retExprNodes[ri],
        returnTypeMap,
        localBindingCppTypes,
        analysisContext
      ));
    }
    analysisContext.currentFunctionNode = prevFnNode;
  } else {
    for (let ri = 0; ri < retExprNodes.length; ri += 1) {
      returnCppTypes.push(inferReturnExpressionCppType(
        retExprNodes[ri],
        returnTypeMap,
        localBindingCppTypes,
        { currentFunctionNode: functionDeclarationNode }
      ));
    }
  }
  return mergeReturnCppTypes(returnCppTypes);
}

function inferTopLevelFunctionReturnTypes(tree, sharedCaches) {
  const declarations = _ti().collectTopLevelFunctionDeclarations(tree);
  const functionExpressionBindings = _ti().collectTopLevelFunctionExpressionBindings(tree);
  const arrowFunctionBindings = _ti().collectTopLevelArrowFunctionBindings(tree);
  const assignedFunctionExpressionBindings = _ti().collectTopLevelAssignedFunctionExpressionBindings(tree);
  const objectLiteralFunctionExpressionBindings = _ti().collectTopLevelObjectLiteralFunctionExpressionBindings(tree);
  const callArgumentFunctionExpressionBindings = _ti().collectTopLevelCallArgumentFunctionExpressionBindings(tree);
  const analysisContext = {
    tree,
    objectLiteralPropertyTypesByFunctionNode: _ti().collectTopLevelObjectLiteralPropertyTypeInfo(tree),
    _visibleVariableBindingsCache: (sharedCaches && sharedCaches._visibleVariableBindingsCache) || new Map(),
    _stmtBindingsCache: (sharedCaches && sharedCaches._stmtBindingsCache) || new Map(),
    _staticModelCache: (sharedCaches && sharedCaches._staticModelCache) || new Map(),
    _staticModelSelfCache: (sharedCaches && sharedCaches._staticModelSelfCache) || new Map(),
    _staticModelNullSentinel: (sharedCaches && sharedCaches._staticModelNullSentinel) || Symbol('analysis-static-model-null'),
    _fnReturnScanCache: (sharedCaches && sharedCaches._fnReturnScanCache) || new Map(),
    _inferExprTypeCache: new Map(),
    _inferExprTypeActive: new Set()
  };
  const returnTypes = new Map();

  for (let d = 0; d < declarations.length; d += 1) {
    const functionName = _ti().extractFunctionDeclarationName(declarations[d]);
    if (functionName) {
      returnTypes.set(functionName, 'int');
    }
  }

  for (let d = 0; d < functionExpressionBindings.length; d += 1) {
    returnTypes.set(functionExpressionBindings[d].bindingName, 'int');
  }

  for (let d = 0; d < arrowFunctionBindings.length; d += 1) {
    returnTypes.set(arrowFunctionBindings[d].bindingName, 'int');
  }

  for (let d = 0; d < assignedFunctionExpressionBindings.length; d += 1) {
    returnTypes.set(assignedFunctionExpressionBindings[d].symbolName, 'int');
  }

  for (let d = 0; d < objectLiteralFunctionExpressionBindings.length; d += 1) {
    returnTypes.set(objectLiteralFunctionExpressionBindings[d].symbolName, 'int');
  }

  for (let d = 0; d < callArgumentFunctionExpressionBindings.length; d += 1) {
    returnTypes.set(callArgumentFunctionExpressionBindings[d].symbolName, 'int');
  }

  const maxIterations = Math.min(16, declarations.length + functionExpressionBindings.length + arrowFunctionBindings.length + assignedFunctionExpressionBindings.length + objectLiteralFunctionExpressionBindings.length + callArgumentFunctionExpressionBindings.length + 1);
  for (let i = 0; i < maxIterations; i += 1) {
    let changed = false;

    for (let d = 0; d < declarations.length; d += 1) {
      const functionDeclaration = declarations[d];
      const functionName = _ti().extractFunctionDeclarationName(functionDeclaration);
      if (!functionName) {
        continue;
      }

      const inferredType = inferFunctionReturnCppType(functionDeclaration, returnTypes, analysisContext);
      if (returnTypes.get(functionName) !== inferredType) {
        returnTypes.set(functionName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < functionExpressionBindings.length; d += 1) {
      const item = functionExpressionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.functionExpressionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.bindingName) !== inferredType) {
        returnTypes.set(item.bindingName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < arrowFunctionBindings.length; d += 1) {
      const item = arrowFunctionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.arrowFunctionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.bindingName) !== inferredType) {
        returnTypes.set(item.bindingName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < assignedFunctionExpressionBindings.length; d += 1) {
      const item = assignedFunctionExpressionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.functionExpressionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.symbolName) !== inferredType) {
        returnTypes.set(item.symbolName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < objectLiteralFunctionExpressionBindings.length; d += 1) {
      const item = objectLiteralFunctionExpressionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.functionExpressionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.symbolName) !== inferredType) {
        returnTypes.set(item.symbolName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < callArgumentFunctionExpressionBindings.length; d += 1) {
      const item = callArgumentFunctionExpressionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.functionExpressionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.symbolName) !== inferredType) {
        returnTypes.set(item.symbolName, inferredType);
        changed = true;
      }
    }

    if (!changed) {
      break;
    }
  }

  return returnTypes;
}

function refineFunctionReturnTypesWithParameterInfo(tree, returnTypes, callableParameterTypesByNode, sharedCaches) {
  if (!tree || !returnTypes || !callableParameterTypesByNode) {
    return returnTypes;
  }

  const declarations = _ti().collectTopLevelFunctionDeclarations(tree);
  const functionExpressionBindings = _ti().collectTopLevelFunctionExpressionBindings(tree);
  const arrowFunctionBindings = _ti().collectTopLevelArrowFunctionBindings(tree);
  const assignedFunctionExpressionBindings = _ti().collectTopLevelAssignedFunctionExpressionBindings(tree);
  const objectLiteralFunctionExpressionBindings = _ti().collectTopLevelObjectLiteralFunctionExpressionBindings(tree);
  const callArgumentFunctionExpressionBindings = _ti().collectTopLevelCallArgumentFunctionExpressionBindings(tree);
  const analysisContext = {
    tree,
    objectLiteralPropertyTypesByFunctionNode: _ti().collectTopLevelObjectLiteralPropertyTypeInfo(tree),
    callableParameterTypesByNode,
    _visibleVariableBindingsCache: (sharedCaches && sharedCaches._visibleVariableBindingsCache) || new Map(),
    _stmtBindingsCache: (sharedCaches && sharedCaches._stmtBindingsCache) || new Map(),
    _staticModelCache: (sharedCaches && sharedCaches._staticModelCache) || new Map(),
    _staticModelSelfCache: (sharedCaches && sharedCaches._staticModelSelfCache) || new Map(),
    _staticModelNullSentinel: (sharedCaches && sharedCaches._staticModelNullSentinel) || Symbol('analysis-static-model-null'),
    _fnReturnScanCache: (sharedCaches && sharedCaches._fnReturnScanCache) || new Map(),
    _inferExprTypeCache: new Map(),
    _inferExprTypeActive: new Set()
  };

  const maxIterations = Math.min(16, declarations.length + functionExpressionBindings.length + arrowFunctionBindings.length + assignedFunctionExpressionBindings.length + objectLiteralFunctionExpressionBindings.length + callArgumentFunctionExpressionBindings.length + 1);
  for (let i = 0; i < maxIterations; i += 1) {
    let changed = false;

    for (let d = 0; d < declarations.length; d += 1) {
      const functionDeclaration = declarations[d];
      const functionName = _ti().extractFunctionDeclarationName(functionDeclaration);
      if (!functionName) {
        continue;
      }

      const inferredType = inferFunctionReturnCppType(functionDeclaration, returnTypes, analysisContext);
      if (returnTypes.get(functionName) !== inferredType) {
        returnTypes.set(functionName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < functionExpressionBindings.length; d += 1) {
      const item = functionExpressionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.functionExpressionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.bindingName) !== inferredType) {
        returnTypes.set(item.bindingName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < arrowFunctionBindings.length; d += 1) {
      const item = arrowFunctionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.arrowFunctionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.bindingName) !== inferredType) {
        returnTypes.set(item.bindingName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < assignedFunctionExpressionBindings.length; d += 1) {
      const item = assignedFunctionExpressionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.functionExpressionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.symbolName) !== inferredType) {
        returnTypes.set(item.symbolName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < objectLiteralFunctionExpressionBindings.length; d += 1) {
      const item = objectLiteralFunctionExpressionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.functionExpressionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.symbolName) !== inferredType) {
        returnTypes.set(item.symbolName, inferredType);
        changed = true;
      }
    }

    for (let d = 0; d < callArgumentFunctionExpressionBindings.length; d += 1) {
      const item = callArgumentFunctionExpressionBindings[d];
      const inferredType = inferFunctionReturnCppType(item.functionExpressionNode, returnTypes, analysisContext);
      if (returnTypes.get(item.symbolName) !== inferredType) {
        returnTypes.set(item.symbolName, inferredType);
        changed = true;
      }
    }

    if (!changed) {
      break;
    }
  }

  return returnTypes;
}

function refineFunctionReturnTypesWithLoweredExpressions(tree, compileContext) {
  if (!tree || !compileContext || !compileContext.functionReturnTypes) {
    return;
  }

  const candidateBindings = [
    ..._ti().collectTopLevelFunctionExpressionBindings(tree).map((binding) => ({
      functionName: binding.bindingName,
      functionNode: binding.functionExpressionNode
    })),
    ..._ti().collectTopLevelAssignedFunctionExpressionBindings(tree).map((binding) => ({
      functionName: binding.symbolName,
      functionNode: binding.functionExpressionNode
    })),
    ..._ti().collectTopLevelFunctionDeclarations(tree).map((functionNode) => ({
      functionName: _ti().extractFunctionDeclarationName(functionNode),
      functionNode
    }))
  ].filter((entry) => entry.functionName && entry.functionNode);

  for (const { functionName, functionNode } of candidateBindings) {
    const currentReturnType = compileContext.functionReturnTypes.get(functionName);
    if (currentReturnType === 'const char*') {
      continue;
    }

    const statementNodes = collectFunctionBodyStatementNodes(functionNode);
    const returnExprNodes = [];
    for (const statementNode of statementNodes) {
      collectReturnExpressionNodesFromStatement(statementNode, returnExprNodes);
    }
    if (returnExprNodes.length === 0) {
      const directReturnExpr = _ti().extractCallableReturnExpressionNode(functionNode);
      if (directReturnExpr) {
        returnExprNodes.push(directReturnExpr);
      }
    }
    if (returnExprNodes.length === 0) {
      continue;
    }

    const prevStrictLowering = compileContext ? compileContext.strictLowering : false;
    if (compileContext) {
      compileContext.strictLowering = false;
    }
    const loweredReturnExprs = returnExprNodes.map((expr) => _ti().lowerExpressionValue(expr, compileContext));
    if (compileContext) {
      compileContext.strictLowering = prevStrictLowering;
    }

    if (loweredReturnExprs.length > 0
      && loweredReturnExprs.every((expr) => isStringLikeLoweredReturnExpression(expr))) {
      compileContext.functionReturnTypes.set(functionName, 'const char*');
    }
  }
}


function createTypeInference(deps) {
  _tiDeps = deps;
  return {
    inferExprType,
    _inferExprTypeUncached,
    inferPreciseCppTypeFromExpression,
    cppArgType,
    inferDirectNewClassCppType,
    inferInitializerCppType,
    defaultCppValue,
    castReturnExpression,
    isStringLikeLoweredReturnExpression,
    buildFlattenedWeakMapPropertyWrites,
    collectFunctionBodyStatementNodes,
    collectReturnExpressionNodesFromStatement,
    inferReturnExpressionCppType,
    inferFunctionReturnCppType,
    inferTopLevelFunctionReturnTypes,
    refineFunctionReturnTypesWithParameterInfo,
    refineFunctionReturnTypesWithLoweredExpressions
  };
}

module.exports = { createTypeInference };
