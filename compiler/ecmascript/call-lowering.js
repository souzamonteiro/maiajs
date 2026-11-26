'use strict';

let _clDeps = null;
function _cl() { return _clDeps; }

function isSideEffectFreeInlineArgument(node) {
  if (!node || node.kind !== 'nonterminal') {
    return false;
  }
  let hasSideEffect = Boolean(_cl().findFirstNonterminal(node, 'callExpression'));
  _cl().walk(node, (candidate) => {
    if (hasSideEffect || !candidate || candidate.kind !== 'terminal') {
      return;
    }
    if (['=', '+=', '-=', '*=', '/=', '%=', '++', '--'].includes(candidate.value)) {
      hasSideEffect = true;
    }
  });
  return !hasSideEffect;
}

function isUnshadowedUndefinedExpression(node, compileContext) {
  if (!node || _cl().flattenNodeText(node) !== 'undefined') {
    return false;
  }
  if (!compileContext) {
    return true;
  }
  const visibleBindings = _cl().collectVisibleVariableBindingsAtNode(node, compileContext);
  return !visibleBindings.has('undefined');
}

function lowerImmediateCapturedArrowCall(arrowNode, argExprs, compileContext) {
  if (!arrowNode || arrowNode.kind !== 'nonterminal' || arrowNode.name !== 'arrowFunction') {
    return null;
  }
  if (_cl().collectLambdaCaptureNames(arrowNode, compileContext).length === 0) {
    return null;
  }
  const bodyNode = _cl().extractLambdaBodyNode(arrowNode);
  const hasBlockBody = bodyNode && (
    _cl().findFirstNonterminal(bodyNode, 'functionBody')
    || _cl().findFirstNonterminal(bodyNode, 'block')
  );
  if (!bodyNode || hasBlockBody) {
    return null;
  }
  const parameterNames = _cl().extractLambdaParameterNames(arrowNode);
  const parameterDefaults = _cl().extractLambdaParameterDefaultExpressions(arrowNode);
  const returnExpression = _cl().extractCallableReturnExpressionNode(arrowNode);
  if (!returnExpression
    || argExprs.length > parameterNames.length
    || parameterNames.slice(argExprs.length).some((name, index) => !parameterDefaults[argExprs.length + index])) {
    return null;
  }

  const replacements = new Map(compileContext.inlineIdentifierExpressions || []);
  if (!Array.isArray(compileContext._preludeStatements)) {
    compileContext._preludeStatements = [];
  }
  const initialPreludeLength = compileContext._preludeStatements.length;
  for (let index = 0; index < parameterNames.length; index += 1) {
    const suppliedArgument = argExprs[index] || null;
    const argumentNode = (!suppliedArgument
      || (parameterDefaults[index] && isUnshadowedUndefinedExpression(suppliedArgument, compileContext)))
      ? parameterDefaults[index]
      : suppliedArgument;
    const previousReplacements = compileContext.inlineIdentifierExpressions;
    if (!argExprs[index]) {
      compileContext.inlineIdentifierExpressions = replacements;
    }
    const loweredArgument = _cl().lowerExpressionValue(argumentNode, compileContext);
    compileContext.inlineIdentifierExpressions = previousReplacements;
    if (loweredArgument === null) {
      compileContext._preludeStatements.splice(initialPreludeLength);
      return null;
    }
    let replacement = `(${loweredArgument})`;
    if (!isSideEffectFreeInlineArgument(argumentNode)) {
      const argumentType = _cl().inferPreciseCppTypeFromExpression(argumentNode, compileContext);
      if (!argumentType || argumentType === 'void') {
        compileContext._preludeStatements.splice(initialPreludeLength);
        return null;
      }
      const tempIndex = Number(compileContext._inlineCapturedArgumentCounter || 0);
      compileContext._inlineCapturedArgumentCounter = tempIndex + 1;
      const tempName = `__maia_inline_arg_${tempIndex}`;
      compileContext._preludeStatements.push(`${argumentType} ${tempName} = ${loweredArgument};`);
      replacement = tempName;
    }
    replacements.set(parameterNames[index], replacement);
  }

  const previousReplacements = compileContext.inlineIdentifierExpressions;
  compileContext.inlineIdentifierExpressions = replacements;
  const loweredReturn = _cl().lowerExpressionValue(returnExpression, compileContext);
  compileContext.inlineIdentifierExpressions = previousReplacements;
  if (loweredReturn === null) {
    compileContext._preludeStatements.splice(initialPreludeLength);
  }
  return loweredReturn;
}

function isDirectExpressionStatementCall(callNode, compileContext) {
  if (!callNode || !compileContext || !compileContext.tree) {
    return false;
  }
  const path = _cl().findNodePath(compileContext.tree, callNode);
  for (let index = path.length - 2; index >= 0; index -= 1) {
    const ancestor = path[index];
    if (!ancestor || ancestor.kind !== 'nonterminal') {
      continue;
    }
    if (ancestor.name === 'expressionStatement') {
      const expressionNode = (ancestor.children || []).find(
        (child) => child && child.kind === 'nonterminal' && child.name === 'expression'
      );
      return _cl().extractDirectCallExpressionNode(expressionNode) === callNode;
    }
    if (ancestor.name === 'statement' || ancestor.name === 'sourceElement' || ancestor.name === 'functionBody') {
      return false;
    }
  }
  return false;
}

function lowerImmediateCapturedArrowBlockCall(arrowNode, argExprs, compileContext) {
  if (!arrowNode || arrowNode.kind !== 'nonterminal' || arrowNode.name !== 'arrowFunction') {
    return null;
  }
  if (_cl().collectLambdaCaptureNames(arrowNode, compileContext).length === 0) {
    return null;
  }
  const bodyNode = _cl().extractLambdaBodyNode(arrowNode);
  const bodyBlock = bodyNode && (
    _cl().findFirstNonterminal(bodyNode, 'functionBody')
    || _cl().findFirstNonterminal(bodyNode, 'block')
  );
  const parameterNames = _cl().extractLambdaParameterNames(arrowNode);
  const parameterDefaults = _cl().extractLambdaParameterDefaultExpressions(arrowNode);
  if (!bodyBlock
    || _cl().findFirstNonterminal(bodyBlock, 'returnStatement')
    || argExprs.length > parameterNames.length
    || parameterNames.slice(argExprs.length).some((name, index) => !parameterDefaults[argExprs.length + index])) {
    return null;
  }

  const replacements = new Map(compileContext.inlineIdentifierExpressions || []);
  const parameterModels = [];
  const argumentDeclarations = [];
  for (let index = 0; index < parameterNames.length; index += 1) {
    const suppliedArgument = argExprs[index] || null;
    const argumentNode = (!suppliedArgument
      || (parameterDefaults[index] && isUnshadowedUndefinedExpression(suppliedArgument, compileContext)))
      ? parameterDefaults[index]
      : suppliedArgument;
    const previousReplacements = compileContext.inlineIdentifierExpressions;
    if (!argExprs[index]) {
      compileContext.inlineIdentifierExpressions = replacements;
    }
    const loweredArgument = _cl().lowerExpressionValue(argumentNode, compileContext);
    compileContext.inlineIdentifierExpressions = previousReplacements;
    if (loweredArgument === null) {
      return null;
    }
    let replacement = `(${loweredArgument})`;
    if (!isSideEffectFreeInlineArgument(argumentNode)) {
      const argumentType = _cl().inferPreciseCppTypeFromExpression(argumentNode, compileContext);
      if (!argumentType || argumentType === 'void') {
        return null;
      }
      const tempIndex = Number(compileContext._inlineCapturedArgumentCounter || 0);
      compileContext._inlineCapturedArgumentCounter = tempIndex + 1;
      const tempName = `__maia_inline_arg_${tempIndex}`;
      argumentDeclarations.push(`${argumentType} ${tempName} = ${loweredArgument};`);
      replacement = tempName;
    }
    replacements.set(parameterNames[index], replacement);
    parameterModels.push(_cl().resolveStaticModelFromExpression(argumentNode, argumentNode, compileContext));
  }

  const previousReplacements = compileContext.inlineIdentifierExpressions;
  const previousStaticModels = compileContext.inlineIdentifierStaticModels;
  const previousStaticModelCache = compileContext._staticModelCache;
  const previousConsoleConcatExprCache = compileContext._consoleConcatExprCache;
  const previousConsoleConcatPieceCache = compileContext._consoleConcatPieceCache;
  const statements = ['{', ...argumentDeclarations.map((declaration) => `  ${declaration}`)];
  compileContext.inlineIdentifierExpressions = replacements;
  const staticModels = new Map(previousStaticModels || []);
  for (let index = 0; index < parameterNames.length; index += 1) {
    if (parameterModels[index]) {
      staticModels.set(parameterNames[index], parameterModels[index]);
    }
  }
  compileContext.inlineIdentifierStaticModels = staticModels;
  compileContext._staticModelCache = new WeakMap();
  compileContext._consoleConcatExprCache = new WeakMap();
  compileContext._consoleConcatPieceCache = new WeakMap();
  for (const statementNode of _cl().extractStatementsFromScopeContainer(bodyBlock)) {
    statements.push(..._cl().lowerStatementNode(statementNode, compileContext, 1));
  }
  compileContext.inlineIdentifierExpressions = previousReplacements;
  compileContext.inlineIdentifierStaticModels = previousStaticModels;
  compileContext._staticModelCache = previousStaticModelCache;
  compileContext._consoleConcatExprCache = previousConsoleConcatExprCache;
  compileContext._consoleConcatPieceCache = previousConsoleConcatPieceCache;
  statements.push('}');
  return statements;
}

function lowerStaticCapturedForEachCallbacks(callbackNode, baseModel, loweredBase, compileContext) {
  if (!callbackNode || callbackNode.kind !== 'nonterminal' || callbackNode.name !== 'arrowFunction') {
    return null;
  }
  if (!baseModel || baseModel.kind !== 'array' || !Array.isArray(baseModel.values)
    || _cl().collectLambdaCaptureNames(callbackNode, compileContext).length === 0) {
    return null;
  }
  const bodyNode = _cl().extractLambdaBodyNode(callbackNode);
  const bodyExpression = _cl().extractCallableReturnExpressionNode(callbackNode);
  const blockNode = bodyNode && (
    _cl().findFirstNonterminal(bodyNode, 'functionBody')
    || _cl().findFirstNonterminal(bodyNode, 'block')
  );
  const blockStatements = blockNode ? _cl().extractStatementsFromScopeContainer(blockNode) : [];
  const parameterNames = _cl().extractLambdaParameterNames(callbackNode);
  if (!bodyNode
    || (!bodyExpression && !blockNode)
    || (blockNode && _cl().findFirstNonterminal(blockNode, 'returnStatement'))
    || parameterNames.length > 3) {
    return null;
  }

  const previousReplacements = compileContext.inlineIdentifierExpressions;
  const previousStaticModels = compileContext.inlineIdentifierStaticModels;
  const previousStaticModelCache = compileContext._staticModelCache;
  const previousConsoleConcatExprCache = compileContext._consoleConcatExprCache;
  const previousConsoleConcatPieceCache = compileContext._consoleConcatPieceCache;
  const statements = [];
  if (!Array.isArray(compileContext._preludeStatements)) {
    compileContext._preludeStatements = [];
  }
  const initialPreludeLength = compileContext._preludeStatements.length;

  const restoreForEachContext = () => {
    compileContext.inlineIdentifierExpressions = previousReplacements;
    compileContext.inlineIdentifierStaticModels = previousStaticModels;
    compileContext._staticModelCache = previousStaticModelCache;
    compileContext._consoleConcatExprCache = previousConsoleConcatExprCache;
    compileContext._consoleConcatPieceCache = previousConsoleConcatPieceCache;
    if (compileContext._preludeStatements.length > initialPreludeLength) {
      compileContext._preludeStatements.splice(initialPreludeLength);
    }
  };
  for (let index = 0; index < baseModel.values.length; index += 1) {
    const valueExpr = _cl().lowerStaticModelToExpression(baseModel.values[index]);
    if (valueExpr === null || (parameterNames.length >= 3 && loweredBase === null)) {
      restoreForEachContext();
      return null;
    }
    const replacements = new Map();
    if (previousReplacements) {
      for (const [k, v] of previousReplacements.entries()) { replacements.set(k, v); }
    }
    if (parameterNames[0]) { replacements.set(parameterNames[0], `(${valueExpr})`); }
    if (parameterNames[1]) { replacements.set(parameterNames[1], String(index)); }
    if (parameterNames[2]) { replacements.set(parameterNames[2], `(${loweredBase})`); }
    compileContext.inlineIdentifierExpressions = replacements;
    const staticModels = new Map();
    if (previousStaticModels) {
      for (const [k, v] of previousStaticModels.entries()) { staticModels.set(k, v); }
    }
    if (parameterNames[0]) { staticModels.set(parameterNames[0], baseModel.values[index]); }
    if (parameterNames[1]) { staticModels.set(parameterNames[1], { kind: 'number', value: index }); }
    if (parameterNames[2]) { staticModels.set(parameterNames[2], baseModel); }
    compileContext.inlineIdentifierStaticModels = staticModels;
    compileContext._staticModelCache = new WeakMap();
    compileContext._consoleConcatExprCache = new WeakMap();
    compileContext._consoleConcatPieceCache = new WeakMap();

    const preludeLength = compileContext._preludeStatements.length;
    if (bodyExpression && !blockNode) {
      const loweredBody = _cl().lowerExpressionValue(bodyExpression, compileContext);
      if (loweredBody === null) {
        restoreForEachContext();
        return null;
      }
      statements.push(...compileContext._preludeStatements.splice(preludeLength));
      statements.push(`${loweredBody};`);
    } else {
      statements.push('{');
      for (const statementNode of blockStatements) {
        statements.push(..._cl().lowerStatementNode(statementNode, compileContext, 1));
      }
      statements.push('}');
    }
  }
  restoreForEachContext();

  return statements;
}

function formatClassMethodCallArgs(className, methodName, argExprs, fallbackArgs, compileContext) {
  const sig = compileContext && compileContext.classMethodParams
    ? compileContext.classMethodParams.get(`${className}.${methodName}`)
    : null;
  if (!sig) {
    return fallbackArgs && fallbackArgs.trim().length > 0 ? fallbackArgs : '';
  }
  const paramCount = sig.paramNames.length;
  const outArgs = [];
  const providedCount = Math.min(argExprs.length, paramCount);
  for (let i = 0; i < providedCount; i += 1) {
    const lowered = _cl().lowerExpressionValue(argExprs[i], compileContext);
    if (lowered === null) {
      return fallbackArgs && fallbackArgs.trim().length > 0 ? fallbackArgs : '';
    }
    outArgs.push(lowered);
  }
  for (let i = providedCount; i < paramCount; i += 1) {
    const defVal = sig.defaults[i];
    if (defVal === null || defVal === undefined) {
      break;
    }
    outArgs.push(defVal);
  }
  return outArgs.join(', ');
}

function lowerCallExpressionValue(node, compileContext) {
  if (!node || node.kind !== 'nonterminal' || node.name !== 'callExpression') {
    _cl().reportUnsupportedLowering(
      compileContext,
      'call-expression-unlowerable',
      'call expression node is missing, malformed, or unexpected kind'
    );
    if (compileContext && compileContext.strictLowering) {
      _cl().err('unsupported lowering: call expression node shape');
    }
    return null;
  }

  const children = node.children || [];
  const superCallNode = children.find((c) => c && c.kind === 'nonterminal' && c.name === 'superCall') || null;
  if (superCallNode) {
    const superArgsNode = _cl().findFirstNonterminal(superCallNode, 'arguments');
    let superArgListNode = superArgsNode
      ? (superArgsNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null
      : null;
    if (!superArgListNode && superArgsNode) {
      superArgListNode = _cl().findFirstNonterminal(superArgsNode, 'argumentList');
    }
    const superArgs = superArgListNode ? _cl().collectArgumentExpressions(superArgListNode) : [];
    if (superArgs.length > 0) {
      _cl().reportUnsupportedLowering(
        compileContext,
        'call-expression-unlowerable',
        'super call with arguments is not supported by current class wrapper lowering'
      );
      if (compileContext && compileContext.strictLowering) {
        _cl().err('unsupported lowering: super call arguments');
      }
      return null;
    }
    return '';
  }

  let memberExprNode = _cl().extractOutermostCallMemberExpression(node);
  let argsNode = children.find((c) => c && c.kind === 'nonterminal' && c.name === 'arguments') || null;
  if (!argsNode) {
    argsNode = _cl().findFirstNonterminal(node, 'arguments');
  }
  
  // Additional fallback: search for argumentList directly if arguments wrapper not found
  if (!argsNode) {
    for (const child of children) {
      if (child && child.kind === 'nonterminal') {
        const argListCandidate = _cl().findFirstNonterminal(child, 'argumentList');
        if (argListCandidate) {
          argsNode = child;
          break;
        }
      }
    }
  }
  
  if (!memberExprNode || !argsNode) {
    _cl().reportUnsupportedLowering(
      compileContext,
      'call-expression-unlowerable',
      'call expression is missing member expression or arguments'
    );
    if (compileContext && compileContext.strictLowering) {
      _cl().err('unsupported lowering: malformed call expression');
    }
    return null;
  }

  const pathSegments = _cl().extractPathFromMemberExpression(memberExprNode, null);
  const memberChildren = memberExprNode.children || [];
  let directPropertyIndex = -1;
  for (let ci = memberChildren.length - 1; ci >= 0; ci -= 1) {
    const child = memberChildren[ci];
    if (child && child.kind === 'terminal' && child.value === '.') {
      directPropertyIndex = ci;
      break;
    }
  }
  const directPropertyNode = directPropertyIndex >= 0 ? memberChildren[directPropertyIndex + 1] : null;
  const directPropertyName = directPropertyNode ? _cl().findFirstIdentifierValue(directPropertyNode) : null;
  const baseExpressionNode = directPropertyIndex > 0
    ? (directPropertyIndex === 1
      ? memberChildren[0]
      : { kind: 'nonterminal', name: 'memberExpression', children: memberChildren.slice(0, directPropertyIndex) })
    : null;
  const pathLabel = Array.isArray(pathSegments) ? pathSegments.join('.') : '';

  let argListNode = (argsNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null;
  if (!argListNode) {
    argListNode = _cl().findFirstNonterminal(argsNode, 'argumentList');
  }
  const argExprs = argListNode ? _cl().collectArgumentExpressions(argListNode) : [];
  const isParenthesizedCallableIife = Boolean(
    memberExprNode
    && directPropertyIndex < 0
    && (_cl().findFirstNonterminal(memberExprNode, 'arrowFunction')
      || _cl().findFirstNonterminal(memberExprNode, 'asyncArrowFunction')
      || _cl().findFirstNonterminal(memberExprNode, 'functionExpression'))
  );
  if (isParenthesizedCallableIife) {
    const innerCallable = _cl().findFirstNonterminal(memberExprNode, 'arrowFunction')
      || _cl().findFirstNonterminal(memberExprNode, 'asyncArrowFunction')
      || _cl().findFirstNonterminal(memberExprNode, 'functionExpression');
    const calleeExpr = _cl().lowerExpressionValue(innerCallable || memberExprNode, compileContext);
    if (calleeExpr && calleeExpr !== 'nullptr') {
      const castArgs = argExprs.map((argExpr) => {
        const loweredArg = _cl().lowerExpressionValue(argExpr, compileContext);
        return `(int)(${loweredArg !== null ? loweredArg : '0'})`;
      });
      return `__maia_closure_call_i32_${argExprs.length}(${[`(void*)(${calleeExpr})`, ...castArgs].join(', ')})`;
    }
  }
  const dynamicMethodCall = _cl().tryLowerDynamicHandleMethodCall(node, compileContext);
  if (dynamicMethodCall !== null) {
    const trailingPropertyName = _cl().getCallExpressionTrailingPropertyName(node);
    if (trailingPropertyName) {
      const trailingPropertyNames = _cl().getCallExpressionTrailingPropertyNames(node);
      let propertyReceiver = dynamicMethodCall;
      for (let index = 0; index < trailingPropertyNames.length - 1; index += 1) {
        propertyReceiver = `__async_handle_get_handle(${propertyReceiver}, (const char*)"${trailingPropertyNames[index]}")`;
      }
      const finalPropertyName = trailingPropertyNames[trailingPropertyNames.length - 1];
      if (compileContext.dynamicHandleMethodPropertyResultType === 'string') {
        return `__async_handle_get_handle(${propertyReceiver}, (const char*)"${finalPropertyName}")`;
      }
      const getter = compileContext.dynamicHandleNumericType === 'f64'
        ? '__async_handle_get_f64'
        : '__async_handle_get_i32';
      return `${getter}(${propertyReceiver}, (const char*)"${finalPropertyName}")`;
    }
    return dynamicMethodCall;
  }
  if (pathLabel === 'Array.prototype.slice.call'
    && argExprs.length >= 1
    && argExprs[0]
    && _cl().findFirstIdentifierValue(argExprs[0]) === 'arguments') {
    const enclosingFunctionArgumentsInfo = _cl().findEnclosingFunctionArgumentsInfoAtNode(node, compileContext);
    if (enclosingFunctionArgumentsInfo && enclosingFunctionArgumentsInfo.usesArguments) {
      const startExpr = argExprs.length >= 2 ? _cl().lowerExpressionValue(argExprs[1], compileContext) : '0';
      return `__maia_runtime_arguments_slice(__maia_argc, (int)(${startExpr === null ? '0' : startExpr}))`;
    }
  }

  // console.log has a specialized lowering path below. Its arguments must not
  // be lowered here as well: a captured-arrow argument can allocate prelude
  // temporaries, and lowering it twice would evaluate it twice.
  const isConsoleLogCall = Array.isArray(pathSegments) && pathSegments.join('.') === 'console.log';
  const args = isConsoleLogCall ? [] : _cl().lowerArgumentsNode(argsNode, compileContext);
  const loweredStaticPromiseThenChain = _cl().tryLowerStaticPromiseThenChain(node, compileContext);
  if (loweredStaticPromiseThenChain !== null) {
    return loweredStaticPromiseThenChain;
  }

  // A call whose receiver and arguments resolve to immutable local values must
  // stay inside the generated runtime. Restrict this to methods implemented by
  // the static evaluator: resolving arbitrary calls here is both unsound and
  // unnecessarily expensive for host APIs such as Reflect.set.
  const staticLocalMethodNames = new Set([
    'padStart', 'padEnd', 'map', 'filter', 'some', 'every', 'find', 'findIndex', 'reduce', 'reduceRight', 'includes'
  ]);
  const hasDynamicClosureArg = Boolean(
    compileContext
    && compileContext.closurePlan
    && compileContext.closurePlan.orderedClosures.length > 0
    && argExprs.some((a) => _cl().findFirstNonterminal(a, 'arrowFunction') || _cl().findFirstNonterminal(a, 'functionExpression'))
  );
  if (staticLocalMethodNames.has(directPropertyName) && !hasDynamicClosureArg) {
    const staticCallModel = _cl().resolveStaticModelFromExpression(node, node, compileContext);
    const loweredStaticCall = _cl().lowerStaticModelToRuntimeExpression(staticCallModel);
    if (loweredStaticCall !== null) {
      return loweredStaticCall;
    }
  }

  let loweredCall = null;
  const lambdaBindingState = _cl().getLambdaBindingStateAtCallNode(node, pathSegments, compileContext);
  let droppedJsRuntimeMethodCall = false;

  let isCapturedOuterCallable = false;
  if (compileContext
    && compileContext.hasLambdaCapturePayload
    && Array.isArray(pathSegments)
    && pathSegments.length === 1) {
    const outerTargetExpr = _cl().lowerIdentifierValue(pathSegments[0], compileContext) || '';
    isCapturedOuterCallable = /^__(?:cap|cell)_/.test(String(outerTargetExpr));
  }
  if (Array.isArray(pathSegments) && pathSegments.length === 1 && !isCapturedOuterCallable) {
    loweredCall = lowerImmediateCapturedArrowCall(
      _cl().resolveCallableNodeFromExpression(memberExprNode, compileContext),
      argExprs,
      compileContext
    );
    if (!loweredCall && isDirectExpressionStatementCall(node, compileContext)) {
      const blockStatements = lowerImmediateCapturedArrowBlockCall(
        _cl().resolveCallableNodeFromExpression(memberExprNode, compileContext),
        argExprs,
        compileContext
      );
      if (blockStatements !== null) {
        if (!Array.isArray(compileContext._preludeStatements)) {
          compileContext._preludeStatements = [];
        }
        compileContext._preludeStatements.push(...blockStatements);
        loweredCall = '0';
      }
    }
  }

  // Constructor-style function expressions are emitted as __new__Name() and
  // __Name__call(receiver, ...). A bare Name(...) would require a JavaScript
  // global `this` receiver, which this C++ runtime intentionally does not
  // model. Do not fall through and emit an undefined C++ symbol.
  if (pathSegments
    && pathSegments.length === 1
    && compileContext
    && compileContext.topLevelConstructorBindingNames
    && compileContext.topLevelConstructorBindingNames.has(pathSegments[0])) {
    _cl().reportUnsupportedLowering(
      compileContext,
      'constructor-call-without-new',
      `constructor-style function expression '${pathSegments[0]}' must be invoked with new or .call(receiver, ...)`
    );
    return '0';
  }

  if (!loweredCall
    && compileContext
    && compileContext.hasLambdaCapturePayload
    && lambdaBindingState
    && lambdaBindingState.isCaptureAware
    && Array.isArray(pathSegments)
    && pathSegments.length === 1) {
    const calleeExpr = _cl().lowerIdentifierValue(pathSegments[0], compileContext);
    if (calleeExpr) {
      if (lambdaBindingState.isAsync || lambdaBindingState.fromAssignment) {
        loweredCall = `__maia_runtime_lambda_invoke_function_id((void*)${calleeExpr}, ${argExprs.length}, ${lambdaBindingState.isAsync ? 1 : 0})`;
      } else {
        const castArgs = argExprs.map((argExpr) => {
          const loweredArg = _cl().lowerExpressionValue(argExpr, compileContext);
          return `(int)(${loweredArg !== null ? loweredArg : '0'})`;
        });
        loweredCall = `__maia_closure_call_i32_${argExprs.length}(${[`(void*)(${calleeExpr})`, ...castArgs].join(', ')})`;
      }
    }
  }

  if (pathSegments && pathSegments.length > 0 && _cl().isLocalFunctionPath(pathSegments, compileContext)) {
    if (!loweredCall) {
      loweredCall = `${pathSegments[0]}(${_cl().buildLocalFunctionCallArgs(pathSegments[0], args, argExprs, compileContext)})`;
    }
  }

  if (!loweredCall && pathSegments && pathSegments.length === 1 && _cl().isLocalFunctionPath(pathSegments, compileContext)) {
    loweredCall = `${pathSegments[0]}(${_cl().buildLocalFunctionCallArgs(pathSegments[0], args, argExprs, compileContext)})`;
  }

  if (!loweredCall && pathSegments && pathSegments.length === 1) {
    const callableParamArity = _cl().getCallableParameterArityAtNode(pathSegments[0], node, compileContext);
    if (callableParamArity !== null) {
      const calleeExpr = _cl().lowerIdentifierValue(pathSegments[0], compileContext) || pathSegments[0];
      const castArgs = argExprs.map((argExpr) => {
        const loweredArg = _cl().lowerExpressionValue(argExpr, compileContext);
        return `(int)(${loweredArg !== null ? loweredArg : '0'})`;
      });
      loweredCall = `__maia_closure_call_i32_${argExprs.length}(${[`(void*)(${calleeExpr})`, ...castArgs].join(', ')})`;
    }
  }

  if (!loweredCall && pathSegments && pathSegments.length === 1) {
    const globalCallName = pathSegments[0];
    const isBoundLocalCall = _cl().isIdentifierBoundAtNode(globalCallName, node, compileContext);
    const hostResolvedGlobalCall = compileContext
      && compileContext.hostRegistry
      && typeof compileContext.hostRegistry.resolvePath === 'function'
      ? compileContext.hostRegistry.resolvePath(pathSegments)
      : null;
    if (!isBoundLocalCall && globalCallName === 'Boolean') {
      if (argExprs.length === 0) {
        loweredCall = '0';
      } else {
        const a0 = _cl().lowerExpressionValue(argExprs[0], compileContext);
        loweredCall = `((${a0 !== null ? a0 : '0'}) ? 1 : 0)`;
      }
    } else if (!isBoundLocalCall && globalCallName === 'String') {
      if (argExprs.length === 0) {
        loweredCall = '""';
      } else {
        const a0 = _cl().lowerExpressionValue(argExprs[0], compileContext);
        const a0Type = _cl().inferExprType(argExprs[0], compileContext);
        if (compileContext) compileContext.consoleConcatHelperUsed = true;
        if (a0Type === 'string') {
          loweredCall = `(const char*)(${a0 !== null ? a0 : '""'})`;
        } else if (a0Type === 'number') {
          loweredCall = `__maia_console_to_cstr_number((double)(${a0 !== null ? a0 : '0'}))`;
        } else if (a0Type === 'bool') {
          loweredCall = `((${a0 !== null ? a0 : '0'}) ? "true" : "false")`;
        } else {
          loweredCall = `__maia_console_to_cstr_ptr((void*)(${a0 !== null ? a0 : '0'}))`;
        }
      }
    }
    if (!loweredCall && !isBoundLocalCall && !hostResolvedGlobalCall) {
      _cl().reportUnsupportedLowering(
        compileContext,
        'unresolved-global-call',
        `global call '${globalCallName}' is not locally bound and will be treated as host symbol`
      );
      if (compileContext && compileContext.strictLowering) {
        _cl().err(`unsupported lowering: unresolved global call '${globalCallName}'`);
      }
    }
  }

  if (!loweredCall && directPropertyName && ['get', 'set', 'has'].includes(directPropertyName)) {
    const weakMapBaseName = (pathSegments && pathSegments.length > 0 ? pathSegments[0] : null)
      || (baseExpressionNode ? _cl().findFirstIdentifierValue(baseExpressionNode) : null);
    const weakMapLookupNode = baseExpressionNode || node;
    if (weakMapBaseName
      && _cl().isBoundVariableInitializedWithHostCtorAtNode(weakMapBaseName, weakMapLookupNode, 'WeakMap', compileContext)
      && argExprs.length >= 1) {
      const hiddenKey = `__maia_weakmap_${weakMapBaseName}`;
      const loweredKeyExpr = _cl().lowerExpressionValue(argExprs[0], compileContext);
      if (loweredKeyExpr !== null) {
        if (directPropertyName === 'get') {
          loweredCall = `__maia_runtime_value_get_property((void*)(${loweredKeyExpr}), (void*)"${hiddenKey}")`;
        } else if (directPropertyName === 'has') {
          loweredCall = `(__maia_runtime_value_get_property((void*)(${loweredKeyExpr}), (void*)"${hiddenKey}") != 0)`;
        } else if (directPropertyName === 'set' && argExprs.length >= 2) {
          const loweredValueExpr = _cl().lowerExpressionValue(argExprs[1], compileContext);
          if (loweredValueExpr !== null) {
            const objectLiteralNode = _cl().findFirstNonterminal(argExprs[1], 'objectLiteral');
            const flattenedWrites = _cl().buildFlattenedWeakMapPropertyWrites(hiddenKey, loweredKeyExpr, objectLiteralNode, compileContext);
            loweredCall = flattenedWrites.length > 0
              ? `(${[`__Reflect((void*)(${loweredKeyExpr}), "${hiddenKey}", (long)(${loweredValueExpr}))`, ...flattenedWrites].join(', ')})`
              : `__Reflect((void*)(${loweredKeyExpr}), "${hiddenKey}", (long)(${loweredValueExpr}))`;
          }
        }
      }
    }
  }

  if (!loweredCall && pathSegments && pathSegments.length === 1) {
    const weakMapBaseName = pathSegments[0];
    if (_cl().isBoundVariableInitializedWithHostCtorAtNode(weakMapBaseName, node, 'WeakMap', compileContext) && argExprs.length >= 1) {
      const hiddenKey = `__maia_weakmap_${weakMapBaseName}`;
      const inferredMethod = argExprs.length >= 2 ? 'set' : 'get';
      const loweredKeyExpr = _cl().lowerExpressionValue(argExprs[0], compileContext);
      if (loweredKeyExpr !== null) {
        if (inferredMethod === 'get') {
          loweredCall = `__maia_runtime_value_get_property((void*)(${loweredKeyExpr}), (void*)"${hiddenKey}")`;
        } else {
          const loweredValueExpr = _cl().lowerExpressionValue(argExprs[1], compileContext);
          if (loweredValueExpr !== null) {
            const objectLiteralNode = _cl().findFirstNonterminal(argExprs[1], 'objectLiteral');
            const flattenedWrites = _cl().buildFlattenedWeakMapPropertyWrites(hiddenKey, loweredKeyExpr, objectLiteralNode, compileContext);
            loweredCall = flattenedWrites.length > 0
              ? `(${[`__Reflect((void*)(${loweredKeyExpr}), "${hiddenKey}", (long)(${loweredValueExpr}))`, ...flattenedWrites].join(', ')})`
              : `__Reflect((void*)(${loweredKeyExpr}), "${hiddenKey}", (long)(${loweredValueExpr}))`;
          }
        }
      }
    }
  }

  if (!loweredCall && pathLabel === 'Reflect.set' && argExprs.length >= 3) {
    const loweredTarget = _cl().lowerExpressionValue(argExprs[0], compileContext);
    const loweredKey = _cl().lowerExpressionValue(argExprs[1], compileContext);
    const loweredValue = _cl().lowerExpressionValue(argExprs[2], compileContext);
    if (loweredTarget !== null && loweredKey !== null && loweredValue !== null) {
      loweredCall = `__Reflect((void*)(${loweredTarget}), ${loweredKey}, (long)(${loweredValue}))`;
    }
  }

  if (!loweredCall && pathLabel === 'Reflect.ownKeys' && argExprs.length >= 1) {
    const loweredTarget = _cl().lowerExpressionValue(argExprs[0], compileContext);
    if (loweredTarget !== null) {
      loweredCall = `__Reflect__ownKeys(${loweredTarget})`;
    }
  }

  if (!loweredCall && pathSegments && pathSegments.length === 2 && pathSegments[1] === 'call') {
    const ctorName = pathSegments[0];
    const isCtorBinding = compileContext
      && compileContext.topLevelConstructorBindingNames
      && compileContext.topLevelConstructorBindingNames.has(ctorName);
    if (isCtorBinding && argExprs.length >= 1) {
      const receiverExpr = _cl().lowerExpressionValue(argExprs[0], compileContext);
      const loweredCallArgs = [];
      let allArgsLowered = receiverExpr !== null;
      for (const argExpr of argExprs.slice(1)) {
        const loweredArg = _cl().lowerExpressionValue(argExpr, compileContext);
        if (loweredArg === null) {
          allArgsLowered = false;
          break;
        }
        loweredCallArgs.push(loweredArg);
      }
      if (allArgsLowered) {
        loweredCall = `__${ctorName}__call(${receiverExpr}${loweredCallArgs.length ? `, ${loweredCallArgs.join(', ')}` : ''})`;
      }
    }
  }

  // Member method call: this->method(args) or obj.method(args)
  if (!loweredCall && pathSegments && pathSegments.length >= 2) {
    const objectLiteralAssignedSymbol = compileContext
      && compileContext.topLevelObjectLiteralFunctionExpressionSymbols
      ? compileContext.topLevelObjectLiteralFunctionExpressionSymbols.get(pathSegments.join('.'))
      : null;
    if (objectLiteralAssignedSymbol) {
      loweredCall = `${objectLiteralAssignedSymbol}(${pathSegments[0]}${args && args.trim() ? `, ${args}` : ''})`;
    }
  }

  if (!loweredCall && pathSegments && pathSegments.length >= 2) {
    const directAssignedSymbol = compileContext
      && compileContext.topLevelAssignedFunctionExpressionSymbols
      ? compileContext.topLevelAssignedFunctionExpressionSymbols.get(pathSegments.join('.'))
      : null;
    if (directAssignedSymbol) {
      loweredCall = `${directAssignedSymbol}(${args})`;
    }
  }

  if (!loweredCall && pathSegments && pathSegments.length >= 2) {
    const instanceType = _cl().findBoundClassInstanceTypeAtNode(pathSegments[0], node, compileContext);
    const prototypeMethodSymbol = _cl().findPrototypeMethodSymbolForInstanceType(
      instanceType,
      pathSegments[pathSegments.length - 1],
      compileContext
    );
    if (instanceType && prototypeMethodSymbol) {
      loweredCall = `${prototypeMethodSymbol}(${pathSegments[0]}${args && args.trim() ? `, ${args}` : ''})`;
    }
  }

  if (!loweredCall && pathSegments && pathSegments.length >= 2) {
    if (pathSegments.length === 2 && pathSegments[0] === 'Array' && pathSegments[1] === 'isArray') {
      if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
      const a0 = argExprs.length >= 1 ? (_cl().lowerExpressionValue(argExprs[0], compileContext) || '0') : '0';
      return `__maia_array_isArray((void*)(${a0}))`;
    }
    const isThisCall = pathSegments.length === 2 && pathSegments[0] === 'this';
    const methodName = pathSegments[pathSegments.length - 1];
    const localClassType = isThisCall ? null : _cl().findBoundClassInstanceTypeAtNode(pathSegments[0], node, compileContext);
    {
      let loweredCall = null;
      if (compileContext && compileContext.collectionsPlan && compileContext.collectionsPlan.enabled
          && Array.isArray(pathSegments) && pathSegments.length === 2) {
          const objName = pathSegments[0];
          const mName = pathSegments[1];
          if (objName === 'Array' && mName === 'from') {
            compileContext.runtimeFallbackHelpersUsed = true;
            const a0 = argExprs.length >= 1 ? (_cl().lowerExpressionValue(argExprs[0], compileContext) || '0') : '0';
            loweredCall = `__maia_array_from((void*)(${a0}))`;
          } else {
            const instType = _cl().findBoundClassInstanceTypeAtNode(objName, node, compileContext);
            const resolvedObj = (compileContext && compileContext.inlineIdentifierExpressions && compileContext.inlineIdentifierExpressions.get(objName)) || objName;
            if (instType === 'Set' || instType === 'WeakSet') {
              compileContext.runtimeFallbackHelpersUsed = true;
              const a0 = argExprs.length >= 1 ? (_cl().lowerExpressionValue(argExprs[0], compileContext) || '0') : '0';
              if (mName === 'add') loweredCall = `__maia_set_add((void*)(${resolvedObj}), (long)(${a0}))`;
              else if (mName === 'has') loweredCall = `__maia_set_has((void*)(${resolvedObj}), (long)(${a0}))`;
              else if (mName === 'delete') loweredCall = `__maia_set_delete((void*)(${resolvedObj}), (long)(${a0}))`;
              else if (mName === 'clear' && argExprs.length === 0) loweredCall = `__maia_set_clear((void*)(${resolvedObj}))`;
              else if (mName === 'values' && argExprs.length === 0) loweredCall = `__maia_collection_values((void*)(${resolvedObj}))`;
              else if (mName === 'keys' && argExprs.length === 0) loweredCall = `__maia_collection_keys((void*)(${resolvedObj}))`;
              else if (mName === 'entries' && argExprs.length === 0) loweredCall = `__maia_collection_entries((void*)(${resolvedObj}))`;
            } else if (instType === 'Map' || instType === 'WeakMap') {
              compileContext.runtimeFallbackHelpersUsed = true;
              const a0 = argExprs.length >= 1 ? (_cl().lowerExpressionValue(argExprs[0], compileContext) || '0') : '0';
              const a1 = argExprs.length >= 2 ? (_cl().lowerExpressionValue(argExprs[1], compileContext) || '0') : '0';
              if (mName === 'set') loweredCall = `__maia_map_set((void*)(${resolvedObj}), (long)(${a0}), (long)(${a1}))`;
              else if (mName === 'get') loweredCall = `__maia_map_get((void*)(${resolvedObj}), (long)(${a0}))`;
              else if (mName === 'has') loweredCall = `__maia_map_has((void*)(${resolvedObj}), (long)(${a0}))`;
              else if (mName === 'delete') loweredCall = `__maia_map_delete((void*)(${resolvedObj}), (long)(${a0}))`;
              else if (mName === 'clear' && argExprs.length === 0) loweredCall = `__maia_map_clear((void*)(${resolvedObj}))`;
              else if (mName === 'forEach') loweredCall = `__maia_map_forEach((void*)(${resolvedObj}), (void*)(${a0}))`;
              else if (mName === 'values' && argExprs.length === 0) loweredCall = `__maia_collection_values((void*)(${resolvedObj}))`;
              else if (mName === 'keys' && argExprs.length === 0) loweredCall = `__maia_collection_keys((void*)(${resolvedObj}))`;
              else if (mName === 'entries' && argExprs.length === 0) loweredCall = `__maia_collection_entries((void*)(${resolvedObj}))`;
            }
          }
        }
      if (loweredCall !== null) return loweredCall;
    }
    const isLocalObjectCall = isThisCall || Boolean(localClassType);
    if (isLocalObjectCall) {
      const loweredBase = baseExpressionNode ? _cl().lowerExpressionValue(baseExpressionNode, compileContext) : pathSegments[0];
      const wrapperClassName = isThisCall ? null : localClassType;
      if (wrapperClassName) {
        if (loweredBase === null) {
          _cl().reportUnsupportedLowering(
            compileContext,
            'method-call-base-unlowerable',
            `object method base expression could not be lowered for '${pathSegments[0]}.${methodName}'`
          );
          if (compileContext && compileContext.strictLowering) {
            _cl().err(`unsupported lowering: object method base '${pathSegments[0]}.${methodName}'`);
          }
        } else {
          const prototypeMethodSymbol = _cl().findPrototypeMethodSymbolForInstanceType(wrapperClassName, methodName, compileContext);
          if (prototypeMethodSymbol) {
            loweredCall = `${prototypeMethodSymbol}(${loweredBase}${args && args.trim().length > 0 ? `, ${args}` : ''})`;
          } else {
            const methodOwnerType = _cl().findClassMethodOwnerType(wrapperClassName, methodName, compileContext) || wrapperClassName;
            if (!(methodOwnerType === 'Promise' && compileContext && compileContext.promisePlan && compileContext.promisePlan.enabled)) {
              const formattedArgs = formatClassMethodCallArgs(methodOwnerType, methodName, argExprs, args, compileContext);
              let argSuffix = '';
              if (formattedArgs) {
                if (formattedArgs.length > 0) {
                  argSuffix = `, ${formattedArgs}`;
                }
              }
              loweredCall = `${_cl().getClassMethodWrapperName(methodOwnerType, methodName)}(&${loweredBase}${argSuffix})`;
            }
          }
        }
      } else {
        const enclosingClassName = _cl().findEnclosingClassNameAtNode(node, compileContext);
        if (enclosingClassName) {
          const formattedArgs = formatClassMethodCallArgs(enclosingClassName, methodName, argExprs, args, compileContext);
          let argSuffix = '';
          if (formattedArgs) {
            if (formattedArgs.length > 0) {
              argSuffix = `, ${formattedArgs}`;
            }
          }
          loweredCall = `${_cl().getClassMethodWrapperName(enclosingClassName, methodName)}(self${argSuffix})`;
        } else {
          _cl().reportUnsupportedLowering(
            compileContext,
            'method-call-base-unlowerable',
            `this-method call could not resolve enclosing class for '${methodName}'`
          );
          if (compileContext && compileContext.strictLowering) {
            _cl().err(`unsupported lowering: this-method call '${methodName}'`);
          }
        }
      }
    } else if (pathSegments.length === 3 && pathSegments[0] === 'this') {
      const enclosingClassName = _cl().findEnclosingClassNameAtNode(node, compileContext);
      const fieldName = pathSegments[1];
      const fieldType = enclosingClassName && compileContext && compileContext.classFieldTypes
        ? compileContext.classFieldTypes.get(`${enclosingClassName}.${fieldName}`)
        : null;
      if (fieldType && compileContext && compileContext.classMethodsByName && compileContext.classMethodsByName.has(fieldType)) {
        const methodOwnerType = _cl().findClassMethodOwnerType(fieldType, methodName, compileContext) || fieldType;
        if (compileContext.classMethodsByName.get(methodOwnerType) && compileContext.classMethodsByName.get(methodOwnerType).has(methodName)) {
          const formattedArgs = formatClassMethodCallArgs(methodOwnerType, methodName, argExprs, args, compileContext);
          let argSuffix = '';
          if (formattedArgs) {
            if (formattedArgs.length > 0) {
              argSuffix = `, ${formattedArgs}`;
            }
          }
          loweredCall = `${_cl().getClassMethodWrapperName(methodOwnerType, methodName)}((${methodOwnerType}*)(self->${fieldName})${argSuffix})`;
        }
      }
    }
  }

  if (!loweredCall && Array.isArray(pathSegments)) {
    const fullPath = pathSegments.join('.');
    if (fullPath === 'Object.prototype.hasOwnProperty.call' && argExprs.length >= 2) {
      const a0 = _cl().lowerExpressionValue(argExprs[0], compileContext) || '0';
      const a1 = _cl().lowerExpressionValue(argExprs[1], compileContext) || '""';
      if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
      loweredCall = `__maia_runtime_value_has_property((void*)(${a0}), (const char*)(${a1}))`;
    } else if ((fullPath === 'Math.min' || fullPath === 'Math.max') && argExprs.length >= 2) {
      const fnBase = fullPath === 'Math.min' ? '__maia_math_min2' : '__maia_math_max2';
      if (compileContext) compileContext.mathMinMaxHelpersUsed = true;
      const toDoubleExpr = (exprNode, lowered) => {
        const t = _cl().inferExprType(exprNode, compileContext);
        return (t === 'number' || t === 'bool') ? `(double)(${lowered})` : `(double)(long)(${lowered})`;
      };
      const loweredArgs = argExprs.map((e) => toDoubleExpr(e, _cl().lowerExpressionValue(e, compileContext) || '0'));
      let acc = loweredArgs[0];
      for (let ai = 1; ai < loweredArgs.length; ai += 1) {
        acc = `${fnBase}(${acc}, ${loweredArgs[ai]})`;
      }
      loweredCall = acc;
    } else if (fullPath === 'JSON.stringify' && argExprs.length >= 1 && argExprs.length < 3) {
      const a0 = _cl().lowerExpressionValue(argExprs[0], compileContext) || '0';
      const a1 = argExprs.length >= 2 ? (_cl().lowerExpressionValue(argExprs[1], compileContext) || '0') : '0';
      if (compileContext) {
        if (!compileContext.externHosts) compileContext.externHosts = new Set();
      }
      loweredCall = `__JSON__stringify((void*)(${a0}), (void*)(${a1}), (void*)(0))`;
    } else if (fullPath === 'Number.isInteger' && argExprs.length >= 1) {
      const a0 = _cl().lowerExpressionValue(argExprs[0], compileContext) || '0';
      const t = _cl().inferExprType(argExprs[0], compileContext);
      const numExpr = (t === 'number' || t === 'bool') ? `(double)(${a0})` : `(double)(long)(${a0})`;
      loweredCall = `((double)(long)(${numExpr}) == (double)(${numExpr}))`;
    } else if (fullPath === 'Number.isFinite' && argExprs.length >= 1) {
      const a0 = _cl().lowerExpressionValue(argExprs[0], compileContext) || '0';
      const t = _cl().inferExprType(argExprs[0], compileContext);
      const numExpr = (t === 'number' || t === 'bool') ? `(double)(${a0})` : `(double)(long)(${a0})`;
      loweredCall = `(((${numExpr}) - (${numExpr})) == 0.0)`;
    } else if (fullPath === 'Number.isNaN' && argExprs.length >= 1) {
      const a0 = _cl().lowerExpressionValue(argExprs[0], compileContext) || '0';
      const t = _cl().inferExprType(argExprs[0], compileContext);
      const numExpr = (t === 'number' || t === 'bool') ? `(double)(${a0})` : `(double)(long)(${a0})`;
      loweredCall = `((${numExpr}) != (${numExpr}))`;
    } else if (fullPath === 'Math.trunc' && argExprs.length >= 1) {
      const a0 = _cl().lowerExpressionValue(argExprs[0], compileContext) || '0';
      const t = _cl().inferExprType(argExprs[0], compileContext);
      const numExpr = (t === 'number' || t === 'bool') ? `(double)(${a0})` : `(double)(long)(${a0})`;
      loweredCall = `((int)(${numExpr}))`;
    }
  }

    if (!loweredCall && directPropertyName === 'match' && baseExpressionNode && baseExpressionNode.kind === 'nonterminal' && argExprs.length >= 1) {
    const loweredBase = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
    const patArg = _cl().lowerExpressionValue(argExprs[0], compileContext);
    if (loweredBase !== null && patArg !== null) {
      if (compileContext) compileContext.regexUsed = true;
      loweredCall = `__maiaregex__match((const char*)(${loweredBase}), (void*)(${patArg}))`;
    }
  }

    // Constant-fold: stringLiteral.repeat(numericLiteral) → C string literal (C++98-safe)
  if (!loweredCall && directPropertyName === 'repeat' && baseExpressionNode && argExprs.length === 1) {
    const loweredBase = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
    const loweredCount = _cl().lowerExpressionValue(argExprs[0], compileContext);
    if (loweredBase !== null && loweredCount !== null) {
      const strMatch = loweredBase.match(new RegExp("^\"((?:[^\"\\\\]|\\\\.)*)\"$"));
      const countText = String(loweredCount).trim();
      let n = -1;
      if (/^\d+$/.test(countText)) {
        n = 0;
        for (let di = 0; di < countText.length; di += 1) {
          n = n * 10 + (countText.charCodeAt(di) - 48);
        }
      }
      if (strMatch && n >= 0 && n <= 10000) {
        let repeatedStr = '';
        for (let ri = 0; ri < n; ri += 1) {
          repeatedStr += strMatch[1];
        }
        loweredCall = `"${repeatedStr}"`;
      }
    }
  }

  if (!loweredCall && (directPropertyName === 'padStart' || directPropertyName === 'padEnd') && baseExpressionNode && argExprs.length >= 1) {
    const baseLiteral = _cl().extractStringLiteralValue(baseExpressionNode);
    const widthLiteralNode = _cl().findFirstNonterminal(argExprs[0], 'literal');
    const fillLiteralNode = argExprs.length >= 2 ? _cl().findFirstNonterminal(argExprs[1], 'literal') : null;
    const widthLiteral = widthLiteralNode ? _cl().lowerLiteralValue(widthLiteralNode, null) : null;
    const fillLiteral = fillLiteralNode ? _cl().extractStringLiteralValue(fillLiteralNode) : null;
    if (baseLiteral !== null && widthLiteral !== null && /^-?\d+$/.test(String(widthLiteral))) {
      const width = Math.max(0, Math.trunc(Number(widthLiteral)));
      const fillText = fillLiteral !== null ? fillLiteral : ' ';
      loweredCall = JSON.stringify(
        directPropertyName === 'padStart'
          ? baseLiteral.padStart(width, fillText)
          : baseLiteral.padEnd(width, fillText)
      );
    }
  }

  if (!loweredCall && directPropertyName === 'replace' && baseExpressionNode && baseExpressionNode.kind === 'nonterminal' && argExprs.length >= 2) {
    const strBase = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
    const patArg = _cl().lowerExpressionValue(argExprs[0], compileContext);
    const repArg = _cl().lowerExpressionValue(argExprs[1], compileContext);
    if (strBase !== null && patArg !== null && repArg !== null) {
      if (compileContext) compileContext.regexUsed = true;
      loweredCall = `__maiaregex__replace((const char*)(${strBase}), (void*)(${patArg}), (const char*)(${repArg}))`;
    }
  }

  if (!loweredCall && directPropertyName === 'test' && baseExpressionNode && baseExpressionNode.kind === 'nonterminal' && argExprs.length >= 1) {
    const reBase = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
    const strArg = _cl().lowerExpressionValue(argExprs[0], compileContext);
    if (reBase !== null && strArg !== null) {
      if (compileContext) compileContext.regexUsed = true;
      loweredCall = `__maiaregex__test((void*)(${reBase}), (const char*)(${strArg}))`;
    }
  }

  if (!loweredCall && directPropertyName === 'filter' && !hasDynamicClosureArg) {
    const filteredModel = _cl().tryResolveStaticFilterResultModel(node, baseExpressionNode, argExprs, node, compileContext, new Set());
    const loweredFiltered = _cl().lowerStaticModelToRuntimeExpression(filteredModel);
    if (loweredFiltered !== null) {
      loweredCall = loweredFiltered;
    }
  }

  if (!loweredCall && compileContext && compileContext.atomicsPlan && compileContext.atomicsPlan.enabled
    && Array.isArray(pathSegments) && pathSegments.length === 2 && pathSegments[0] === 'Atomics') {
    const m = pathSegments[1];
    const a0 = argExprs.length >= 1 ? (_cl().lowerExpressionValue(argExprs[0], compileContext) || '0') : '0';
    const a1 = argExprs.length >= 2 ? (_cl().lowerExpressionValue(argExprs[1], compileContext) || '0') : '0';
    const a2 = argExprs.length >= 3 ? (_cl().lowerExpressionValue(argExprs[2], compileContext) || '0') : '0';
    const a3 = argExprs.length >= 4 ? (_cl().lowerExpressionValue(argExprs[3], compileContext) || '0') : '0';
    if (m === 'load') loweredCall = `__maia_atomics_load((void*)(${a0}), (int)(${a1}))`;
    else if (m === 'store') loweredCall = `__maia_atomics_store((void*)(${a0}), (int)(${a1}), (long)(${a2}))`;
    else if (m === 'add') loweredCall = `__maia_atomics_add((void*)(${a0}), (int)(${a1}), (long)(${a2}))`;
    else if (m === 'sub') loweredCall = `__maia_atomics_sub((void*)(${a0}), (int)(${a1}), (long)(${a2}))`;
    else if (m === 'and') loweredCall = `__maia_atomics_and((void*)(${a0}), (int)(${a1}), (long)(${a2}))`;
    else if (m === 'or') loweredCall = `__maia_atomics_or((void*)(${a0}), (int)(${a1}), (long)(${a2}))`;
    else if (m === 'xor') loweredCall = `__maia_atomics_xor((void*)(${a0}), (int)(${a1}), (long)(${a2}))`;
    else if (m === 'exchange') loweredCall = `__maia_atomics_exchange((void*)(${a0}), (int)(${a1}), (long)(${a2}))`;
    else if (m === 'compareExchange') loweredCall = `__maia_atomics_compareExchange((void*)(${a0}), (int)(${a1}), (long)(${a2}), (long)(${a3}))`;
    else if (m === 'isLockFree') loweredCall = `__maia_atomics_isLockFree((int)(${a0}))`;
    else if (m === 'wait') loweredCall = `__maia_atomics_wait((void*)(${a0}), (int)(${a1}), (long)(${a2}), ${argExprs.length >= 4 ? 1 : 0}, (int)(${a3}))`;
    else if (m === 'notify') loweredCall = `__maia_atomics_notify((void*)(${a0}), (int)(${a1}), (int)(${argExprs.length >= 3 ? a2 : '1'}))`;
  }


  if (!loweredCall && compileContext && compileContext.promisePlan && compileContext.promisePlan.enabled) {
    if (Array.isArray(pathSegments) && pathSegments.length === 2 && pathSegments[0] === 'Promise') {
      const m = pathSegments[1];
      if (m === 'resolve' || m === 'reject' || m === 'all' || m === 'race') {
        const arg0 = argExprs.length >= 1 ? _cl().lowerExpressionValue(argExprs[0], compileContext) : '0';
        const safeArg0 = arg0 !== null ? arg0 : '0';
        if (m === 'resolve') {
          loweredCall = `__maia_promise_static_resolve((int)(${safeArg0}))`;
        } else if (m === 'reject') {
          loweredCall = `__maia_promise_static_reject((int)(${safeArg0}))`;
        } else if (m === 'all') {
          loweredCall = `__maia_promise_all((void*)(${safeArg0}))`;
        } else {
          loweredCall = `__maia_promise_race((void*)(${safeArg0}))`;
        }
      }
    } else if (Array.isArray(pathSegments) && pathSegments.length === 1 && pathSegments[0] === 'setTimeout') {
      const fnExpr = argExprs.length >= 1 ? _cl().lowerExpressionValue(argExprs[0], compileContext) : '0';
      const delayExpr = argExprs.length >= 2 ? _cl().lowerExpressionValue(argExprs[1], compileContext) : '0';
      loweredCall = `__maia_set_timeout((void*)(${fnExpr !== null ? fnExpr : '0'}), (int)(${delayExpr !== null ? delayExpr : '0'}))`;
    } else if (baseExpressionNode && (directPropertyName === 'then' || directPropertyName === 'catch' || directPropertyName === 'finally')) {
      const baseExpr = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      const safeBase = baseExpr !== null ? baseExpr : '0';
      const fn1 = argExprs.length >= 1 ? _cl().lowerExpressionValue(argExprs[0], compileContext) : '0';
      const safeFn1 = fn1 !== null ? fn1 : '0';
      if (directPropertyName === 'then') {
        const fn2 = argExprs.length >= 2 ? _cl().lowerExpressionValue(argExprs[1], compileContext) : '0';
        loweredCall = `__maia_promise_then((void*)(${safeBase}), (void*)(${safeFn1}), (void*)(${fn2 !== null ? fn2 : '0'}))`;
      } else if (directPropertyName === 'catch') {
        loweredCall = `__maia_promise_catch((void*)(${safeBase}), (void*)(${safeFn1}))`;
      } else {
        loweredCall = `__maia_promise_finally((void*)(${safeBase}), (void*)(${safeFn1}))`;
      }
    }
  }

  if (!loweredCall && compileContext && compileContext.iteratorPlan && compileContext.iteratorPlan.enabled && directPropertyName === 'next' && baseExpressionNode) {
    const baseExpr = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
    const arg0 = argExprs.length >= 1 ? _cl().lowerExpressionValue(argExprs[0], compileContext) : '0';
    loweredCall = `__maia_iter_next((void*)(${baseExpr !== null ? baseExpr : '0'}), (int)(${arg0 !== null ? arg0 : '0'}))`;
  }

  if (!loweredCall && directPropertyName === 'forEach' && baseExpressionNode && argExprs.length >= 1) {
    const baseModel = _cl().resolveStaticModelFromExpression(baseExpressionNode, node, compileContext, new Set());
    const prevInForEachCb = compileContext._inStaticForEachCallback;
    compileContext._inStaticForEachCallback = true;
    const callbackSymbol = _cl().lowerExpressionValue(argExprs[0], compileContext);
    compileContext._inStaticForEachCallback = prevInForEachCb;
    const callbackNode = _cl().resolveCallableNodeFromExpression(argExprs[0], compileContext);
    const callbackParams = _cl().extractCallableParameterNames(callbackNode);
    const callbackHasLexicalCapture = Boolean(
      callbackNode
      && (callbackNode.name === 'arrowFunction' || callbackNode.name === 'asyncArrowFunction')
      && _cl().collectLambdaCaptureNames(callbackNode, compileContext).length > 0
    );
    const loweredBase = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
    if (callbackHasLexicalCapture) {
      const callbackStatements = lowerStaticCapturedForEachCallbacks(
        callbackNode,
        baseModel,
        loweredBase,
        compileContext
      );
      if (callbackStatements !== null) {
        if (!Array.isArray(compileContext._preludeStatements)) {
          compileContext._preludeStatements = [];
        }
        compileContext._preludeStatements.push(...callbackStatements);
        loweredCall = '0';
      }
    }
    if (!loweredCall
      && baseModel
      && baseModel.kind === 'array'
      && Array.isArray(baseModel.values)
      && callbackSymbol
      && callbackSymbol !== 'nullptr'
      && !callbackHasLexicalCapture) {
      const callbackCalls = [];
      for (let index = 0; index < baseModel.values.length; index += 1) {
        const valueExpr = _cl().lowerStaticModelToExpression(baseModel.values[index]);
        if (valueExpr === null) {
          callbackCalls.length = 0;
          break;
        }
        const callArgs = [];
        if (callbackParams.length >= 1) {
          callArgs.push(valueExpr);
        }
        if (callbackParams.length >= 2) {
          callArgs.push(String(index));
        }
        if (callbackParams.length >= 3) {
          if (loweredBase === null) {
            callbackCalls.length = 0;
            break;
          }
          callArgs.push(loweredBase);
        }
        while (callArgs.length < callbackParams.length) {
          callArgs.push('0');
        }
        callbackCalls.push(`${callbackSymbol}(${callArgs.join(', ')})`);
      }
      if (callbackCalls.length > 0) {
        if (!Array.isArray(compileContext._preludeStatements)) {
          compileContext._preludeStatements = [];
        }
        for (const callbackCall of callbackCalls) {
          compileContext._preludeStatements.push(`${callbackCall};`);
        }
        loweredCall = '0';
      }
    }
  }

  const DYNAMIC_ARRAY_HOFS = new Set([
    'forEach', 'map', 'filter', 'reduce', 'reduceRight', 'find', 'findIndex', 'some', 'every'
  ]);
  if (!loweredCall && baseExpressionNode && directPropertyName && DYNAMIC_ARRAY_HOFS.has(directPropertyName) && argExprs.length >= 1) {
    const baseHead = Array.isArray(pathSegments) && pathSegments.length > 0 ? pathSegments[0] : null;
    if (!['Promise', 'Object', 'Reflect', 'Math', 'JSON', 'console', 'Atomics'].includes(baseHead)) {
      const arrExpr = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      const cbExpr = _cl().lowerExpressionValue(argExprs[0], compileContext);
      if (arrExpr !== null && cbExpr !== null) {
        if (directPropertyName === 'reduce' || directPropertyName === 'reduceRight') {
          if (argExprs.length >= 2) {
            const initExpr = _cl().lowerExpressionValue(argExprs[1], compileContext);
            loweredCall = `__maia_array_${directPropertyName}((void*)(${arrExpr}), (void*)(${cbExpr}), 1, (int)(${initExpr !== null ? initExpr : '0'}))`;
          } else {
            loweredCall = `__maia_array_${directPropertyName}((void*)(${arrExpr}), (void*)(${cbExpr}), 0, 0)`;
          }
        } else {
          loweredCall = `__maia_array_${directPropertyName}((void*)(${arrExpr}), (void*)(${cbExpr}))`;
        }
      }
    }
  }

  if (!loweredCall && baseExpressionNode && directPropertyName === 'push' && argExprs.length >= 1) {
    const baseHead = Array.isArray(pathSegments) && pathSegments.length > 0 ? pathSegments[0] : null;
    if (!['Promise', 'Object', 'Reflect', 'Math', 'JSON', 'console', 'Atomics'].includes(baseHead)) {
      const arrExpr = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      if (arrExpr !== null) {
        if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
        const spreadFlags = [];
        if (argListNode && Array.isArray(argListNode.children)) {
          let pendingSpread = false;
          for (const ch of argListNode.children) {
            if (!ch) continue;
            if (ch.kind === 'terminal' && ch.value === '...') {
              pendingSpread = true;
              continue;
            }
            if (ch.kind === 'nonterminal' && ch.name === 'assignmentExpression') {
              spreadFlags.push(pendingSpread);
              pendingSpread = false;
            } else if (ch.kind === 'nonterminal' && ch.name === 'argumentItem') {
              const hasDots = (ch.children || []).some((sub) => sub && sub.kind === 'terminal' && sub.value === '...');
              spreadFlags.push(pendingSpread || hasDots);
              pendingSpread = false;
            }
          }
        }
        const pushes = argExprs.map((a, idx) => {
          const v = _cl().lowerExpressionValue(a, compileContext);
          const safeV = v !== null ? v : '0';
          if (spreadFlags[idx]) {
            return `__maia_array_push_spread((void*)(${arrExpr}), (void*)(${safeV}))`;
          }
          return `__maia_array_push((void*)(${arrExpr}), (long)(${safeV}))`;
        });
        loweredCall = pushes.length === 1 ? pushes[0] : `(${pushes.join(', ')})`;
      }
    }
  }

  if (!loweredCall && baseExpressionNode && directPropertyName === 'join') {
    const baseHead = Array.isArray(pathSegments) && pathSegments.length > 0 ? pathSegments[0] : null;
    if (!['Promise', 'Object', 'Reflect', 'Math', 'JSON', 'console', 'Atomics'].includes(baseHead)) {
      const arrExpr = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      if (arrExpr !== null) {
        if (compileContext) compileContext.arrayJoinUsed = true;
        const sepExpr = argExprs.length >= 1 ? (_cl().lowerExpressionValue(argExprs[0], compileContext) || '","') : '","';
        loweredCall = `__maia_array_join((void*)(${arrExpr}), (const char*)(${sepExpr}))`;
      }
    }
  }

  if (!loweredCall && baseExpressionNode && directPropertyName === 'pop' && argExprs.length === 0) {
    const baseHead = Array.isArray(pathSegments) && pathSegments.length > 0 ? pathSegments[0] : null;
    if (!['Promise', 'Object', 'Reflect', 'Math', 'JSON', 'console', 'Atomics'].includes(baseHead)) {
      const arrExpr = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      if (arrExpr !== null) {
        if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
        loweredCall = `__maia_array_pop((void*)(${arrExpr}))`;
      }
    }
  }

  if (!loweredCall && baseExpressionNode && (directPropertyName === 'keys' || directPropertyName === 'values' || directPropertyName === 'entries') && argExprs.length === 0) {
    const baseHead = Array.isArray(pathSegments) && pathSegments.length > 0 ? pathSegments[0] : null;
    if (!['Promise', 'Object', 'Reflect', 'Math', 'JSON', 'console', 'Atomics'].includes(baseHead)
      && compileContext && compileContext.collectionsPlan && compileContext.collectionsPlan.enabled) {
      const collExpr = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      if (collExpr !== null) {
        loweredCall = `__maia_collection_${directPropertyName}((void*)(${collExpr}))`;
      }
    }
  }

  if (!loweredCall && baseExpressionNode && directPropertyName
    && ['get', 'set', 'has', 'add', 'delete', 'clear'].includes(directPropertyName)
    && compileContext && compileContext.collectionsPlan && compileContext.collectionsPlan.enabled) {
    const baseHead = Array.isArray(pathSegments) && pathSegments.length > 0 ? pathSegments[0] : null;
    if (!['Promise', 'Object', 'Reflect', 'Math', 'JSON', 'console', 'Atomics'].includes(baseHead)) {
      const collExpr = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      if (collExpr !== null) {
        const a0 = argExprs.length >= 1 ? (_cl().lowerExpressionValue(argExprs[0], compileContext) || '0') : '0';
        const a1 = argExprs.length >= 2 ? (_cl().lowerExpressionValue(argExprs[1], compileContext) || '0') : '0';
        if (directPropertyName === 'get' && argExprs.length >= 1) {
          loweredCall = `__maia_map_get((void*)(${collExpr}), (long)(${a0}))`;
        } else if (directPropertyName === 'set' && argExprs.length >= 2) {
          loweredCall = `__maia_map_set((void*)(${collExpr}), (long)(${a0}), (long)(${a1}))`;
        } else if (directPropertyName === 'has' && argExprs.length >= 1) {
          loweredCall = `__maia_collection_has((void*)(${collExpr}), (long)(${a0}))`;
        } else if (directPropertyName === 'add' && argExprs.length >= 1) {
          loweredCall = `__maia_set_add((void*)(${collExpr}), (long)(${a0}))`;
        } else if (directPropertyName === 'delete' && argExprs.length >= 1) {
          loweredCall = `__maia_collection_delete((void*)(${collExpr}), (long)(${a0}))`;
        } else if (directPropertyName === 'clear' && argExprs.length === 0) {
          loweredCall = `__maia_map_clear((void*)(${collExpr}))`;
        }
      }
    }
  }

  if (!loweredCall && baseExpressionNode && directPropertyName
    && ['startsWith', 'endsWith', 'includes', 'concat', 'splice', 'charCodeAt', 'slice', 'substring', 'indexOf', 'lastIndexOf'].includes(directPropertyName)) {
    const baseHead = Array.isArray(pathSegments) && pathSegments.length > 0 ? pathSegments[0] : null;
    if (!['Promise', 'Object', 'Reflect', 'Math', 'JSON', 'console', 'Atomics'].includes(baseHead)) {
      const baseType = (directPropertyName === 'slice' || directPropertyName === 'substring' || directPropertyName === 'indexOf' || directPropertyName === 'lastIndexOf')
        ? _cl().inferExprType(baseExpressionNode, compileContext)
        : null;
      const allowStrSlice = (directPropertyName === 'substring')
        || (directPropertyName === 'slice' && baseType === 'string');
      const allowDynSlice = directPropertyName === 'slice' && baseType !== 'string';
      const allowStrIndexOf = (directPropertyName === 'indexOf' || directPropertyName === 'lastIndexOf') && baseType === 'string';
      if ((directPropertyName !== 'slice' && directPropertyName !== 'substring' && directPropertyName !== 'indexOf' && directPropertyName !== 'lastIndexOf') || allowStrSlice || allowDynSlice || allowStrIndexOf) {
        const recvExpr = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
        if (recvExpr !== null) {
          if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
          const a0 = argExprs.length >= 1 ? (_cl().lowerExpressionValue(argExprs[0], compileContext) || '0') : '0';
          const a1 = argExprs.length >= 2 ? (_cl().lowerExpressionValue(argExprs[1], compileContext) || '0') : '0';
          if (directPropertyName === 'startsWith' && argExprs.length >= 1) {
            loweredCall = argExprs.length >= 2
              ? `__maia_str_startsWith_at((const char*)(${recvExpr}), (const char*)(${a0}), (int)(${a1}))`
              : `__maia_str_startsWith((const char*)(${recvExpr}), (const char*)(${a0}))`;
          } else if (directPropertyName === 'endsWith' && argExprs.length >= 1) {
            loweredCall = argExprs.length >= 2
              ? `__maia_str_endsWith_at((const char*)(${recvExpr}), (const char*)(${a0}), (int)(${a1}))`
              : `__maia_str_endsWith((const char*)(${recvExpr}), (const char*)(${a0}))`;
          } else if (directPropertyName === 'indexOf' && allowStrIndexOf && argExprs.length >= 1) {
            loweredCall = `__maia_str_indexOf((const char*)(${recvExpr}), (const char*)(${a0}), (int)(${argExprs.length >= 2 ? a1 : '0'}))`;
          } else if (directPropertyName === 'lastIndexOf' && allowStrIndexOf && argExprs.length >= 1) {
            loweredCall = `__maia_str_lastIndexOf((const char*)(${recvExpr}), (const char*)(${a0}), (int)(${a1}), ${argExprs.length >= 2 ? 1 : 0})`;
          } else if (directPropertyName === 'includes' && argExprs.length >= 1) {
            loweredCall = `__maia_dyn_includes((void*)(${recvExpr}), (long)(${a0}))`;
          } else if (directPropertyName === 'concat' && argExprs.length >= 1) {
            loweredCall = `__maia_array_concat((void*)(${recvExpr}), (void*)(${a0}))`;
          } else if (directPropertyName === 'splice' && argExprs.length >= 1 && argExprs.length <= 2) {
            loweredCall = `__maia_array_splice((void*)(${recvExpr}), (int)(${a0}), ${argExprs.length >= 2 ? 1 : 0}, (int)(${a1}))`;
          } else if (directPropertyName === 'charCodeAt' && argExprs.length >= 1) {
            loweredCall = `__maia_str_charCodeAt((const char*)(${recvExpr}), (int)(${a0}))`;
          } else if (allowStrSlice) {
            if (compileContext) compileContext.strSliceUsed = true;
            const hasEnd = argExprs.length >= 2 ? 1 : 0;
            const endExpr = argExprs.length >= 2 ? a1 : '-1';
            loweredCall = `__maia_str_slice((const char*)(${recvExpr}), (int)(${a0}), (int)(${endExpr}), ${hasEnd})`;
          } else if (allowDynSlice) {
            const hasEnd = argExprs.length >= 2 ? 1 : 0;
            const endExpr = argExprs.length >= 2 ? a1 : '-1';
            loweredCall = `__maia_dyn_slice((void*)(${recvExpr}), (int)(${a0}), (int)(${endExpr}), ${hasEnd})`;
          }
        }
      }
    }
  }

  if (!loweredCall && (!pathSegments || pathSegments.length === 0) && baseExpressionNode && directPropertyName) {
    // Only emit base.method(args) when the method is NOT a JS-runtime-only method.
    // JS-runtime methods (Promise.then, Array.filter, etc.) have no C++98 equivalent
    // on void* / primitive types and would produce invalid C++98 if emitted verbatim.
    if (!_cl().JS_RUNTIME_METHODS.has(directPropertyName)) {
      const loweredBase = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      if (loweredBase !== null) {
        if (/^__maia_closure_call_|^__maia_runtime_value_get_/.test(loweredBase.trim())) {
          if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
          const propExpr = `__maia_runtime_value_get_property((void*)(${loweredBase}), (void*)${JSON.stringify(directPropertyName)})`;
          const castArgs = argExprs.map((argExpr) => {
            const loweredArg = _cl().lowerExpressionValue(argExpr, compileContext);
            return `(int)(${loweredArg !== null ? loweredArg : '0'})`;
          });
          loweredCall = `__maia_closure_call_i32_${argExprs.length}(${[`(void*)(${propExpr})`, ...castArgs].join(', ')})`;
        } else {
          loweredCall = `${loweredBase}.${directPropertyName}(${args})`;
        }
      } else {
        _cl().reportUnsupportedLowering(
          compileContext,
          'method-call-base-unlowerable',
          `member call base expression could not be lowered for '${directPropertyName}'`
        );
        if (compileContext && compileContext.strictLowering) {
          _cl().err(`unsupported lowering: member call base '${directPropertyName}'`);
        }
      }
    } else if (baseExpressionNode && directPropertyName !== 'then' && directPropertyName !== 'catch' && directPropertyName !== 'finally') {
      const loweredBase = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      if (loweredBase !== null) {
        const loweredArgs = argExprs.map((e) => `(long)(${_cl().lowerExpressionValue(e, compileContext) || '0'})`);
        if (compileContext) {
          if (!compileContext.chainedJsRuntimeMethodsUsed) compileContext.chainedJsRuntimeMethodsUsed = new Map();
          const prevArity = compileContext.chainedJsRuntimeMethodsUsed.get(directPropertyName) || 0;
          if (!compileContext.chainedJsRuntimeMethodsUsed.has(directPropertyName) || loweredArgs.length > prevArity) compileContext.chainedJsRuntimeMethodsUsed.set(directPropertyName, loweredArgs.length);
        }
        const argTail = loweredArgs.length > 0 ? `, ${loweredArgs.join(', ')}` : '';
        loweredCall = `__maia_js_${directPropertyName}((void*)(${loweredBase})${argTail})`;
      } else {
        _cl().reportUnsupportedLowering(
          compileContext,
          'js-runtime-method-call',
          `dropping JS runtime member call '${directPropertyName}' on non-host base expression`
        );
        droppedJsRuntimeMethodCall = true;
      }
    } else {
      _cl().reportUnsupportedLowering(
        compileContext,
        'js-runtime-method-call',
        `dropping JS runtime member call '${directPropertyName}' on non-host base expression`
      );
      droppedJsRuntimeMethodCall = true;
    }
  }

  const buildClosureCall = (calleeExpr) => {
    const castArgs = argExprs.map((argExpr) => {
      const loweredArg = _cl().lowerExpressionValue(argExpr, compileContext);
      return `(int)(${loweredArg !== null ? loweredArg : '0'})`;
    });
    const allArgs = [`(void*)(${calleeExpr})`, ...castArgs];
    return `__maia_closure_call_i32_${argExprs.length}(${allArgs.join(', ')})`;
  };

  if (!loweredCall
    && !droppedJsRuntimeMethodCall
    && compileContext
    && compileContext.hasLambdaCapturePayload
    && lambdaBindingState
    && lambdaBindingState.isCaptureAware
    && Array.isArray(pathSegments)
    && pathSegments.length > 0) {
    const calleeExpr = _cl().lowerIdentifierValue(pathSegments[0], compileContext);
    if (calleeExpr) {
      if (lambdaBindingState.isAsync || lambdaBindingState.fromAssignment) {
        loweredCall = `__maia_runtime_lambda_invoke_function_id((void*)${calleeExpr}, ${argExprs.length}, ${lambdaBindingState.isAsync ? 1 : 0})`;
      } else {
        loweredCall = buildClosureCall(calleeExpr);
      }
    }
  }

  if (!loweredCall && droppedJsRuntimeMethodCall) {
    return null;
  }

  if (!loweredCall) {
    if (!compileContext || !compileContext.hostRegistry || typeof compileContext.hostRegistry.resolvePath !== 'function') {
      _cl().reportUnsupportedLowering(
        compileContext,
        'call-expression-unlowerable',
        'call expression cannot resolve host symbol because compileContext hostRegistry is unavailable'
      );
      if (compileContext && compileContext.strictLowering) {
        _cl().err('unsupported lowering: call expression host registry unavailable');
      }
      return null;
    }

    const singleCalleeName = Array.isArray(pathSegments) && pathSegments.length === 1
      ? pathSegments[0]
      : null;
    if (singleCalleeName
      && compileContext.currentClosureSelf
      && compileContext.currentClosureSelf.name === singleCalleeName
      && !(compileContext.localVariables && compileContext.localVariables.has(singleCalleeName))) {
      const self = compileContext.currentClosureSelf;
      const selfArgs = [];
      for (let i = 0; i < self.paramCount; i += 1) {
        const argVal = i < argExprs.length ? (_cl().lowerExpressionValue(argExprs[i], compileContext) || '0') : '0';
        selfArgs.push(`(int)(${argVal})`);
      }
      const envArg = self.hasEnv ? '__maia_env' : '0';
      loweredCall = `__maia_closure_impl_${self.fnId}(${[envArg, ...selfArgs].join(', ')})`;
    }
    const rootSegmentName = Array.isArray(pathSegments) && pathSegments.length >= 1
      ? pathSegments[0]
      : null;
    const rootLocalCppType = rootSegmentName && compileContext.localVariables
      ? compileContext.localVariables.get(rootSegmentName)
      : null;
    const isDynamicVarRoot = Boolean(
      rootSegmentName
      && !(compileContext.localFunctionNames && compileContext.localFunctionNames.has(rootSegmentName))
      && (
        (compileContext.localVariables && compileContext.localVariables.has(rootSegmentName)
          && (!rootLocalCppType || rootLocalCppType === 'void*' || rootLocalCppType === 'const void*' || rootLocalCppType === 'int'))
        || (compileContext.topLevelBindingNames && compileContext.topLevelBindingNames.has(rootSegmentName))
        || (compileContext.inlineIdentifierExpressions && compileContext.inlineIdentifierExpressions.has(rootSegmentName))
        || (compileContext.activeBoxedVars && compileContext.activeBoxedVars.has(rootSegmentName))
      )
    );
    const isKnownClosureVarCallee = Boolean(
      (singleCalleeName
        && !(compileContext.localFunctionNames && compileContext.localFunctionNames.has(singleCalleeName))
        && (
          (compileContext.localVariables && compileContext.localVariables.has(singleCalleeName))
          || (compileContext.topLevelBindingNames && compileContext.topLevelBindingNames.has(singleCalleeName))
          || (compileContext.inlineIdentifierExpressions && compileContext.inlineIdentifierExpressions.has(singleCalleeName))
          || (compileContext.activeBoxedVars && compileContext.activeBoxedVars.has(singleCalleeName))
        ))
      || (Array.isArray(pathSegments) && pathSegments.length >= 2 && isDynamicVarRoot)
    );
    if (!loweredCall && (directPropertyName === 'trim' || directPropertyName === 'toUpperCase' || directPropertyName === 'toLowerCase') && argExprs.length === 0 && baseExpressionNode) {
      const loweredBase = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
      if (loweredBase !== null) {
        if (compileContext) {
          if (!compileContext.chainedJsRuntimeMethodsUsed) compileContext.chainedJsRuntimeMethodsUsed = new Map();
          if (!compileContext.chainedJsRuntimeMethodsUsed.has(directPropertyName)) {
            compileContext.chainedJsRuntimeMethodsUsed.set(directPropertyName, 0);
          }
        }
        loweredCall = `__maia_js_${directPropertyName}((void*)(${loweredBase}))`;
      }
    }
    const hostSymbol = loweredCall
      ? null
      : (isKnownClosureVarCallee ? null : compileContext.hostRegistry.resolvePath(pathSegments));
    if (!loweredCall && !hostSymbol) {
      const isSimpleIdentifier = Array.isArray(pathSegments)
        && pathSegments.length === 1
        && !compileContext.localFunctionNames.has(pathSegments[0]);
      if (isSimpleIdentifier) {
        const calleeExpr = _cl().lowerIdentifierValue(pathSegments[0], compileContext);
        if (calleeExpr) {
          loweredCall = buildClosureCall(calleeExpr);
        }
      } else if (!pathSegments || pathSegments.length === 0 || isKnownClosureVarCallee) {
        const calleeExpr = _cl().lowerExpressionValue(memberExprNode, compileContext);
        if (calleeExpr && calleeExpr !== 'nullptr') {
          loweredCall = buildClosureCall(calleeExpr);
        }
      }
    }
    if (!loweredCall && !hostSymbol) {
      const pathLabel = Array.isArray(pathSegments) && pathSegments.length > 0
        ? pathSegments.join('.')
        : '<unknown-call-path>';
      _cl().reportUnsupportedLowering(
        compileContext,
        'unresolved-host-call',
        `host call path not resolved: ${pathLabel}`
      );
      if (compileContext && compileContext.strictLowering) {
        _cl().err(`unsupported lowering: unresolved host call '${pathLabel}'`);
      }
      return null;
    }
    if (!loweredCall && hostSymbol === '__console__log') {
      const safeArg = _cl().lowerConsoleLogCallArguments(argExprs, compileContext);
      if (safeArg === null) {
        _cl().reportUnsupportedLowering(
          compileContext,
          'console-log-arguments-unlowerable',
          'console.log arguments could not be converted to the C++ string ABI'
        );
        return null;
      }
      loweredCall = `${hostSymbol}(${safeArg})`;
      return loweredCall;
    }
    if (!loweredCall) {
      if (_cl().hostCallNeedsReceiverArg(hostSymbol, directPropertyName, baseExpressionNode)) {
        const loweredBase = _cl().lowerExpressionValue(baseExpressionNode, compileContext);
        if (loweredBase === null) {
          _cl().reportUnsupportedLowering(
            compileContext,
            'method-call-base-unlowerable',
            `host receiver base expression could not be lowered for '${directPropertyName}'`
          );
          if (compileContext && compileContext.strictLowering) {
            _cl().err(`unsupported lowering: host receiver base '${directPropertyName}'`);
          }
          return null;
        }
        loweredCall = `${hostSymbol}(${[loweredBase, args].filter((piece) => piece && piece.trim()).join(', ')})`;
      } else {
        loweredCall = `${hostSymbol}(${args})`;
      }
    }
  }

  // Preserve call chains after the first invocation, e.g. a().b().c().
  // JS-runtime methods (Promise.then, Array.filter, etc.) have no C++98 equivalent
  // and must not be emitted as chained member calls. When encountered, truncate the
  // chain at that point — the statement retains the side-effects of the base call.
  let i = 0;
  for (i = 0; i < children.length; i += 1) {
    if (children[i] === argsNode) {
      i += 1;
      break;
    }
  }
  let chainTruncated = false;
  for (; i < children.length; i += 1) {
    if (chainTruncated) { break; }
    const child = children[i];
    if (!child) {
      continue;
    }

    if (child.kind === 'terminal' && child.value === '.') {
      let propertyNode = children[i + 1] || null;
      if (propertyNode && (propertyNode.kind !== 'nonterminal' || propertyNode.name !== 'propertyIdentifierName')) {
        const fallbackPropertyNode = _cl().findFirstNonterminal(propertyNode, 'propertyIdentifierName');
        if (fallbackPropertyNode) {
          propertyNode = fallbackPropertyNode;
        }
      }
      if (!propertyNode || propertyNode.kind !== 'nonterminal' || propertyNode.name !== 'propertyIdentifierName') {
        _cl().reportUnsupportedLowering(
          compileContext,
          'call-chain-unlowerable',
          'call chain member access is missing propertyIdentifierName after dot'
        );
        if (compileContext && compileContext.strictLowering) {
          _cl().err('unsupported lowering: call chain property after dot');
        }
        chainTruncated = true;
        continue;
      }

      const propertyName = _cl().findFirstIdentifierValue(propertyNode);
      if (!propertyName) {
        _cl().reportUnsupportedLowering(
          compileContext,
          'call-chain-unlowerable',
          'call chain property name could not be resolved'
        );
        if (compileContext && compileContext.strictLowering) {
          _cl().err('unsupported lowering: call chain property name');
        }
        chainTruncated = true;
        i += 1;
        continue;
      }

      const nextChainChild = children[i + 2] || null;
      const propertyFollowedByArgs = Boolean(
        nextChainChild
        && nextChainChild.kind === 'nonterminal'
        && nextChainChild.name === 'arguments'
      );

      if (propertyName === 'message' && !propertyFollowedByArgs) {
        i += 1;
        continue;
      }

      if (propertyName === 'length' && !propertyFollowedByArgs) {
        loweredCall = `__maia_runtime_value_length((void*)(${loweredCall}))`;
        i += 1;
        continue;
      }

      if (!propertyFollowedByArgs) {
        const flattenedWeakMapReadMatch = loweredCall.match(new RegExp("^__maia_runtime_value_get_property\\(\\(void\\*\\)\\((.+)\\), \\(void\\*\\)\"(__maia_weakmap_[A-Za-z0-9_]+)\"\\)$"));
        if (flattenedWeakMapReadMatch) {
          const receiverExpr = flattenedWeakMapReadMatch[1];
          const hiddenKey = flattenedWeakMapReadMatch[2];
          loweredCall = `__maia_runtime_value_get_property((void*)(${receiverExpr}), (void*)${JSON.stringify(`${hiddenKey}__${propertyName}`)})`;
          i += 1;
          continue;
        }
        loweredCall = `__maia_runtime_value_get_property((void*)(${loweredCall}), (void*)"${propertyName}")`;
        i += 1;
        continue;
      }

      if (compileContext && compileContext.promisePlan && compileContext.promisePlan.enabled
        && (propertyName === 'then' || propertyName === 'catch' || propertyName === 'finally')) {
        const nextArgsNode = nextChainChild;
        const chainArgList = nextArgsNode ? ((nextArgsNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null) : null;
        const chainArgExprs = chainArgList ? _cl().collectArgumentExpressions(chainArgList) : [];
        const fn1 = chainArgExprs.length >= 1 ? _cl().lowerExpressionValue(chainArgExprs[0], compileContext) : '0';
        const safeFn1 = fn1 !== null ? fn1 : '0';
        const tmpIdx = (compileContext._promiseChainTmpCount || 0) + 1;
        compileContext._promiseChainTmpCount = tmpIdx;
        const tmpVar = `__maia_p_chain_${tmpIdx}`;
        let callExpr;
        if (propertyName === 'then') {
          const fn2 = chainArgExprs.length >= 2 ? _cl().lowerExpressionValue(chainArgExprs[1], compileContext) : '0';
          callExpr = `__maia_promise_then((void*)(${loweredCall}), (void*)(${safeFn1}), (void*)(${fn2 !== null ? fn2 : '0'}))`;
        } else if (propertyName === 'catch') {
          callExpr = `__maia_promise_catch((void*)(${loweredCall}), (void*)(${safeFn1}))`;
        } else {
          callExpr = `__maia_promise_finally((void*)(${loweredCall}), (void*)(${safeFn1}))`;
        }
        if (!Array.isArray(compileContext._preludeStatements)) {
          compileContext._preludeStatements = [];
        }
        compileContext._preludeStatements.push(`void* ${tmpVar} = ${callExpr};`);
        loweredCall = tmpVar;
        i += 2;
        continue;
      }

      if (propertyName === 'match' && nextChainChild && nextChainChild.kind === 'nonterminal' && nextChainChild.name === 'arguments') {
        const chainArgList = (nextChainChild.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null;
        const chainArgExprs = chainArgList ? _cl().collectArgumentExpressions(chainArgList) : [];
        if (chainArgExprs.length >= 1) {
          const patArg = _cl().lowerExpressionValue(chainArgExprs[0], compileContext) || '0';
          if (compileContext) compileContext.regexUsed = true;
          const tmpIdx = ((compileContext && compileContext._strChainTmpCount) || 0) + 1;
          if (compileContext) compileContext._strChainTmpCount = tmpIdx;
          const tmpVar = `__maia_match_chain_${tmpIdx}`;
          if (compileContext) {
            if (!Array.isArray(compileContext._preludeStatements)) compileContext._preludeStatements = [];
            compileContext._preludeStatements.push(`void* ${tmpVar} = __maiaregex__match((const char*)(${loweredCall}), (void*)(${patArg}));`);
            loweredCall = tmpVar;
          } else {
            loweredCall = `__maiaregex__match((const char*)(${loweredCall}), (void*)(${patArg}))`;
          }
          i += 2;
          continue;
        }
      }

      if ((propertyName === 'substring' || propertyName === 'slice') && nextChainChild && nextChainChild.kind === 'nonterminal' && nextChainChild.name === 'arguments') {
        const chainArgList = (nextChainChild.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null;
        const chainArgExprs = chainArgList ? _cl().collectArgumentExpressions(chainArgList) : [];
        const a0 = chainArgExprs.length >= 1 ? (_cl().lowerExpressionValue(chainArgExprs[0], compileContext) || '0') : '0';
        const a1 = chainArgExprs.length >= 2 ? (_cl().lowerExpressionValue(chainArgExprs[1], compileContext) || '-1') : '-1';
        const hasEnd = chainArgExprs.length >= 2 ? 1 : 0;
        if (compileContext) compileContext.strSliceUsed = true;
        const tmpIdx = ((compileContext && compileContext._strChainTmpCount) || 0) + 1;
        if (compileContext) compileContext._strChainTmpCount = tmpIdx;
        const tmpVar = `__maia_str_chain_${tmpIdx}`;
        if (compileContext) {
          if (!Array.isArray(compileContext._preludeStatements)) compileContext._preludeStatements = [];
          compileContext._preludeStatements.push(`const char* ${tmpVar} = __maia_str_slice((const char*)(${loweredCall}), (int)(${a0}), (int)(${hasEnd}), (int)(${a1}));`);
          loweredCall = tmpVar;
        } else {
          loweredCall = `__maia_str_slice((const char*)(${loweredCall}), (int)(${a0}), (int)(${hasEnd}), (int)(${a1}))`;
        }
        i += 2;
        continue;
      }

      if (propertyName === 'join' && nextChainChild && nextChainChild.kind === 'nonterminal' && nextChainChild.name === 'arguments') {
        const chainArgList = (nextChainChild.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null;
        const chainArgExprs = chainArgList ? _cl().collectArgumentExpressions(chainArgList) : [];
        const sepArg = chainArgExprs.length >= 1 ? (_cl().lowerExpressionValue(chainArgExprs[0], compileContext) || '","') : '","';
        if (compileContext) {
          compileContext.runtimeFallbackHelpersUsed = true;
          compileContext.consoleConcatHelperUsed = true;
          compileContext.arrayJoinUsed = true;
        }
        const tmpIdx = ((compileContext && compileContext._strChainTmpCount) || 0) + 1;
        if (compileContext) compileContext._strChainTmpCount = tmpIdx;
        const tmpVar = `__maia_str_chain_${tmpIdx}`;
        if (compileContext) {
          if (!Array.isArray(compileContext._preludeStatements)) compileContext._preludeStatements = [];
          compileContext._preludeStatements.push(`const char* ${tmpVar} = __maia_array_join((void*)(${loweredCall}), (const char*)(${sepArg}));`);
          loweredCall = tmpVar;
        } else {
          loweredCall = `__maia_array_join((void*)(${loweredCall}), (const char*)(${sepArg}))`;
        }
        i += 2;
        continue;
      }

      if (propertyName === 'replace' && nextChainChild && nextChainChild.kind === 'nonterminal' && nextChainChild.name === 'arguments') {
        const chainArgList = (nextChainChild.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null;
        const chainArgExprs = chainArgList ? _cl().collectArgumentExpressions(chainArgList) : [];
        if (chainArgExprs.length >= 2) {
          const patArg = _cl().lowerExpressionValue(chainArgExprs[0], compileContext) || '0';
          const repArg = _cl().lowerExpressionValue(chainArgExprs[1], compileContext) || '""';
          if (compileContext) compileContext.regexUsed = true;
          const tmpIdx = ((compileContext && compileContext._strChainTmpCount) || 0) + 1;
          if (compileContext) compileContext._strChainTmpCount = tmpIdx;
          const tmpVar = `__maia_str_chain_${tmpIdx}`;
          if (compileContext) {
            if (!Array.isArray(compileContext._preludeStatements)) compileContext._preludeStatements = [];
            compileContext._preludeStatements.push(`const char* ${tmpVar} = __maiaregex__replace((const char*)(${loweredCall}), (void*)(${patArg}), (const char*)(${repArg}));`);
            loweredCall = tmpVar;
          } else {
            loweredCall = `__maiaregex__replace((const char*)(${loweredCall}), (void*)(${patArg}), (const char*)(${repArg}))`;
          }
          i += 2;
          continue;
        }
      }

      if ((propertyName === 'map' || propertyName === 'filter' || propertyName === 'find' || propertyName === 'some' || propertyName === 'every' || propertyName === 'forEach' || propertyName === 'findIndex' || propertyName === 'reduce' || propertyName === 'reduceRight') && nextChainChild && nextChainChild.kind === 'nonterminal' && nextChainChild.name === 'arguments') {
        const chainArgList = (nextChainChild.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null;
        const chainArgExprs = chainArgList ? _cl().collectArgumentExpressions(chainArgList) : [];
        if (chainArgExprs.length >= 1) {
          const cbExpr = _cl().lowerExpressionValue(chainArgExprs[0], compileContext) || '0';
          if (compileContext) {
            compileContext.runtimeFallbackHelpersUsed = true;
            compileContext.arrayCallbackHelpersUsed = true;
          }
          if (propertyName === 'reduce' || propertyName === 'reduceRight') {
            const hasInit = chainArgExprs.length >= 2 ? 1 : 0;
            const initExpr = hasInit ? (_cl().lowerExpressionValue(chainArgExprs[1], compileContext) || '0') : '0';
            loweredCall = `__maia_array_${propertyName}((void*)(${loweredCall}), (void*)(${cbExpr}), ${hasInit}, (int)(${initExpr}))`;
          } else {
            loweredCall = `__maia_array_${propertyName}((void*)(${loweredCall}), (void*)(${cbExpr}))`;
          }
          i += 2;
          continue;
        }
      }

      if (_cl().JS_RUNTIME_METHODS.has(propertyName) && propertyName !== 'then' && propertyName !== 'catch' && propertyName !== 'finally' && nextChainChild && nextChainChild.kind === 'nonterminal' && nextChainChild.name === 'arguments') {
        const chainArgList = (nextChainChild.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null;
        const chainArgExprs = chainArgList ? _cl().collectArgumentExpressions(chainArgList) : [];
        if (propertyName === 'includes' && chainArgExprs.length >= 1) {
          if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
          const a0 = _cl().lowerExpressionValue(chainArgExprs[0], compileContext) || '0';
          loweredCall = `__maia_dyn_includes((void*)(${loweredCall}), (long)(${a0}))`;
          i += 2;
          continue;
        }
        if ((propertyName === 'startsWith' || propertyName === 'endsWith') && chainArgExprs.length >= 1) {
          if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
          const a0 = _cl().lowerExpressionValue(chainArgExprs[0], compileContext) || '0';
          loweredCall = `__maia_str_${propertyName}((const char*)(${loweredCall}), (const char*)(${a0}))`;
          i += 2;
          continue;
        }
        if (compileContext && compileContext.collectionsPlan && compileContext.collectionsPlan.enabled) {
          if (propertyName === 'has' && chainArgExprs.length >= 1) {
            const a0 = _cl().lowerExpressionValue(chainArgExprs[0], compileContext) || '0';
            loweredCall = `__maia_collection_has((void*)(${loweredCall}), (long)(${a0}))`;
            i += 2;
            continue;
          }
          if (propertyName === 'get' && chainArgExprs.length >= 1) {
            const a0 = _cl().lowerExpressionValue(chainArgExprs[0], compileContext) || '0';
            loweredCall = `__maia_map_get((void*)(${loweredCall}), (long)(${a0}))`;
            i += 2;
            continue;
          }
        }
        const loweredArgs = chainArgExprs.map((e) => `(long)(${_cl().lowerExpressionValue(e, compileContext) || '0'})`);
        if (compileContext) {
          if (!compileContext.chainedJsRuntimeMethodsUsed) compileContext.chainedJsRuntimeMethodsUsed = new Map();
          const prevArity = compileContext.chainedJsRuntimeMethodsUsed.get(propertyName) || 0;
          if (!compileContext.chainedJsRuntimeMethodsUsed.has(propertyName) || loweredArgs.length > prevArity) compileContext.chainedJsRuntimeMethodsUsed.set(propertyName, loweredArgs.length);
        }
        const argTail = loweredArgs.length > 0 ? `, ${loweredArgs.join(', ')}` : '';
        loweredCall = `__maia_js_${propertyName}((void*)(${loweredCall})${argTail})`;
        i += 2;
        continue;
      }

      if (_cl().JS_RUNTIME_METHODS.has(propertyName)) {
        // Truncate: this is a JS-only method; drop the rest of the chain.
        _cl().reportUnsupportedLowering(
          compileContext,
          'js-runtime-chain-truncated',
          `truncating call chain at unsupported JS runtime method '${propertyName}'`
        );
        chainTruncated = true;
      } else if (loweredCall.trim().endsWith(')')) {
        if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
        loweredCall = `__maia_runtime_value_get_property((void*)(${loweredCall}), (void*)${JSON.stringify(propertyName)})`;
      } else {
        loweredCall = `${loweredCall}.${propertyName}`;
      }
      i += 1;
      continue;
    }

    if (!chainTruncated && child.kind === 'nonterminal' && child.name === 'arguments') {
      let chainedArgList = (child.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null;
      if (!chainedArgList) {
        chainedArgList = _cl().findFirstNonterminal(child, 'argumentList');
      }
      const chainedArgExprs = chainedArgList ? _cl().collectArgumentExpressions(chainedArgList) : [];
      const castArgs = chainedArgExprs.map((argExpr) => {
        const lowered = _cl().lowerExpressionValue(argExpr, compileContext);
        return `(int)(${lowered !== null ? lowered : '0'})`;
      });
      const allArgs = [`(void*)(${loweredCall})`, ...castArgs];
      loweredCall = `__maia_closure_call_i32_${chainedArgExprs.length}(${allArgs.join(', ')})`;
      continue;
    }

    if (!chainTruncated && child.kind === 'terminal' && child.token === 'TOKEN__5B_') {
      const idxExprNode = children[i + 1] && children[i + 1].kind === 'nonterminal' ? children[i + 1] : null;
      const closeBracket = children[i + 2];
      if (idxExprNode && closeBracket && closeBracket.kind === 'terminal' && closeBracket.token === 'TOKEN__5D_') {
        const keyModel = compileContext ? _cl().resolveStaticModelFromExpression(idxExprNode, idxExprNode, compileContext) : null;
        const loweredIdx = _cl().lowerExpressionValue(idxExprNode, compileContext) || '0';
        if (compileContext) compileContext.runtimeFallbackHelpersUsed = true;
        if (keyModel && keyModel.kind === 'string') {
          loweredCall = `__maia_runtime_value_get_property((void*)(${loweredCall}), (void*)${_cl().staticStringLiteralCpp(keyModel.value)})`;
        } else {
          loweredCall = `__maia_runtime_value_get_index((void*)(${loweredCall}), (int)(${loweredIdx}))`;
        }
        i += 2;
        continue;
      }
    }

    _cl().reportUnsupportedLowering(
      compileContext,
      'call-chain-unlowerable',
      'call chain contains unsupported node after first invocation'
    );
    if (compileContext && compileContext.strictLowering) {
      _cl().err('unsupported lowering: call chain node');
    }
    chainTruncated = true;
  }

  return loweredCall;
}



function createCallLowering(deps) {
  _clDeps = deps;
  return {
    isSideEffectFreeInlineArgument,
    isUnshadowedUndefinedExpression,
    lowerImmediateCapturedArrowCall,
    isDirectExpressionStatementCall,
    lowerImmediateCapturedArrowBlockCall,
    lowerStaticCapturedForEachCallbacks,
    lowerCallExpressionValue
  };
}

module.exports = { createCallLowering };
