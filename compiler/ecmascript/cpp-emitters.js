'use strict';

let _ceDeps = null;
function _ce() { return _ceDeps; }

function emitClosureImplementationsCpp(compileContext) {
  const closurePlan = compileContext && compileContext.closurePlan;
  if (!closurePlan || !Array.isArray(closurePlan.orderedClosures) || closurePlan.orderedClosures.length === 0) {
    return '';
  }

  const impls = [];
  for (const c of closurePlan.orderedClosures) {
    const retType = c.returnTypeCpp || 'int';
    const paramDecls = ['void* __maia_env'];
    for (let i = 0; i < c.params.length; i += 1) {
      paramDecls.push(`int ${_ce().sanitizeCppIdentifier(c.params[i])}`);
    }

    const prevBoxedVars = compileContext.activeBoxedVars || null;
    const prevLocalVariables = compileContext.localVariables;
    const prevInlineIdentifierExpressions = compileContext.inlineIdentifierExpressions;
    const prevClosureSelf = compileContext.currentClosureSelf || null;
    const prevPolymorphicIntVars = compileContext.polymorphicIntVars || null;
    compileContext.activeBoxedVars = c.boxedVars || new Set();
    compileContext.localVariables = new Map();
    compileContext.inlineIdentifierExpressions = new Map();
    compileContext.polymorphicIntVars = new Set();
    compileContext.currentClosureSelf = c.selfName ? {
      name: c.selfName,
      fnId: c.fnId,
      paramCount: c.params.length,
      hasEnv: Array.isArray(c.captures) && c.captures.length > 0
    } : null;

    const bodyLines = [];
    if (Array.isArray(c.captures) && c.captures.length > 0) {
      bodyLines.push('  int* __maia_env_arr = (int*)__maia_env;');
      for (let i = 0; i < c.captures.length; i += 1) {
        const cap = c.captures[i];
        if (cap.isBoxed) {
          bodyLines.push(`  int* __cell_${cap.name} = (int*)__maia_env_arr[${i | 0}];`);
          compileContext.inlineIdentifierExpressions.set(cap.name, `__cell_${cap.name}[0]`);
          compileContext.localVariables.set(cap.name, 'int');
          compileContext.polymorphicIntVars.add(cap.name);
        } else if (cap.isThis && cap.className) {
          bodyLines.push(`  ${cap.className}* self = (${cap.className}*)__maia_env_arr[${i | 0}];`);
          compileContext.localVariables.set('self', `${cap.className}*`);
        } else {
          bodyLines.push(`  int __cap_${cap.name} = __maia_env_arr[${i | 0}];`);
          compileContext.inlineIdentifierExpressions.set(cap.name, `__cap_${cap.name}`);
          compileContext.localVariables.set(cap.name, 'int');
          compileContext.polymorphicIntVars.add(cap.name);
        }
      }
    }

    for (const paramName of c.params) {
      if (compileContext.activeBoxedVars.has(paramName)) {
        bodyLines.push(`  int* __cell_${paramName} = new int[1];`);
        bodyLines.push(`  __cell_${paramName}[0] = (int)(${paramName});`);
        compileContext.inlineIdentifierExpressions.set(paramName, `__cell_${paramName}[0]`);
      }
      compileContext.localVariables.set(paramName, 'int');
      compileContext.polymorphicIntVars.add(paramName);
    }

    if (typeof _ce().extractFormalParameterDestructurings === 'function') {
      const destructuredParams = _ce().extractFormalParameterDestructurings(c.node);
      for (const d of destructuredParams) {
        compileContext.runtimeFallbackHelpersUsed = true;
        if (d.arrayBindings) {
          for (const binding of d.arrayBindings) {
            bodyLines.push(`  void* ${binding.name} = (void*)(__maia_runtime_value_get_index((void*)(${d.paramName}), ${binding.index}));`);
            compileContext.localVariables.set(binding.name, 'void*');
          }
        } else if (d.objectBindings) {
          for (const binding of d.objectBindings) {
            bodyLines.push(`  void* ${binding.name} = (void*)(__maia_runtime_value_get_property((void*)(${d.paramName}), ${JSON.stringify(binding.property)}));`);
            compileContext.localVariables.set(binding.name, 'void*');
          }
        }
      }
    }

    _ce().beginDeferredPromiseQueueScope(compileContext);
    const statementNodes = _ce().collectFunctionBodyStatementNodes(c.node);
    if (statementNodes.length > 0) {
      for (const statementNode of statementNodes) {
        _ce().resetStatementLoweringState(compileContext);
        bodyLines.push(..._ce().lowerStatementNode(statementNode, compileContext, 1, { returnTypeCpp: retType }));
      }
    } else {
      const returnExprNode = _ce().extractCallableReturnExpressionNode(c.node);
      if (returnExprNode) {
        const loweredReturn = _ce().lowerExpressionValue(returnExprNode, compileContext);
        if (loweredReturn !== null) {
          bodyLines.push(..._ce().takePreludeStatements(compileContext, '  '));
          if (/^__console__log\(/.test(loweredReturn.trim())) {
            bodyLines.push(`  ${loweredReturn};`);
          } else {
            bodyLines.push(`  return ${_ce().castReturnExpression(loweredReturn, retType)};`);
          }
        }
      }
    }
    bodyLines.push(..._ce().takeDeferredPromiseStatements(compileContext, '  '));
    if (!bodyLines.some((line) => new RegExp("^\\s*return\\b").test(line))) {
      bodyLines.push(`  return ${_ce().defaultCppValue(retType)};`);
    }

    compileContext.activeBoxedVars = prevBoxedVars;
    compileContext.localVariables = prevLocalVariables;
    compileContext.inlineIdentifierExpressions = prevInlineIdentifierExpressions;
    compileContext.currentClosureSelf = prevClosureSelf;
    compileContext.polymorphicIntVars = prevPolymorphicIntVars;

    let bodyText = bodyLines.join('\n');
    const thisCap = Array.isArray(c.captures)
      ? c.captures.find((cap) => cap && cap.isThis && cap.className)
      : null;
    if (thisCap) {
      bodyText = bodyText.replace(
        new RegExp("\\bthis->([A-Za-z_][A-Za-z0-9_]*)\\s*\\(", "g"),
        (_, methodName) => `${getClassMethodWrapperName(thisCap.className, methodName)}(self, `
      );
      bodyText = bodyText.replace(
        new RegExp("\\bthis->([A-Za-z_][A-Za-z0-9_]*)\\b(?!\\s*\\()", "g"),
        'self->$1'
      );
    }

    impls.push(
      `static ${retType} __maia_closure_impl_${c.fnId}(${paramDecls.join(', ')}) {\n`
      + `${bodyText}\n`
      + `}`
    );
  }

  return impls.join('\n\n');
}

function emitTopLevelFunctionDefinitions(tree, compileContext) {
  const definitions = [];
  const constructorBindingNames = new Set(
    _ce().collectTopLevelConstructorFunctionExpressionBindings(tree).map(({ bindingName }) => bindingName)
  );
  const topLevelArrowBindings = _ce().collectTopLevelArrowFunctionBindings(tree);

  for (const functionDeclaration of _ce().collectTopLevelFunctionDeclarations(tree)) {
    const functionName = _ce().extractFunctionDeclarationName(functionDeclaration);
    if (!functionName) {
      continue;
    }
    const returnTypeCpp = compileContext.functionReturnTypes.get(functionName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionDeclaration, functionName, compileContext);
    const statementNodes = _ce().collectFunctionBodyStatementNodes(functionDeclaration);
    const bodyLines = [];
    const restoreScope = _ce().setupFunctionBoxedScope(functionDeclaration, compileContext, bodyLines);
    _ce().beginDeferredPromiseQueueScope(compileContext);
    for (const statementNode of statementNodes) {
      _ce().resetStatementLoweringState(compileContext);
      bodyLines.push(..._ce().lowerStatementNode(statementNode, compileContext, 1, { returnTypeCpp }));
    }
    bodyLines.push(..._ce().takeDeferredPromiseStatements(compileContext, '  '));
    restoreScope();
    if (!bodyLines.some((line) => new RegExp("^\\s*return\\b").test(line))) {
      bodyLines.push(`  return ${_ce().defaultCppValue(returnTypeCpp)};`);
    }
    const libPrefix = compileContext && compileContext.library ? 'extern "C" ' : '';
    definitions.push(
      `${libPrefix}${returnTypeCpp} ${functionName}(${cppParams}) {\n`
      + `${bodyLines.join('\n')}\n`
      + `}`
    );
  }

  for (const { bindingName, functionExpressionNode } of _ce().collectTopLevelFunctionExpressionBindings(tree)) {
    if (constructorBindingNames.has(bindingName)) {
      continue;
    }
    const returnTypeCpp = compileContext.functionReturnTypes.get(bindingName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, bindingName, compileContext);
    const statementNodes = _ce().collectFunctionBodyStatementNodes(functionExpressionNode);
    const bodyLines = [];
    const restoreScope = _ce().setupFunctionBoxedScope(functionExpressionNode, compileContext, bodyLines);
    _ce().beginDeferredPromiseQueueScope(compileContext);
    for (const statementNode of statementNodes) {
      _ce().resetStatementLoweringState(compileContext);
      bodyLines.push(..._ce().lowerStatementNode(statementNode, compileContext, 1, { returnTypeCpp }));
    }
    bodyLines.push(..._ce().takeDeferredPromiseStatements(compileContext, '  '));
    restoreScope();
    if (!bodyLines.some((line) => new RegExp("^\\s*return\\b").test(line))) {
      bodyLines.push(`  return ${_ce().defaultCppValue(returnTypeCpp)};`);
    }
    definitions.push(
      `${returnTypeCpp} ${bindingName}(${cppParams}) {\n`
      + `${bodyLines.join('\n')}\n`
      + `}`
    );
  }

  for (const { bindingName, arrowFunctionNode } of topLevelArrowBindings) {
    const returnTypeCpp = compileContext.functionReturnTypes.get(bindingName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(arrowFunctionNode, bindingName, compileContext);
    const statementNodes = _ce().collectFunctionBodyStatementNodes(arrowFunctionNode);
    const bodyLines = [];
    const restoreScope = _ce().setupFunctionBoxedScope(arrowFunctionNode, compileContext, bodyLines);
    _ce().beginDeferredPromiseQueueScope(compileContext);

    if (statementNodes.length > 0) {
      for (const statementNode of statementNodes) {
        _ce().resetStatementLoweringState(compileContext);
        bodyLines.push(..._ce().lowerStatementNode(statementNode, compileContext, 1, { returnTypeCpp }));
      }
    } else {
      const returnExprNode = _ce().extractCallableReturnExpressionNode(arrowFunctionNode);
      if (returnExprNode) {
        const loweredReturn = _ce().lowerExpressionValue(returnExprNode, compileContext);
        if (loweredReturn !== null) {
          bodyLines.push(..._ce().takePreludeStatements(compileContext, '  '));
          if (/^__console__log\(/.test(loweredReturn.trim())) {
            bodyLines.push(`  ${loweredReturn};`);
          } else {
            bodyLines.push(`  return ${_ce().castReturnExpression(loweredReturn, returnTypeCpp)};`);
          }
        }
      }
    }
    bodyLines.push(..._ce().takeDeferredPromiseStatements(compileContext, '  '));
    restoreScope();

    if (!bodyLines.some((line) => new RegExp("^\\s*return\\b").test(line))) {
      bodyLines.push(`  return ${_ce().defaultCppValue(returnTypeCpp)};`);
    }

    definitions.push(
      `${returnTypeCpp} ${bindingName}(${cppParams}) {\n`
      + `${bodyLines.join('\n')}\n`
      + `}`
    );
  }

  for (const { symbolName, arrowFunctionNode } of _ce().collectTopLevelForEachArrowFunctionBindings(tree)) {
    const returnTypeCpp = compileContext.functionReturnTypes.get(symbolName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(arrowFunctionNode, symbolName, compileContext);
    const statementNodes = _ce().collectFunctionBodyStatementNodes(arrowFunctionNode);
    const bodyLines = [];
    _ce().beginDeferredPromiseQueueScope(compileContext);

    if (statementNodes.length > 0) {
      for (const statementNode of statementNodes) {
        _ce().resetStatementLoweringState(compileContext);
        bodyLines.push(..._ce().lowerStatementNode(statementNode, compileContext, 1, { returnTypeCpp }));
      }
    } else {
      const returnExprNode = _ce().extractCallableReturnExpressionNode(arrowFunctionNode);
      if (returnExprNode) {
        const loweredReturn = _ce().lowerExpressionValue(returnExprNode, compileContext);
        if (loweredReturn !== null) {
          bodyLines.push(..._ce().takePreludeStatements(compileContext, '  '));
          if (/^__console__log\(/.test(loweredReturn.trim())) {
            bodyLines.push(`  ${loweredReturn};`);
          } else {
            bodyLines.push(`  return ${_ce().castReturnExpression(loweredReturn, returnTypeCpp)};`);
          }
        }
      }
    }
    bodyLines.push(..._ce().takeDeferredPromiseStatements(compileContext, '  '));
    if (!bodyLines.some((line) => new RegExp("^\\s*return\\b").test(line))) {
      bodyLines.push(`  return ${_ce().defaultCppValue(returnTypeCpp)};`);
    }
    definitions.push(
      `${returnTypeCpp} ${symbolName}(${cppParams}) {\n`
      + `${bodyLines.join('\n')}\n`
      + `}`
    );
  }

  for (const assignedBinding of _ce().collectTopLevelAssignedFunctionExpressionBindings(tree)) {
    const { symbolName, functionExpressionNode, lhs } = assignedBinding;
    const isPrototypeMethod = Boolean(lhs && String(lhs).includes('.prototype.'));
    const returnTypeCpp = compileContext.functionReturnTypes.get(symbolName) || 'int';
    const params = _ce().extractFunctionParameterNames(functionExpressionNode);
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, symbolName, compileContext);
    const statementNodes = _ce().collectFunctionBodyStatementNodes(functionExpressionNode);

    const bodyLines = [];
    _ce().beginDeferredPromiseQueueScope(compileContext);
    for (const statementNode of statementNodes) {
      _ce().resetStatementLoweringState(compileContext);
      bodyLines.push(..._ce().lowerStatementNode(statementNode, compileContext, 1, { returnTypeCpp }));
    }
    bodyLines.push(..._ce().takeDeferredPromiseStatements(compileContext, '  '));

    if (!bodyLines.some((line) => new RegExp("^\\s*return\\b").test(line))) {
      bodyLines.push(`  return ${_ce().defaultCppValue(returnTypeCpp)};`);
    }

    definitions.push(
      `${returnTypeCpp} ${symbolName}(${isPrototypeMethod ? `void* self${cppParams && cppParams !== 'void' ? `, ${cppParams}` : ''}` : cppParams}) {\n`
      + `${(isPrototypeMethod ? bodyLines.map(_ce().rewriteObjectLiteralMethodThisReferences) : bodyLines).join('\n')}\n`
      + `}`
    );
  }

  for (const { symbolName, functionExpressionNode } of _ce().collectTopLevelObjectLiteralFunctionExpressionBindings(tree)) {
    if (compileContext && compileContext.iteratorPlan && compileContext.iteratorPlan.enabled && compileContext.closurePlan && compileContext.closurePlan.scopesByNode && (compileContext.closurePlan.scopesByNode.get(functionExpressionNode) && compileContext.closurePlan.scopesByNode.get(functionExpressionNode).isClosure)) { continue; }
    const returnTypeCpp = compileContext.functionReturnTypes.get(symbolName) || 'int';
    const params = _ce().extractFunctionParameterNames(functionExpressionNode);
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, symbolName, compileContext);
    const statementNodes = _ce().collectFunctionBodyStatementNodes(functionExpressionNode);
    const bodyLines = [];
    _ce().beginDeferredPromiseQueueScope(compileContext);

    for (const statementNode of statementNodes) {
      _ce().resetStatementLoweringState(compileContext);
      bodyLines.push(..._ce().lowerStatementNode(statementNode, compileContext, 1, { returnTypeCpp }));
    }
    bodyLines.push(..._ce().takeDeferredPromiseStatements(compileContext, '  '));

    if (!bodyLines.some((line) => new RegExp("^\\s*return\\b").test(line))) {
      bodyLines.push(`  return ${_ce().defaultCppValue(returnTypeCpp)};`);
    }

    definitions.push(
      `${returnTypeCpp} ${symbolName}(void* self${cppParams && cppParams !== 'void' ? `, ${cppParams}` : ''}) {\n`
      + `${bodyLines.map(_ce().rewriteObjectLiteralMethodThisReferences).join('\n')}\n`
      + `}`
    );
  }

  for (const { symbolName, functionExpressionNode } of _ce().collectTopLevelCallArgumentFunctionExpressionBindings(tree)) {
    const returnTypeCpp = compileContext.functionReturnTypes.get(symbolName) || 'int';
    const params = _ce().extractFunctionParameterNames(functionExpressionNode);
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, symbolName, compileContext);
    const statementNodes = _ce().collectFunctionBodyStatementNodes(functionExpressionNode);
    const bodyLines = [];
    _ce().beginDeferredPromiseQueueScope(compileContext);

    for (const statementNode of statementNodes) {
      _ce().resetStatementLoweringState(compileContext);
      bodyLines.push(..._ce().lowerStatementNode(statementNode, compileContext, 1, { returnTypeCpp }));
    }
    bodyLines.push(..._ce().takeDeferredPromiseStatements(compileContext, '  '));

    if (!bodyLines.some((line) => new RegExp("^\\s*return\\b").test(line))) {
      bodyLines.push(`  return ${_ce().defaultCppValue(returnTypeCpp)};`);
    }

    definitions.push(
      `${returnTypeCpp} ${symbolName}(${cppParams}) {\n`
      + `${bodyLines.join('\n')}\n`
      + `}`
    );
  }

  for (const { bindingName, functionExpressionNode } of _ce().collectTopLevelConstructorFunctionExpressionBindings(tree)) {
    const params = _ce().extractFunctionParameterNames(functionExpressionNode);
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, bindingName, compileContext);
    const statementNodes = _ce().collectFunctionBodyStatementNodes(functionExpressionNode);
    const bodyLines = ['  void* __maia_this = __maia_obj_literal0();'];
    const callBodyLines = [];
    _ce().beginDeferredPromiseQueueScope(compileContext);

    for (const statementNode of statementNodes) {
      _ce().resetStatementLoweringState(compileContext);
      const loweredLines = _ce().lowerStatementNode(statementNode, compileContext, 1, { returnTypeCpp: 'int' })
        .map(_ce().rewriteConstructorThisReferences)
        .filter((line) => !new RegExp("^\\s*return\\b").test(line));
      bodyLines.push(...loweredLines);
      callBodyLines.push(...loweredLines);
    }
    const deferredPromiseLines = _ce().takeDeferredPromiseStatements(compileContext, '  ');
    bodyLines.push(...deferredPromiseLines);
    callBodyLines.push(...deferredPromiseLines);

    bodyLines.push('  return (void*)__maia_this;');

    definitions.push(
      `void __${bindingName}__call(void* __maia_this${cppParams === 'void' ? '' : `, ${cppParams}`}) {\n`
      + `${callBodyLines.join('\n')}\n`
      + `}`
    );

    definitions.push(
      `void* __new__${bindingName}(${cppParams}) {\n`
      + `${bodyLines.join('\n')}\n`
      + `}`
    );
  }

  return definitions.join('\n\n');
}

function emitTopLevelFunctionPrototypes(tree, compileContext) {
  const prototypes = [];
  const seen = new Set();
  const constructorBindingNames = new Set(
    _ce().collectTopLevelConstructorFunctionExpressionBindings(tree).map(({ bindingName }) => bindingName)
  );
  const topLevelArrowBindings = _ce().collectTopLevelArrowFunctionBindings(tree);

  for (const functionDeclaration of _ce().collectTopLevelFunctionDeclarations(tree)) {
    const functionName = _ce().extractFunctionDeclarationName(functionDeclaration);
    if (!functionName || seen.has(functionName)) {
      continue;
    }

    const params = _ce().extractFunctionParameterNames(functionDeclaration);
    const returnTypeCpp = compileContext.functionReturnTypes.get(functionName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionDeclaration, functionName, compileContext);

    const libPrefix = compileContext && compileContext.library ? 'extern "C" ' : '';
    prototypes.push(`${libPrefix}${returnTypeCpp} ${functionName}(${cppParams});`);
    seen.add(functionName);
  }

  for (const { bindingName, functionExpressionNode } of _ce().collectTopLevelFunctionExpressionBindings(tree)) {
    if (constructorBindingNames.has(bindingName)) {
      continue;
    }

    if (seen.has(bindingName)) {
      continue;
    }

    const params = _ce().extractFunctionParameterNames(functionExpressionNode);
    const returnTypeCpp = compileContext.functionReturnTypes.get(bindingName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, bindingName, compileContext);

    prototypes.push(`${returnTypeCpp} ${bindingName}(${cppParams});`);
    seen.add(bindingName);
  }

  for (const { bindingName, arrowFunctionNode } of topLevelArrowBindings) {
    if (seen.has(bindingName)) {
      continue;
    }

    const returnTypeCpp = compileContext.functionReturnTypes.get(bindingName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(arrowFunctionNode, bindingName, compileContext);

    prototypes.push(`${returnTypeCpp} ${bindingName}(${cppParams});`);
    seen.add(bindingName);
  }

  for (const { symbolName, arrowFunctionNode } of _ce().collectTopLevelForEachArrowFunctionBindings(tree)) {
    if (seen.has(symbolName)) {
      continue;
    }
    const returnTypeCpp = compileContext.functionReturnTypes.get(symbolName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(arrowFunctionNode, symbolName, compileContext);
    prototypes.push(`${returnTypeCpp} ${symbolName}(${cppParams});`);
    seen.add(symbolName);
  }

  for (const assignedBinding of _ce().collectTopLevelAssignedFunctionExpressionBindings(tree)) {
    const { symbolName, functionExpressionNode, lhs } = assignedBinding;
    const isPrototypeMethod = Boolean(lhs && String(lhs).includes('.prototype.'));
    if (seen.has(symbolName)) {
      continue;
    }

    const params = _ce().extractFunctionParameterNames(functionExpressionNode);
    const returnTypeCpp = compileContext.functionReturnTypes.get(symbolName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, symbolName, compileContext);

    prototypes.push(`${returnTypeCpp} ${symbolName}(${isPrototypeMethod ? `void* self${cppParams && cppParams !== 'void' ? `, ${cppParams}` : ''}` : cppParams});`);
    seen.add(symbolName);
  }

  for (const { symbolName, functionExpressionNode } of _ce().collectTopLevelObjectLiteralFunctionExpressionBindings(tree)) {
    if (compileContext && compileContext.iteratorPlan && compileContext.iteratorPlan.enabled && compileContext.closurePlan && compileContext.closurePlan.scopesByNode && (compileContext.closurePlan.scopesByNode.get(functionExpressionNode) && compileContext.closurePlan.scopesByNode.get(functionExpressionNode).isClosure)) { continue; }
    if (seen.has(symbolName)) {
      continue;
    }

    const params = _ce().extractFunctionParameterNames(functionExpressionNode);
    const returnTypeCpp = compileContext.functionReturnTypes.get(symbolName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, symbolName, compileContext);

    prototypes.push(`${returnTypeCpp} ${symbolName}(void* self${cppParams && cppParams !== 'void' ? `, ${cppParams}` : ''});`);
    seen.add(symbolName);
  }

  for (const { symbolName, functionExpressionNode } of _ce().collectTopLevelCallArgumentFunctionExpressionBindings(tree)) {
    if (seen.has(symbolName)) {
      continue;
    }

    const params = _ce().extractFunctionParameterNames(functionExpressionNode);
    const returnTypeCpp = compileContext.functionReturnTypes.get(symbolName) || 'int';
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, symbolName, compileContext);

    prototypes.push(`${returnTypeCpp} ${symbolName}(${cppParams});`);
    seen.add(symbolName);
  }

  for (const { bindingName, functionExpressionNode } of _ce().collectTopLevelConstructorFunctionExpressionBindings(tree)) {
    const ctorSymbol = `__new__${bindingName}`;
    if (seen.has(ctorSymbol)) {
      continue;
    }

    const params = _ce().extractFunctionParameterNames(functionExpressionNode);
    const cppParams = _ce().buildCppParamsFromFunctionNode(functionExpressionNode, bindingName, compileContext);

    prototypes.push(`void __${bindingName}__call(void* __maia_this${cppParams === 'void' ? '' : `, ${cppParams}`});`);
    prototypes.push(`void* ${ctorSymbol}(${cppParams});`);
    seen.add(ctorSymbol);
  }

  return prototypes.join('\n');
}

function pruneUnusedGeneratedFunctionsCpp(code) {
  const src = String(code || '');
  if (!src.trim()) {
    return src;
  }

  const lines = src.split('\n');
  const definitionMap = new Map();
  const prototypeMap = new Map();
  const signatureLinePattern = new RegExp("^\\s*[A-Za-z_][A-Za-z0-9_\\s\\*]*\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*\\([^;{}]*\\)\\s*\\{\\s*$");
  const prototypeLinePattern = new RegExp("^\\s*[A-Za-z_][A-Za-z0-9_\\s\\*]*\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*\\([^;{}]*\\)\\s*;\\s*$");

  let depth = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (depth === 0) {
      const defMatch = line.match(signatureLinePattern);
      if (defMatch) {
        const name = defMatch[1];
        let localDepth = (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
        let end = i;
        while (localDepth > 0 && end + 1 < lines.length) {
          end += 1;
          const nextLine = lines[end];
          localDepth += (nextLine.match(/\{/g) || []).length;
          localDepth -= (nextLine.match(/\}/g) || []).length;
        }
        definitionMap.set(name, {
          start: i,
          end,
          text: lines.slice(i, end + 1).join('\n')
        });
        i = end;
        continue;
      }

      const protoMatch = line.match(prototypeLinePattern);
      if (protoMatch) {
        const name = protoMatch[1];
        if (!prototypeMap.has(name)) {
          prototypeMap.set(name, []);
        }
        prototypeMap.get(name).push(i);
      }
    }

    depth += (line.match(/\{/g) || []).length;
    depth -= (line.match(/\}/g) || []).length;
    if (depth < 0) {
      depth = 0;
    }
  }

  const mainDef = definitionMap.get('main');
  if (!mainDef) {
    return src;
  }

  const candidateNames = Array.from(definitionMap.keys()).filter((name) => name !== 'main');
  const keep = new Set(['main']);
  const queue = [];
  const enqueueReferenced = (text) => {
    for (const name of candidateNames) {
      if (keep.has(name)) {
        continue;
      }
      const pattern = new RegExp(`\\b${name}\\b`);
      if (pattern.test(text)) {
        keep.add(name);
        queue.push(name);
      }
    }
  };

  enqueueReferenced(mainDef.text);
  while (queue.length > 0) {
    const name = queue.shift();
    const def = definitionMap.get(name);
    if (!def) {
      continue;
    }
    enqueueReferenced(def.text);
  }

  const prunedLines = lines.slice();
  for (const [name, def] of definitionMap.entries()) {
    if (keep.has(name)) {
      continue;
    }
    for (let i = def.start; i <= def.end; i += 1) {
      prunedLines[i] = null;
    }
    const protoLines = prototypeMap.get(name) || [];
    for (const lineIndex of protoLines) {
      prunedLines[lineIndex] = null;
    }
  }

  return prunedLines.filter((line) => line !== null).join('\n');
}

function rewriteClassMethodBodyLinesForWrapper(bodyLines, className) {
  return (bodyLines || []).map((line) => {
    let rewritten = line;
    rewritten = rewritten.replace(new RegExp("\\bthis->([A-Za-z_][A-Za-z0-9_]*)\\s*\\(", "g"), (_, methodName) => `${getClassMethodWrapperName(className, methodName)}(self, `);
    rewritten = rewritten.replace(new RegExp("\\(self,\\s*\\)", "g"), '(self)');
    rewritten = rewritten.replace(new RegExp("\\bthis->([A-Za-z_][A-Za-z0-9_]*)\\b(?!\\s*\\()", "g"), 'self->$1');
    rewritten = rewritten.replace(/\(\s*void\s*\*\s*\)\s*\(\s*this\s*\)/g, '(void*)(self)');
    return rewritten;
  });
}

function getClassInitWrapperName(className) {
  return `${className}_ctor_init`;
}

function getClassInitWrapperMangledName(className, arity = 0) {
  const count = Math.max(0, Number(arity) || 0);
  let suffix = '';
  for (let i = 0; i < count; i += 1) {
    suffix += 'i';
  }
  return `${getClassInitWrapperName(className)}__pv${suffix}`;
}

function getClassMethodWrapperName(className, methodName) {
  const safeMethod = String(methodName || '').startsWith('_')
    ? `priv_${String(methodName).slice(1)}`
    : methodName;
  return `${className}_meth_${safeMethod}`;
}

function collectClassMetadataForContext(tree, compileContext) {
  if (!compileContext) return;
  if (!compileContext.classMethodParams) compileContext.classMethodParams = new Map();
  if (!compileContext.classMethodsByName) compileContext.classMethodsByName = new Map();
  if (!compileContext.classFieldsByName) compileContext.classFieldsByName = new Map();
  if (!compileContext.classFieldTypes) compileContext.classFieldTypes = new Map();

  const classDeclarations = _ce().collectTopLevelClassDeclarations(tree);
  for (const classDeclaration of classDeclarations) {
    const className = _ce().extractClassDeclarationName(classDeclaration);
    if (!className) continue;
    const methodSet = new Set();
    compileContext.classMethodsByName.set(className, methodSet);
    const methodEntries = _ce().extractClassMethodEntries(classDeclaration);
    for (const { methodDefinition, isStatic } of methodEntries) {
      if (isStatic) continue;
      const methodName = _ce().extractMethodDefinitionName(methodDefinition);
      if (!methodName) continue;
      methodSet.add(methodName);

      const formalParameterList = (methodDefinition.children || []).find(
        (child) => child && child.kind === 'nonterminal' && child.name === 'formalParameterList'
      );
      const paramNames = [];
      const defaults = [];
      if (formalParameterList) {
        _ce().walk(formalParameterList, (candidate) => {
          if (!candidate || candidate.kind !== 'nonterminal' || candidate.name !== 'formalParameter') {
            return;
          }
          const identifier = _ce().findFirstIdentifierValue(candidate);
          if (!identifier) return;
          paramNames.push(identifier);
          const initNode = _ce().findFirstNonterminal(candidate, 'initializer');
          let defaultCpp = null;
          if (initNode) {
            const exprNode = _ce().findFirstNonterminal(initNode, 'assignmentExpression');
            if (exprNode) {
              defaultCpp = _ce().lowerExpressionValue(exprNode, compileContext);
            }
          }
          defaults.push(defaultCpp);
        });
      }
      compileContext.classMethodParams.set(`${className}.${methodName}`, { paramNames, defaults });
    }
  }

  // Infer class field types from `this.field = new ClassName(...)` and duck-typed `this.field.method(...)` calls.
  for (const classDeclaration of classDeclarations) {
    const className = _ce().extractClassDeclarationName(classDeclaration);
    if (!className) continue;
    const fieldCallMethods = new Map();
    _ce().walk(classDeclaration, (node) => {
      if (!node || node.kind !== 'nonterminal') return;
      if (node.name === 'assignmentExpression' && Array.isArray(node.children) && node.children.length >= 3) {
        const lhs = node.children[0];
        const rhs = node.children[2];
        const lhsMember = _ce().findFirstNonterminal(lhs, 'memberExpression') || lhs;
        const lhsSegs = _ce().extractPathFromMemberExpression(lhsMember, null);
        if (lhsSegs && lhsSegs.length === 2 && lhsSegs[0] === 'this') {
          let fSet = compileContext.classFieldsByName.get(className);
          if (!fSet) { fSet = new Set(); compileContext.classFieldsByName.set(className, fSet); }
          fSet.add(lhsSegs[1]);
          const newExpr = _ce().findFirstNonterminal(rhs, 'newExpression');
          const info = newExpr ? _ce().extractDirectNewClassInfo(newExpr, compileContext) : null;
          if (info && info.className) {
            compileContext.classFieldTypes.set(`${className}.${lhsSegs[1]}`, info.className);
          } else {
            const rhsNum = _ce().findFirstNonterminal(rhs, 'numericLiteral');
            const lhsKey = `${className}.${lhsSegs[1]}`;
            if (rhsNum && !compileContext.classFieldTypes.has(lhsKey)
              && !_ce().findFirstNonterminal(rhs, 'callExpression')) {
              const dec = _ce().findFirstTerminalByToken ? _ce().findFirstTerminalByToken(rhsNum, 'DecimalLiteral') : null;
              const isFloat = dec && new RegExp("[.eE]").test(String(dec.value || ''));
              if (!isFloat) {
                compileContext.classFieldTypes.set(lhsKey, 'int');
              }
            }
          }
        }
      }
      if (node.name === 'callExpression') {
        const calleeNode = Array.isArray(node.children) ? node.children[0] : null;
        const segs = calleeNode ? _ce().extractPathFromMemberExpression(calleeNode, null) : null;
        if (segs && segs.length === 3 && segs[0] === 'this') {
          if (!fieldCallMethods.has(segs[1])) fieldCallMethods.set(segs[1], new Set());
          fieldCallMethods.get(segs[1]).add(segs[2]);
        }
      }
    });

    for (const [fieldName, calledMethods] of fieldCallMethods.entries()) {
      const key = `${className}.${fieldName}`;
      if (compileContext.classFieldTypes.has(key)) continue;
      if (calledMethods.size === 0) continue;
      const matchingClasses = [];
      for (const [candClass, candMethods] of compileContext.classMethodsByName.entries()) {
        if (candClass === className) continue;
        let allPresent = true;
        for (const m of calledMethods) {
          if (!candMethods.has(m)) {
            allPresent = false;
            break;
          }
        }
        if (allPresent) matchingClasses.push(candClass);
      }
      if (matchingClasses.length === 1) {
        compileContext.classFieldTypes.set(key, matchingClasses[0]);
      }
    }
  }
}

function emitTopLevelClassDefinitions(tree, compileContext) {
  const classDefinitions = [];
  collectClassMetadataForContext(tree, compileContext);

  for (const classDeclaration of _ce().collectTopLevelClassDeclarations(tree)) {
    const className = _ce().extractClassDeclarationName(classDeclaration);
    if (!className) {
      continue;
    }
    if (compileContext) compileContext._enclosingClassName = className;

    const heritageName = _ce().extractClassHeritageName(classDeclaration);
    const methodEntries = _ce().extractClassMethodEntries(classDeclaration);

    const classBodyLines = [];
    let wrapperLines = [];
    const inferredFieldNames = new Set();
    let constructorSuperArgs = null;

    let hasConstructor = false;
    for (const { methodDefinition, isStatic } of methodEntries) {
      const methodName = _ce().extractMethodDefinitionName(methodDefinition);
      if (!methodName) {
        continue;
      }

      const params = _ce().extractMethodParameterNames(methodDefinition);
      const cppParams = params.length === 0
        ? 'void'
        : params.map((name) => `int ${name}`).join(', ');

      const staticQualifier = isStatic ? 'static ' : '';
      const isConstructor = (methodName === 'constructor');

      // Collect method body statement nodes (functionBody is in methodDefinition)
      const methodStatements = _ce().collectFunctionBodyStatementNodes(methodDefinition);
      const methodBodyLines = [];
      const methodReturnType = isConstructor ? 'void' : 'int';
      _ce().beginDeferredPromiseQueueScope(compileContext);
      for (const stmtNode of methodStatements) {
        const superCallNode = _ce().findFirstNonterminal(stmtNode, 'superCall');
        if (superCallNode) {
          const superArgumentsNode = _ce().findFirstNonterminal(superCallNode, 'arguments');
          const superArgumentList = superArgumentsNode
            ? _ce().findFirstNonterminal(superArgumentsNode, 'argumentList')
            : null;
          const superArgumentExprs = superArgumentList ? _ce().collectArgumentExpressions(superArgumentList) : [];
          if (!isConstructor || !heritageName || constructorSuperArgs !== null) {
            _ce().reportUnsupportedLowering(
              compileContext,
              'super-call-unlowerable',
              'super call must appear once in a derived class constructor'
            );
            if (compileContext && compileContext.strictLowering) {
              _ce().err('unsupported lowering: super call placement');
            }
            continue;
          }
          const loweredSuperArgs = superArgumentExprs.map((argumentExpr) =>
            _ce().lowerExpressionValue(argumentExpr, compileContext)
          );
          if (loweredSuperArgs.some((argument) => argument === null)) {
            _ce().reportUnsupportedLowering(
              compileContext,
              'super-call-unlowerable',
              'super call argument could not be lowered'
            );
            if (compileContext && compileContext.strictLowering) {
              _ce().err('unsupported lowering: super call argument');
            }
            continue;
          }
          constructorSuperArgs = loweredSuperArgs;
          continue;
        }
        methodBodyLines.push(..._ce().lowerStatementNode(stmtNode, compileContext, 2, { returnTypeCpp: methodReturnType }));
      }
      methodBodyLines.push(..._ce().takeDeferredPromiseStatements(compileContext, '    '));

      // Infer simple instance fields referenced as this->field in method bodies.
      // We intentionally skip method-call forms like this->run(...).
      for (const bodyLine of methodBodyLines) {
        const lineStr = String(bodyLine);
        let pos = 0;
        const lineLen = lineStr.length;
        while (pos + 6 <= lineLen) {
          if (lineStr.charCodeAt(pos) === 116 && lineStr.charCodeAt(pos + 1) === 104
            && lineStr.charCodeAt(pos + 2) === 105 && lineStr.charCodeAt(pos + 3) === 115
            && lineStr.charCodeAt(pos + 4) === 45 && lineStr.charCodeAt(pos + 5) === 62) {
            const prevCode = pos > 0 ? lineStr.charCodeAt(pos - 1) : 0;
            const prevIsIdent = (prevCode >= 97 && prevCode <= 122)
              || (prevCode >= 65 && prevCode <= 90)
              || (prevCode >= 48 && prevCode <= 57)
              || prevCode === 95 || prevCode === 36;
            if (!prevIsIdent) {
              let endIdx = pos + 6;
              let curCode = endIdx < lineLen ? lineStr.charCodeAt(endIdx) : 0;
              const firstOk = (curCode >= 97 && curCode <= 122)
                || (curCode >= 65 && curCode <= 90)
                || curCode === 95;
              if (firstOk) {
                endIdx += 1;
                while (endIdx < lineLen) {
                  curCode = lineStr.charCodeAt(endIdx);
                  if ((curCode >= 97 && curCode <= 122)
                    || (curCode >= 65 && curCode <= 90)
                    || (curCode >= 48 && curCode <= 57)
                    || curCode === 95) {
                    endIdx += 1;
                  } else {
                    break;
                  }
                }
                const fieldName = lineStr.slice(pos + 6, endIdx);
                let afterIdx = endIdx;
                while (afterIdx < lineLen && (lineStr.charCodeAt(afterIdx) === 32 || lineStr.charCodeAt(afterIdx) === 9)) {
                  afterIdx += 1;
                }
                if (afterIdx >= lineLen || lineStr.charCodeAt(afterIdx) !== 40) {
                  inferredFieldNames.add(fieldName);
                }
                pos = endIdx;
                continue;
              }
            }
          }
          pos += 1;
        }
      }

      // Only add auto-return for non-void (non-constructor) methods that have no return
      if (!isConstructor && !methodBodyLines.some((line) => new RegExp("^\\s*return\\b").test(line))) {
        methodBodyLines.push(`    return ${_ce().defaultCppValue(methodReturnType)};`);
      }

      if (isConstructor) {
        hasConstructor = true;
        const initWrapperName = getClassInitWrapperName(className);
        const initWrapperMangledName = getClassInitWrapperMangledName(className, params.length);
        const wrapperBodyLines = rewriteClassMethodBodyLinesForWrapper(methodBodyLines, className);
        wrapperLines.push(`void ${initWrapperName}(${className}* self${cppParams === 'void' ? '' : `, ${cppParams}`}) {`);
        if (heritageName) {
          const forwardedSuperArgs = constructorSuperArgs || [];
          wrapperLines.push(`  ${getClassInitWrapperMangledName(heritageName, forwardedSuperArgs.length)}((${heritageName}*)self${forwardedSuperArgs.length > 0 ? `, ${forwardedSuperArgs.join(', ')}` : ''});`);
        }
        for (const line of wrapperBodyLines) {
          wrapperLines.push(line.replace(/^ {4}/, '  '));
        }
        wrapperLines.push('}');
        const forwardedArgs = params.length > 0 ? `, ${params.join(', ')}` : '';
        wrapperLines.push(`void ${initWrapperMangledName}(${className}* self${cppParams === 'void' ? '' : `, ${cppParams}`}) {`);
        wrapperLines.push(`  ${initWrapperName}(self${forwardedArgs});`);
        wrapperLines.push('}');
        continue;
      }

      if (!isStatic) {
        const methodWrapperName = getClassMethodWrapperName(className, methodName);
        const wrapperBodyLines = rewriteClassMethodBodyLinesForWrapper(methodBodyLines, className);
        wrapperLines.push(`${methodReturnType} ${methodWrapperName}(${className}* self${cppParams === 'void' ? '' : `, ${cppParams}`}) {`);
        for (const line of wrapperBodyLines) {
          wrapperLines.push(line.replace(/^ {4}/, '  '));
        }
        wrapperLines.push('}');
      }
    }

    if (!hasConstructor) {
      const initWrapperName = getClassInitWrapperName(className);
      const initWrapperMangledName = getClassInitWrapperMangledName(className, 0);
      const defaultCtorLines = [];
      if (heritageName) {
        defaultCtorLines.push(`void ${initWrapperName}(${className}* self) {`);
        defaultCtorLines.push(`  ${getClassInitWrapperMangledName(heritageName, 0)}((${heritageName}*)self);`);
        defaultCtorLines.push('}');
      } else {
        defaultCtorLines.push(`void ${initWrapperName}(${className}* self) {`);
        defaultCtorLines.push('}');
      }
      wrapperLines = [...defaultCtorLines, ...wrapperLines];
      wrapperLines.push(`void ${initWrapperMangledName}(${className}* self) {`);
      wrapperLines.push(`  ${initWrapperName}(self);`);
      wrapperLines.push('}');
    }

    if (inferredFieldNames.size > 0) {
      const rawFieldNames = Array.from(inferredFieldNames);
      rawFieldNames.sort();
      for (let fi = 0; fi < rawFieldNames.length; fi += 1) {
        classBodyLines.push(`  int ${rawFieldNames[fi]};`);
      }
    } else if (methodEntries.length === 0) {
      classBodyLines.push('  // [empty class body]');
    }

    classDefinitions.push(
      `struct ${className}${heritageName ? ` : public ${heritageName}` : ''} {\n`
      + `${classBodyLines.join('\n')}\n`
      + `};${wrapperLines.length > 0 ? `\n\n${wrapperLines.join('\n')}` : ''}`
    );
  }

  if (compileContext) compileContext._enclosingClassName = null;
  return classDefinitions.join('\n\n');
}

function buildAsyncRuntimeBridgePlan(asyncFunctions) {
  const plan = [];
  let nextScheduleState = 1;

  for (let index = 0; index < (asyncFunctions || []).length; index += 1) {
    const machine = asyncFunctions[index];
    const structName = `__async_${machine.name}`;
    const suspendCount = Number(machine.suspendPointCount) || 0;
    const hasSuspendPoints = suspendCount > 0;
    const scheduleStateStart = hasSuspendPoints ? nextScheduleState : null;
    const scheduleStateEnd = hasSuspendPoints ? (nextScheduleState + suspendCount - 1) : null;

    if (hasSuspendPoints) {
      nextScheduleState = scheduleStateEnd + 1;
    }

    plan.push({
      functionName: machine.name,
      structName,
      // MaiaCpp lowers the C++ bridge `__async_name__resume_bridge(void*)`
      // into this stable C/WASM ABI symbol.
      bridgeSymbol: `async_${machine.name}_resume__pv`,
      machineId: index + 1,
      suspendPointCount: suspendCount,
      scheduleStateStart,
      scheduleStateEnd
    });
  }

  return plan;
}


function collectTopLevelAsyncFunctionDeclarations(tree) {
  const decls = [];
  for (const stmt of _ce().extractTopLevelStatementNodes(tree)) {
    const asyncDecl = _ce().findFirstNonterminal(stmt, 'asyncFunctionDeclaration');
    if (asyncDecl && stmt === findStatementWrapping(stmt, asyncDecl)) {
      decls.push(asyncDecl);
    } else {
      const fn = (stmt.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'asyncFunctionDeclaration');
      if (fn) decls.push(fn);
    }
  }
  return decls;
}

function findStatementWrapping(stmt, target) {
  return stmt;
}

function emitGeneratorFunctionsCpp(tree, compileContext) {
  const genDecls = [];
  for (const stmt of _ce().extractTopLevelStatementNodes(tree)) {
    const genDecl = _ce().findFirstNonterminal(stmt, 'generatorDeclaration');
    if (genDecl) {
      let isTop = true;
      _ce().walk(stmt, (n) => {
        if (n !== genDecl && (n.name === 'functionDeclaration' || n.name === 'generatorDeclaration' || n.name === 'asyncFunctionDeclaration') && _ce().nodeContainsTarget(n, genDecl)) {
          isTop = false;
        }
      });
      if (isTop && !genDecls.includes(genDecl)) {
        genDecls.push(genDecl);
      }
    }
  }
  if (genDecls.length === 0) return { structs: '', stepProtos: '', protos: '', defs: '', generators: [] };

  const structs = [];
  const stepProtos = [];
  const protos = [];
  const defs = [];
  const generators = [];
  let nextGenId = 1;

  for (const fnNode of genDecls) {
    const fnName = _ce().extractFunctionDeclarationName(fnNode);
    if (!fnName) continue;
    const genId = nextGenId++;
    const stepName = `__maia_gen_step_${fnName}`;
    generators.push({ genId, fnName, stepName });

    const params = _ce().extractFormalParameterNamesFromNode(fnNode);
    const cppParams = params.length > 0 ? params.map((pName) => `int ${pName}`).join(', ') : 'void';
    protos.push(`void* ${fnName}(${cppParams});`);
    stepProtos.push(`static void* ${stepName}(void* raw_frame, int __sent_val);`);

    if (compileContext) {
      if (!compileContext.generatorFunctionNames) compileContext.generatorFunctionNames = new Set();
      compileContext.generatorFunctionNames.add(fnName);
    }
    let bodyNode = (fnNode.children || []).find((c) => c && c.kind === 'nonterminal' && (c.name === 'functionBody' || c.name === 'generatorBody')) || fnNode;
    if (bodyNode && bodyNode.name === 'generatorBody' && bodyNode.children) {
      bodyNode = bodyNode.children.find((c) => c && c.kind === 'nonterminal' && c.name === 'functionBody') || bodyNode;
    }
    const stmtNodes = _ce().collectFunctionBodyStatementNodes(fnNode);

    let hasStringYield = false;
    _ce().walk(bodyNode, (n) => {
      if (!n || n.kind !== 'nonterminal') return;
      if (n.name === 'yieldExpression' || n.name === 'returnStatement') {
        _ce().walk(n, (t) => {
          if (t && ((t.kind === 'nonterminal' && t.name === 'stringLiteral') || (t.kind === 'terminal' && typeof t.value === 'string' && new RegExp("^['\"]").test(t.value)))) {
            hasStringYield = true;
          }
        });
      }
    });
    if (hasStringYield && compileContext) {
      compileContext.hasStringYieldingGenerator = true;
    }

    const localVars = new Set(params);
    _ce().walk(bodyNode, (n) => {
      if (!n || n.kind !== 'nonterminal') return;
      if (n.name === 'variableDeclaration' || n.name === 'lexicalBinding') {
        const id = _ce().findFirstIdentifierValue(n);
        if (id) localVars.add(id);
      }
    });

    const frameType = `__maia_gen_frame_${fnName}`;
    const structLines = [
      `struct ${frameType} {`,
      '  int state;',
      '  int done;',
      '  long ret_val;',
      '  void* delegate_iter;'
    ];
    for (const v of localVars) {
      structLines.push(`  long ${v};`);
    }
    structLines.push('};');
    structs.push(structLines.join('\n'));

    const prevLocalVars = compileContext.localVariables;
    const prevInline = compileContext.inlineIdentifierExpressions;
    const prevInPromiseAsyncFn = compileContext._inPromiseAsyncFn;
    compileContext._inPromiseAsyncFn = true;
    compileContext.localVariables = new Map(prevLocalVars);
    compileContext.inlineIdentifierExpressions = new Map(prevInline);
    for (const v of localVars) {
      compileContext.localVariables.set(v, 'int');
      compileContext.inlineIdentifierExpressions.set(v, `f->${v}`);
    }

    const states = [[]];
    let currentState = 0;
    const newState = () => {
      const id = states.length;
      states.push([]);
      return id;
    };
    const emit = (line) => states[currentState].push(line);

    for (const stmtNode of stmtNodes) {
      const yieldNode = _ce().findFirstNonterminal(stmtNode, 'yieldExpression');
      if (yieldNode) {
        const isDelegate = (yieldNode.children || []).some((c) => c && c.kind === 'terminal' && c.value === '*');
        const exprNode = (yieldNode.children || []).find((c) => c && c.kind === 'nonterminal');
        const lowered = exprNode ? _ce().lowerExpressionValue(exprNode, compileContext) : '0';
        for (const pr of _ce().takePreludeStatements(compileContext, '')) emit(pr);
        if (isDelegate) {
          const loopState = newState();
          const afterState = newState();
          emit(`f->delegate_iter = __maia_iter_get_iterator((void*)(${lowered !== null ? lowered : '0'}));`);
          emit(`f->state = ${loopState};`);
          emit('continue;');
          currentState = loopState;
          emit('void* __dr = __maia_iter_next(f->delegate_iter, __sent_val);');
          emit('if (!__maia_iter_result_done(__dr)) { return __maia_iter_make_result(__maia_iter_result_value(__dr), 0); }');
          emit('f->delegate_iter = 0;');
          emit(`f->state = ${afterState};`);
          emit('continue;');
          currentState = afterState;
        } else {
          const resumeState = newState();
          emit(`f->state = ${resumeState};`);
          emit(`return __maia_iter_make_result((long)(${lowered !== null ? lowered : '0'}), 0);`);
          currentState = resumeState;
          const varDecl = _ce().findFirstNonterminal(stmtNode, 'variableDeclaration') || _ce().findFirstNonterminal(stmtNode, 'lexicalBinding');
          if (varDecl) {
            const targetId = _ce().findFirstIdentifierValue(varDecl);
            if (targetId) emit(`f->${targetId} = __sent_val;`);
          }
        }
        continue;
      }

      const returnNode = _ce().findFirstNonterminal(stmtNode, 'returnStatement');
      if (returnNode) {
        const expr = (returnNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'expression');
        const lowered = expr ? _ce().lowerExpressionValue(expr, compileContext) : '0';
        for (const pr of _ce().takePreludeStatements(compileContext, '')) emit(pr);
        emit('f->done = 1;');
        emit(`return __maia_iter_make_result((long)(${lowered !== null ? lowered : '0'}), 1);`);
        continue;
      }

      const varDecl = _ce().findFirstNonterminal(stmtNode, 'variableDeclaration') || _ce().findFirstNonterminal(stmtNode, 'lexicalBinding');
      if (varDecl) {
        const targetId = _ce().findFirstIdentifierValue(varDecl);
        const init = (varDecl.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'initializer');
        const initExpr = init ? (init.children || []).find((c) => c && c.kind === 'nonterminal') : null;
        if (targetId && initExpr) {
          const lowered = _ce().lowerExpressionValue(initExpr, compileContext);
          for (const pr of _ce().takePreludeStatements(compileContext, '')) emit(pr);
          emit(`f->${targetId} = (long)(${lowered !== null ? lowered : '0'});`);
          continue;
        }
      }

      _ce().resetStatementLoweringState(compileContext);
      for (const line of _ce().lowerStatementNode(stmtNode, compileContext, 0)) {
        const trimmed = line.trim();
        if (trimmed) emit(trimmed);
      }
    }

    emit('f->done = 1;');
    emit('return __maia_iter_make_result(0, 1);');

    compileContext._inPromiseAsyncFn = prevInPromiseAsyncFn;
    compileContext.localVariables = prevLocalVars;
    compileContext.inlineIdentifierExpressions = prevInline;

    const stepLines = [
      `static void* ${stepName}(void* raw_frame, int __sent_val) {`,
      `  ${frameType}* f = (${frameType}*)raw_frame;`,
      '  if (f->done) { return __maia_iter_make_result(0, 1); }',
      '  while (1) {',
      '    switch (f->state) {'
    ];
    for (let si = 0; si < states.length; si += 1) {
      stepLines.push(`      case ${si}: {`);
      for (const l of states[si]) {
        stepLines.push(`        ${l}`);
      }
      stepLines.push('        break;');
      stepLines.push('      }');
    }
    stepLines.push('      default: { f->done = 1; return __maia_iter_make_result(0, 1); }');
    stepLines.push('    }');
    stepLines.push('  }');
    stepLines.push('  return __maia_iter_make_result(0, 1);');
    stepLines.push('}');
    defs.push(stepLines.join('\n'));

    const wrapLines = [
      `void* ${fnName}(${cppParams}) {`,
      `  ${frameType}* f = new ${frameType}();`,
      '  f->state = 0;',
      '  f->done = 0;',
      '  f->ret_val = 0;',
      '  f->delegate_iter = 0;'
    ];
    for (const pName of params) {
      wrapLines.push(`  f->${pName} = ${pName};`);
    }
    wrapLines.push(`  return __maia_iter_make_generator(${genId}, (void*)f);`);
    wrapLines.push('}');
    defs.push(wrapLines.join('\n'));
  }

  return {
    structs: structs.join('\n\n'),
    stepProtos: stepProtos.join('\n'),
    protos: protos.join('\n'),
    defs: defs.join('\n\n'),
    generators
  };
}

function emitPromiseAsyncFunctionsCpp(tree, compileContext) {
  const asyncDecls = [];
  for (const stmt of _ce().extractTopLevelStatementNodes(tree)) {
    const asyncDecl = _ce().findFirstNonterminal(stmt, 'asyncFunctionDeclaration');
    if (asyncDecl) {
      // Check it is directly a top-level asyncFunctionDeclaration (not nested inside another function)
      let isTop = true;
      _ce().walk(stmt, (n) => {
        if (n !== asyncDecl && (n.name === 'functionDeclaration' || n.name === 'asyncFunctionDeclaration') && _ce().nodeContainsTarget(n, asyncDecl)) {
          isTop = false;
        }
      });
      if (isTop && !asyncDecls.includes(asyncDecl)) {
        asyncDecls.push(asyncDecl);
      }
    }
  }
  if (asyncDecls.length === 0) return { structs: '', protos: '', defs: '' };

  const structs = [];
  const protos = [];
  const defs = [];

  for (const fnNode of asyncDecls) {
    const fnName = _ce().extractFunctionDeclarationName(fnNode);
    if (!fnName) continue;
    const params = _ce().extractFormalParameterNamesFromNode(fnNode);
    const cppParams = params.length > 0 ? params.map((p) => `int ${p}`).join(', ') : 'void';
    protos.push(`void* ${fnName}(${cppParams});`);

    const bodyNode = (fnNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'asyncFunctionBody') || fnNode;
    const stmtNodes = _ce().collectFunctionBodyStatementNodes(fnNode);

    // Collect all local variable names declared in the async function
    const localVars = new Set(params);
    _ce().walk(bodyNode, (n) => {
      if (!n || n.kind !== 'nonterminal') return;
      if (n.name === 'variableDeclaration' || n.name === 'lexicalBinding') {
        const id = _ce().findFirstIdentifierValue(n);
        if (id) localVars.add(id);
      } else if (n.name === 'catchClause' || n.name === 'catch') {
        for (const ch of (n.children || [])) {
          if (ch && ch.kind === 'nonterminal' && ch.name === 'block') break;
          if (ch && ch.kind === 'nonterminal' && ch.name === 'identifier') {
            const cid = _ce().findFirstIdentifierValue(ch);
            if (cid) localVars.add(cid);
            break;
          }
        }
      }
    });

    const frameType = `__maia_async_frame_${fnName}`;
    const stepFn = `__maia_async_step_${fnName}`;

    const structLines = [
      `struct ${frameType} {`,
      '  int state;',
      '  void* promise;',
      '  int has_err;',
      '  int err_val;',
      '  int has_ret;',
      '  int ret_val;',
      '  int catch_state;'
    ];
    for (const v of localVars) {
      structLines.push(`  int ${v};`);
    }
    structLines.push('};');
    structs.push(structLines.join('\n'));

    // Setup inlineIdentifierExpressions so locals/params resolve to f->name
    const prevLocalVars = compileContext.localVariables;
    const prevInline = compileContext.inlineIdentifierExpressions;
    const prevInPromiseAsyncFn = compileContext._inPromiseAsyncFn;
    compileContext._inPromiseAsyncFn = true;
    compileContext.localVariables = new Map(prevLocalVars);
    compileContext.inlineIdentifierExpressions = new Map(prevInline);
    for (const v of localVars) {
      compileContext.localVariables.set(v, 'int');
      compileContext.inlineIdentifierExpressions.set(v, `f->${v}`);
    }

    // Build basic blocks (states)
    const states = [[]];
    let currentState = 0;
    const newState = () => {
      const id = states.length;
      states.push([]);
      return id;
    };
    const emit = (line) => states[currentState].push(line);

    let lowerAsyncStmt = null;
    const lowerAsyncBlock = (nodes, tryCtx) => {
      for (const s of nodes) {
        lowerAsyncStmt(s, tryCtx);
      }
    };

    lowerAsyncStmt = (stmtNode, tryCtx) => {
      if (!stmtNode) return;
      const tryNode = _ce().findFirstNonterminal(stmtNode, 'tryStatement');
      if (tryNode) {
        const blocks = (tryNode.children || []).filter((c) => c && c.kind === 'nonterminal' && c.name === 'block');
        const catchNode = (tryNode.children || []).find((c) => c && c.kind === 'nonterminal' && (c.name === 'catch' || c.name === 'catchClause'));
        const finallyNode = (tryNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'finally');
        const tryBlock = blocks[0] || null;
        const catchBlock = catchNode ? (_ce().findFirstNonterminal(catchNode, 'block') || blocks[1] || null) : null;
        const finallyBlock = finallyNode ? (_ce().findFirstNonterminal(finallyNode, 'block') || blocks[catchBlock ? 2 : 1] || null) : null;

        const catchState = catchBlock ? newState() : -1;
        const finallyState = finallyBlock ? newState() : -1;
        const afterState = newState();

        const nextTryCtx = {
          catchState: catchState >= 0 ? catchState : (finallyState >= 0 ? finallyState : tryCtx.catchState),
          finallyState: finallyState >= 0 ? finallyState : tryCtx.finallyState,
          outerCatchState: tryCtx.catchState,
          outerFinallyState: tryCtx.finallyState
        };

        const tryStmts = tryBlock ? _ce().extractStatementsFromScopeContainer(tryBlock) : [];
        lowerAsyncBlock(tryStmts, nextTryCtx);
        emit(`f->state = ${finallyState >= 0 ? finallyState : afterState};`);
        emit('continue;');

        if (catchBlock && catchState >= 0) {
          currentState = catchState;
          emit('f->has_err = 0;');
          let errId = null;
          if (catchNode) {
            for (const ch of (catchNode.children || [])) {
              if (ch && ch.kind === 'nonterminal' && ch.name === 'block') break;
              if (ch && ch.kind === 'nonterminal' && ch.name === 'identifier') {
                errId = _ce().findFirstIdentifierValue(ch);
                break;
              }
            }
          }
          if (errId) {
            emit(`f->${errId} = f->err_val;`);
          }
          const catchTryCtx = {
            catchState: finallyState >= 0 ? finallyState : tryCtx.catchState,
            finallyState: finallyState >= 0 ? finallyState : tryCtx.finallyState,
            outerCatchState: tryCtx.catchState,
            outerFinallyState: tryCtx.finallyState
          };
          lowerAsyncBlock(_ce().extractStatementsFromScopeContainer(catchBlock), catchTryCtx);
          emit(`f->state = ${finallyState >= 0 ? finallyState : afterState};`);
          emit('continue;');
        }

        if (finallyBlock && finallyState >= 0) {
          currentState = finallyState;
          lowerAsyncBlock(_ce().extractStatementsFromScopeContainer(finallyBlock), tryCtx);
          emit(`if (f->has_err) { ${tryCtx.catchState >= 0 ? `f->state = ${tryCtx.catchState}; continue;` : '__maia_promise_reject_value(f->promise, f->err_val); return 0;'} }`);
          emit(`if (f->has_ret) { ${tryCtx.finallyState >= 0 ? `f->state = ${tryCtx.finallyState}; continue;` : '__maia_promise_resolve_value(f->promise, f->ret_val); return 0;'} }`);
          emit(`f->state = ${afterState};`);
          emit('continue;');
        }

        currentState = afterState;
        return;
      }

      const throwNode = _ce().findFirstNonterminal(stmtNode, 'throwStatement');
      if (throwNode) {
        const expr = (throwNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'expression');
        const loweredErr = expr ? _ce().lowerExpressionValue(expr, compileContext) : '0';
        for (const p of _ce().takePreludeStatements(compileContext, '')) emit(p);
        emit(`f->err_val = (int)(${loweredErr !== null ? loweredErr : '0'});`);
        emit('f->has_err = 1;');
        if (tryCtx.catchState >= 0) {
          emit(`f->state = ${tryCtx.catchState};`);
          emit('continue;');
        } else if (tryCtx.finallyState >= 0) {
          emit(`f->state = ${tryCtx.finallyState};`);
          emit('continue;');
        } else {
          emit('__maia_promise_reject_value(f->promise, f->err_val);');
          emit('return 0;');
        }
        return;
      }

      const returnNode = _ce().findFirstNonterminal(stmtNode, 'returnStatement');
      if (returnNode) {
        const expr = (returnNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'expression');
        const awaitInRet = expr ? _ce().findFirstNonterminal(expr, 'awaitExpression') : null;
        let retExpr = '0';
        if (awaitInRet) {
          const inner = (awaitInRet.children || []).find((c) => c && c.kind === 'nonterminal');
          const loweredAwait = inner ? _ce().lowerExpressionValue(inner, compileContext) : '0';
          for (const p of _ce().takePreludeStatements(compileContext, '')) emit(p);
          const resumeState = newState();
          emit(`f->state = ${resumeState};`);
          emit(`f->catch_state = ${tryCtx.catchState};`);
          emit(`__maia_promise_async_await((int)(${loweredAwait !== null ? loweredAwait : '0'}), (void*)${stepFn}, (void*)f);`);
          emit('return 0;');
          currentState = resumeState;
          emit(`if (__is_reject) { f->err_val = __val; f->has_err = 1; ${tryCtx.catchState >= 0 ? `f->state = ${tryCtx.catchState}; continue;` : '__maia_promise_reject_value(f->promise, __val); return 0;'} }`);
          retExpr = '__val';
        } else if (expr) {
          const lowered = _ce().lowerExpressionValue(expr, compileContext);
          for (const p of _ce().takePreludeStatements(compileContext, '')) emit(p);
          retExpr = lowered !== null ? lowered : '0';
        }
        emit(`f->ret_val = (int)(${retExpr});`);
        emit('f->has_ret = 1;');
        if (tryCtx.finallyState >= 0) {
          emit(`f->state = ${tryCtx.finallyState};`);
          emit('continue;');
        } else {
          emit('__maia_promise_resolve_value(f->promise, f->ret_val);');
          emit('return 0;');
        }
        return;
      }

      const awaitNode = _ce().findFirstNonterminal(stmtNode, 'awaitExpression');
      if (awaitNode) {
        const inner = (awaitNode.children || []).find((c) => c && c.kind === 'nonterminal');
        const loweredAwait = inner ? _ce().lowerExpressionValue(inner, compileContext) : '0';
        for (const p of _ce().takePreludeStatements(compileContext, '')) emit(p);
        const resumeState = newState();
        emit(`f->state = ${resumeState};`);
        emit(`f->catch_state = ${tryCtx.catchState};`);
        emit(`__maia_promise_async_await((int)(${loweredAwait !== null ? loweredAwait : '0'}), (void*)${stepFn}, (void*)f);`);
        emit('return 0;');
        currentState = resumeState;
        emit(`if (__is_reject) { f->err_val = __val; f->has_err = 1; ${tryCtx.catchState >= 0 ? `f->state = ${tryCtx.catchState}; continue;` : '__maia_promise_reject_value(f->promise, __val); return 0;'} }`);
        const varDecl = _ce().findFirstNonterminal(stmtNode, 'variableDeclaration') || _ce().findFirstNonterminal(stmtNode, 'lexicalBinding');
        if (varDecl) {
          const targetId = _ce().findFirstIdentifierValue(varDecl);
          if (targetId) emit(`f->${targetId} = __val;`);
        }
        return;
      }

      // Variable declaration without await: assign to f->name
      const varDecl = _ce().findFirstNonterminal(stmtNode, 'variableDeclaration') || _ce().findFirstNonterminal(stmtNode, 'lexicalBinding');
      if (varDecl) {
        const targetId = _ce().findFirstIdentifierValue(varDecl);
        const init = (varDecl.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'initializer');
        const initExpr = init ? (init.children || []).find((c) => c && c.kind === 'nonterminal') : null;
        if (targetId && initExpr) {
          const lowered = _ce().lowerExpressionValue(initExpr, compileContext);
          for (const p of _ce().takePreludeStatements(compileContext, '')) emit(p);
          emit(`f->${targetId} = (int)(${lowered !== null ? lowered : '0'});`);
          return;
        }
      }

      // Fallback: regular statement
      _ce().resetStatementLoweringState(compileContext);
      for (const line of _ce().lowerStatementNode(stmtNode, compileContext, 0)) {
        const trimmed = line.trim();
        if (trimmed) emit(trimmed);
      }
    };

    lowerAsyncBlock(stmtNodes, { catchState: -1, finallyState: -1, outerCatchState: -1, outerFinallyState: -1 });
    emit('__maia_promise_resolve_value(f->promise, 0);');
    emit('return 0;');

    compileContext._inPromiseAsyncFn = prevInPromiseAsyncFn;
    compileContext.localVariables = prevLocalVars;
    compileContext.inlineIdentifierExpressions = prevInline;

    protos.push(`static int ${stepFn}(void* raw_frame, int __val, int __is_reject);`);
    const stepLines = [
      `static int ${stepFn}(void* raw_frame, int __val, int __is_reject) {`,
      `  ${frameType}* f = (${frameType}*)raw_frame;`,
      '  while (1) {',
      '    switch (f->state) {'
    ];
    for (let i = 0; i < states.length; i += 1) {
      stepLines.push(`      case ${i}: {`);
      for (const l of states[i]) {
        stepLines.push(`        ${l}`);
      }
      stepLines.push('        break;');
      stepLines.push('      }');
    }
    stepLines.push('      default: return 0;');
    stepLines.push('    }');
    stepLines.push('  }');
    stepLines.push('  return 0;');
    stepLines.push('}');
    defs.push(stepLines.join('\n'));

    const wrapLines = [
      `void* ${fnName}(${cppParams}) {`,
      `  ${frameType}* f = new ${frameType}();`,
      '  f->state = 0;',
      '  f->promise = __maia_promise_new(0);',
      '  f->has_err = 0;',
      '  f->err_val = 0;',
      '  f->has_ret = 0;',
      '  f->ret_val = 0;',
      '  f->catch_state = -1;'
    ];
    for (const p of params) {
      wrapLines.push(`  f->${p} = ${p};`);
    }
    wrapLines.push(`  ${stepFn}((void*)f, 0, 0);`);
    wrapLines.push('  return f->promise;');
    wrapLines.push('}');
    defs.push(wrapLines.join('\n'));
  }

  return { structs: structs.join('\n\n'), protos: protos.join('\n'), defs: defs.join('\n\n') };
}


function createCppEmitters(deps) {
  _ceDeps = deps;
  return {
    emitClosureImplementationsCpp,
    emitTopLevelFunctionDefinitions,
    emitTopLevelFunctionPrototypes,
    pruneUnusedGeneratedFunctionsCpp,
    rewriteClassMethodBodyLinesForWrapper,
    getClassInitWrapperName,
    getClassInitWrapperMangledName,
    getClassMethodWrapperName,
    emitTopLevelClassDefinitions,
    buildAsyncRuntimeBridgePlan,
    collectTopLevelAsyncFunctionDeclarations,
    findStatementWrapping,
    emitGeneratorFunctionsCpp,
    emitPromiseAsyncFunctionsCpp
  };
}

module.exports = { createCppEmitters };
