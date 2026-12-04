'use strict';

let _llDeps = null;
function _ll() { return _llDeps; }

function collectConsoleConcatExpressionPieces(node, out, compileContext) {
  if (!node || node.kind !== 'nonterminal') {
    return false;
  }

  const unwrapped = _ll().unwrapExpressionNode(node);
  if (!unwrapped || unwrapped.kind !== 'nonterminal') {
    return false;
  }

  if (unwrapped.name === 'additiveExpression') {
    if (_ll().inferExprType(unwrapped, compileContext) !== 'string') {
      out.push(unwrapped);
      return true;
    }
    let sawPlus = false;
    for (const child of (unwrapped.children || [])) {
      if (!child) {
        continue;
      }
      if (child.kind === 'terminal') {
        const operator = String(child.value || '').trim();
        if (!operator) {
          continue;
        }
        if (operator !== '+') {
          return false;
        }
        sawPlus = true;
        continue;
      }
      if (child.kind === 'nonterminal' && !collectConsoleConcatExpressionPieces(child, out, compileContext)) {
        return false;
      }
    }
    return sawPlus && out.length > 0;
  }

  out.push(unwrapped);
  return true;
}

function hoistConsolePiece(cppType, expr, canHoistConsolePiece, compileContext) {
  if (!canHoistConsolePiece) {
    return `${expr}`;
  }
  const nextTempIdx = Number(compileContext._consoleValueTempCount || 0);
  compileContext._consoleValueTempCount = nextTempIdx + 1;
  const tempName = `__maia_console_value_tmp${nextTempIdx}`;
  compileContext._preludeStatements.push(`${cppType} ${tempName} = ${expr};`);
  return tempName;
}

function lowerConsoleConcatPieceAsCString(pieceNode, compileContext) {
  if (compileContext && pieceNode && typeof pieceNode === 'object') {
    if (!compileContext._consoleConcatPieceCache) {
      compileContext._consoleConcatPieceCache = new Map();
    }
    const cachedPiece = compileContext._consoleConcatPieceCache.get(pieceNode);
    const pieceIdent = _ll().findFirstIdentifierValue(pieceNode);
    const hasLocalOverride = Boolean(pieceIdent && compileContext.localVariables && compileContext.localVariables.has(pieceIdent));
    if (cachedPiece !== undefined && !hasLocalOverride) {
      return cachedPiece;
    }
  }

  const stripSimpleCasts = (expr) => {
    let current = String(expr || '').trim();
    let changed = true;
    while (changed) {
      changed = false;
      const castMatch = current.match(new RegExp("^\\((?:const\\s+char\\s*\\*|char\\s*\\*|void\\s*\\*|double|int)\\)\\((.*)\\)$"));
      if (castMatch) {
        current = castMatch[1].trim();
        changed = true;
      }
    }
    return current;
  };

  const literalText = _ll().extractStringLiteralValue(pieceNode);
  if (literalText !== null) {
    return _ll().staticStringLiteralCpp(literalText);
  }

  const dynamicMethodCall = _ll().tryLowerDynamicHandleMethodCall(pieceNode, compileContext);
  if (dynamicMethodCall !== null) {
    return `__maia_console_to_cstr_string(__async_handle_get_string(${dynamicMethodCall}))`;
  }

  const staticCallNode = pieceNode && pieceNode.kind === 'nonterminal'
    ? (pieceNode.name === 'callExpression' ? pieceNode : _ll().findFirstNonterminal(pieceNode, 'callExpression'))
    : null;
  const staticPieceModel = compileContext
    && pieceNode
    && pieceNode.kind === 'nonterminal'
    ? _ll().resolveStaticModelFromExpression(staticCallNode || pieceNode, staticCallNode || pieceNode, compileContext)
    : null;
  const staticPieceJsString = _ll().staticModelToJsString(staticPieceModel);
  if (staticPieceJsString !== null) {
    const loweredPiece = `__maia_console_to_cstr_string((const char*)(${String(_ll().staticStringLiteralCpp(staticPieceJsString))}))`;
    if (compileContext && pieceNode && typeof pieceNode === 'object') {
      compileContext._consoleConcatPieceCache.set(pieceNode, loweredPiece);
    }
    return loweredPiece;
  }
  const staticPieceExpr = staticPieceModel
    ? _ll().lowerStaticModelToRuntimeExpression(staticPieceModel)
    : null;
  const lowered = staticPieceExpr !== null
    ? staticPieceExpr
    : (pieceNode && pieceNode.kind === 'nonterminal' && pieceNode.name === 'literal'
      ? lowerLiteralValue(pieceNode, compileContext)
      : _ll().lowerExpressionValue(pieceNode, compileContext));
  if (lowered === null) {
    return null;
  }

  let pieceType = _ll().inferExprType(pieceNode, compileContext);
  if (compileContext && compileContext.localVariables && new RegExp("^[A-Za-z_][A-Za-z0-9_]*$").test(String(lowered || '').trim())) {
    const localCppType = compileContext.localVariables.get(String(lowered).trim());
    if (localCppType === 'const char*') pieceType = 'string';
    else if (localCppType === 'double') pieceType = 'number';
    else if (localCppType === 'void*' || localCppType === 'const void*') pieceType = 'object';
  }
  if (staticPieceModel) {
    if (staticPieceModel.kind === 'string') {
      pieceType = 'string';
    } else if (staticPieceModel.kind === 'number') {
      pieceType = 'number';
    } else if (staticPieceModel.kind === 'bool') {
      pieceType = 'bool';
    }
  }
  const pieceMemberExpr = pieceNode && pieceNode.kind === 'nonterminal'
    ? (pieceNode.name === 'memberExpression' ? pieceNode : _ll().findFirstNonterminal(pieceNode, 'memberExpression'))
    : null;
  if (pieceType !== 'string' && pieceMemberExpr) {
    const memberChildren = pieceMemberExpr.children || [];
    const directPropertyIndex = memberChildren.findIndex((child) => child && child.kind === 'terminal' && child.value === '.');
    const directPropertyNode = directPropertyIndex >= 0 ? memberChildren[directPropertyIndex + 1] : null;
    const directPropertyName = directPropertyNode ? _ll().findFirstIdentifierValue(directPropertyNode) : null;
    const baseExpressionNode = directPropertyIndex > 0 ? memberChildren[0] : null;
    if (directPropertyName === 'message') {
      pieceType = 'string';
    } else if (directPropertyName === 'enumerable'
      && /__maia_runtime_value_get_property\(/.test(lowered)) {
      pieceType = 'bool';
    } else if (baseExpressionNode && compileContext && compileContext.objectLiteralPropertyTypesByFunctionNode) {
      const baseIsThis = Boolean(_ll().findFirstTerminalByToken(baseExpressionNode, 'TOKEN_this'));
      if (baseIsThis) {
        const enclosingCallableNode = _ll().findEnclosingCallableNode(pieceNode, compileContext);
        const propertyTypes = enclosingCallableNode
          ? compileContext.objectLiteralPropertyTypesByFunctionNode.get(enclosingCallableNode)
          : null;
        const propertyType = propertyTypes ? propertyTypes.get(directPropertyName) : null;
        if (propertyType === 'string') {
          pieceType = 'string';
        }
      }
    }
    if (baseExpressionNode && directPropertyName && compileContext) {
      const propertyType = _ll().inferConstObjectLiteralPropertyTypeAtNode(
        _ll().findFirstIdentifierValue(baseExpressionNode),
        directPropertyName,
        pieceNode,
        compileContext
      );
      if (propertyType === 'string' || propertyType === 'number' || propertyType === 'bool') {
        pieceType = propertyType;
      }
    }
  }
  const unwrappedLowered = stripSimpleCasts(lowered);
  if ((pieceType === 'any' || pieceType === 'object')
    && new RegExp("__maia_runtime_value_get_property\\(\\(void\\*\\)\\((?:__maia_runtime_value_get_property\\([^\\n]+|[A-Za-z_][A-Za-z0-9_]*)\\), \\(void\\*\\)\"enumerable\"\\)").test(unwrappedLowered)) {
    pieceType = 'bool';
  }
  if (pieceType === 'any' && new RegExp("^\"(?:[^\"\\\\]|\\\\.)*\"$").test(unwrappedLowered)) {
    pieceType = 'string';
  } else if (/\?\s*\(\s*"(?:[^"\\]|\\.)*"\s*\)\s*:\s*\(\s*"(?:[^"\\]|\\.)*"\s*\)\s*\)$/.test(unwrappedLowered)) {
    pieceType = 'string';
  } else if ((pieceType === 'any' || pieceType === 'object') && /^-?\d+(?:\.\d+)?$/.test(unwrappedLowered)) {
    pieceType = 'number';
  } else if ((pieceType === 'any' || pieceType === 'object') && /^(?:true|false)$/.test(unwrappedLowered)) {
    pieceType = 'bool';
  } else if (pieceType === 'any' || pieceType === 'object') {
    if (!new RegExp("\"(?:[^\"\\\\]|\\\\.)*\"").test(unwrappedLowered)
      && /(==|!=|<=|>=|<|>|\&\&|\|\|)/.test(unwrappedLowered)) {
      pieceType = 'bool';
    } else if (!new RegExp("\"(?:[^\"\\\\]|\\\\.)*\"").test(unwrappedLowered)
      && new RegExp("(?:^|[^A-Za-z0-9_])(?:[A-Za-z_][A-Za-z0-9_]*|-?\\d+(?:\\.\\d+)?)(?:\\s*[-+*\\/%]\\s*)").test(unwrappedLowered)) {
      pieceType = 'number';
    }
  }
  const canHoistConsolePiece = compileContext
    && Array.isArray(compileContext._preludeStatements)
    && !new RegExp("^\"(?:[^\"\\\\]|\\\\.)*\"$").test(lowered)
    && !new RegExp("^(?:-?\\d+(?:\\.\\d+)?|true|false|nullptr|[A-Za-z_][A-Za-z0-9_]*)$").test(lowered);

  if (pieceType === 'string') {
    const safeExpr = hoistConsolePiece('const char*', `(const char*)(${lowered})`, canHoistConsolePiece, compileContext);
    const loweredPiece = `__maia_console_to_cstr_string(${safeExpr})`;
    if (compileContext && pieceNode && typeof pieceNode === 'object') {
      compileContext._consoleConcatPieceCache.set(pieceNode, loweredPiece);
    }
    return loweredPiece;
  }
  if (pieceType === 'bool') {
    if (staticPieceModel && staticPieceModel.kind === 'bool') {
      const loweredPiece = `__maia_console_to_cstr_string((const char*)(${JSON.stringify(staticPieceModel.value ? 'true' : 'false')}))`;
      if (compileContext && pieceNode && typeof pieceNode === 'object') {
        compileContext._consoleConcatPieceCache.set(pieceNode, loweredPiece);
      }
      return loweredPiece;
    }
    const safeExpr = hoistConsolePiece('int', `(int)(${lowered})`, canHoistConsolePiece, compileContext);
    const loweredPiece = `__maia_console_to_cstr_bool((int)(${safeExpr}))`;
    if (compileContext && pieceNode && typeof pieceNode === 'object') {
      compileContext._consoleConcatPieceCache.set(pieceNode, loweredPiece);
    }
    return loweredPiece;
  }
  if (pieceType === 'number') {
    const safeExpr = hoistConsolePiece('double', `(double)(${lowered})`, canHoistConsolePiece, compileContext);
    const loweredPiece = `__maia_console_to_cstr_number((double)(${safeExpr}))`;
    if (compileContext && pieceNode && typeof pieceNode === 'object') {
      compileContext._consoleConcatPieceCache.set(pieceNode, loweredPiece);
    }
    return loweredPiece;
  }
  const safeExpr = hoistConsolePiece('void*', `(void*)(${lowered})`, canHoistConsolePiece, compileContext);
  const loweredPiece = `__maia_console_to_cstr_ptr((void*)(${safeExpr}))`;
  if (compileContext && pieceNode && typeof pieceNode === 'object') {
    compileContext._consoleConcatPieceCache.set(pieceNode, loweredPiece);
  }
  return loweredPiece;
}

function tryLowerConsoleLogConcatExpression(expressionNode, compileContext) {
  if (compileContext && expressionNode && typeof expressionNode === 'object') {
    if (!compileContext._consoleConcatExprCache) {
      compileContext._consoleConcatExprCache = new Map();
    }
    const cachedExpr = compileContext._consoleConcatExprCache.get(expressionNode);
    if (cachedExpr !== undefined) {
      return cachedExpr;
    }
  }

  const pieces = [];
  if (!collectConsoleConcatExpressionPieces(expressionNode, pieces, compileContext)) {
    return null;
  }
  let pieceCount = 0;
  for (const _piece of pieces) {
    pieceCount += 1;
  }
  if (pieceCount < 2) {
    return null;
  }

  const hasStringLikePiece = pieces.some((pieceNode) => {
    const literalText = _ll().extractStringLiteralValue(pieceNode);
    return literalText !== null || _ll().inferExprType(pieceNode, compileContext) === 'string';
  });
  if (!hasStringLikePiece) {
    return null;
  }

  if (compileContext && !Array.isArray(compileContext._preludeStatements)) {
    compileContext._preludeStatements = [];
  }
  if (compileContext && compileContext._consoleConcatTempCount === undefined) {
    compileContext._consoleConcatTempCount = 0;
  }

  let currentExpr = lowerConsoleConcatPieceAsCString(pieces[0], compileContext);
  if (currentExpr === null) {
    return null;
  }

  if (compileContext) {
    compileContext.consoleConcatHelperUsed = true;
  }

  for (let i = 1; i < pieceCount; i += 1) {
    const nextExpr = lowerConsoleConcatPieceAsCString(pieces[i], compileContext);
    if (nextExpr === null) {
      return null;
    }
    if (!compileContext) {
      currentExpr = `__maia_console_concat2(${currentExpr}, ${nextExpr})`;
      continue;
    }
    let tmpIdx = 0;
    tmpIdx = compileContext._consoleConcatTempCount;
    compileContext._consoleConcatTempCount = tmpIdx + 1;
    const tempName = `__maia_console_tmp${tmpIdx | 0}`;
    compileContext._preludeStatements.push(`const char* ${tempName} = (const char*)__maia_console_concat2(${currentExpr}, ${nextExpr});`);
    currentExpr = tempName;
  }

  if (compileContext && expressionNode && typeof expressionNode === 'object') {
    compileContext._consoleConcatExprCache.set(expressionNode, currentExpr);
  }
  return currentExpr;
}

function lowerRequiredExpressionValue(expressionNode, compileContext, code, detail) {
  const lowered = _ll().lowerExpressionValue(expressionNode, compileContext);
  if (lowered !== null) {
    return lowered;
  }

  _ll().reportUnsupportedLowering(compileContext, code, detail);
  _ll().err(`unsupported lowering: ${detail}`);
  return '0';
}

function hasMapEntries(mapLike) {
  if (!mapLike) {
    return false;
  }
  for (const _k of mapLike.keys()) {
    return true;
  }
  return false;
}

function shouldUseRuntimeCstrForConsoleLog(compileContext) {
  if (!compileContext) return false;
  if (compileContext.promisePlan && compileContext.promisePlan.enabled) return true;
  if (compileContext.iteratorPlan && compileContext.iteratorPlan.enabled) return true;
  if (compileContext.atomicsPlan && compileContext.atomicsPlan.enabled) return true;
  if (compileContext.closurePlan) {
    if (compileContext.closurePlan.hasTopLevelClosures || hasMapEntries(compileContext.closurePlan.topLevelClosureByName)) return true;
    const ordered = compileContext.closurePlan.orderedClosures || [];
    for (const c of ordered) {
      if ((c.captures && c.captures.length > 0) || hasMapEntries(c.boxedVars) || c.isNested) {
        return true;
      }
    }
  }
  return false;
}

function lowerConsoleLogArgumentExpression(expressionNode, compileContext) {
  if (_ll().isDynamicHandleMethodPropertyCall(expressionNode, compileContext)) {
    const dynamicMethodCall = _ll().tryLowerDynamicHandleMethodCall(expressionNode, compileContext);
    const propertyNames = _ll().getCallExpressionTrailingPropertyNames(expressionNode);
    if (dynamicMethodCall !== null && propertyNames.length > 0) {
      let propertyReceiver = dynamicMethodCall;
      for (let index = 0; index < propertyNames.length - 1; index += 1) {
        propertyReceiver = `__async_handle_get_handle(${propertyReceiver}, (const char*)"${propertyNames[index]}")`;
      }
      const finalPropertyName = propertyNames[propertyNames.length - 1];
      return `__async_handle_get_property_string(${propertyReceiver}, (const char*)"${finalPropertyName}")`;
    }
  }

  const dynamicMethodCall = _ll().tryLowerDynamicHandleMethodCall(expressionNode, compileContext);
  if (dynamicMethodCall !== null) {
    return `__async_handle_get_string(${dynamicMethodCall})`;
  }

  const directIdentifierNode = _ll().unwrapDirectIdentifierExpression(expressionNode);
  if (directIdentifierNode) {
    const identifierValue = _ll().findFirstIdentifierValue(directIdentifierNode);
    if (identifierValue && identifierValue !== 'arguments') {
      const dynamicHandleField = compileContext
        && compileContext.asyncStateDynamicHandleFields
        && compileContext.asyncStateDynamicHandleFields.get(identifierValue);
      if (dynamicHandleField) {
        return `__async_handle_get_string(__sm->${dynamicHandleField})`;
      }
      const loweredId = _ll().lowerIdentifierValue(identifierValue, compileContext);
      const useRuntimeCstr = shouldUseRuntimeCstrForConsoleLog(compileContext) || Boolean(compileContext && compileContext.regexUsed);
      const knownLocalType = compileContext && compileContext.localVariables
        ? compileContext.localVariables.get(identifierValue)
        : null;
      const isPolyVar = Boolean(compileContext && compileContext.polymorphicIntVars && compileContext.polymorphicIntVars.has(identifierValue));
      if (useRuntimeCstr && knownLocalType !== 'const char*') {
        compileContext.consoleConcatHelperUsed = true;
        if (isPolyVar || knownLocalType === 'void*' || knownLocalType === 'const void*') {
          return `__maia_console_to_cstr_ptr((void*)(${loweredId}))`;
        }
        return `__maia_console_to_cstr_number((double)(${loweredId}))`;
      }
      return loweredId;
    }
  }

  const preludeCountBefore = compileContext && Array.isArray(compileContext._preludeStatements)
    ? compileContext._preludeStatements.length
    : 0;
  const lowered = _ll().lowerExpressionValue(expressionNode, compileContext);
  const preludeCountAfter = compileContext && Array.isArray(compileContext._preludeStatements)
    ? compileContext._preludeStatements.length
    : 0;
  if (lowered !== null && new RegExp("^\"(?:[^\"\\\\]|\\\\.)*\"$").test(lowered)) {
    return lowered;
  }

  if (lowered !== null && _ll().inferExprType(expressionNode, compileContext) === 'string') {
    return lowered;
  }
  if (lowered !== null && compileContext && compileContext.hasStringYieldingGenerator && new RegExp("^__maia_runtime_value_get_property\\(.*\"value\"\\)$").test(lowered.trim())) {
    return `(const char*)(${lowered})`;
  }
  if (lowered !== null && /^__maia_atomics_wait\(/.test(lowered.trim())) {
    return `(const char*)(${lowered})`;
  }

  if (lowered === null || preludeCountAfter === preludeCountBefore) {
    const loweredConcat = tryLowerConsoleLogConcatExpression(expressionNode, compileContext);
    if (loweredConcat !== null) {
      return loweredConcat;
    }
  }

  if (lowered !== null) {
    const useRuntimeCstr = shouldUseRuntimeCstrForConsoleLog(compileContext);
    const isPlainLocalCall = preludeCountAfter === preludeCountBefore
      && new RegExp("^[A-Za-z_][A-Za-z0-9_]*\\([^()]*\\)$").test(lowered.trim())
      && compileContext.localFunctionNames
      && compileContext.localFunctionNames.has(lowered.trim().split("(")[0])
      && compileContext.closurePlan
      && compileContext.closurePlan.orderedClosures.some((c) => c.node && c.node.name === 'arrowFunction' && (!c.captures || c.captures.length === 0) && !c.isNested)
      && true;
    if (useRuntimeCstr
      && !isPlainLocalCall
      && !/^__maia_console_to_cstr_/.test(lowered.trim())
      && !/^__maia_console_concat/.test(lowered.trim())) {
      compileContext.consoleConcatHelperUsed = true;
      if (/^__(?:maia_set_has|maia_map_has|maiaregex__test)\(/.test(lowered.trim())) {
        return `__maia_console_to_cstr_bool((int)(${lowered}))`;
      }
      if (compileContext && new RegExp("[?:]|>>|<<").test(lowered)) {
        if (!Array.isArray(compileContext._preludeStatements)) compileContext._preludeStatements = [];
        compileContext._consoleLogArgTmpSeq = (compileContext._consoleLogArgTmpSeq || 0) + 1;
        const tmpVar = `__maia_log_val_${compileContext._consoleLogArgTmpSeq}`;
        compileContext._preludeStatements.push(`double ${tmpVar} = (double)(${lowered});`);
        return `__maia_console_to_cstr_number(${tmpVar})`;
      }
      return `__maia_console_to_cstr_number((double)(${lowered}))`;
    }
    return lowered;
  }

  _ll().reportUnsupportedLowering(
    compileContext,
    'console-log-argument-unlowerable',
    'console.log argument expression could not be lowered'
  );
  _ll().err('unsupported lowering: console.log argument expression');
  return '0';
}

function lowerConsoleLogCallArguments(argExprs, compileContext) {
  if (!Array.isArray(argExprs) || argExprs.length === 0) {
    return '""';
  }
  if (argExprs.length === 1) {
    return lowerConsoleLogArgumentExpression(argExprs[0], compileContext);
  }

  let combined = lowerConsoleConcatPieceAsCString(argExprs[0], compileContext);
  if (combined === null) {
    return null;
  }
  if (compileContext) {
    compileContext.consoleConcatHelperUsed = true;
  }
  for (let i = 1; i < argExprs.length; i += 1) {
    const next = lowerConsoleConcatPieceAsCString(argExprs[i], compileContext);
    if (next === null) {
      return null;
    }
    combined = `__maia_console_concat2(__maia_console_concat2(${combined}, " "), ${next})`;
  }
  return combined;
}

function lowerConditionalExpressionValue(node, compileContext) {
  if (!node || node.kind !== 'nonterminal' || (node.name !== 'conditionalExpression' && node.name !== 'conditionalExpressionNoIn')) {
    _ll().reportUnsupportedLowering(
      compileContext,
      'conditional-expression-unlowerable',
      'conditional expression node is missing, malformed, or unexpected kind'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: conditional expression node shape');
    }
    return null;
  }

  const children = node.children || [];
  const hasTernary = children.some((child) => child && child.kind === 'terminal' && child.value === '?');
  let nonterminalChildren = children.filter((child) => child && child.kind === 'nonterminal');

  if (!hasTernary) {
    if (nonterminalChildren.length !== 1) {
      const fallbackCandidates = [];
      const fallbackNames = [
        'logicalORExpression',
        'logicalANDExpression',
        'bitwiseORExpression',
        'bitwiseXORExpression',
        'bitwiseANDExpression',
        'equalityExpression',
        'relationalExpression',
        'shiftExpression',
        'additiveExpression',
        'multiplicativeExpression',
        'unaryExpression',
        'postfixExpression',
        'primaryExpression'
      ];
      for (const child of children) {
        if (!child || child.kind !== 'nonterminal') {
          continue;
        }
        let candidate = null;
        for (const name of fallbackNames) {
          candidate = _ll().findFirstNonterminal(child, name);
          if (candidate) {
            break;
          }
        }
        if (candidate) {
          fallbackCandidates.push(candidate);
        }
      }
      if (fallbackCandidates.length > 0) {
        nonterminalChildren = fallbackCandidates;
      }
    }

    if (nonterminalChildren.length !== 1) {
      _ll().reportUnsupportedLowering(
        compileContext,
        'conditional-expression-unlowerable',
        'conditional expression could not be reduced to a single child'
      );
      if (compileContext && compileContext.strictLowering) {
        _ll().err('unsupported lowering: conditional expression');
      }
      return null;
    }

    const loweredSingle = _ll().lowerExpressionValue(nonterminalChildren[0], compileContext);
    if (loweredSingle === null) {
      _ll().reportUnsupportedLowering(
        compileContext,
        'conditional-expression-unlowerable',
        'conditional expression child could not be lowered'
      );
      if (compileContext && compileContext.strictLowering) {
        _ll().err('unsupported lowering: conditional expression child');
      }
    }
    return loweredSingle;
  }

  if (nonterminalChildren.length < 3) {
    _ll().reportUnsupportedLowering(
      compileContext,
      'conditional-expression-unlowerable',
      'ternary conditional expression is missing branches'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: ternary conditional expression');
    }
    return null;
  }

  const testExpr = _ll().lowerExpressionValue(nonterminalChildren[0], compileContext);
  const consequentExpr = _ll().lowerExpressionValue(nonterminalChildren[1], compileContext);
  const alternateExpr = _ll().lowerExpressionValue(nonterminalChildren[2], compileContext);
  if (testExpr === null || consequentExpr === null || alternateExpr === null) {
    _ll().reportUnsupportedLowering(
      compileContext,
      'conditional-expression-unlowerable',
      'ternary conditional branch expression could not be lowered'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: ternary conditional branch expression');
    }
    return null;
  }

  return `((${testExpr}) ? (${consequentExpr}) : (${alternateExpr}))`;
}

function lowerMemberExpressionNewCallValue(node, compileContext) {
  if (!node || node.kind !== 'nonterminal' || node.name !== 'memberExpression') {
    return null;
  }

  const children = node.children || [];
  const startsWithNew = children[0]
    && children[0].kind === 'terminal'
    && children[0].token === 'TOKEN_new';

  let ctorMemberNode = children[1]
    && children[1].kind === 'nonterminal'
    && children[1].name === 'memberExpression'
    ? children[1]
    : null;
  let argsNode = children[2]
    && children[2].kind === 'nonterminal'
    && children[2].name === 'arguments'
    ? children[2]
    : null;

  if (startsWithNew && (!ctorMemberNode || !argsNode)) {
    for (const child of children) {
      if (!child || child.kind !== 'nonterminal') {
        continue;
      }
      if (!ctorMemberNode) {
        const candidateCtor = _ll().findFirstNonterminal(child, 'memberExpression');
        if (candidateCtor && candidateCtor !== node) {
          ctorMemberNode = candidateCtor;
        }
      }
      if (!argsNode) {
        const candidateArgs = _ll().findFirstNonterminal(child, 'arguments');
        if (candidateArgs) {
          argsNode = candidateArgs;
        }
      }
      if (ctorMemberNode && argsNode) {
        break;
      }
    }
  }

  const isNewCtor = Boolean(startsWithNew && ctorMemberNode && argsNode);

  if (!isNewCtor) {
    if (startsWithNew) {
      _ll().reportUnsupportedLowering(
        compileContext,
        'new-expression-unlowerable',
        'new expression does not match supported constructor call shape'
      );
      if (compileContext && compileContext.strictLowering) {
        _ll().err('unsupported lowering: new expression shape');
      }
    }
    return null;
  }

  const ctorPath = _ll().extractPathFromMemberExpression(ctorMemberNode, compileContext);
  const ctorBase = Array.isArray(ctorPath) && ctorPath.length > 0
    ? ctorPath.join('__')
    : _ll().findFirstIdentifierValue(ctorMemberNode);

  if (!ctorBase) {
    _ll().reportUnsupportedLowering(
      compileContext,
      'new-expression-unlowerable',
      'constructor base could not be resolved for new expression'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: new expression constructor base');
    }
    return null;
  }

  if (compileContext && compileContext.atomicsPlan && compileContext.atomicsPlan.enabled) {
    const newArgList = argsNode ? ((argsNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null) : null;
    const argExprs = newArgList ? _ll().collectArgumentExpressions(newArgList) : [];
    if (ctorBase === 'SharedArrayBuffer') {
      const lenExpr = argExprs.length >= 1 ? _ll().lowerExpressionValue(argExprs[0], compileContext) : '0';
      return `__maia_sab_new((int)(${lenExpr !== null ? lenExpr : '0'}))`;
    }
    if (Object.prototype.hasOwnProperty.call(_ll().atomics.TYPED_ARRAY_SPECS, ctorBase)) {
      const spec = _ll().atomics.TYPED_ARRAY_SPECS[ctorBase];
      if (argExprs.length === 0) {
        return `__maia_typed_array_from_len(0, ${spec.elemSize}, ${spec.isSigned})`;
      }
      const a0 = _ll().lowerExpressionValue(argExprs[0], compileContext);
      const safeA0 = a0 !== null ? a0 : '0';
      if (argExprs.length === 1 && (/^\d+$/.test(safeA0.trim()) || _ll().inferExprType(argExprs[0], compileContext) === 'number')) {
        return `__maia_typed_array_from_len((int)(${safeA0}), ${spec.elemSize}, ${spec.isSigned})`;
      }
      const a1 = argExprs.length >= 2 ? _ll().lowerExpressionValue(argExprs[1], compileContext) : '0';
      const a2 = argExprs.length >= 3 ? _ll().lowerExpressionValue(argExprs[2], compileContext) : '0';
      return `__maia_typed_array_from_sab((void*)(${safeA0}), ${spec.elemSize}, ${spec.isSigned}, (int)(${a1 !== null ? a1 : '0'}), ${argExprs.length >= 3 ? 1 : 0}, (int)(${a2 !== null ? a2 : '0'}))`;
    }
  }

  if (ctorBase === 'RegExp') {
    const newArgList = argsNode ? ((argsNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null) : null;
    const argExprs = newArgList ? _ll().collectArgumentExpressions(newArgList) : [];
    const pat = argExprs.length >= 1 ? (_ll().lowerExpressionValue(argExprs[0], compileContext) || '""') : '""';
    const flags = argExprs.length >= 2 ? (_ll().lowerExpressionValue(argExprs[1], compileContext) || '""') : '""';
    if (compileContext) compileContext.regexUsed = true;
    return `__maiaregex__new((const char*)(${pat}), (const char*)(${flags}))`;
  }

  if (ctorBase === 'Promise' && compileContext && compileContext.promisePlan && compileContext.promisePlan.enabled) {
    const newArgList = argsNode ? ((argsNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null) : null;
    const argExprs = newArgList ? _ll().collectArgumentExpressions(newArgList) : [];
    const execExpr = argExprs.length >= 1 ? _ll().lowerExpressionValue(argExprs[0], compileContext) : '0';
    return `__maia_promise_new((void*)(${execExpr !== null ? execExpr : '0'}))`;
  }

  if (compileContext && compileContext.collectionsPlan && compileContext.collectionsPlan.enabled
    && (ctorBase === 'Set' || ctorBase === 'Map' || ctorBase === 'WeakSet' || ctorBase === 'WeakMap')) {
    const newArgList = argsNode ? ((argsNode.children || []).find((c) => c && c.kind === 'nonterminal' && c.name === 'argumentList') || null) : null;
    const argExprs = newArgList ? _ll().collectArgumentExpressions(newArgList) : [];
    if (!(ctorBase === 'WeakMap' && argExprs.length === 0)) {
      compileContext.runtimeFallbackHelpersUsed = true;
      const initExpr = argExprs.length >= 1 ? (_ll().lowerExpressionValue(argExprs[0], compileContext) || '0') : '0';
      if (ctorBase === 'Set' || ctorBase === 'WeakSet') {
        return `__maia_set_new((void*)(${initExpr}))`;
      }
      return `__maia_map_new((void*)(${initExpr}))`;
    }
  }

  const args = _ll().lowerArgumentsNode(argsNode, compileContext);
  if (compileContext && compileContext.topLevelClassNames && compileContext.topLevelClassNames.has(ctorBase)) {
    if (args && args.trim()) {
      if (!Array.isArray(compileContext._preludeStatements)) compileContext._preludeStatements = [];
      const tmpIdx = (compileContext._newClassTmpCount || 0) + 1;
      compileContext._newClassTmpCount = tmpIdx;
      const tmpVar = `__maia_new_${ctorBase}_${tmpIdx}`;
      compileContext._preludeStatements.push(`${ctorBase}* ${tmpVar} = new ${ctorBase}();`);
      compileContext._preludeStatements.push(`${_ll().getClassInitWrapperName(ctorBase)}(${tmpVar}, ${args});`);
      return `(long)(${tmpVar})`;
    }
    return `new ${ctorBase}()`;
  }
  return `__new__${ctorBase}(${args})`;
}

function extractObjectLiteralProperties(objectLiteralNode, compileContext = null) {
  if (!objectLiteralNode || objectLiteralNode.kind !== 'nonterminal' || objectLiteralNode.name !== 'objectLiteral') {
    return [];
  }

  const properties = [];
  for (const child of (objectLiteralNode.children || [])) {
    if (!child || child.kind !== 'nonterminal' || child.name !== 'propertyAssignment') {
      continue;
    }

    let propertyNameNode = (child.children || []).find(
      (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'propertyName'
    ) || null;
    if (!propertyNameNode) {
      propertyNameNode = _ll().findFirstNonterminal(child, 'propertyName');
    }
    let valueExprNode = (child.children || []).find(
      (candidate) => candidate
        && candidate.kind === 'nonterminal'
        && (
          candidate.name === 'functionExpression'
          || candidate.name === 'arrowFunction'
          || candidate.name === 'asyncArrowFunction'
          || candidate.name === 'asyncFunctionExpression'
        )
    ) || null;
    if (!valueExprNode) {
      valueExprNode = (child.children || []).find(
        (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'assignmentExpression'
      ) || null;
    }
    if (!valueExprNode) {
      valueExprNode = _ll().findFirstNonterminal(child, 'assignmentExpression');
    }
    if (!propertyNameNode || !valueExprNode) {
      const hasEllipsis = (child.children || []).some((c) => c && c.kind === 'terminal' && String(c.value || '').trim() === '...');
      if (!hasEllipsis) {
        const shorthandIdent = _ll().findFirstNonterminal(child, 'identifier') || _ll().findFirstNonterminal(child, 'identifierReference');
        const shorthandName = shorthandIdent ? _ll().findFirstIdentifierValue(shorthandIdent) : null;
        if (shorthandName) {
          properties.push({ key: shorthandName, valueExprNode: shorthandIdent, sourceNode: child });
          continue;
        }
      }
      continue;
    }

    const computedPropertyName = _ll().findFirstNonterminal(propertyNameNode, 'computedPropertyName');
    let key = null;
    if (computedPropertyName && _ll().iterators.isSymbolIteratorPropertyNameNode(computedPropertyName)) {
      key = '__maia_sym_iterator';
    } else if (computedPropertyName) {
      const keyExpressionNode = (computedPropertyName.children || []).find(
        (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'assignmentExpression'
      ) || _ll().findFirstNonterminal(computedPropertyName, 'assignmentExpression');
      let keyModel = keyExpressionNode && compileContext
        ? _ll().resolveStaticModelFromExpression(keyExpressionNode, computedPropertyName, compileContext)
        : _ll().resolveFlatStaticPrimitiveModel(keyExpressionNode);
      if (!keyModel && keyExpressionNode && compileContext) {
        const keyBindingName = _ll().findFirstIdentifierValue(keyExpressionNode);
        const keyInitializer = keyBindingName
          ? _ll().findBoundVariableInitializerExpressionAtNode(keyBindingName, computedPropertyName, compileContext)
          : null;
        keyModel = _ll().resolveFlatStaticPrimitiveModel(keyInitializer);
      }
      if (keyModel && (keyModel.kind === 'string' || keyModel.kind === 'number')) {
        key = String(keyModel.value);
      } else if (keyExpressionNode) {
        properties.push({ key: null, keyExprNode: keyExpressionNode, valueExprNode, sourceNode: child });
        continue;
      } else if (compileContext) {
        _ll().reportUnsupportedLowering(
          compileContext,
          'computed-object-property-unlowerable',
          'computed object property requires a static string or numeric key'
        );
      }
    } else {
      key = _ll().findFirstIdentifierValue(propertyNameNode);
      if (!key && propertyNameNode) {
        const strTok = _ll().findFirstTerminalByToken(propertyNameNode, 'StringLiteral');
        if (strTok && typeof strTok.value === 'string' && strTok.value.length >= 2) {
          key = strTok.value.slice(1, -1);
        }
      }
    }
    if (!key) {
      continue;
    }

    properties.push({ key, valueExprNode, sourceNode: child });
  }

  return properties;
}

function extractObjectLiteralOperations(objectLiteralNode, compileContext = null) {
  const properties = extractObjectLiteralProperties(objectLiteralNode, compileContext);
  const propertiesBySourceNode = new Map(properties.map((property) => [property.sourceNode, property]));
  const operations = [];

  for (const child of (objectLiteralNode.children || [])) {
    if (!child || child.kind !== 'nonterminal' || child.name !== 'propertyAssignment') {
      continue;
    }

    const spreadProperty = (child.children || []).find(
      (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'spreadProperty'
    ) || _ll().findFirstNonterminal(child, 'spreadProperty');
    if (spreadProperty) {
      const valueExprNode = (spreadProperty.children || []).find(
        (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'assignmentExpression'
      ) || _ll().findFirstNonterminal(spreadProperty, 'assignmentExpression');
      if (valueExprNode) {
        operations.push({ kind: 'spread', valueExprNode });
      } else {
        _ll().reportUnsupportedLowering(
          compileContext,
          'object-spread-unlowerable',
          'object spread property has no value expression'
        );
      }
      continue;
    }

    const property = propertiesBySourceNode.get(child);
    if (property) {
      operations.push({ kind: 'property', ...property });
    }
  }

  return operations;
}

function lowerObjectLiteralValue(objectLiteralNode, compileContext) {
  if (!objectLiteralNode || objectLiteralNode.kind !== 'nonterminal' || objectLiteralNode.name !== 'objectLiteral') {
    _ll().reportUnsupportedLowering(
      compileContext,
      'object-literal-unlowerable',
      'object literal node is missing, malformed, or unexpected kind'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: object literal node shape');
    }
    return null;
  }

  const properties = extractObjectLiteralProperties(objectLiteralNode, compileContext);
  const operations = extractObjectLiteralOperations(objectLiteralNode, compileContext);
  const propertyAssignmentCount = (objectLiteralNode.children || []).filter(
    (child) => child && child.kind === 'nonterminal' && child.name === 'propertyAssignment'
  ).length;

  if (propertyAssignmentCount > 0 && properties.length === 0) {
    _ll().reportUnsupportedLowering(
      compileContext,
      'object-literal-unlowerable',
      'object literal contains propertyAssignment entries that could not be resolved'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: object literal propertyAssignment resolution');
    }
  }

  if (operations.length === 0) {
    return '__maia_obj_literal0()';
  }

  if (operations.some((operation) => operation.kind === 'spread') || properties.length > 4) {
    // Builders preserve source-order overwrite semantics for spreads and large literals.
    let chain = '__maia_obj_builder_begin()';
    for (const operation of operations) {
      if (operation.kind === 'spread') {
        const loweredValue = lowerRequiredExpressionValue(
          operation.valueExprNode,
          compileContext,
          'object-spread-unlowerable',
          'object spread value expression'
        );
        chain = `__maia_obj_builder_spread(${chain}, (void*)(${loweredValue}))`;
        continue;
      }
      const property = operation;
      const keyLiteral = property.keyExprNode ? `(char*)(${_ll().lowerExpressionValue(property.keyExprNode, compileContext) || '""'})` : `(char*)${_ll().staticStringLiteralCpp(property.key)}`;
      const loweredValue = lowerRequiredExpressionValue(
        property.valueExprNode,
        compileContext,
        'object-literal-value-unlowerable',
        `object literal property '${property.key}' value expression`
      );
      chain = `__maia_obj_builder_set_key(${chain}, ${keyLiteral}, (long)(${loweredValue}))`;
    }
    return `__maia_obj_builder_end(${chain})`;
  }

  const args = [];
  for (const property of properties) {
    const keyLiteral = property.keyExprNode ? `(char*)(${_ll().lowerExpressionValue(property.keyExprNode, compileContext) || '""'})` : `(char*)${_ll().staticStringLiteralCpp(property.key)}`;
    const loweredValue = lowerRequiredExpressionValue(
      property.valueExprNode,
      compileContext,
      'object-literal-value-unlowerable',
      `object literal property '${property.key}' value expression`
    );
    args.push(`${keyLiteral}, (long)(${loweredValue})`);
  }

  return `__maia_obj_literal${properties.length}(${args.join(', ')})`;
}

function extractArrayLiteralElements(arrayLiteralNode) {
  if (!arrayLiteralNode || arrayLiteralNode.kind !== 'nonterminal' || arrayLiteralNode.name !== 'arrayLiteral') {
    return {
      values: [],
      operations: [],
      hasSpread: false,
      hasElision: false
    };
  }

  const children = arrayLiteralNode.children || [];
  const values = [];
  const operations = [];
  let hasSpread = false;
  let hasElision = false;
  let previousSignificant = null;

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (!child) {
      continue;
    }

    if (child.kind === 'terminal' && child.token === 'TOKEN__2C_') {
      if (previousSignificant === 'comma' || previousSignificant === 'open') {
        const hasFollowingElement = children.slice(i + 1).some(
          (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'arrayElement'
        );
        if (hasFollowingElement) {
          hasElision = true;
          operations.push({ kind: 'hole' });
        }
      }
      previousSignificant = 'comma';
      continue;
    }

    if (child.kind === 'terminal' && child.token === 'TOKEN__5B_') {
      previousSignificant = 'open';
      continue;
    }

    if (child.kind === 'terminal' && child.token === 'TOKEN__5D_') {
      previousSignificant = 'close';
      continue;
    }

    if (child.kind !== 'nonterminal' || child.name !== 'arrayElement') {
      continue;
    }

    let spreadElement = (child.children || []).find(
      (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'spreadElement'
    ) || null;
    if (!spreadElement) {
      spreadElement = _ll().findFirstNonterminal(child, 'spreadElement');
    }
    if (spreadElement) {
      hasSpread = true;
      let spreadValue = (spreadElement.children || []).find(
        (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'assignmentExpression'
      ) || null;
      if (!spreadValue) {
        spreadValue = _ll().findFirstNonterminal(spreadElement, 'assignmentExpression');
      }
      operations.push({ kind: 'spread', valueExprNode: spreadValue || null });
      previousSignificant = 'element';
      continue;
    }

    let assignmentExpression = (child.children || []).find(
      (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'assignmentExpression'
    ) || null;
    if (!assignmentExpression) {
      assignmentExpression = _ll().findFirstNonterminal(child, 'assignmentExpression');
    }
    if (assignmentExpression) {
      values.push(assignmentExpression);
      operations.push({ kind: 'value', valueExprNode: assignmentExpression });
      previousSignificant = 'element';
    }
  }

  return {
    values,
    operations,
    hasSpread,
    hasElision
  };
}

function lowerArrayStorageValue(exprNode, compileContext) {
  let loweredValue = '0';
  if (exprNode) {
    loweredValue = lowerRequiredExpressionValue(
      exprNode,
      compileContext,
      'array-element-unlowerable',
      'array element expression'
    );
  }

  if (!compileContext) {
    return `(long)(${loweredValue})`;
  }

  if (!Array.isArray(compileContext._preludeStatements)) {
    compileContext._preludeStatements = [];
  }
  if (compileContext._arrayValueTempCount === undefined) {
    compileContext._arrayValueTempCount = 0;
  }

  if (/__maia_(?:arr_literal|arr_builder_end|obj_literal|obj_builder_end)/.test(loweredValue)) {
    const tempIndex = compileContext._arrayValueTempCount | 0;
    compileContext._arrayValueTempCount = tempIndex + 1;
    const tempName = `__maia_arr_value_tmp${tempIndex | 0}`;
    compileContext._preludeStatements.push(`void* ${tempName} = (void*)(${loweredValue});`);
    return `(long)(${tempName})`;
  }

  return `(long)(${loweredValue})`;
}

function lowerAdvancedArrayLiteralValue(arrayInfo, compileContext) {
  if (!arrayInfo || !Array.isArray(arrayInfo.operations) || !Array.isArray(arrayInfo.values)) {
    _ll().reportUnsupportedLowering(
      compileContext,
      'array-literal-unlowerable',
      'advanced array literal info is missing or malformed'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: advanced array literal info shape');
    }
    return null;
  }

  if (compileContext) {
    if (!Array.isArray(compileContext._preludeStatements)) {
      compileContext._preludeStatements = [];
    }
    if (compileContext._arrayBuilderTempCount === undefined) {
      compileContext._arrayBuilderTempCount = 0;
    }
    const startTempIndex = compileContext._arrayBuilderTempCount | 0;
    compileContext._arrayBuilderTempCount = startTempIndex + 1;
    let currentTempName = `__maia_arr_builder_tmp${startTempIndex | 0}`;
    compileContext._preludeStatements.push(`void* ${currentTempName} = __maia_arr_builder_begin();`);

    for (const operation of (arrayInfo.operations || [])) {
      const nextTempIndex = compileContext._arrayBuilderTempCount | 0;
      compileContext._arrayBuilderTempCount = nextTempIndex + 1;
      const nextTempName = `__maia_arr_builder_tmp${nextTempIndex | 0}`;
      if (operation.kind === 'hole') {
        compileContext._preludeStatements.push(`void* ${nextTempName} = __maia_arr_builder_push_hole(${currentTempName});`);
        currentTempName = nextTempName;
        continue;
      }

      if (operation.kind === 'spread') {
        const loweredSpread = operation.valueExprNode
          ? lowerRequiredExpressionValue(
            operation.valueExprNode,
            compileContext,
            'array-spread-unlowerable',
            'array spread expression'
          )
          : 'nullptr';
        compileContext._preludeStatements.push(`void* ${nextTempName} = __maia_arr_builder_spread(${currentTempName}, (void*)(${loweredSpread}));`);
        currentTempName = nextTempName;
        continue;
      }

      let loweredValue = '';
      loweredValue = lowerArrayStorageValue(operation.valueExprNode, compileContext);
      compileContext._preludeStatements.push(`void* ${nextTempName} = __maia_arr_builder_push_value(${currentTempName}, ${loweredValue});`);
      currentTempName = nextTempName;
    }

    return `__maia_arr_builder_end(${currentTempName})`;
  }

  let chain = '__maia_arr_builder_begin()';

  for (const operation of (arrayInfo.operations || [])) {
    if (operation.kind === 'hole') {
      chain = `__maia_arr_builder_push_hole(${chain})`;
      continue;
    }

    if (operation.kind === 'spread') {
      const loweredSpread = operation.valueExprNode
        ? lowerRequiredExpressionValue(
          operation.valueExprNode,
          compileContext,
          'array-spread-unlowerable',
          'array spread expression'
        )
        : 'nullptr';
      chain = `__maia_arr_builder_spread(${chain}, (void*)(${loweredSpread}))`;
      continue;
    }

    let loweredValue = '';
    loweredValue = lowerArrayStorageValue(operation.valueExprNode, compileContext);
    chain = `__maia_arr_builder_push_value(${chain}, ${loweredValue})`;
  }

  return `__maia_arr_builder_end(${chain})`;
}

function takePreludeStatements(compileContext, indent = '  ') {
  if (!compileContext || !Array.isArray(compileContext._preludeStatements) || compileContext._preludeStatements.length === 0) {
    return [];
  }
  const statements = compileContext._preludeStatements.splice(0);
  return statements.map((statement) => `${indent}${statement}`);
}

function beginDeferredPromiseQueueScope(compileContext) {
  if (!compileContext) {
    return;
  }
  compileContext._deferredPromiseMicrotasks = [];
  compileContext._deferredPromiseTimers = [];
}

function enqueueDeferredPromiseStatement(compileContext, scheduleKind, statement) {
  if (!compileContext || !statement) {
    return;
  }
  if (!Array.isArray(compileContext._deferredPromiseMicrotasks) || !Array.isArray(compileContext._deferredPromiseTimers)) {
    beginDeferredPromiseQueueScope(compileContext);
  }
  if (scheduleKind === 'timer') {
    compileContext._deferredPromiseTimers.push(statement);
    return;
  }
  compileContext._deferredPromiseMicrotasks.push(statement);
}

function takeDeferredPromiseStatements(compileContext, indent = '  ') {
  if (!compileContext) {
    return [];
  }
  const microtasks = Array.isArray(compileContext._deferredPromiseMicrotasks)
    ? compileContext._deferredPromiseMicrotasks.splice(0)
    : [];
  const timers = Array.isArray(compileContext._deferredPromiseTimers)
    ? compileContext._deferredPromiseTimers.splice(0)
    : [];
  return microtasks.concat(timers).map((statement) => `${indent}${statement}`);
}

function resetStatementLoweringState(compileContext) {
  if (!compileContext) {
    return;
  }
  compileContext._preludeStatements = [];
  compileContext._consoleConcatExprCache = new Map();
  compileContext._consoleConcatPieceCache = new Map();
}

function lowerArrayLiteralValue(arrayLiteralNode, compileContext) {
  if (!arrayLiteralNode || arrayLiteralNode.kind !== 'nonterminal' || arrayLiteralNode.name !== 'arrayLiteral') {
    _ll().reportUnsupportedLowering(
      compileContext,
      'array-literal-unlowerable',
      'array literal node is missing, malformed, or unexpected kind'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: array literal node shape');
    }
    return null;
  }

  const arrayInfo = extractArrayLiteralElements(arrayLiteralNode);
  const arrayElementCount = (arrayLiteralNode.children || []).filter(
    (child) => child && child.kind === 'nonterminal' && child.name === 'arrayElement'
  ).length;

  if (arrayElementCount > 0 && arrayInfo.operations.length === 0) {
    _ll().reportUnsupportedLowering(
      compileContext,
      'array-literal-unlowerable',
      'array literal contains arrayElement entries that could not be resolved'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: array literal arrayElement resolution');
    }
  }

  const elements = arrayInfo.values;
  const hasNestedAggregateElement = elements.some((element) => Boolean(
    _ll().findFirstNonterminal(element, 'arrayLiteral') || _ll().findFirstNonterminal(element, 'objectLiteral')
  ));

  const lowerArrayStorageValue = (exprNode) => {
    const lowered = lowerRequiredExpressionValue(
      exprNode,
      compileContext,
      'array-element-unlowerable',
      'array literal element expression'
    );

    if (!compileContext) {
      return `(long)(${lowered})`;
    }

    if (!Array.isArray(compileContext._preludeStatements)) {
      compileContext._preludeStatements = [];
    }
    if (compileContext._arrayValueTempCount === undefined) {
      compileContext._arrayValueTempCount = 0;
    }

    if (/__maia_(?:arr_literal|arr_builder_end|obj_literal|obj_builder_end)/.test(lowered)) {
      const tempIndex = compileContext._arrayValueTempCount | 0;
      compileContext._arrayValueTempCount = tempIndex + 1;
      const tempName = `__maia_arr_value_tmp${tempIndex | 0}`;
      compileContext._preludeStatements.push(`void* ${tempName} = (void*)(${lowered});`);
      return `(long)(${tempName})`;
    }

    return `(long)(${lowered})`;
  };

  if (!arrayInfo.hasSpread && !arrayInfo.hasElision && elements.length === 0) {
    return '__maia_arr_literal0()';
  }

  if (!arrayInfo.hasSpread && !arrayInfo.hasElision && !hasNestedAggregateElement && elements.length <= 4) {
    const args = elements.map((element) => lowerArrayStorageValue(element));

    return `__maia_arr_literal${elements.length}(${args.join(', ')})`;
  }

  return lowerAdvancedArrayLiteralValue(arrayInfo, compileContext);
}

function extractLambdaParameterNames(node) {
  if (!node || node.kind !== 'nonterminal') {
    return [];
  }

  const names = [];

  if (node.name === 'arrowFunction') {
    const arrowParams = (node.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'arrowFunctionParameters'
    );
    if (!arrowParams) {
      return names;
    }

    const directIdentifier = (arrowParams.children || []).find(
      (child) => child
        && child.kind === 'nonterminal'
        && (child.name === 'identifier' || child.name === 'identifierReference')
    );
    if (directIdentifier) {
      const id = _ll().findFirstIdentifierValue(directIdentifier);
      if (id) {
        names.push(id);
      }
      return names;
    }

    const formalList = (arrowParams.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'formalParameterList'
    );
    if (!formalList) {
      return names;
    }

    _ll().walk(formalList, (candidate) => {
      if (!candidate || candidate.kind !== 'nonterminal' || candidate.name !== 'formalParameter') {
        return;
      }
      if (_ll().findFirstNonterminal(candidate, 'arrayBindingPattern') || _ll().findFirstNonterminal(candidate, 'objectBindingPattern')) {
        names.push(`__maia_param_${names.length}`);
        return;
      }
      const id = _ll().findFirstIdentifierValue(candidate);
      if (id) {
        names.push(id);
      }
    });
    return names;
  }

  if (node.name === 'asyncArrowFunction') {
    const bindingIdentifier = (node.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'asyncArrowBindingIdentifier'
    );
    if (bindingIdentifier) {
      const id = _ll().findFirstIdentifierValue(bindingIdentifier);
      if (id) {
        names.push(id);
      }
      return names;
    }

    const formalList = (node.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'formalParameterList'
    );
    if (!formalList) {
      return names;
    }

    _ll().walk(formalList, (candidate) => {
      if (!candidate || candidate.kind !== 'nonterminal' || candidate.name !== 'formalParameter') {
        return;
      }
      if (_ll().findFirstNonterminal(candidate, 'arrayBindingPattern') || _ll().findFirstNonterminal(candidate, 'objectBindingPattern')) {
        names.push(`__maia_param_${names.length}`);
        return;
      }
      const id = _ll().findFirstIdentifierValue(candidate);
      if (id) {
        names.push(id);
      }
    });
  }

  return names;
}

function extractFormalParameterDestructurings(node) {
  if (!node || node.kind !== 'nonterminal') {
    return [];
  }
  const container = node.name === 'arrowFunction'
    ? (node.children || []).find((child) => child && child.kind === 'nonterminal' && child.name === 'arrowFunctionParameters')
    : node;
  const formalList = container ? _ll().findFirstNonterminal(container, 'formalParameterList') : null;
  if (!formalList) {
    return [];
  }
  const destructurings = [];
  let paramIndex = 0;
  _ll().walk(formalList, (candidate) => {
    if (!candidate || candidate.kind !== 'nonterminal' || candidate.name !== 'formalParameter') {
      return;
    }
    const arrayPattern = _ll().findFirstNonterminal(candidate, 'arrayBindingPattern');
    const objectPattern = arrayPattern ? null : _ll().findFirstNonterminal(candidate, 'objectBindingPattern');
    if (arrayPattern) {
      const arrayBindings = _ll().extractSimpleArrayBindingEntries(arrayPattern);
      if (arrayBindings && arrayBindings.length > 0) {
        destructurings.push({ paramName: `__maia_param_${paramIndex}`, arrayBindings, objectBindings: null });
      }
    } else if (objectPattern) {
      const objectBindings = _ll().extractSimpleObjectBindingEntries(objectPattern);
      if (objectBindings && objectBindings.length > 0) {
        destructurings.push({ paramName: `__maia_param_${paramIndex}`, arrayBindings: null, objectBindings });
      }
    }
    paramIndex += 1;
  });
  return destructurings;
}

function extractLambdaParameterDefaultExpressions(node) {
  if (!node || node.kind !== 'nonterminal') {
    return [];
  }
  const parameterContainer = node.name === 'arrowFunction'
    ? (node.children || []).find((child) => child && child.kind === 'nonterminal' && child.name === 'arrowFunctionParameters')
    : (node.name === 'asyncArrowFunction' ? node : null);
  const formalList = parameterContainer
    ? _ll().findFirstNonterminal(parameterContainer, 'formalParameterList')
    : null;
  if (!formalList) {
    return [];
  }
  const defaults = [];
  _ll().walk(formalList, (candidate) => {
    if (!candidate || candidate.kind !== 'nonterminal' || candidate.name !== 'formalParameter') {
      return;
    }
    const initializer = _ll().findFirstNonterminal(candidate, 'initializer');
    defaults.push(initializer ? _ll().findFirstNonterminal(initializer, 'assignmentExpression') : null);
  });
  return defaults;
}

function extractLambdaBodyNode(node) {
  if (!node || node.kind !== 'nonterminal') {
    return null;
  }

  if (node.name === 'arrowFunction') {
    return (node.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'arrowFunctionBody'
    ) || null;
  }

  if (node.name === 'asyncArrowFunction') {
    return (node.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'asyncConciseBody'
    ) || null;
  }

  return null;
}

function collectAvailableLambdaCaptureNames(node, compileContext) {
  const available = new Set();
  const path = compileContext && compileContext.tree ? _ll().findNodePath(compileContext.tree, node) : [];

  if (path.length === 0) {
    return available;
  }

  for (let i = path.length - 2; i >= 0; i -= 1) {
    const ancestor = path[i];
    if (!ancestor || ancestor.kind !== 'nonterminal') {
      continue;
    }

    if (ancestor.name === 'arrowFunction' || ancestor.name === 'asyncArrowFunction') {
      for (const name of extractLambdaParameterNames(ancestor)) {
        if (!available.has(name)) {
          available.add(name);
        }
      }
      continue;
    }

    if (ancestor.name === 'functionBody' || ancestor.name === 'asyncFunctionBody' || ancestor.name === 'block') {
      for (const statementNode of _ll().extractStatementsFromScopeContainer(ancestor)) {
        if (_ll().nodeContainsTarget(statementNode, node)) {
          break;
        }
        for (const name of _ll().collectBindingNamesFromStatement(statementNode)) {
          if (!available.has(name)) {
            available.add(name);
          }
        }
      }
      continue;
    }

    if (ancestor.name === 'functionDeclaration' || ancestor.name === 'asyncFunctionDeclaration' || ancestor.name === 'methodDefinition') {
      for (const name of _ll().extractFormalParameterNamesFromNode(ancestor)) {
        if (!available.has(name)) {
          available.add(name);
        }
      }
      break;
    }
  }

  return available;
}

function collectLambdaCaptureNames(node, compileContext) {
  if (!compileContext || !compileContext.topLevelBindingNames) {
    return [];
  }

  const params = new Set(extractLambdaParameterNames(node));
  const captures = [];
  const seen = new Set();
  const bodyNode = extractLambdaBodyNode(node);
  const availableCaptureNames = collectAvailableLambdaCaptureNames(node, compileContext);

  function addCaptureName(name) {
    if (!name || seen.has(name) || params.has(name) || compileContext.localFunctionNames.has(name)) {
      return;
    }
    seen.add(name);
    captures.push(name);
  }

  function visit(current) {
    if (!current || current.kind !== 'nonterminal') {
      return;
    }

    if (current !== node && (current.name === 'arrowFunction' || current.name === 'asyncArrowFunction')) {
      return;
    }

    if (current.name === 'propertyName' || current.name === 'propertyIdentifierName') {
      return;
    }

    if (current.name === 'bindingIdentifier') {
      return;
    }

    if (current.name === 'identifier') {
      const name = _ll().findFirstIdentifierValue(current);
      if (!name || seen.has(name) || params.has(name) || compileContext.localFunctionNames.has(name)) {
        return;
      }

      if (availableCaptureNames.has(name) || compileContext.topLevelBindingNames.has(name)) {
        addCaptureName(name);
      }
      return;
    }

    for (const child of (current.children || [])) {
      if (child && child.kind === 'nonterminal') {
        visit(child);
      }
    }
  }

  if (bodyNode) {
    visit(bodyNode);
  }

  return captures;
}

function getLambdaRuntimeHookName(arity, captureCount, isAsync) {
  const safeArity = Number(arity) || 0;
  const safeCaptureCount = Number(captureCount) || 0;
  const prefix = isAsync ? '__maia_async_lambda' : '__maia_lambda';
  if (safeCaptureCount > 0) {
    return `${prefix}${safeArity}_capture${safeCaptureCount}`;
  }
  return `${prefix}${safeArity}`;
}

function getLambdaRuntimeFunctionId(arity, captureCount, isAsync) {
  const safeArity = Number(arity) || 0;
  const safeCaptureCount = Number(captureCount) || 0;
  return (isAsync ? 1000000 : 0) + (safeArity * 1000) + safeCaptureCount;
}

function lowerArrowFunctionValue(arrowNode, isAsync = false, compileContext = null) {
  const expectedNodeName = isAsync ? 'asyncArrowFunction' : 'arrowFunction';
  if (!arrowNode || arrowNode.kind !== 'nonterminal' || arrowNode.name !== expectedNodeName) {
    _ll().reportUnsupportedLowering(
      compileContext,
      'arrow-function-unlowerable',
      `${expectedNodeName} node is missing, malformed, or unexpected kind`
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err(`unsupported lowering: ${expectedNodeName} node shape`);
    }
    return null;
  }

  const inlineSymbol = !isAsync && compileContext && compileContext.inlineFunctionExpressionSymbols
    ? compileContext.inlineFunctionExpressionSymbols.get(arrowNode)
    : null;
  if (inlineSymbol) {
    return inlineSymbol;
  }

  const params = extractLambdaParameterNames(arrowNode);
  const arity = Number(params.length);
  const captures = collectLambdaCaptureNames(arrowNode, compileContext);
  const hookName = getLambdaRuntimeHookName(arity, captures.length, isAsync);
  let hookCall;
  if (captures.length > 0) {
    const captureArgs = captures.map((name) => `(int)(${_ll().lowerIdentifierValue(name, compileContext)})`).join(', ');
    hookCall = `${hookName}(${captureArgs})`;
  } else {
    hookCall = `${hookName}()`;
  }

  const closureScope = compileContext && compileContext.closurePlan && compileContext.closurePlan.scopesByNode
    ? compileContext.closurePlan.scopesByNode.get(arrowNode)
    : null;
  if (closureScope && closureScope.isClosure) {
    const { preLines, envExpr } = _ll().closures.emitClosureCaptureEnvCode(closureScope, null, compileContext);
    if (compileContext._deferClosureBindForVarDecl) {
      compileContext._pendingClosureBind = {
        fnId: closureScope.fnId,
        preLines,
        envExpr
      };
      return hookCall;
    }
    if (preLines.length > 0) {
      if (!Array.isArray(compileContext._preludeStatements)) {
        compileContext._preludeStatements = [];
      }
      compileContext._preludeStatements.push(...preLines);
    }
    return `__maia_closure_alloc_from_hook(${hookCall}, ${closureScope.fnId}, ${arity}, ${isAsync ? 1 : 0}, ${envExpr})`;
  }

  return hookCall;
}

function normalizeJsStringLiteralForCpp(raw = '') {
  if (!raw) {
    return null;
  }
  const rawStr = String(raw);
  if (rawStr.length < 2) {
    return null;
  }

  const quoteCode = rawStr.charCodeAt(0);
  if ((quoteCode !== 34 && quoteCode !== 39) || rawStr.charCodeAt(rawStr.length - 1) !== quoteCode) {
    return null;
  }

  let decoded = '';
  for (let i = 1; i < rawStr.length - 1; i += 1) {
    const chCode = rawStr.charCodeAt(i);
    if (chCode !== 92) {
      decoded += rawStr.slice(i, i + 1);
      continue;
    }

    if (i + 1 >= rawStr.length - 1) {
      decoded += '\\';
      break;
    }

    const esc = rawStr.slice(i + 1, i + 2);
    i += 1;
    if (esc === 'n') { decoded += '\n'; continue; }
    if (esc === 'r') { decoded += '\r'; continue; }
    if (esc === 't') { decoded += '\t'; continue; }
    if (esc === 'b') { decoded += '\b'; continue; }
    if (esc === 'f') { decoded += '\f'; continue; }
    if (esc === 'v') { decoded += '\v'; continue; }
    if (esc === '0') { decoded += '\0'; continue; }
    if (esc === '\\') { decoded += '\\'; continue; }
    if (esc === '\'') { decoded += '\''; continue; }
    if (esc === '"') { decoded += '"'; continue; }
    if (esc === '`') { decoded += '`'; continue; }

    if (esc === 'x' && i + 2 < rawStr.length - 1) {
      const hex = rawStr.slice(i + 1, i + 3);
      const code = Number.parseInt(hex, 16);
      if (!Number.isNaN(code)) {
        decoded += String.fromCharCode(code);
        i += 2;
        continue;
      }
    }

    if (esc === 'u' && i + 4 < rawStr.length - 1) {
      const hex = rawStr.slice(i + 1, i + 5);
      const code = Number.parseInt(hex, 16);
      if (!Number.isNaN(code)) {
        decoded += String.fromCharCode(code);
        i += 4;
        continue;
      }
    }

    decoded += esc;
  }

  return String(_ll().staticStringLiteralCpp(decoded));
}

function lowerLiteralValue(node, compileContext) {
  if (!node || node.kind !== 'nonterminal' || node.name !== 'literal') {
    _ll().reportUnsupportedLowering(
      compileContext,
      'literal-expression-unlowerable',
      'literal node is missing, malformed, or unexpected kind'
    );
    if (compileContext && compileContext.strictLowering) {
      _ll().err('unsupported lowering: literal node shape');
    }
    return null;
  }

  for (const child of (node.children || [])) {
    if (child.kind === 'terminal' && (child.token === 'RegularExpressionLiteral' || String(child.value || '').startsWith('/'))) {
      const raw = String(child.value || '');
      const lastSlash = raw.lastIndexOf('/');
      const pattern = lastSlash > 0 ? raw.slice(1, lastSlash) : raw;
      const flags = lastSlash > 0 ? raw.slice(lastSlash + 1) : '';
      if (compileContext) compileContext.regexUsed = true;
      return `__maiaregex__new(${_ll().staticStringLiteralCpp(pattern)}, ${_ll().staticStringLiteralCpp(flags)})`;
    }
    if (child.kind !== 'nonterminal') { continue; }
    if (child.name === 'regularExpressionLiteral') {
      const t = (child.children || []).find((c) => c && c.kind === 'terminal');
      if (t) {
        const raw = String(t.value || '');
        const lastSlash = raw.lastIndexOf('/');
        const pattern = lastSlash > 0 ? raw.slice(1, lastSlash) : raw;
        const flags = lastSlash > 0 ? raw.slice(lastSlash + 1) : '';
        if (compileContext) compileContext.regexUsed = true;
        return `__maiaregex__new(${_ll().staticStringLiteralCpp(pattern)}, ${_ll().staticStringLiteralCpp(flags)})`;
      }
    }
    if (child.name === 'stringLiteral') {
      const t = (child.children || []).find((c) => c.kind === 'terminal' && c.token === 'StringLiteral');
      if (!t) {
        _ll().reportUnsupportedLowering(
          compileContext,
          'literal-expression-unlowerable',
          'string literal terminal token could not be resolved'
        );
        if (compileContext && compileContext.strictLowering) {
          _ll().err('unsupported lowering: string literal token');
        }
        return null;
      }
      return normalizeJsStringLiteralForCpp(String(t.value || '')) || t.value;
    }
    if (child.name === 'numericLiteral') {
      const t = (child.children || []).find((c) => c.kind === 'terminal');
      if (!t) {
        _ll().reportUnsupportedLowering(
          compileContext,
          'literal-expression-unlowerable',
          'numeric literal terminal token could not be resolved'
        );
        if (compileContext && compileContext.strictLowering) {
          _ll().err('unsupported lowering: numeric literal token');
        }
        return null;
      }
      return t.value;
    }
    if (child.name === 'nullLiteral') { return '0'; }
    if (child.name === 'booleanLiteral') {
      const t = (child.children || []).find((c) => c.kind === 'terminal');
      if (!t) {
        _ll().reportUnsupportedLowering(
          compileContext,
          'literal-expression-unlowerable',
          'boolean literal terminal token could not be resolved'
        );
        if (compileContext && compileContext.strictLowering) {
          _ll().err('unsupported lowering: boolean literal token');
        }
        return null;
      }
      return t.value;
    }
    if (child.name === 'objectLiteral') {
      return lowerObjectLiteralValue(child, compileContext);
    }
    if (child.name === 'arrayLiteral') {
      return lowerArrayLiteralValue(child, compileContext);
    }
  }
  _ll().reportUnsupportedLowering(
    compileContext,
    'literal-expression-unlowerable',
    'literal expression could not be matched to a supported literal kind'
  );
  if (compileContext && compileContext.strictLowering) {
    _ll().err('unsupported lowering: literal expression');
  }
  return null;
}



function createLiteralLambdaLowering(deps) {
  _llDeps = deps;
  return {
    collectConsoleConcatExpressionPieces,
    lowerConsoleConcatPieceAsCString,
    tryLowerConsoleLogConcatExpression,
    lowerRequiredExpressionValue,
    lowerConsoleLogArgumentExpression,
    lowerConsoleLogCallArguments,
    lowerConditionalExpressionValue,
    lowerMemberExpressionNewCallValue,
    extractObjectLiteralProperties,
    extractObjectLiteralOperations,
    lowerObjectLiteralValue,
    extractArrayLiteralElements,
    lowerAdvancedArrayLiteralValue,
    takePreludeStatements,
    beginDeferredPromiseQueueScope,
    enqueueDeferredPromiseStatement,
    takeDeferredPromiseStatements,
    resetStatementLoweringState,
    lowerArrayLiteralValue,
    extractLambdaParameterNames,
    extractFormalParameterDestructurings,
    extractLambdaParameterDefaultExpressions,
    extractLambdaBodyNode,
    collectAvailableLambdaCaptureNames,
    collectLambdaCaptureNames,
    getLambdaRuntimeHookName,
    getLambdaRuntimeFunctionId,
    lowerArrowFunctionValue,
    normalizeJsStringLiteralForCpp,
    lowerLiteralValue
  };
}

module.exports = { createLiteralLambdaLowering };
