'use strict';

let _slDeps = null;
function _sl() { return _slDeps; }

function extractArrayBindingIdentifiers(arrayBindingPatternNode, compileContext = null) {
  const names = [];
  if (!arrayBindingPatternNode || arrayBindingPatternNode.kind !== 'nonterminal' || arrayBindingPatternNode.name !== 'arrayBindingPattern') {
    if (compileContext) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'destructuring-binding-unlowerable',
        'arrayBindingPattern node is missing or malformed while extracting identifiers'
      );
      if (compileContext.strictLowering) {
        _sl().err('unsupported lowering: arrayBindingPattern node');
      }
    }
    return names;
  }

  let bel = (arrayBindingPatternNode.children || []).find(
    (c) => c && c.kind === 'nonterminal' && c.name === 'bindingElementList'
  ) || null;
  if (!bel) {
    bel = _sl().findFirstNonterminal(arrayBindingPatternNode, 'bindingElementList');
  }
  if (!bel) { return names; }
  for (const child of (bel.children || [])) {
    if (!child || child.kind !== 'nonterminal' || child.name !== 'bindingElisionElement') { continue; }
    const ident = _sl().findFirstIdentifierValue(child);
    if (ident) { names.push(ident); }
  }
  return names;
}

// Returns simple array bindings together with their source indexes. This keeps
// the supported destructuring subset deliberately narrow: defaults, nested
// patterns, and rest bindings need JavaScript runtime semantics.
function extractSimpleArrayBindingEntries(arrayBindingPatternNode) {
  if (!arrayBindingPatternNode
    || arrayBindingPatternNode.kind !== 'nonterminal'
    || arrayBindingPatternNode.name !== 'arrayBindingPattern') {
    return null;
  }

  const bindingElementList = (arrayBindingPatternNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'bindingElementList'
  ) || _sl().findFirstNonterminal(arrayBindingPatternNode, 'bindingElementList');
  const restBinding = (arrayBindingPatternNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'bindingRestElement'
  );
  if (!bindingElementList || restBinding) {
    return null;
  }

  const entries = [];
  let sourceIndex = 0;
  for (const child of (bindingElementList.children || [])) {
    if (!child || child.kind !== 'nonterminal' || child.name !== 'bindingElisionElement') {
      continue;
    }
    const elision = (child.children || []).find(
      (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'elision'
    );
    if (elision) {
      sourceIndex += (elision.children || []).filter(
        (candidate) => candidate && candidate.kind === 'terminal' && candidate.value === ','
      ).length;
    }
    const bindingElement = (child.children || []).find(
      (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'bindingElement'
    );
    const singleNameBinding = bindingElement && (bindingElement.children || []).find(
      (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'singleNameBinding'
    );
    if (!bindingElement || !singleNameBinding || _sl().findFirstNonterminal(singleNameBinding, 'initializer')) {
      return null;
    }
    const bindingName = _sl().findFirstIdentifierValue(singleNameBinding);
    if (!bindingName) {
      return null;
    }
    entries.push({ name: bindingName, index: sourceIndex });
    sourceIndex += 1;
  }
  return entries.length > 0 ? entries : null;
}

// Returns array of identifier name strings from objectBindingPattern
function extractObjectBindingIdentifiers(objectBindingPatternNode, compileContext = null) {
  const names = [];
  if (!objectBindingPatternNode || objectBindingPatternNode.kind !== 'nonterminal' || objectBindingPatternNode.name !== 'objectBindingPattern') {
    if (compileContext) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'destructuring-binding-unlowerable',
        'objectBindingPattern node is missing or malformed while extracting identifiers'
      );
      if (compileContext.strictLowering) {
        _sl().err('unsupported lowering: objectBindingPattern node');
      }
    }
    return names;
  }

  let bpl = (objectBindingPatternNode.children || []).find(
    (c) => c && c.kind === 'nonterminal' && c.name === 'bindingPropertyList'
  ) || null;
  if (!bpl) {
    bpl = _sl().findFirstNonterminal(objectBindingPatternNode, 'bindingPropertyList');
  }
  if (!bpl) { return names; }
  for (const child of (bpl.children || [])) {
    if (!child || child.kind !== 'nonterminal' || child.name !== 'bindingProperty') { continue; }
    const ident = _sl().findFirstIdentifierValue(child);
    if (ident) { names.push(ident); }
  }
  return names;
}

// The parser currently exposes shorthand object bindings directly as
// bindingProperty -> singleNameBinding. Keep aliases and defaults on the
// diagnostic path until their JavaScript evaluation rules are lowered.
function extractSimpleObjectBindingEntries(objectBindingPatternNode) {
  if (!objectBindingPatternNode
    || objectBindingPatternNode.kind !== 'nonterminal'
    || objectBindingPatternNode.name !== 'objectBindingPattern') {
    return null;
  }

  const bindingPropertyList = (objectBindingPatternNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'bindingPropertyList'
  ) || _sl().findFirstNonterminal(objectBindingPatternNode, 'bindingPropertyList');
  const restBinding = (objectBindingPatternNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'bindingRestProperty'
  );
  if (!bindingPropertyList || restBinding) {
    return null;
  }

  const entries = [];
  for (const child of (bindingPropertyList.children || [])) {
    if (!child || child.kind !== 'nonterminal' || child.name !== 'bindingProperty') {
      continue;
    }
    const singleNameBinding = (child.children || []).find(
      (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'singleNameBinding'
    );
    if (singleNameBinding) {
      const bindingName = _sl().findFirstIdentifierValue(singleNameBinding);
      if (!bindingName) return null;
      entries.push({ name: bindingName, property: bindingName });
      continue;
    }
    const propNameNode = (child.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'propertyName');
    const bindingElemNode = (child.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'bindingElement');
    const propName = propNameNode ? _sl().findFirstIdentifierValue(propNameNode) : null;
    const bindingName = bindingElemNode ? _sl().findFirstIdentifierValue(bindingElemNode) : null;
    if (!propName || !bindingName) {
      return null;
    }
    entries.push({ name: bindingName, property: propName });
  }
  return entries.length > 0 ? entries : null;
}

function extractVariableDeclarations(variableDeclarationListNode, compileContext = null) {
  if (!variableDeclarationListNode || variableDeclarationListNode.kind !== 'nonterminal' || variableDeclarationListNode.name !== 'variableDeclarationList') {
    if (compileContext) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'variable-declaration-unlowerable',
        'variableDeclarationList node is missing or malformed while extracting declarations'
      );
      if (compileContext.strictLowering) {
        _sl().err('unsupported lowering: variableDeclarationList node');
      }
    }
    return [];
  }

  let declarations = (variableDeclarationListNode.children || []).filter(
    (child) => child && child.kind === 'nonterminal' && child.name === 'variableDeclaration'
  );
  if (declarations.length === 0) {
    const fallbackCandidates = [];
    _sl().walk(variableDeclarationListNode, (node) => {
      if (node && node.kind === 'nonterminal' && node.name === 'variableDeclaration' && node !== variableDeclarationListNode) {
        fallbackCandidates.push(node);
      }
    });
    if (fallbackCandidates.length > 0) {
      declarations = fallbackCandidates;
    }
  }
  return declarations;
}

function extractVariableDeclarationName(variableDeclarationNode, compileContext = null) {
  if (!variableDeclarationNode || variableDeclarationNode.kind !== 'nonterminal' || variableDeclarationNode.name !== 'variableDeclaration') {
    if (compileContext) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'variable-name-unlowerable',
        'variable declaration node is missing or malformed while extracting name'
      );
      if (compileContext.strictLowering) {
        _sl().err('unsupported lowering: variable declaration name node');
      }
    }
    return null;
  }

  const bindingPattern = (variableDeclarationNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'bindingPattern'
  ) || null;
  if (bindingPattern) {
    return null;
  }

  let bindingIdentifier = (variableDeclarationNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'bindingIdentifier'
  ) || null;
  if (!bindingIdentifier) {
    bindingIdentifier = _sl().findFirstNonterminal(variableDeclarationNode, 'bindingIdentifier');
  }
  const variableName = bindingIdentifier ? _sl().findFirstIdentifierValue(bindingIdentifier) : null;
  if (!variableName && compileContext) {
    _sl().reportUnsupportedLowering(
      compileContext,
      'variable-name-unlowerable',
      'variable declaration bindingIdentifier could not be resolved'
    );
    if (compileContext.strictLowering) {
      _sl().err('unsupported lowering: variable declaration bindingIdentifier');
    }
  }
  return variableName;
}

function extractVariableDeclarationInitializer(variableDeclarationNode, compileContext = null) {
  if (!variableDeclarationNode || variableDeclarationNode.kind !== 'nonterminal' || variableDeclarationNode.name !== 'variableDeclaration') {
    if (compileContext) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'variable-initializer-unlowerable',
        'variable declaration node is missing or malformed while extracting initializer'
      );
      if (compileContext.strictLowering) {
        _sl().err('unsupported lowering: variable declaration initializer node');
      }
    }
    return null;
  }

  let initializer = (variableDeclarationNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'initializer'
  ) || null;
  if (!initializer) {
    initializer = _sl().findFirstNonterminal(variableDeclarationNode, 'initializer');
  }
  if (!initializer) {
    return null;
  }

  let assignmentExpression = (initializer.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'assignmentExpression'
  ) || null;
  if (!assignmentExpression) {
    assignmentExpression = _sl().findFirstNonterminal(initializer, 'assignmentExpression');
  }
  if (!assignmentExpression && compileContext) {
    _sl().reportUnsupportedLowering(
      compileContext,
      'variable-initializer-unlowerable',
      'variable initializer node does not contain assignmentExpression'
    );
    if (compileContext.strictLowering) {
      _sl().err('unsupported lowering: variable initializer assignmentExpression');
    }
  }
  return assignmentExpression;
}

function lowerVariableDeclarations(statementNode, compileContext, indent = '  ') {
  const lowered = [];
  // Use compileContext to maintain unique temp var count across statements
  if (compileContext && compileContext._destrCount === undefined) {
    compileContext._destrCount = 0;
  }
  const nextDestrIdx = () => compileContext ? compileContext._destrCount++ : 0;
  const declarationNode = (statementNode.children || []).find(
    (child) => child
      && child.kind === 'nonterminal'
      && (child.name === 'variableStatement' || child.name === 'letDeclaration' || child.name === 'constDeclaration')
  );

  if (!declarationNode) {
    return lowered;
  }

  const isConst = declarationNode.name === 'constDeclaration';
  const variableDeclarationList = (declarationNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'variableDeclarationList'
  );
  if (!variableDeclarationList) {
    _sl().reportUnsupportedLowering(
      compileContext,
      'variable-declaration-unlowerable',
      'variable declaration statement is missing variableDeclarationList'
    );
    if (compileContext && compileContext.strictLowering) {
      _sl().err('unsupported lowering: variable declaration list missing');
    }
    return lowered;
  }

  const declarations = extractVariableDeclarations(variableDeclarationList, compileContext);
  if (declarations.length === 0) {
    _sl().reportUnsupportedLowering(
      compileContext,
      'variable-declaration-unlowerable',
      'variable declaration list contains no variableDeclaration nodes'
    );
    if (compileContext && compileContext.strictLowering) {
      _sl().err('unsupported lowering: empty variable declaration list');
    }
    return lowered;
  }

  const topLevelStatements = compileContext && compileContext.tree
    ? _sl().extractTopLevelStatementNodes(compileContext.tree)
    : [];
  const isTopLevelStatement = topLevelStatements.includes(statementNode);

  for (const variableDeclaration of declarations) {
    const variableName = extractVariableDeclarationName(variableDeclaration, compileContext);
    if (!variableName) {
      // Check for destructuring pattern
      const bindingPatternNode = (variableDeclaration.children || []).find(
        (c) => c && c.kind === 'nonterminal' && c.name === 'bindingPattern'
      );
      if (bindingPatternNode) {
        const arrayPattern = (bindingPatternNode.children || []).find(
          (c) => c && c.kind === 'nonterminal' && c.name === 'arrayBindingPattern'
        );
        const objectPattern = (bindingPatternNode.children || []).find(
          (c) => c && c.kind === 'nonterminal' && c.name === 'objectBindingPattern'
        );

        if (arrayPattern) {
          const names = extractArrayBindingIdentifiers(arrayPattern, compileContext);
          const namesLabel = names.length > 0 ? names.join(', ') : '(empty pattern)';
          const arrayBindings = extractSimpleArrayBindingEntries(arrayPattern);
          const initializerExpr = extractVariableDeclarationInitializer(variableDeclaration, compileContext);
          const sourceModel = arrayBindings && initializerExpr
            ? _sl().resolveStaticModelFromExpression(initializerExpr, initializerExpr, compileContext)
            : null;
          const hasStaticScalarValues = sourceModel
            && sourceModel.kind === 'array'
            && Array.isArray(sourceModel.values)
            && arrayBindings
            && arrayBindings.every((binding) => {
              const value = sourceModel.values[binding.index];
              return value && ['number', 'string', 'bool'].includes(value.kind);
            });
          if (hasStaticScalarValues) {
            for (const binding of arrayBindings) {
              const valueModel = sourceModel.values[binding.index];
              const cppType = valueModel.kind === 'string'
                ? 'const char*'
                : (valueModel.kind === 'number' ? 'double' : 'int');
              const constQualifier = isConst && cppType !== 'const char*' ? 'const ' : '';
              lowered.push(`${indent}${constQualifier}${cppType} ${binding.name} = ${_sl().lowerStaticModelToExpression(valueModel)};`);
            }
            continue;
          }
          if (arrayBindings && initializerExpr) {
            const loweredInit = _sl().lowerExpressionValue(initializerExpr, compileContext);
            if (loweredInit !== null) {
              if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
              lowered.push(..._sl().takePreludeStatements(compileContext, indent));
              const tmpIdx = ((compileContext && compileContext._destrTmpCount) || 0) + 1;
              if (compileContext) compileContext._destrTmpCount = tmpIdx;
              const tmpVar = `__maia_destr_arr_${tmpIdx}`;
              lowered.push(`${indent}void* ${tmpVar} = (void*)(${loweredInit});`);
              for (const binding of arrayBindings) {
                if (compileContext) {
                  if (!compileContext.localVariables) compileContext.localVariables = new Map();
                  compileContext.localVariables.set(binding.name, 'void*');
                }
                let bindIdx = 0;
                bindIdx = binding.index;
                lowered.push(`${indent}void* ${binding.name} = (void*)(__maia_runtime_value_get_index(${tmpVar}, ${bindIdx}));`);
              }
              continue;
            }
          }
          _sl().reportUnsupportedLowering(
            compileContext,
            'unsupported-array-destructuring',
            `array destructuring is not supported (${namesLabel})`
          );
          lowered.push(`${indent}// [unsupported array destructuring lowered to default values] ${namesLabel}`);
        } else if (objectPattern) {
          const names = extractObjectBindingIdentifiers(objectPattern, compileContext);
          const namesLabel = names.length > 0 ? names.join(', ') : '(empty pattern)';
          const objectBindings = extractSimpleObjectBindingEntries(objectPattern);
          const initializerExpr = extractVariableDeclarationInitializer(variableDeclaration, compileContext);
          const sourceModel = objectBindings && initializerExpr
            ? _sl().resolveStaticModelFromExpression(initializerExpr, initializerExpr, compileContext)
            : null;
          const hasStaticScalarValues = sourceModel
            && sourceModel.kind === 'object'
            && Boolean(sourceModel.properties)
            && objectBindings
            && objectBindings.every((binding) => {
              const value = sourceModel.properties.get(binding.property);
              return value && ['number', 'string', 'bool'].includes(value.kind);
            });
          if (hasStaticScalarValues) {
            for (const binding of objectBindings) {
              const valueModel = sourceModel.properties.get(binding.property);
              const cppType = valueModel.kind === 'string'
                ? 'const char*'
                : (valueModel.kind === 'number' ? 'double' : 'int');
              const constQualifier = isConst && cppType !== 'const char*' ? 'const ' : '';
              lowered.push(`${indent}${constQualifier}${cppType} ${binding.name} = ${_sl().lowerStaticModelToExpression(valueModel)};`);
            }
            continue;
          }
          if (objectBindings && initializerExpr) {
            const loweredInit = _sl().lowerExpressionValue(initializerExpr, compileContext);
            if (loweredInit !== null) {
              if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
              lowered.push(..._sl().takePreludeStatements(compileContext, indent));
              const tmpIdx = ((compileContext && compileContext._destrTmpCount) || 0) + 1;
              if (compileContext) compileContext._destrTmpCount = tmpIdx;
              const tmpVar = `__maia_destr_obj_${tmpIdx}`;
              lowered.push(`${indent}void* ${tmpVar} = (void*)(${loweredInit});`);
              for (const binding of objectBindings) {
                if (compileContext) {
                  if (!compileContext.localVariables) compileContext.localVariables = new Map();
                  compileContext.localVariables.set(binding.name, 'void*');
                }
                lowered.push(`${indent}void* ${binding.name} = (void*)(__maia_runtime_value_get_property(${tmpVar}, (void*)${_sl().staticStringLiteralCpp(binding.property)}));`);
              }
              continue;
            }
          }
          _sl().reportUnsupportedLowering(
            compileContext,
            'unsupported-object-destructuring',
            `object destructuring is not supported (${namesLabel})`
          );
          lowered.push(`${indent}// [unsupported object destructuring lowered to default values] ${namesLabel}`);
        } else {
          _sl().reportUnsupportedLowering(
            compileContext,
            'unsupported-destructuring-pattern',
            'destructuring pattern is not supported'
          );
          lowered.push(`${indent}// [unsupported destructuring pattern lowered to default values]`);
        }
        continue;
      } else {
        _sl().reportUnsupportedLowering(
          compileContext,
          'variable-name-unlowerable',
          'variable declaration has no extractable binding name and is not destructuring'
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err('unsupported lowering: variable binding name extraction');
        }
        lowered.push(`${indent}// [variable declaration without supported binding name]`);
      }
      continue;
    }

    const initializerExpr = extractVariableDeclarationInitializer(variableDeclaration, compileContext);
    const asyncStateField = compileContext
      && compileContext.asyncStateLocalFields
      && compileContext.asyncStateLocalFields.get(variableName);
    const topLevelFunctionExpression = isTopLevelStatement
      ? _sl().extractDirectFunctionExpressionInitializer(initializerExpr)
      : null;
    if (topLevelFunctionExpression) {
      continue;
    }

    const topLevelArrowFunction = isTopLevelStatement
      ? _sl().extractDirectArrowFunctionInitializer(initializerExpr)
      : null;
    // Non-capturing top-level arrows have a concrete C++ function definition
    // emitted by _sl().emitTopLevelFunctionDefinitions(). Emitting a second void*
    // variable with the same binding name shadows that function and turns a
    // valid call such as increment(4) into an invalid pointer invocation.
    if (topLevelArrowFunction
      && topLevelArrowFunction.name === 'arrowFunction'
      && compileContext
      && compileContext.topLevelArrowFunctionSymbols
      && compileContext.topLevelArrowFunctionSymbols.has(topLevelArrowFunction)) {
      continue;
    }

    const newClassInfo = _sl().extractDirectNewClassInfo(initializerExpr, compileContext);
    if (newClassInfo) {
      lowered.push(`${indent}${newClassInfo.className} ${variableName};`);
      const ctorSymbol = _sl().getClassInitWrapperMangledName(newClassInfo.className, newClassInfo.argCount);
      lowered.push(`${indent}${ctorSymbol}((${newClassInfo.className}*)&${variableName}${String(newClassInfo.args || '').trim().length > 0 ? `, ${newClassInfo.args}` : ''});`);
      continue;
    }

    const cppType = _sl().inferInitializerCppType(initializerExpr, compileContext);
    // Only replace a declaration initializer with a static result when it is
    // itself a call. Aggregate literals have dedicated lowerers that preserve
    // their values, spreads and holes; resolving them here would discard that
    // structure and emit only a length-tagged runtime allocation.
    const directInitializerCall = initializerExpr
      ? _sl().extractDirectCallExpressionNode(initializerExpr)
      : null;
    const hasDynamicClosureCallback = Boolean(
      directInitializerCall
      && compileContext
      && compileContext.closurePlan
      && compileContext.closurePlan.orderedClosures.length > 0
      && (() => {
        const fn = _sl().findFirstNonterminal(directInitializerCall, 'arrowFunction') || _sl().findFirstNonterminal(directInitializerCall, 'functionExpression');
        if (!fn) return false;
        const scope = compileContext.closurePlan.scopesByNode && compileContext.closurePlan.scopesByNode.get(fn);
        const hasCapture = Boolean(scope && ((scope.captures && scope.captures.length > 0) || (scope.boxedVars && scope.boxedVars.size > 0)));
        const isLiteralBase = Boolean(_sl().findFirstNonterminal(directInitializerCall, 'arrayLiteral'));
        return hasCapture || !isLiteralBase;
      })()
    );
    const staticRuntimeInit = (directInitializerCall && !hasDynamicClosureCallback)
      ? _sl().lowerStaticModelToRuntimeExpression(
        _sl().resolveStaticModelFromExpression(directInitializerCall, directInitializerCall, compileContext)
      )
      : null;
    const droppedDirectJsRuntimeCall = staticRuntimeInit === null && Boolean(
      initializerExpr && _sl().isDroppedDirectJsRuntimeMethodCallExpression(initializerExpr, compileContext)
    );
    const directArrowInit = _sl().extractDirectArrowFunctionInitializer(initializerExpr);
    if (directArrowInit && compileContext) {
      compileContext._deferClosureBindForVarDecl = true;
      compileContext._pendingClosureBind = null;
    }
    const loweredInit = staticRuntimeInit !== null
      ? staticRuntimeInit
      : (droppedDirectJsRuntimeCall
        ? null
        : (initializerExpr ? _sl().lowerExpressionValue(initializerExpr, compileContext) : null));
    const pendingClosureBind = compileContext ? compileContext._pendingClosureBind : null;
    if (compileContext) {
      compileContext._deferClosureBindForVarDecl = false;
      compileContext._pendingClosureBind = null;
    }
    lowered.push(..._sl().takePreludeStatements(compileContext, indent));
    if (initializerExpr && loweredInit === null && !droppedDirectJsRuntimeCall) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'variable-initializer-unlowerable',
        `variable initializer for '${variableName}' could not be lowered`
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err(`unsupported lowering: variable initializer '${variableName}'`);
      }
    }
    let inferredFromLoweredInit = loweredInit && new RegExp("(^|[^A-Za-z0-9_])(\\||\\^|&|<<|>>)([^A-Za-z0-9_]|$)").test(loweredInit)
      ? 'int'
      : cppType;
    const trimmedCallMatch = loweredInit ? loweredInit.trim().match(new RegExp("^([A-Za-z_][A-Za-z0-9_]*)\\(")) : null;
    if (loweredInit && (/^__maia_iter_next\(/.test(loweredInit.trim()) || (trimmedCallMatch && compileContext && compileContext.generatorFunctionNames && compileContext.generatorFunctionNames.has(trimmedCallMatch[1])))) {
      inferredFromLoweredInit = 'void*';
      if (compileContext && compileContext.localVariables) compileContext.localVariables.set(variableName, 'void*');
    }
    if (inferredFromLoweredInit === 'void*' && loweredInit) {
      const trimmedInit = loweredInit.trim();
      if (/^(?:__maia_str_chain_\d+|__maiaregex__replace\(|__maia_array_join\(|__maia_str_slice\()/.test(trimmedInit)) {
        inferredFromLoweredInit = 'const char*';
      } else if (/^__maia_runtime_value_length\(/.test(trimmedInit)) {
        inferredFromLoweredInit = 'int';
      } else if (/^this->([A-Za-z_][A-Za-z0-9_]*)$/.test(trimmedInit) && compileContext && compileContext.classFieldTypes) {
        const fm = trimmedInit.match(/^this->([A-Za-z_][A-Za-z0-9_]*)$/);
        if (fm && compileContext._enclosingClassName && compileContext.classFieldTypes.get(`${compileContext._enclosingClassName}.${fm[1]}`) === 'int') {
          inferredFromLoweredInit = 'double';
        }
      } else if (
        !new RegExp("[\"]|void\\*|__maia_closure_alloc|__maia_closure_bind|__maia_array_|__maia_runtime_|new ").test(trimmedInit)
        && new RegExp("(^|[^A-Za-z0-9_])[+\\-*/%]([^A-Za-z0-9_]|$)").test(trimmedInit)
      ) {
        inferredFromLoweredInit = 'int';
      }
      if (inferredFromLoweredInit !== cppType && compileContext && compileContext.localVariables) {
        compileContext.localVariables.set(variableName, inferredFromLoweredInit);
      }
    }
    const initValue = loweredInit !== null ? loweredInit : _sl().defaultCppValue(inferredFromLoweredInit);

    if (asyncStateField) {
      lowered.push(`${indent}__sm->${asyncStateField} = ${initValue};`);
      continue;
    }

    if (compileContext && compileContext.activeBoxedVars && compileContext.activeBoxedVars.has(variableName)) {
      if (!compileContext.inlineIdentifierExpressions) {
        compileContext.inlineIdentifierExpressions = new Map();
      }
      lowered.push(`${indent}int* __cell_${variableName} = new int[1];`);
      lowered.push(`${indent}__cell_${variableName}[0] = (int)(${initValue});`);
      compileContext.inlineIdentifierExpressions.set(variableName, `__cell_${variableName}[0]`);
      if (pendingClosureBind) {
        for (const pre of pendingClosureBind.preLines) {
          lowered.push(`${indent}${pre}`);
        }
        lowered.push(`${indent}__maia_closure_bind((void*)(__cell_${variableName}[0]), ${pendingClosureBind.fnId}, ${pendingClosureBind.envExpr});`);
      }
      continue;
    }

    const canEmitConstQualifier = inferredFromLoweredInit !== 'const char*'
      && !new RegExp("\\*$").test(inferredFromLoweredInit.replace(new RegExp("^void\\*$"), ''));
    const constQualifier = isConst && canEmitConstQualifier ? 'const ' : '';
    if (compileContext) {
      if (!compileContext.localVariables) compileContext.localVariables = new Map();
      compileContext.localVariables.set(variableName, inferredFromLoweredInit);
      compileContext._consoleConcatExprCache = new Map();
    }
    lowered.push(`${indent}${constQualifier}${inferredFromLoweredInit} ${_sl().sanitizeCppIdentifier(variableName)} = ${initValue};`);
    if (pendingClosureBind) {
      for (const pre of pendingClosureBind.preLines) {
        lowered.push(`${indent}${pre}`);
      }
      lowered.push(`${indent}__maia_closure_bind((void*)${variableName}, ${pendingClosureBind.fnId}, ${pendingClosureBind.envExpr});`);
    }
  }

  return lowered;
}

function indentation(level) {
  let out = '';
  for (let i = 0; i < level; i += 1) {
    out += '  ';
  }
  return out;
}

function isIterationStatementNode(statementNode) {
  return !!(statementNode
    && statementNode.kind === 'nonterminal'
    && (statementNode.children || []).some(
      (child) => child && child.kind === 'nonterminal' && child.name === 'iterationStatement'
    ));
}

function allocateLabelTarget(compileContext, label, kind) {
  if (!compileContext) {
    return `__maia_${kind}_${label}`;
  }
  compileContext._labelTargetCount = (compileContext._labelTargetCount || 0) + 1;
  const safeLabel = String(label).replace(new RegExp("[^A-Za-z0-9_]", "g"), '_');
  return `__maia_${kind}_${safeLabel}_${compileContext._labelTargetCount}`;
}

function lowerStatementNode(statementNode, compileContext, indentLevel = 1, options = {}) {
  const lines = [];
  const indent = indentation(indentLevel);
  const returnTypeCpp = options.returnTypeCpp || 'int';
  const nestedFuncDecl = (statementNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'functionDeclaration'
  );
  if (nestedFuncDecl && compileContext && compileContext.closurePlan && compileContext.closurePlan.scopesByNode) {
    const closureScope = compileContext.closurePlan.scopesByNode.get(nestedFuncDecl);
    const fnName = _sl().extractFunctionDeclarationName(nestedFuncDecl);
    if (closureScope && closureScope.isClosure && fnName) {
      const { preLines, envExpr } = _sl().closures.emitClosureCaptureEnvCode(closureScope, null, compileContext);
      for (const pre of preLines) {
        lines.push(`${indent}${pre}`);
      }
      const allocExpr = `__maia_closure_alloc(${closureScope.fnId}, ${closureScope.params.length}, ${closureScope.isAsync ? 1 : 0}, ${envExpr})`;
      if (compileContext.activeBoxedVars && compileContext.activeBoxedVars.has(fnName)) {
        if (!compileContext.inlineIdentifierExpressions) {
          compileContext.inlineIdentifierExpressions = new Map();
        }
        lines.push(`${indent}int* __cell_${fnName} = new int[1];`);
        lines.push(`${indent}__cell_${fnName}[0] = (int)(${allocExpr});`);
        compileContext.inlineIdentifierExpressions.set(fnName, `__cell_${fnName}[0]`);
      } else {
        if (!compileContext.localVariables) {
          compileContext.localVariables = new Map();
        }
        compileContext.localVariables.set(fnName, 'void*');
        lines.push(`${indent}void* ${fnName} = ${allocExpr};`);
      }
      return lines;
    }
  }

  const declarationNode = (statementNode.children || []).find(
    (child) => child
      && child.kind === 'nonterminal'
      && (child.name === 'variableStatement' || child.name === 'letDeclaration' || child.name === 'constDeclaration')
  );

  const loweredDeclarations = lowerVariableDeclarations(statementNode, compileContext, indent);
  if (loweredDeclarations.length > 0) {
    return loweredDeclarations;
  }
  if (declarationNode) {
    return [];
  }

  const returnStmtNode = (statementNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'returnStatement'
  );
  if (returnStmtNode) {
    let retExprNode = (returnStmtNode.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'expression'
    ) || null;
    if (!retExprNode) {
      retExprNode = _sl().findFirstNonterminal(returnStmtNode, 'expression');
    }

    if (!retExprNode) {
      return [returnTypeCpp === 'void' ? `${indent}return;` : `${indent}return ${_sl().defaultCppValue(returnTypeCpp)};`];
    }

    const loweredReturn = _sl().lowerExpressionValue(retExprNode, compileContext);
    if (loweredReturn === null) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'return-expression-unlowerable',
        'return expression could not be lowered'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: return expression');
      }
      return [`${indent}return ${_sl().defaultCppValue(returnTypeCpp)};`];
    }

    return [
      ..._sl().takePreludeStatements(compileContext, indent),
      `${indent}return ${_sl().castReturnExpression(loweredReturn, returnTypeCpp)};`
    ];
  }

  const ifStmtNode = (statementNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'ifStatement'
  );
  if (ifStmtNode) {
    const ifChildren = ifStmtNode.children || [];
    let conditionExpr = ifChildren.find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'expression'
    ) || null;
    if (!conditionExpr) {
      conditionExpr = _sl().findFirstNonterminal(ifStmtNode, 'expression');
    }

    let nestedStatements = ifChildren.filter(
      (child) => child && child.kind === 'nonterminal' && child.name === 'statement'
    );
    if (nestedStatements.length === 0) {
      const collectedStatements = [];
      const collectBranchStatements = (node) => {
        if (!node || typeof node !== 'object' || node.kind !== 'nonterminal') {
          return;
        }
        if (node.name === 'statement') {
          collectedStatements.push(node);
          return;
        }
        for (const child of (node.children || [])) {
          collectBranchStatements(child);
        }
      };
      for (const child of ifChildren) {
        collectBranchStatements(child);
      }
      nestedStatements = collectedStatements;
    }

    let hasElse = ifChildren.some(
      (child) => child && child.kind === 'terminal' && child.token === 'TOKEN_else'
    );
    // Do not walk into nested then-branch statements when checking for an outer else

    const thenStatement = nestedStatements[0] || null;
    const elseStatement = hasElse ? (nestedStatements[1] || null) : null;

    let loweredCondition = null;
    if (!conditionExpr) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'if-condition-unlowerable',
        'if statement is missing condition expression'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: if statement missing condition');
      }
    } else {
      loweredCondition = _sl().lowerExpressionValue(conditionExpr, compileContext);
      if (loweredCondition === null) {
        _sl().reportUnsupportedLowering(
          compileContext,
          'if-condition-unlowerable',
          'if statement condition could not be lowered'
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err('unsupported lowering: if statement condition');
        }
      }
    }
    lines.push(..._sl().takePreludeStatements(compileContext, indent));
    lines.push(loweredCondition !== null ? `${indent}if (${loweredCondition}) {` : `${indent}if (0) {`);

    if (thenStatement) {
      lines.push(...lowerStatementNode(thenStatement, compileContext, indentLevel + 1, options));
    } else {
      _sl().reportUnsupportedLowering(
        compileContext,
        'if-statement-unlowerable',
        'if statement then-branch contains no statement child'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: if statement then-branch');
      }
      lines.push(`${indentation(indentLevel + 1)}// [then statement not yet lowered]`);
    }
    lines.push(`${indent}}`);

    if (hasElse) {
      lines.push(`${indent}else {`);
      if (elseStatement) {
        lines.push(...lowerStatementNode(elseStatement, compileContext, indentLevel + 1, options));
      } else {
        _sl().reportUnsupportedLowering(
          compileContext,
          'if-statement-unlowerable',
          'if statement else-branch contains no statement child'
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err('unsupported lowering: if statement else-branch');
        }
        lines.push(`${indentation(indentLevel + 1)}// [else statement not yet lowered]`);
      }
      lines.push(`${indent}}`);
    }

    return lines;
  }

  const blockNode = (statementNode.children || []).find(
    (child) => child && child.kind === 'nonterminal' && child.name === 'block'
  );
  if (blockNode) {
    let nestedStatements = (blockNode.children || []).filter(
      (child) => child && child.kind === 'nonterminal' && child.name === 'statement'
    );
    if (nestedStatements.length === 0) {
      const collected = [];
      const collectBlockStatements = (node) => {
        if (!node || node.kind !== 'nonterminal') { return; }
        if (node.name === 'statement') { collected.push(node); return; }
        for (const child of (node.children || [])) { collectBlockStatements(child); }
      };
      for (const child of (blockNode.children || [])) { collectBlockStatements(child); }
      nestedStatements = collected;
    }

    lines.push(`${indent}{`);
    for (const nested of nestedStatements) {
      lines.push(...lowerStatementNode(nested, compileContext, indentLevel + 1, options));
    }

    if (nestedStatements.length === 0) {
      lines.push(`${indentation(indentLevel + 1)}// [empty block]`);
    }
    lines.push(`${indent}}`);

    return lines;
  }

  const exprStmtNode = (statementNode.children || []).find(
    (c) => c && c.kind === 'nonterminal' && c.name === 'expressionStatement'
  );
  if (exprStmtNode) {
    let exprNode = (exprStmtNode.children || []).find(
      (c) => c && c.kind === 'nonterminal' && c.name === 'expression'
    ) || null;
    if (!exprNode) {
      exprNode = _sl().findFirstNonterminal(exprStmtNode, 'expression');
    }
    if (!exprNode) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'expression-statement-unlowerable',
        'expression statement is missing expression'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: expression statement missing expression');
      }
      return [`${indent}// [expression statement missing expression]`];
    }

    // C++98 has no lambda syntax. A side-effect-only parameterless IIFE can
    // preserve its semantics by lowering its body directly at the call site.
    const loweredIife = _sl().tryLowerIifeExpressionStatement(exprNode, compileContext, indentLevel, options);
    if (loweredIife !== null) {
      return loweredIife;
    }

    // A class construction used as a statement has no JavaScript result to
    // retain, but it still must run the generated Maia constructor wrapper.
    // `new Class(args)` is not valid for our lowered plain C++98 structs.
    const directNewClass = _sl().extractDirectNewClassInfo(exprNode, compileContext);
    if (directNewClass) {
      const nextNewClassIdx = compileContext._newClassStatementTempCount | 0;
      compileContext._newClassStatementTempCount = nextNewClassIdx + 1;
      const tempName = `__maia_new_${directNewClass.className}_${nextNewClassIdx}`;
      const ctorSymbol = _sl().getClassInitWrapperMangledName(directNewClass.className, directNewClass.argCount);
      return [
        `${indent}${directNewClass.className} ${tempName};`,
        `${indent}${ctorSymbol}((${directNewClass.className}*)&${tempName}${String(directNewClass.args || '').trim().length > 0 ? `, ${directNewClass.args}` : ''});`
      ];
    }

    const promiseThenCallNode = _sl().findFirstPromiseThenCallExpression(exprNode);
    const lowered = promiseThenCallNode
      ? (_sl().tryLowerStaticPromiseThenChain(promiseThenCallNode, compileContext) || _sl().lowerExpressionValue(exprNode, compileContext))
      : _sl().lowerExpressionValue(exprNode, compileContext);
    if (lowered === null) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'expression-statement-unlowerable',
        'expression statement could not be lowered'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: expression statement');
      }
      return [`${indent}(void)0;`];
    }
    return [
      ..._sl().takePreludeStatements(compileContext, indent),
      `${indent}${lowered};`
    ];
  }

  const iterationStmtNode = (statementNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'iterationStatement');
  if (iterationStmtNode) {
    const iterChildren = iterationStmtNode.children || [];
    let firstToken = iterChildren.find((c) => c && c.kind === 'terminal') || null;
    if (!firstToken) {
      _sl().walk(iterationStmtNode, (node) => {
        if (firstToken || !node || node.kind !== 'terminal') {
          return;
        }
        if (node.token === 'TOKEN_while' || node.token === 'TOKEN_do' || node.token === 'TOKEN_for') {
          firstToken = node;
        }
      });
    }
    
    if (!firstToken) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'iteration-statement-unlowerable',
        'iteration statement is missing loop token'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: iteration statement missing loop token');
      }
      return [`${indent}// [iteration statement with no token]`];
    }

    const loopType = firstToken.token;

    // WHILE LOOP: 'while' '(' expression ')' statement
    if (loopType === 'TOKEN_while') {
      const bodyIndex = iterChildren.findIndex((c) => c && c.kind === 'nonterminal' && c.name === 'statement');
      let condExpr = iterChildren.find((c, i) => c && c.kind === 'nonterminal' && c.name === 'expression' && (bodyIndex < 0 || i < bodyIndex)) || null;
      let bodyStmt = iterChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'statement') || null;

      if (!condExpr) {
        for (let i = 0; i < iterChildren.length; i += 1) {
          if (bodyIndex >= 0 && i >= bodyIndex) {
            break;
          }
          const candidate = iterChildren[i];
          const nestedExpr = _sl().findFirstNonterminal(candidate, 'expression');
          if (nestedExpr) {
            condExpr = nestedExpr;
            break;
          }
        }
      }
      if (!bodyStmt) {
        bodyStmt = _sl().findFirstNonterminal(iterationStmtNode, 'statement');
      }

      const loweredCond = condExpr
        ? _sl().lowerRequiredExpressionValue(condExpr, compileContext, 'while-condition-unlowerable', 'while loop condition expression')
        : '0';
      const condPreludes = condExpr ? _sl().takePreludeStatements(compileContext, indentation(indentLevel + 1)) : [];
      if (condPreludes.length > 0) {
        lines.push(`${indent}while (1) {`);
        lines.push(...condPreludes);
        lines.push(`${indentation(indentLevel + 1)}if (!(${loweredCond})) { break; }`);
      } else {
        lines.push(`${indent}while (${loweredCond}) {`);
      }
      
      if (bodyStmt) {
        lines.push(...lowerStatementNode(bodyStmt, compileContext, indentLevel + 1, {
          ...options,
          labelledContinueTarget: null
        }));
      } else {
        _sl().reportUnsupportedLowering(
          compileContext,
          'iteration-statement-unlowerable',
          'while loop body statement is missing'
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err('unsupported lowering: while loop body statement');
        }
        lines.push(`${indentation(indentLevel + 1)}// [while body not yet lowered]`);
      }
      if (options.labelledContinueTarget) {
        lines.push(`${indentation(indentLevel + 1)}${options.labelledContinueTarget}: ;`);
      }
      
      lines.push(`${indent}}`);
      return lines;
    }

    // DO-WHILE LOOP: 'do' statement 'while' '(' expression ')' semicolon
    if (loopType === 'TOKEN_do') {
      const bodyIndex = iterChildren.findIndex((c) => c && c.kind === 'nonterminal' && c.name === 'statement');
      let bodyStmt = iterChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'statement') || null;
      let condExpr = iterChildren.find((c, i) => c && c.kind === 'nonterminal' && c.name === 'expression' && (bodyIndex < 0 || i > bodyIndex)) || null;

      if (!bodyStmt) {
        bodyStmt = _sl().findFirstNonterminal(iterationStmtNode, 'statement');
      }
      if (!condExpr) {
        for (let i = Math.max(0, bodyIndex + 1); i < iterChildren.length; i += 1) {
          const candidate = iterChildren[i];
          const nestedExpr = _sl().findFirstNonterminal(candidate, 'expression');
          if (nestedExpr) {
            condExpr = nestedExpr;
            break;
          }
        }
      }

      lines.push(`${indent}do {`);
      
      if (bodyStmt) {
        lines.push(...lowerStatementNode(bodyStmt, compileContext, indentLevel + 1, {
          ...options,
          labelledContinueTarget: null
        }));
      } else {
        _sl().reportUnsupportedLowering(
          compileContext,
          'iteration-statement-unlowerable',
          'do-while loop body statement is missing'
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err('unsupported lowering: do-while loop body statement');
        }
        lines.push(`${indentation(indentLevel + 1)}// [do-while body not yet lowered]`);
      }
      if (options.labelledContinueTarget) {
        lines.push(`${indentation(indentLevel + 1)}${options.labelledContinueTarget}: ;`);
      }
      
      const loweredCond = condExpr
        ? _sl().lowerRequiredExpressionValue(condExpr, compileContext, 'do-while-condition-unlowerable', 'do-while loop condition expression')
        : '0';
      lines.push(`${indent}} while (${loweredCond});`);
      
      return lines;
    }

    if (loopType === 'TOKEN_for' && _sl().iterators.isForOfStatementNode(iterationStmtNode)) {
      const ofIdx = iterChildren.findIndex((c) => c && c.kind === 'terminal' && c.value === 'of');
      const rparenIdx = iterChildren.findIndex((c, idx) => idx > ofIdx && c && c.kind === 'terminal' && c.token === 'TOKEN__29_');
      let arrayPattern = null;
      let objectPattern = null;
      for (let idx = 0; idx < ofIdx; idx += 1) {
        const c = iterChildren[idx];
        if (!c || c.kind !== 'nonterminal') continue;
        arrayPattern = arrayPattern || (c.name === 'arrayBindingPattern' ? c : _sl().findFirstNonterminal(c, 'arrayBindingPattern'));
        objectPattern = objectPattern || (c.name === 'objectBindingPattern' ? c : _sl().findFirstNonterminal(c, 'objectBindingPattern'));
      }
      const arrayBindings = arrayPattern ? extractSimpleArrayBindingEntries(arrayPattern) : null;
      const objectBindings = (!arrayBindings && objectPattern) ? extractSimpleObjectBindingEntries(objectPattern) : null;
      const iterIdx = (compileContext._forOfCount || 0) + 1;
      compileContext._forOfCount = iterIdx;
      let varName = `__for_of_v_${iterIdx}`;
      if (!arrayBindings && !objectBindings) {
        for (let idx = 0; idx < ofIdx; idx += 1) {
          const id = _sl().findFirstIdentifierValue(iterChildren[idx]);
          if (id && id !== 'for' && id !== 'const' && id !== 'let' && id !== 'var') {
            varName = id;
            break;
          }
        }
      }
      const iterableNode = iterChildren.slice(ofIdx + 1, rparenIdx).find((c) => c && c.kind === 'nonterminal') || null;
      const bodyStmt = iterChildren.slice(rparenIdx + 1).find((c) => c && c.kind === 'nonterminal' && c.name === 'statement') || null;
      const loweredIterable = iterableNode ? _sl().lowerExpressionValue(iterableNode, compileContext) : '0';
      const preludes = _sl().takePreludeStatements(compileContext, indent);
      const itVar = `__maia_it_${iterIdx}`;
      const resVar = `__maia_res_${iterIdx}`;
      const prevVarTypes = new Map();
      const destructureLines = [];
      if (arrayBindings) {
        if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
        destructureLines.push(`${indent}  void* ${varName} = (void*)__maia_iter_result_value(${resVar});`);
        for (const binding of arrayBindings) {
          if (compileContext.localVariables) {
            prevVarTypes.set(binding.name, compileContext.localVariables.get(binding.name));
            compileContext.localVariables.set(binding.name, 'void*');
          }
          let bindIdx = 0;
          bindIdx = binding.index;
          destructureLines.push(`${indent}  void* ${binding.name} = (void*)(__maia_runtime_value_get_index(${varName}, ${bindIdx}));`);
        }
      } else if (objectBindings) {
        if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
        destructureLines.push(`${indent}  void* ${varName} = (void*)__maia_iter_result_value(${resVar});`);
        for (const binding of objectBindings) {
          if (compileContext.localVariables) {
            prevVarTypes.set(binding.name, compileContext.localVariables.get(binding.name));
            compileContext.localVariables.set(binding.name, 'void*');
          }
          destructureLines.push(`${indent}  void* ${binding.name} = (void*)(__maia_runtime_value_get_property(${varName}, ${JSON.stringify(binding.property)}));`);
        }
      } else {
        if (compileContext.localVariables) {
          prevVarTypes.set(varName, compileContext.localVariables.get(varName));
          compileContext.localVariables.set(varName, 'int');
        }
        destructureLines.push(`${indent}  int ${varName} = (int)__maia_iter_result_value(${resVar});`);
      }
      const bodyLines = bodyStmt ? lowerStatementNode(bodyStmt, compileContext, indentLevel + 1) : [];
      if (compileContext.localVariables) {
        for (const [bName, prevType] of prevVarTypes.entries()) {
          if (prevType === undefined) compileContext.localVariables.delete(bName);
          else compileContext.localVariables.set(bName, prevType);
        }
      }
      return [
        ...preludes,
        `${indent}void* ${itVar} = __maia_iter_get_iterator((void*)(${loweredIterable !== null ? loweredIterable : '0'}));`,
        `${indent}while (1) {`,
        `${indent}  void* ${resVar} = __maia_iter_next(${itVar}, 0);`,
        `${indent}  if (__maia_iter_result_done(${resVar})) { break; }`,
        ...destructureLines,
        ...bodyLines,
        `${indent}}`
      ];
    }

    // FOR LOOP: 'for' '(' init? ';' condition? ';' increment? ')' statement
    if (loopType === 'TOKEN_for') {
      // The structure of FOR loop is:
      // for ( [var/let/const] init? ; condition? ; increment? ) statement
      // In AST: for TOKEN__28_ [TOKEN_var/TOKEN_let/TOKEN_const] [declarations/expression] TOKEN__3B_ [expression] TOKEN__3B_ [expression] TOKEN__29_ statement
      
      // Find top-level semicolons in the for-header.
      const semicolonIndices = [];
      for (let i = 0; i < iterChildren.length; i++) {
        const child = iterChildren[i];
        if (child && child.kind === 'terminal' && child.token === 'TOKEN__3B_') {
          semicolonIndices.push(i);
        }
      }

      // AST-first fallback view of the for-header (tokens/expressions before first ')').
      let headerClosed = false;
      let fallbackSemicolonCount = 0;
      let fallbackVarKeyword = '';
      const fallbackHeaderExpressions = [];
      _sl().walk(iterationStmtNode, (node) => {
        if (headerClosed || !node) {
          return;
        }
        if (node.kind === 'terminal') {
          if (node.token === 'TOKEN__29_') {
            headerClosed = true;
            return;
          }
          if (node.token === 'TOKEN__3B_') {
            fallbackSemicolonCount += 1;
            return;
          }
          if (!fallbackVarKeyword && (node.token === 'TOKEN_var' || node.token === 'TOKEN_let' || node.token === 'TOKEN_const')) {
            fallbackVarKeyword = `${node.value} `;
          }
          return;
        }
        if (node.kind === 'nonterminal' && node.name === 'expression') {
          fallbackHeaderExpressions.push(node);
        }
      });

      let closeParenIndex = iterChildren.findIndex((c) => c && c.kind === 'terminal' && c.token === 'TOKEN__29_');
      if (closeParenIndex < 0 && headerClosed) {
        // Header was observed by AST walk even when ')' is not a direct child.
        closeParenIndex = iterChildren.length;
      }
      let bodyStmt = iterChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'statement') || null;
      if (!bodyStmt) {
        bodyStmt = _sl().findFirstNonterminal(iterationStmtNode, 'statement');
      }

      if (closeParenIndex < 0) {
        _sl().reportUnsupportedLowering(
          compileContext,
          'for-statement-unlowerable',
          'for loop header is missing closing parenthesis'
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err('unsupported lowering: for loop header missing closing parenthesis');
        }
        return [`${indent}// [for loop missing closing paren]`];
      }

      // Support both parser shapes:
      // 1) for (init ; cond ; incr)               -> 2 top-level semicolons
      // 2) for (lexicalDeclaration cond ; incr)   -> lexicalDeclaration contains first ';', so only 1 top-level semicolon
      let lexicalDeclNode = iterChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'lexicalDeclaration') || null;
      if (!lexicalDeclNode) {
        lexicalDeclNode = _sl().findFirstNonterminal(iterationStmtNode, 'lexicalDeclaration');
      }
      const hasLexicalShape = !!lexicalDeclNode;
      const effectiveSemicolonCount = semicolonIndices.length > 0 ? semicolonIndices.length : fallbackSemicolonCount;
      if (effectiveSemicolonCount !== 2 && !(hasLexicalShape && effectiveSemicolonCount === 1)) {
        _sl().reportUnsupportedLowering(
          compileContext,
          'for-statement-unlowerable',
          `for loop header has unexpected semicolon count: ${effectiveSemicolonCount}`
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err(`unsupported lowering: for loop semicolon count ${effectiveSemicolonCount}`);
        }
        return [`${indent}// [for loop with unexpected semicolon count: ${effectiveSemicolonCount}]`];
      }

      let initCode = '';
      const lexicalDeclLines = [];
      if (hasLexicalShape) {
        const isConst = (lexicalDeclNode.children || []).some(
          (c) => c && c.kind === 'terminal' && c.token === 'TOKEN_const'
        );
        const bindingListNode = (lexicalDeclNode.children || []).find(
          (c) => c && c.kind === 'nonterminal' && c.name === 'bindingList'
        );
        const lexicalBindings = bindingListNode
          ? (bindingListNode.children || []).filter((c) => c && c.kind === 'nonterminal' && c.name === 'lexicalBinding')
          : [];
        for (const binding of lexicalBindings) {
          const bindingId = (binding.children || []).find(
            (c) => c && c.kind === 'nonterminal' && c.name === 'bindingIdentifier'
          );
          const initializer = (binding.children || []).find(
            (c) => c && c.kind === 'nonterminal' && c.name === 'initializer'
          );
          const variableName = bindingId ? _sl().findFirstIdentifierValue(bindingId) : null;
          if (!variableName) continue;

          const initExpr = initializer
            ? (initializer.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'assignmentExpression')
            : null;
          const inferredType = initExpr ? _sl().inferExprType(initExpr) : 'any';
          const cppType = _sl().cppArgType(inferredType);
          const constQualifier = isConst && cppType !== 'const char*' ? 'const ' : '';
          const loweredInitExpr = initExpr ? _sl().lowerExpressionValue(initExpr, compileContext) : null;
          if (initExpr && loweredInitExpr === null) {
            _sl().reportUnsupportedLowering(
              compileContext,
              'for-init-unlowerable',
              `for lexical initializer expression for '${variableName}' could not be lowered`
            );
            if (compileContext && compileContext.strictLowering) {
              _sl().err(`unsupported lowering: for lexical initializer '${variableName}'`);
            }
          }
          if (initExpr && loweredInitExpr === null) {
            _sl().reportUnsupportedLowering(
              compileContext,
              'variable-initializer-unlowerable',
              `lexical variable initializer for '${variableName}' could not be lowered`
            );
            if (compileContext && compileContext.strictLowering) {
              _sl().err(`unsupported lowering: lexical variable initializer '${variableName}'`);
            }
          }
          const initValue = loweredInitExpr !== null ? loweredInitExpr : _sl().defaultCppValue(cppType);
          const declIndent = indentation(indentLevel + 1);
          if (compileContext && compileContext.localVariables) {
            compileContext.localVariables.set(variableName, cppType);
          }
          lexicalDeclLines.push(`${declIndent}${constQualifier}${cppType} ${variableName} = ${initValue};`);
        }

        // Variables are initialized in the lexical scope block; for-header init stays empty.
        initCode = '';
      } else {
        // Legacy form with explicit first semicolon at top-level.
        let varKeyword = fallbackVarKeyword;
        if (semicolonIndices.length >= 1) {
          for (let i = 2; i < semicolonIndices[0]; i++) {
            const child = iterChildren[i];
            if (!child) continue;

            if (child.kind === 'terminal' && (child.token === 'TOKEN_var' || child.token === 'TOKEN_let' || child.token === 'TOKEN_const')) {
              varKeyword = child.value + ' ';
            } else if (child.kind === 'nonterminal' && child.name === 'variableDeclarationListNoIn') {
              const declNoInList = (child.children || []).filter((c) => c && c.kind === 'nonterminal' && c.name === 'variableDeclarationNoIn');
              const varParts = [];

              for (const declNoIn of declNoInList) {
                const bindingId = (declNoIn.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'bindingIdentifier');
                const initializer = (declNoIn.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'initializerNoIn');

                const varName = bindingId ? _sl().findFirstIdentifierValue(bindingId) : null;
                if (!varName) continue;

                let varDecl = String(varName);
                if (initializer) {
                  const initExpr = (initializer.children || []).find((c) => c && c.kind === 'nonterminal');
                  const loweredInitExpr = initExpr ? _sl().lowerExpressionValue(initExpr, compileContext) : null;
                  if (initExpr && loweredInitExpr === null) {
                    _sl().reportUnsupportedLowering(
                      compileContext,
                      'for-init-unlowerable',
                      `for initializer expression for '${varName}' could not be lowered`
                    );
                    if (compileContext && compileContext.strictLowering) {
                      _sl().err(`unsupported lowering: for initializer '${varName}'`);
                    }
                  }
                  if (loweredInitExpr !== null) {
                    varDecl = varDecl + ' = ' + loweredInitExpr;
                  }
                }
                varParts.push(varDecl);
              }

              initCode = varParts.join(', ');
            } else if (child.kind === 'nonterminal' && (child.name === 'expression' || child.name === 'expressionNoIn')) {
              const loweredExpr = _sl().lowerExpressionValue(child, compileContext);
              if (loweredExpr !== null) {
                initCode += loweredExpr;
              } else {
                _sl().reportUnsupportedLowering(
                  compileContext,
                  'for-init-unlowerable',
                  'for initializer expression could not be lowered'
                );
                if (compileContext && compileContext.strictLowering) {
                  _sl().err('unsupported lowering: for initializer expression');
                }
              }
            }
          }
        } else if (fallbackHeaderExpressions.length > 0) {
          // No top-level semicolon indexes available: use first header expression as initializer.
          const loweredExpr = _sl().lowerExpressionValue(fallbackHeaderExpressions[0], compileContext);
          if (loweredExpr !== null) {
            initCode = loweredExpr;
          }
        }

        initCode = `${varKeyword}${initCode}`;
      }

      const initPreludes = _sl().takePreludeStatements(compileContext, indent);
      let condCode = '';
      if (hasLexicalShape) {
        const condExprNode = semicolonIndices.length >= 1
          ? iterChildren.find(
              (c, index) => c && c.kind === 'nonterminal' && c.name === 'expression' && index < semicolonIndices[0]
            )
          : (fallbackHeaderExpressions[0] || null);
        const loweredExpr = condExprNode ? _sl().lowerExpressionValue(condExprNode, compileContext) : null;
        if (loweredExpr !== null) {
          condCode = loweredExpr;
        } else if (condExprNode) {
          _sl().reportUnsupportedLowering(
            compileContext,
            'for-condition-unlowerable',
            'for loop condition expression could not be lowered'
          );
          if (compileContext && compileContext.strictLowering) {
            _sl().err('unsupported lowering: for loop condition expression');
          }
        }
      } else {
        if (semicolonIndices.length >= 2) {
          for (let i = semicolonIndices[0] + 1; i < semicolonIndices[1]; i++) {
            const child = iterChildren[i];
            if (!child || child.kind === 'terminal') continue;

            if (child.kind === 'nonterminal' && child.name === 'expression') {
              const loweredExpr = _sl().lowerExpressionValue(child, compileContext);
              if (loweredExpr !== null) {
                condCode = loweredExpr;
              } else {
                _sl().reportUnsupportedLowering(
                  compileContext,
                  'for-condition-unlowerable',
                  'for loop condition expression could not be lowered'
                );
                if (compileContext && compileContext.strictLowering) {
                  _sl().err('unsupported lowering: for loop condition expression');
                }
              }
            }
          }
        } else if (fallbackHeaderExpressions.length >= 2) {
          const loweredExpr = _sl().lowerExpressionValue(fallbackHeaderExpressions[1], compileContext);
          if (loweredExpr !== null) {
            condCode = loweredExpr;
          }
        }
      }
      const condPreludes = _sl().takePreludeStatements(compileContext, indentation(indentLevel + 2));

      let incrCode = '';
      if (semicolonIndices.length >= (hasLexicalShape ? 1 : 2)) {
        const incrStart = hasLexicalShape ? (semicolonIndices[0] + 1) : (semicolonIndices[1] + 1);
        for (let i = incrStart; i < closeParenIndex; i++) {
          const child = iterChildren[i];
          if (!child || child.kind === 'terminal') continue;

          if (child.kind === 'nonterminal' && child.name === 'expression') {
            const loweredExpr = _sl().lowerExpressionValue(child, compileContext);
            if (loweredExpr !== null) {
              incrCode = loweredExpr;
            } else {
              _sl().reportUnsupportedLowering(
                compileContext,
                'for-increment-unlowerable',
                'for loop increment expression could not be lowered'
              );
              if (compileContext && compileContext.strictLowering) {
                _sl().err('unsupported lowering: for loop increment expression');
              }
            }
          }
        }
      } else {
        const fallbackIndex = hasLexicalShape ? 1 : 2;
        if (fallbackHeaderExpressions.length > fallbackIndex) {
          const loweredExpr = _sl().lowerExpressionValue(fallbackHeaderExpressions[fallbackIndex], compileContext);
          if (loweredExpr !== null) {
            incrCode = loweredExpr;
          }
        }
      }

      // Build for loop. Lexical for-loops get a dedicated block to keep declarations valid in C89-like parsers.
      const useLexicalScopeBlock = hasLexicalShape && lexicalDeclLines.length > 0;
      const forIndentLevel = useLexicalScopeBlock ? (indentLevel + 1) : indentLevel;
      const forIndent = indentation(forIndentLevel);
      const bodyIndentLevel = forIndentLevel + 1;

      if (initPreludes.length > 0) {
        lines.push(...initPreludes);
      }
      if (useLexicalScopeBlock) {
        lines.push(`${indent}{`);
        lines.push(...lexicalDeclLines);
      }

      if (condPreludes.length > 0 && condCode) {
        lines.push(`${forIndent}for (${initCode}; ; ${incrCode}) {`);
        const bodyIndent = indentation(bodyIndentLevel);
        for (const pLine of condPreludes) {
          lines.push(`${bodyIndent}${pLine.trimStart()}`);
        }
        lines.push(`${bodyIndent}if (!(${condCode})) { break; }`);
      } else {
        const forHeader = `${forIndent}for (${initCode}; ${condCode}; ${incrCode}) {`;
        lines.push(forHeader);
      }

      if (bodyStmt) {
        lines.push(...lowerStatementNode(bodyStmt, compileContext, bodyIndentLevel, {
          ...options,
          labelledContinueTarget: null
        }));
      } else {
        _sl().reportUnsupportedLowering(
          compileContext,
          'iteration-statement-unlowerable',
          'for loop body statement is missing'
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err('unsupported lowering: for loop body statement');
        }
        lines.push(`${indentation(bodyIndentLevel)}// [for body not yet lowered]`);
      }
      if (options.labelledContinueTarget) {
        lines.push(`${indentation(bodyIndentLevel)}${options.labelledContinueTarget}: ;`);
      }

      lines.push(`${forIndent}}`);
      if (useLexicalScopeBlock) {
        lines.push(`${indent}}`);
      }
      return lines;
    }

    _sl().reportUnsupportedLowering(
      compileContext,
      'iteration-statement-unlowerable',
      `iteration statement type not yet lowered: ${loopType}`
    );
    if (compileContext && compileContext.strictLowering) {
      _sl().err(`unsupported lowering: iteration statement type ${loopType}`);
    }
    return [`${indent}// [iteration statement type not yet lowered: ${loopType}]`];
  }

  const tryStmtNode = (statementNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'tryStatement');
  if (tryStmtNode) {
    const tryChildren = tryStmtNode.children || [];
    
    // Extract try/catch/finally nodes with direct-child fast path and AST fallback.
    let tryBlock = tryChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'block') || null;
    if (!tryBlock) {
      tryBlock = _sl().findFirstNonterminal(tryStmtNode, 'block');
    }
    
    // Extract catch clause (if present)
    let catchClause = tryChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'catch') || null;
    if (!catchClause) {
      catchClause = _sl().findFirstNonterminal(tryStmtNode, 'catch');
    }
    
    // Extract finally clause (if present)
    let finallyClause = tryChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'finally') || null;
    if (!finallyClause) {
      finallyClause = _sl().findFirstNonterminal(tryStmtNode, 'finally');
    }
    
    // Must have at least try block
    if (!tryBlock) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'try-statement-unlowerable',
        'try statement is missing try block'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: try statement missing block');
      }
      return [`${indent}// [try statement missing block]`];
    }

    // Try block
    lines.push(`${indent}try {`);
    
    const tryStatements = (tryBlock.children || []).filter((c) => c && c.kind === 'nonterminal' && c.name === 'statement');
    for (const stmt of tryStatements) {
      lines.push(...lowerStatementNode(stmt, compileContext, indentLevel + 1, options));
    }
    
    if (tryStatements.length === 0) {
      lines.push(`${indentation(indentLevel + 1)}// [empty try block]`);
    }
    
    lines.push(`${indent}}`);

    // Catch clause (if present)
    if (catchClause) {
      const catchChildren = catchClause.children || [];
      let catchIdentifier = catchChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'identifier') || null;
      let catchBlock = catchChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'block') || null;
      if (!catchIdentifier) {
        catchIdentifier = _sl().findFirstNonterminal(catchClause, 'identifier');
      }
      if (!catchBlock) {
        catchBlock = _sl().findFirstNonterminal(catchClause, 'block');
      }
      
      let catchParam = 'e';
      if (catchIdentifier) {
        catchParam = _sl().findFirstIdentifierValue(catchIdentifier) || 'e';
      }
      
      lines.push(`${indent}catch (const char* ${catchParam}) {`);
      
      if (catchBlock) {
        const catchStatements = (catchBlock.children || []).filter((c) => c && c.kind === 'nonterminal' && c.name === 'statement');
        for (const stmt of catchStatements) {
          lines.push(...lowerStatementNode(stmt, compileContext, indentLevel + 1, options));
        }
        
        if (catchStatements.length === 0) {
          lines.push(`${indentation(indentLevel + 1)}// [empty catch block]`);
        }
      } else {
        _sl().reportUnsupportedLowering(
          compileContext,
          'catch-block-unlowerable',
          'catch clause is missing catch block'
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err('unsupported lowering: catch clause block');
        }
        lines.push(`${indentation(indentLevel + 1)}// [catch block not yet lowered]`);
      }
      
      lines.push(`${indent}}`);
    } else {
      lines.push(`${indent}catch (const char* __maia_unused_err) {`);
      lines.push(`${indentation(indentLevel + 1)}(void)__maia_unused_err;`);
      lines.push(`${indent}}`);
    }

    // Finally clause (if present)
    if (finallyClause) {
      const finallyChildren = finallyClause.children || [];
      let finallyBlock = finallyChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'block') || null;
      if (!finallyBlock) {
        finallyBlock = _sl().findFirstNonterminal(finallyClause, 'block');
      }
      
      if (finallyBlock) {
        const finallyStatements = (finallyBlock.children || []).filter((c) => c && c.kind === 'nonterminal' && c.name === 'statement');
        for (const stmt of finallyStatements) {
          lines.push(...lowerStatementNode(stmt, compileContext, indentLevel, options));
        }
        
        if (finallyStatements.length === 0) {
          lines.push(`${indentation(indentLevel)}// [empty finally block]`);
        }
      } else {
        _sl().reportUnsupportedLowering(
          compileContext,
          'finally-block-unlowerable',
          'finally clause is missing finally block'
        );
        if (compileContext && compileContext.strictLowering) {
          _sl().err('unsupported lowering: finally clause block');
        }
        lines.push(`${indent}// [finally block not found]`);
      }
    }

    return lines;
  }

  const switchStmtNode = (statementNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'switchStatement');
  if (switchStmtNode) {
    const switchChildren = switchStmtNode.children || [];
    
    // Extract switch header nodes, preferring direct children and falling back to AST search.
    let switchExpr = switchChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'expression') || null;
    let caseBlock = switchChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'caseBlock') || null;

    if (!switchExpr) {
      switchExpr = _sl().findFirstNonterminal(switchStmtNode, 'expression');
    }
    if (!caseBlock) {
      caseBlock = _sl().findFirstNonterminal(switchStmtNode, 'caseBlock');
    }
    
    if (!switchExpr || !caseBlock) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'switch-statement-unlowerable',
        'switch statement is missing expression or case block'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: switch statement missing expression or case block');
      }
      return [`${indent}// [switch statement missing expression or caseBlock]`];
    }

    const loweredExpr = _sl().lowerExpressionValue(switchExpr, compileContext);
    if (loweredExpr === null) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'switch-expression-unlowerable',
        'switch expression could not be lowered'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: switch expression');
      }
    }
    lines.push(`${indent}switch (${loweredExpr !== null ? loweredExpr : '/* expression */'}) {`);

    // Collect case/default clauses in AST order and avoid relying on a flat child shape.
    const clauseNodes = [];
    const collectClauseNodes = (node) => {
      if (!node || typeof node !== 'object') {
        return;
      }
      if (node.kind !== 'nonterminal') {
        return;
      }
      if (node.name === 'caseClause' || node.name === 'defaultClause') {
        clauseNodes.push(node);
        return;
      }
      for (const child of (node.children || [])) {
        collectClauseNodes(child);
      }
    };
    for (const child of (caseBlock.children || [])) {
      collectClauseNodes(child);
    }

    if (clauseNodes.length === 0) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'switch-statement-unlowerable',
        'switch statement case block has no case clauses and no default clause'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: switch statement case block empty');
      }
    }
  
    // Process case/default clauses in source order.
    for (const clauseNode of clauseNodes) {
      if (clauseNode.name === 'caseClause') {
        const caseChildren = clauseNode.children || [];
        const caseExpr = caseChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'expression');
        let caseStatements = caseChildren.filter((c) => c && c.kind === 'nonterminal' && c.name === 'statement');
        if (caseStatements.length === 0) {
          const collectedCase = [];
          const collectCaseStmts = (node) => {
            if (!node || node.kind !== 'nonterminal') { return; }
            if (node.name === 'statement') { collectedCase.push(node); return; }
            for (const child of (node.children || [])) { collectCaseStmts(child); }
          };
          for (const child of caseChildren) { collectCaseStmts(child); }
          caseStatements = collectedCase;
        }

        if (caseExpr) {
          const loweredCaseExpr = _sl().lowerExpressionValue(caseExpr, compileContext);
          if (loweredCaseExpr === null) {
            _sl().reportUnsupportedLowering(
              compileContext,
              'switch-case-expression-unlowerable',
              'switch case expression could not be lowered'
            );
            if (compileContext && compileContext.strictLowering) {
              _sl().err('unsupported lowering: switch case expression');
            }
          }
          lines.push(`${indentation(indentLevel + 1)}case ${loweredCaseExpr !== null ? loweredCaseExpr : '/* expression */'}:`);
        } else {
          _sl().reportUnsupportedLowering(
            compileContext,
            'switch-case-expression-unlowerable',
            'switch case clause is missing expression'
          );
          if (compileContext && compileContext.strictLowering) {
            _sl().err('unsupported lowering: switch case missing expression');
          }
          lines.push(`${indentation(indentLevel + 1)}case /* expression */:`);
        }

        // Add case body statements through the regular AST statement lowering path.
        for (const stmt of caseStatements) {
          lines.push(...lowerStatementNode(stmt, compileContext, indentLevel + 2, options));
        }
      } else {
        const defaultChildren = clauseNode.children || [];
        let defaultStatements = defaultChildren.filter((c) => c && c.kind === 'nonterminal' && c.name === 'statement');
        if (defaultStatements.length === 0) {
          const collectedDefault = [];
          const collectDefaultStmts = (node) => {
            if (!node || node.kind !== 'nonterminal') { return; }
            if (node.name === 'statement') { collectedDefault.push(node); return; }
            for (const child of (node.children || [])) { collectDefaultStmts(child); }
          };
          for (const child of defaultChildren) { collectDefaultStmts(child); }
          defaultStatements = collectedDefault;
        }

        lines.push(`${indentation(indentLevel + 1)}default:`);

        // Add default body statements through the regular AST statement lowering path.
        for (const stmt of defaultStatements) {
          lines.push(...lowerStatementNode(stmt, compileContext, indentLevel + 2, options));
        }
      }
    }

    lines.push(`${indent}}`);
    return lines;
  }

  // breakStatement: break [label];
  const breakStmtNode = (statementNode.children || []).find(
    (c) => c && c.kind === 'nonterminal' && c.name === 'breakStatement'
  );
  if (breakStmtNode) {
    let labelIdNode = (breakStmtNode.children || []).find(
      (c) => c && c.kind === 'nonterminal' && c.name === 'identifier'
    ) || null;
    if (!labelIdNode) {
      labelIdNode = _sl().findFirstNonterminal(breakStmtNode, 'identifier');
    }
    const label = labelIdNode ? _sl().findFirstIdentifierValue(labelIdNode) : null;
    if (label) {
      let target = null;
      let cur = compileContext ? compileContext._labelTop : null;
      while (cur) {
        if (String(cur.label) === String(label)) {
          target = cur;
          break;
        }
        cur = cur.prev;
      }
      if (target && target.breakTarget) {
        return [`${indent}goto ${target.breakTarget};`];
      }
      _sl().reportUnsupportedLowering(
        compileContext,
        'break-label-unsupported',
        `break statement with label '${label}' is not supported`
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err(`unsupported lowering: break label '${label}'`);
      }
      return [`${indent}break;`];
    }
    return [label ? `${indent}break ${label};` : `${indent}break;`];
  }

  // continueStatement: continue [label];
  const continueStmtNode = (statementNode.children || []).find(
    (c) => c && c.kind === 'nonterminal' && c.name === 'continueStatement'
  );
  if (continueStmtNode) {
    let labelIdNode = (continueStmtNode.children || []).find(
      (c) => c && c.kind === 'nonterminal' && c.name === 'identifier'
    ) || null;
    if (!labelIdNode) {
      labelIdNode = _sl().findFirstNonterminal(continueStmtNode, 'identifier');
    }
    const label = labelIdNode ? _sl().findFirstIdentifierValue(labelIdNode) : null;
    if (label) {
      let target = null;
      let cur = compileContext ? compileContext._labelTop : null;
      while (cur) {
        if (String(cur.label) === String(label)) {
          target = cur;
          break;
        }
        cur = cur.prev;
      }
      if (target && target.continueTarget) {
        return [`${indent}goto ${target.continueTarget};`];
      }
      _sl().reportUnsupportedLowering(
        compileContext,
        'continue-label-unsupported',
        `continue statement with label '${label}' is not supported`
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err(`unsupported lowering: continue label '${label}'`);
      }
      return [`${indent}continue;`];
    }
    return [label ? `${indent}continue ${label};` : `${indent}continue;`];
  }

  // throwStatement: throw expression;
  const throwStmtNode = (statementNode.children || []).find(
    (c) => c && c.kind === 'nonterminal' && c.name === 'throwStatement'
  );
  if (throwStmtNode) {
    const throwChildren = throwStmtNode.children || [];
    let throwExpr = throwChildren.find(
      (c) => c && c.kind === 'nonterminal' && c.name === 'expression'
    ) || null;
    if (!throwExpr) {
      throwExpr = _sl().findFirstNonterminal(throwStmtNode, 'expression');
    }

    if (!throwExpr) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'throw-expression-unlowerable',
        'throw statement is missing an expression'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: throw statement missing expression');
      }
      return [`${indent}throw 0;`];
    }

    const loweredThrowExpr = _sl().lowerExpressionValue(throwExpr, compileContext);
    if (loweredThrowExpr === null) {
      _sl().reportUnsupportedLowering(
        compileContext,
        'throw-expression-unlowerable',
        'throw expression could not be lowered'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: throw expression');
      }
    }
    const throwValue = loweredThrowExpr !== null ? loweredThrowExpr : '0';
    return [..._sl().takePreludeStatements(compileContext, indent), `${indent}throw ${throwValue};`];
  }

  // labelledStatement: label: statement
  const labelledStmtNode = (statementNode.children || []).find(
    (c) => c && c.kind === 'nonterminal' && c.name === 'labelledStatement'
  );
  if (labelledStmtNode) {
    const labelChildren = labelledStmtNode.children || [];
    let labelIdNode = labelChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'identifier') || null;
    let nestedStmt = labelChildren.find((c) => c && c.kind === 'nonterminal' && c.name === 'statement') || null;
    if (!labelIdNode) {
      labelIdNode = _sl().findFirstNonterminal(labelledStmtNode, 'identifier');
    }
    if (!nestedStmt) {
      nestedStmt = _sl().findFirstNonterminal(labelledStmtNode, 'statement');
    }
    const label = labelIdNode ? _sl().findFirstIdentifierValue(labelIdNode) : null;
    if (label && nestedStmt) {
      const breakTarget = allocateLabelTarget(compileContext, label, 'break');
      const continueTarget = isIterationStatementNode(nestedStmt)
        ? allocateLabelTarget(compileContext, label, 'continue')
        : null;
      const prevLabelTop = compileContext ? compileContext._labelTop : null;
      if (compileContext) {
        compileContext._labelTop = { label, breakTarget, continueTarget, prev: prevLabelTop || null };
      }
      lines.push(...lowerStatementNode(nestedStmt, compileContext, indentLevel, {
        ...options,
        labelledContinueTarget: continueTarget
      }));
      if (compileContext) {
        compileContext._labelTop = prevLabelTop || null;
      }
      lines.push(`${indent}${breakTarget}: ;`);
    } else if (label) {
      lines.push(`${indent}${label}: ;`);
    } else if (nestedStmt) {
      lines.push(...lowerStatementNode(nestedStmt, compileContext, indentLevel, options));
    } else {
      _sl().reportUnsupportedLowering(
        compileContext,
        'labelled-statement-unlowerable',
        'labelled statement is missing nested statement'
      );
      if (compileContext && compileContext.strictLowering) {
        _sl().err('unsupported lowering: labelled statement body');
      }
      lines.push(`${indentation(indentLevel)}// [labelled statement body not yet lowered]`);
    }
    return lines;
  }

  const statementName =
    statementNode && statementNode.kind === 'nonterminal' && statementNode.name
      ? statementNode.name
      : 'unknown';
  const directChildNames = (statementNode && Array.isArray(statementNode.children)
    ? statementNode.children
    : [])
    .filter((child) => child && child.kind === 'nonterminal' && typeof child.name === 'string')
    .map((child) => child.name);
  const childSummary = directChildNames.length > 0 ? directChildNames.join(', ') : 'none';

  _sl().reportUnsupportedLowering(
    compileContext,
    'statement-unlowerable',
    `statement node could not be lowered (node=${statementName}, directChildren=${childSummary})`
  );
  if (compileContext && compileContext.strictLowering) {
    _sl().err('unsupported lowering: statement node');
  }
  return [`${indent}// [statement not yet lowered]`];
}

function lowerProgramToCppStatements(tree, compileContext, options = {}) {
  const includeFunctionDeclarations = options.includeFunctionDeclarations !== false;
  const includeClassDeclarations = options.includeClassDeclarations !== false;
  const lines = [];
  _sl().beginDeferredPromiseQueueScope(compileContext);
  const topLevelStatements = _sl().extractTopLevelStatementNodes(tree);
  for (let stmtIndex = 0; stmtIndex < topLevelStatements.length; stmtIndex += 1) {
    const stmtNode = topLevelStatements[stmtIndex];
    if (!stmtNode) { continue; }

    if (!includeFunctionDeclarations
      && (_sl().extractFunctionDeclarationFromStatement(stmtNode)
        || _sl().extractAsyncFunctionDeclarationFromStatement(stmtNode)
        || (compileContext && compileContext.iteratorPlan && compileContext.iteratorPlan.enabled && _sl().findFirstNonterminal(stmtNode, 'generatorDeclaration')))) {
      continue;
    }

    if (!includeClassDeclarations && _sl().extractClassDeclarationFromStatement(stmtNode)) {
      continue;
    }

    _sl().resetStatementLoweringState(compileContext);
    _sl().profileLog(`TOPLEVEL START #${stmtIndex + 1}: ${_sl().flattenNodeText(stmtNode, 120)}`);
    lines.push(...lowerStatementNode(stmtNode, compileContext, 1));
    _sl().profileLog(`TOPLEVEL END   #${stmtIndex + 1}: ${_sl().flattenNodeText(stmtNode, 120)}`);
  }
  lines.push(..._sl().takeDeferredPromiseStatements(compileContext, '  '));
  return lines;
}



function createStatementLowering(deps) {
  _slDeps = deps;
  return {
    extractArrayBindingIdentifiers,
    extractSimpleArrayBindingEntries,
    extractObjectBindingIdentifiers,
    extractSimpleObjectBindingEntries,
    extractVariableDeclarations,
    extractVariableDeclarationName,
    extractVariableDeclarationInitializer,
    lowerVariableDeclarations,
    indentation,
    isIterationStatementNode,
    allocateLabelTarget,
    lowerStatementNode,
    lowerProgramToCppStatements
  };
}

module.exports = { createStatementLowering };
