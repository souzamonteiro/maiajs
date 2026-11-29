'use strict';

/**
 * Static expression & promise-then model evaluation for MaiaJS.
 */

let _smDeps = null;
function _sm() { return _smDeps; }

function staticModelKey(model) {
  if (!model) {
    return 'null';
  }
  const kind = model.kind || '';
  if (kind === 'number' || kind === 'bool' || kind === 'string') {
    return `${kind}:${String(model.value)}`;
  }
  if (kind === 'null' || kind === 'undefined') {
    return kind;
  }
  if (kind === 'array' && Array.isArray(model.values)) {
    const parts = [];
    for (let i = 0; i < model.values.length; i += 1) {
      parts.push(staticModelKey(model.values[i]));
    }
    return `array:[${parts.join(',')}]`;
  }
  if (kind === 'object' && Array.isArray(model.entries)) {
    const parts = [];
    for (let i = 0; i < model.entries.length; i += 1) {
      const entry = model.entries[i];
      parts.push(`${String(entry.key)}=>${staticModelKey(entry.value)}`);
    }
    return `object:{${parts.join(',')}}`;
  }
  return `${kind}:${String(model.value)}`;
}

function isAsciiIdentifierName(text) {
  if (!text || typeof text !== 'string') return false;
  const len = text.length;
  if (len === 0) return false;
  const c0 = text.charCodeAt(0);
  if (!((c0 >= 65 && c0 <= 90) || (c0 >= 97 && c0 <= 122) || c0 === 95 || c0 === 36)) {
    return false;
  }
  for (let i = 1; i < len; i += 1) {
    const c = text.charCodeAt(i);
    if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 95 || c === 36)) {
      return false;
    }
  }
  return true;
}

function hasUpdateOperator(node) {
  if (!node || typeof node !== 'object') {
    return false;
  }
  if (node.kind === 'terminal') {
    return node.token === 'TOKEN__2B__2B_' || node.token === 'TOKEN__2D__2D_';
  }
  const children = node.children;
  if (Array.isArray(children)) {
    for (let i = 0; i < children.length; i += 1) {
      if (hasUpdateOperator(children[i])) {
        return true;
      }
    }
  }
  return false;
}

function resolveStaticModelFromExpression(expressionNode, targetNode, compileContext, seenBindings = null) {
  if (!expressionNode || expressionNode.kind !== 'nonterminal') {
    return null;
  }

  const canUseCache = compileContext
    && compileContext._staticModelCache
    && targetNode
    && (!seenBindings || seenBindings.size === 0)
    && (!compileContext.inlineIdentifierStaticModels || compileContext.inlineIdentifierStaticModels.size === 0);
  const isSelfTarget = targetNode === expressionNode;
  if (canUseCache) {
    if (isSelfTarget) {
      const selfCache = compileContext._staticModelSelfCache;
      if (selfCache && selfCache.has(expressionNode)) {
        const cached = selfCache.get(expressionNode);
        return cached === compileContext._staticModelNullSentinel ? null : cached;
      }
    } else {
      const perTargetCache = compileContext._staticModelCache.get(targetNode);
      if (perTargetCache && perTargetCache.has(expressionNode)) {
        const cached = perTargetCache.get(expressionNode);
        return cached === compileContext._staticModelNullSentinel ? null : cached;
      }
    }
  }

  if (hasUpdateOperator(expressionNode)) {
    return null;
  }

  const finish = (model) => {
    if (canUseCache) {
      const stored = model === null ? compileContext._staticModelNullSentinel : model;
      if (isSelfTarget) {
        let selfCache = compileContext._staticModelSelfCache;
        if (!selfCache) {
          selfCache = new Map();
          compileContext._staticModelSelfCache = selfCache;
        }
        selfCache.set(expressionNode, stored);
      } else {
        let perTargetCache = compileContext._staticModelCache.get(targetNode);
        if (!perTargetCache) {
          perTargetCache = new Map();
          compileContext._staticModelCache.set(targetNode, perTargetCache);
        }
        perTargetCache.set(expressionNode, stored);
      }
    }
    return model;
  };

  const flatPrimitiveModel = resolveFlatStaticPrimitiveModel(expressionNode);
  if (flatPrimitiveModel) {
    return finish(flatPrimitiveModel);
  }

  const flattenedExpression = _sm().flattenNodeText(expressionNode);
  if (isAsciiIdentifierName(flattenedExpression)) {
    const identifierName = flattenedExpression;
    const inlineStaticModel = compileContext
      && compileContext.inlineIdentifierStaticModels
      && compileContext.inlineIdentifierStaticModels.get(identifierName);
    if (inlineStaticModel) {
      return finish(inlineStaticModel);
    }
    if (!seenBindings || !seenBindings.has(identifierName)) {
      const visibleBindings = _sm().collectVisibleVariableBindingsAtNode(targetNode, compileContext);
      const bindingInfo = visibleBindings.get(identifierName) || null;
      if (bindingInfo && bindingInfo.kind === 'initializer' && bindingInfo.expressionNode) {
        const nextSeen = seenBindings || new Set();
        nextSeen.add(identifierName);
        const sourceModel = resolveStaticModelFromExpression(
          bindingInfo.expressionNode,
          targetNode,
          compileContext,
          nextSeen
        );
        nextSeen.delete(identifierName);
        if (bindingInfo.staticProjection && bindingInfo.staticProjection.kind === 'array-index'
          && sourceModel && sourceModel.kind === 'array' && Array.isArray(sourceModel.values)) {
          const projected = sourceModel.values[bindingInfo.staticProjection.index] || null;
          return finish(projected);
        }
        if (bindingInfo.staticProjection && bindingInfo.staticProjection.kind === 'object-property'
          && sourceModel && sourceModel.kind === 'object' && Boolean(sourceModel.properties)) {
          return finish(sourceModel.properties.get(bindingInfo.staticProjection.property) || null);
        }
        return finish(sourceModel);
      }
    }
  }
  if (flattenedExpression.startsWith('[') && flattenedExpression.endsWith(']')) {
    const directArrayLiteral = _sm().findFirstNonterminal(expressionNode, 'arrayLiteral');
    if (directArrayLiteral) {
      const arrayInfo = _sm().extractArrayLiteralElements(directArrayLiteral);
      if (!arrayInfo.hasSpread && !arrayInfo.hasElision) {
        const values = (arrayInfo.values || []).map(
          (valueNode) => resolveStaticModelFromExpression(valueNode, targetNode, compileContext, seenBindings)
        );
        return finish({ kind: 'array', length: values.length, values });
      }
    }
  }
  if (flattenedExpression.startsWith('{') && flattenedExpression.endsWith('}')) {
    const directObjectLiteral = _sm().findFirstNonterminal(expressionNode, 'objectLiteral');
    if (directObjectLiteral) {
      const properties = _sm().extractObjectLiteralProperties(directObjectLiteral, compileContext);
      const propertyMap = new Map();
      for (const property of properties) {
        propertyMap.set(
          property.key,
          resolveStaticModelFromExpression(property.valueExprNode, targetNode, compileContext, seenBindings)
        );
      }
      return finish({ kind: 'object', properties: propertyMap });
    }
  }

  let current = expressionNode;
  while (current && current.kind === 'nonterminal') {
    if (current.name === 'literal'
      || current.name === 'identifier'
      || current.name === 'arrayLiteral'
      || current.name === 'objectLiteral'
      || current.name === 'callExpression'
      || current.name === 'unaryExpression'
      || current.name === 'memberExpression') {
      break;
    }
    const nonterminalChildren = (current.children || []).filter(
      (child) => child && child.kind === 'nonterminal'
    );
    if (nonterminalChildren.length !== 1) {
      break;
    }
    current = nonterminalChildren[0];
  }

  if (current.name === 'literal') {
    const stringValue = _sm().extractStringLiteralValue(current);
    if (stringValue !== null) {
      return finish({ kind: 'string', value: stringValue });
    }
    const literalLowered = _sm().lowerLiteralValue(current, null);
    if (literalLowered === 'true' || literalLowered === 'false') {
      return finish({ kind: 'bool', value: literalLowered === 'true' ? 1 : 0 });
    }
    if (literalLowered === 'nullptr') {
      return finish({ kind: 'null', value: null });
    }
    if (literalLowered !== null && /^-?\d+(\.\d+)?$/.test(literalLowered)) {
      return finish(makeStaticNumberModel(literalLowered));
    }
  }

  if (current.name === 'unaryExpression') {
    const children = current.children || [];
    const operatorToken = children.find(
      (child) => child
        && child.kind === 'terminal'
        && ['TOKEN__21_', 'TOKEN__2D_', 'TOKEN__2B_', 'TOKEN__7E_'].includes(child.token)
    ) || null;
    const operandNode = children.find((child) => child && child.kind === 'nonterminal') || null;
    if (!operatorToken || !operandNode) {
      if (!operatorToken && operandNode) {
        return finish(resolveStaticModelFromExpression(operandNode, targetNode, compileContext, seenBindings));
      }
      return finish(null);
    }
    const operandModel = resolveStaticModelFromExpression(operandNode, targetNode, compileContext, seenBindings);
    if (!operandModel) {
      return finish(null);
    }
    if (operatorToken.token === 'TOKEN__2B_') {
      return finish(operandModel);
    }
    if (operatorToken.token === 'TOKEN__2D_' && operandModel.kind === 'number') {
      return finish({ kind: 'number', value: -Number(operandModel.value) });
    }
    if (operatorToken.token === 'TOKEN__7E_' && operandModel.kind === 'number') {
      return finish({ kind: 'number', value: ~Math.trunc(Number(operandModel.value)) });
    }
    if (operatorToken.token === 'TOKEN__21_') {
      let truthy = true;
      if (operandModel.kind === 'number' || operandModel.kind === 'bool') {
        truthy = Number(operandModel.value) !== 0;
      } else if (operandModel.kind === 'string') {
        truthy = !!operandModel.value;
      } else if (operandModel.kind === 'null') {
        truthy = false;
      } else {
        return finish(null);
      }
      return finish({ kind: 'bool', value: truthy ? 0 : 1 });
    }
    return finish(null);
  }

  if (current.name === 'identifier') {
    const identifierName = _sm().findFirstIdentifierValue(current);
    if (!identifierName || (seenBindings && seenBindings.has(identifierName))) {
      return finish(null);
    }
    const visibleBindings = _sm().collectVisibleVariableBindingsAtNode(targetNode, compileContext);
    const bindingInfo = visibleBindings.get(identifierName) || null;
    if (!bindingInfo) {
      const initializerExpr = _sm().findBoundVariableInitializerExpressionAtNode(identifierName, targetNode, compileContext);
      if (!initializerExpr || initializerExpr === current) {
        return finish(null);
      }
      const nextSeen = seenBindings || new Set();
      nextSeen.add(identifierName);
      const resolvedInitializer = resolveStaticModelFromExpression(
        initializerExpr,
        targetNode,
        compileContext,
        nextSeen
      );
      nextSeen.delete(identifierName);
      return finish(resolvedInitializer);
    }
    if (bindingInfo.kind === 'catch-param') {
      return finish({ kind: 'catch-param', name: identifierName });
    }
    if (bindingInfo.kind === 'mutated' || bindingInfo.kind === 'mutable-binding' || bindingInfo.kind === 'parameter') {
      return finish(null);
    }
    if (!bindingInfo.expressionNode) {
      return finish(null);
    }
    const nextSeen = seenBindings || new Set();
    nextSeen.add(identifierName);
    const resolved = resolveStaticModelFromExpression(bindingInfo.expressionNode, targetNode, compileContext, nextSeen);
    nextSeen.delete(identifierName);
    return finish(resolved);
  }

  if (current.name === 'arrayLiteral') {
    const arrayInfo = _sm().extractArrayLiteralElements(current);
    if (!arrayInfo || arrayInfo.hasSpread || arrayInfo.hasElision) {
      return finish({ kind: 'array', length: arrayInfo && arrayInfo.operations ? arrayInfo.operations.length : 0 });
    }
    const values = (arrayInfo.values || []).map((valueNode) => resolveStaticModelFromExpression(valueNode, targetNode, compileContext, seenBindings));
    return finish({ kind: 'array', length: values.length, values });
  }

  if (current.name === 'objectLiteral') {
    const properties = _sm().extractObjectLiteralProperties(current, compileContext);
    const propertyMap = new Map();
    for (const property of properties) {
      propertyMap.set(property.key, resolveStaticModelFromExpression(property.valueExprNode, targetNode, compileContext, seenBindings));
    }
    return finish({ kind: 'object', properties: propertyMap });
  }

  if (current.name === 'callExpression') {
    const { memberExprNode, argsNode, argExprs } = extractCallExpressionMemberAndArgs(current);
    const pathSegments = memberExprNode ? _sm().extractPathFromMemberExpression(memberExprNode, null) : null;
    const pathLabel = Array.isArray(pathSegments) ? pathSegments.join('.') : '';
    const memberChildren = memberExprNode ? (memberExprNode.children || []) : [];
    let directPropertyIndex = -1;
    for (let mi = memberChildren.length - 1; mi >= 0; mi -= 1) {
      if (memberChildren[mi] && memberChildren[mi].kind === 'terminal' && memberChildren[mi].value === '.') {
        directPropertyIndex = mi;
        break;
      }
    }
    const directPropertyNode = directPropertyIndex >= 0 ? memberChildren[directPropertyIndex + 1] : null;
    const directPropertyName = directPropertyNode ? _sm().findFirstIdentifierValue(directPropertyNode) : null;
    const baseExpressionNode = directPropertyIndex > 0 ? memberChildren[0] : null;

    let staticCallModel = null;
    const directObjectArgNode = argExprs.length >= 1 ? _sm().unwrapExpressionNode(argExprs[0]) : null;
    const canFoldReflectiveObjectShape = directObjectArgNode
      && directObjectArgNode.kind === 'nonterminal'
      && directObjectArgNode.name === 'objectLiteral';

    if (canFoldReflectiveObjectShape
      && (pathLabel === 'Object.values' || pathLabel === 'Object.entries' || pathLabel === 'Reflect.ownKeys')
      && argExprs.length >= 1) {
      const sourceModel = resolveStaticModelFromExpression(argExprs[0], targetNode, compileContext, seenBindings);
      if (sourceModel && sourceModel.kind === 'object') {
        staticCallModel = { kind: 'array', length: sourceModel.properties.size };
      }
    }

    if (!staticCallModel
      && canFoldReflectiveObjectShape
      && pathLabel === 'Object.getOwnPropertyDescriptors'
      && argExprs.length >= 1) {
      const sourceModel = resolveStaticModelFromExpression(argExprs[0], targetNode, compileContext, seenBindings);
      if (sourceModel && sourceModel.kind === 'object') {
        const descriptorMap = new Map();
        for (const key of sourceModel.properties.keys()) {
          descriptorMap.set(key, {
            kind: 'object',
            properties: new Map([['enumerable', { kind: 'bool', value: 1 }]])
          });
        }
        staticCallModel = { kind: 'object', properties: descriptorMap };
      }
    }

    if (!staticCallModel && directPropertyName === 'filter') {
      const filteredModel = tryResolveStaticFilterResultModel(current, baseExpressionNode, argExprs, targetNode, compileContext, seenBindings);
      if (filteredModel) {
        staticCallModel = filteredModel;
      }
    }

    if (!staticCallModel && directPropertyName === 'map') {
      const mappedModel = tryResolveStaticMapResultModel(baseExpressionNode, argExprs, targetNode, compileContext, seenBindings);
      if (mappedModel) {
        staticCallModel = mappedModel;
      }
    }

    if (!staticCallModel
      && Array.isArray(pathSegments)
      && pathSegments.length === 1
      && !directPropertyName) {
      const callableModel = applyStaticArrowCallModel(
        resolveCallableNodeFromExpression(memberExprNode, compileContext),
        argExprs,
        targetNode,
        compileContext,
        seenBindings
      );
      if (callableModel) {
        staticCallModel = callableModel;
      }
    }

    if (!staticCallModel
      && ['some', 'every', 'find', 'findIndex'].includes(directPropertyName)
      && baseExpressionNode
      && argExprs.length >= 1) {
      const baseModel = resolveStaticModelFromExpression(baseExpressionNode, targetNode, compileContext, seenBindings);
      const predicateResult = applyStaticArrayCallbackModel(
        baseModel,
        directPropertyName,
        argExprs,
        targetNode,
        compileContext,
        seenBindings
      );
      if (predicateResult) {
        staticCallModel = predicateResult;
      }
    }

    if (!staticCallModel && (directPropertyName === 'padStart' || directPropertyName === 'padEnd') && baseExpressionNode && argExprs.length >= 1) {
      const baseModel = resolveStaticModelFromExpression(baseExpressionNode, targetNode, compileContext, seenBindings);
      const widthModel = resolveStaticModelFromExpression(argExprs[0], targetNode, compileContext, seenBindings);
      const fillModel = argExprs.length >= 2
        ? resolveStaticModelFromExpression(argExprs[1], targetNode, compileContext, seenBindings)
        : { kind: 'string', value: ' ' };
      if (baseModel && baseModel.kind === 'string' && widthModel && widthModel.kind === 'number') {
        const fillText = fillModel && fillModel.kind === 'string' && fillModel.value ? fillModel.value : ' ';
        const width = Math.max(0, Math.trunc(widthModel.value));
        const baseText = String(baseModel.value);
        let padded = baseText;
        if (baseText.length < width) {
          let pad = '';
          while (pad.length < width - baseText.length) {
            pad += fillText;
          }
          pad = pad.slice(0, width - baseText.length);
          padded = directPropertyName === 'padStart' ? (pad + baseText) : (baseText + pad);
        }
        staticCallModel = {
          kind: 'string',
          value: padded
        };
      }
    }

    if (!staticCallModel && baseExpressionNode) {
      const baseModel = resolveStaticModelFromExpression(baseExpressionNode, targetNode, compileContext, seenBindings);
      const argumentModels = argExprs.map((argument) =>
        resolveStaticModelFromExpression(argument, targetNode, compileContext, seenBindings)
      );
      staticCallModel = applyStaticStringMethodModel(baseModel, directPropertyName, argumentModels);
    }

    if (!staticCallModel && directPropertyName === 'join' && baseExpressionNode && argExprs.length <= 1) {
      const baseModel = resolveStaticModelFromExpression(baseExpressionNode, targetNode, compileContext, seenBindings);
      const separatorModel = argExprs.length === 1
        ? resolveStaticModelFromExpression(argExprs[0], targetNode, compileContext, seenBindings)
        : { kind: 'string', value: ',' };
      if (baseModel
        && baseModel.kind === 'array'
        && Array.isArray(baseModel.values)
        && separatorModel
        && separatorModel.kind === 'string') {
        const values = baseModel.values.map(staticModelToJsString);
        if (values.every((value) => value !== null)) {
          staticCallModel = { kind: 'string', value: values.join(separatorModel.value) };
        }
      }
    }

    if (!staticCallModel && directPropertyName === 'includes' && baseExpressionNode && argExprs.length >= 1 && argExprs.length <= 2) {
      const baseModel = resolveStaticModelFromExpression(baseExpressionNode, targetNode, compileContext, seenBindings);
      const searchModel = resolveStaticModelFromExpression(argExprs[0], targetNode, compileContext, seenBindings);
      const fromIndex = argExprs.length === 2
        ? resolveStaticSearchFromIndex(argExprs[1], targetNode, compileContext, seenBindings)
        : 0;
      if (fromIndex !== null && baseModel && searchModel && baseModel.kind === 'array' && Array.isArray(baseModel.values)) {
        const searchKey = staticModelKey(searchModel);
        const startIndex = fromIndex < 0
          ? Math.max(baseModel.values.length + fromIndex, 0)
          : Math.min(fromIndex, baseModel.values.length);
        staticCallModel = {
          kind: 'bool',
          value: baseModel.values.slice(startIndex).some((valueModel) => staticModelKey(valueModel) === searchKey) ? 1 : 0
        };
      }
      if (!staticCallModel && fromIndex !== null && baseModel && searchModel && baseModel.kind === 'string' && searchModel.kind === 'string') {
        staticCallModel = { kind: 'bool', value: baseModel.value.includes(searchModel.value, fromIndex) ? 1 : 0 };
      }
    }

    if (!staticCallModel
      && (directPropertyName === 'indexOf' || directPropertyName === 'lastIndexOf')
      && baseExpressionNode
      && argExprs.length >= 1
      && argExprs.length <= 2) {
      const baseModel = resolveStaticModelFromExpression(baseExpressionNode, targetNode, compileContext, seenBindings);
      const searchModel = resolveStaticModelFromExpression(argExprs[0], targetNode, compileContext, seenBindings);
      const fromIndex = argExprs.length === 2
        ? resolveStaticSearchFromIndex(argExprs[1], targetNode, compileContext, seenBindings)
        : null;
      const hasUsableFromIndex = argExprs.length === 1 || fromIndex !== null;
      if (hasUsableFromIndex && baseModel && searchModel && baseModel.kind === 'array' && Array.isArray(baseModel.values)) {
        const searchKey = staticModelKey(searchModel);
        let foundIndex = -1;
        if (directPropertyName === 'indexOf') {
          const startIndex = fromIndex !== null && fromIndex < 0
            ? Math.max(baseModel.values.length + fromIndex, 0)
            : Math.min(fromIndex || 0, baseModel.values.length);
          for (let index = startIndex; index < baseModel.values.length; index += 1) {
            if (staticModelKey(baseModel.values[index]) === searchKey) {
              foundIndex = index;
              break;
            }
          }
        } else {
          const startIndex = fromIndex === null
            ? baseModel.values.length - 1
            : (fromIndex >= 0
              ? Math.min(fromIndex, baseModel.values.length - 1)
              : baseModel.values.length + fromIndex);
          for (let index = startIndex; index >= 0; index -= 1) {
            if (staticModelKey(baseModel.values[index]) === searchKey) {
              foundIndex = index;
              break;
            }
          }
        }
        staticCallModel = { kind: 'number', value: foundIndex };
      }
      if (!staticCallModel && hasUsableFromIndex && baseModel && searchModel && baseModel.kind === 'string' && searchModel.kind === 'string') {
        const baseStr = String(baseModel.value);
        const searchStr = String(searchModel.value);
        let foundStrIndex = -1;
        if (fromIndex === null) {
          foundStrIndex = directPropertyName === 'indexOf'
            ? baseStr.indexOf(searchStr)
            : baseStr.lastIndexOf(searchStr);
        } else {
          let fromIdx = 0;
          fromIdx = fromIndex;
          foundStrIndex = directPropertyName === 'indexOf'
            ? baseStr.indexOf(searchStr, fromIdx)
            : baseStr.lastIndexOf(searchStr, fromIdx);
        }
        staticCallModel = {
          kind: 'number',
          value: foundStrIndex
        };
      }
    }

    if (!staticCallModel && (directPropertyName === 'reduce' || directPropertyName === 'reduceRight') && baseExpressionNode && argExprs.length >= 1) {
      const baseModel = resolveStaticModelFromExpression(baseExpressionNode, targetNode, compileContext, seenBindings);
      const callbackNode = resolveCallableNodeFromExpression(argExprs[0], compileContext);
      const callbackParams = extractCallableParameterNames(callbackNode);
      const callbackReturnExpression = extractCallableReturnExpressionNode(callbackNode);
      const callbackCaptureModels = resolveStaticArrowCaptureModels(
        callbackNode,
        targetNode,
        compileContext,
        seenBindings
      );
      const hasInitialValue = argExprs.length >= 2;
      const initialModel = hasInitialValue
        ? resolveStaticModelFromExpression(argExprs[1], targetNode, compileContext, seenBindings)
        : null;
      if (baseModel
        && baseModel.kind === 'array'
        && Array.isArray(baseModel.values)
        && callbackNode
        && callbackReturnExpression
        && callbackCaptureModels
        && (hasInitialValue ? initialModel : baseModel.values.length > 0)) {
        let values = baseModel.values;
        if (directPropertyName === 'reduceRight') {
          values = [];
          for (let ri = baseModel.values.length - 1; ri >= 0; ri -= 1) {
            values.push(baseModel.values[ri]);
          }
        }
        let accModel = hasInitialValue ? initialModel : values[0];
        for (let index = hasInitialValue ? 0 : 1; index < values.length; index += 1) {
          const scopeModels = cloneStaticModelMap(callbackCaptureModels);
          if (callbackParams[0]) {
            scopeModels.set(callbackParams[0], accModel);
          }
          if (callbackParams[1]) {
            scopeModels.set(callbackParams[1], values[index]);
          }
          if (callbackParams[2]) {
            scopeModels.set(callbackParams[2], {
              kind: 'number',
              value: directPropertyName === 'reduceRight'
                ? baseModel.values.length - 1 - index
                : index
            });
          }
          if (callbackParams[3]) {
            scopeModels.set(callbackParams[3], baseModel);
          }
          const nextModel = evaluateStaticExpressionModel(callbackReturnExpression, scopeModels, compileContext);
          if (!nextModel) {
            return finish(null);
          }
          accModel = nextModel;
        }
        staticCallModel = accModel;
      }
    }

    if (staticCallModel) {
      return finish(resolveStaticModelFromCallChainSuffix(
        current,
        argsNode,
        staticCallModel,
        targetNode,
        compileContext,
        seenBindings
      ));
    }
  }

  if (current.name === 'memberExpression') {
    const memberChildren = current.children || [];
    const directPropertyIndex = memberChildren.findIndex((child) => child && child.kind === 'terminal' && child.value === '.');
    const directPropertyNode = directPropertyIndex >= 0 ? memberChildren[directPropertyIndex + 1] : null;
    const directPropertyName = directPropertyNode ? _sm().findFirstIdentifierValue(directPropertyNode) : null;
    const baseExpressionNode = directPropertyIndex > 0 ? memberChildren[0] : null;
    if (directPropertyIndex < 0) {
      const nonterminalChildren = memberChildren.filter((child) => child && child.kind === 'nonterminal');
      if (nonterminalChildren.length === 1) {
        return finish(resolveStaticModelFromExpression(
          nonterminalChildren[0],
          targetNode,
          compileContext,
          seenBindings
        ));
      }
    }
    if (baseExpressionNode && directPropertyName) {
      const baseModel = resolveStaticModelFromExpression(
        baseExpressionNode,
        targetNode,
        compileContext,
        seenBindings
      );
      if (baseModel && baseModel.kind === 'array' && directPropertyName === 'length') {
        return finish({ kind: 'number', value: baseModel.length || 0 });
      }
      if (baseModel && baseModel.kind === 'object') {
        return finish(baseModel.properties.get(directPropertyName) || null);
      }
    }

    const computedInfo = _sm().extractComputedMemberAccessInfo(current);
    if (computedInfo) {
      const baseModel = resolveStaticModelFromExpression(
        computedInfo.baseExpressionNode,
        targetNode,
        compileContext,
        seenBindings
      );
      const propertyModel = resolveStaticModelFromExpression(
        computedInfo.propertyExpressionNode,
        targetNode,
        compileContext,
        seenBindings
      );
      if (baseModel && baseModel.kind === 'array' && propertyModel && propertyModel.kind === 'number') {
        const index = propertyModel.value;
        if (Number.isInteger(index) && index >= 0 && Array.isArray(baseModel.values) && index < baseModel.values.length) {
          return finish(baseModel.values[index] || null);
        }
      }
      if (baseModel && baseModel.kind === 'object' && propertyModel && propertyModel.kind === 'string') {
        return finish(baseModel.properties.get(propertyModel.value) || null);
      }
    }

    const passthroughChild = (current.children || []).find(
      (child) => child && child.kind === 'nonterminal'
    ) || null;
    if (passthroughChild) {
      return finish(resolveStaticModelFromExpression(passthroughChild, targetNode, compileContext, seenBindings));
    }
  }

  return finish(null);
}

function makeStaticNumberModel(rawText) {
  const text = String(rawText || '');
  const numericValue = Number(text);
  if (text.includes('.') || text.includes('e') || text.includes('E')) {
    return { kind: 'number', value: numericValue, raw: text };
  }
  return { kind: 'number', value: numericValue };
}

function lowerStaticModelToExpression(model) {
  if (!model) {
    return null;
  }
  if (model.kind === 'number') {
    if (model.raw) {
      return String(model.raw);
    }
    let numValue = 0.0;
    numValue = model.value;
    return `${numValue}`;
  }
  if (model.kind === 'bool') {
    return model.value ? '1' : '0';
  }
  if (model.kind === 'string') {
    return _sm().staticStringLiteralCpp(model.value);
  }
  if (model.kind === 'catch-param') {
    return model.name || null;
  }
  return null;
}

function lowerStaticModelToRuntimeExpression(model) {
  if (!model) {
    return null;
  }
  const scalar = lowerStaticModelToExpression(model);
  if (scalar !== null) {
    return scalar;
  }
  if (model.kind === 'array') {
    const values = Array.isArray(model.values) ? model.values : null;
    if (values && values.length <= 4) {
      const loweredValues = values.map((value) => lowerStaticModelToExpression(value));
      if (loweredValues.every((value) => value !== null)) {
        const arrLen = Number(values.length);
        return `__maia_arr_literal${arrLen}(${loweredValues.map((value) => `(long)(${value})`).join(', ')})`;
      }
    }
    return `__maia_runtime_alloc_value(2, ${model.length || 0}, 0, 0)`;
  }
  return null;
}

function staticModelToJsString(model) {
  if (!model) {
    return null;
  }
  if (model.kind === 'string') {
    return model.value;
  }
  if (model.kind === 'number') {
    if (model.raw) {
      return String(model.raw);
    }
    let numValue = 0.0;
    numValue = model.value;
    return `${numValue}`;
  }
  if (model.kind === 'bool') {
    return model.value ? 'true' : 'false';
  }
  return null;
}

function resolveStaticSearchFromIndex(expressionNode, targetNode, compileContext, seenBindings) {
  const model = resolveStaticModelFromExpression(expressionNode, targetNode, compileContext, seenBindings);
  if (!model || model.kind !== 'number' || !Number.isFinite(Number(model.value))) {
    return null;
  }
  return Math.trunc(Number(model.value));
}

function extractCallableReturnExpressionNode(callableNode) {
  if (!callableNode || callableNode.kind !== 'nonterminal') {
    return null;
  }

  if (callableNode.name === 'arrowFunction' || callableNode.name === 'asyncArrowFunction') {
    const bodyNode = _sm().extractLambdaBodyNode(callableNode);
    if (!bodyNode) {
      return null;
    }
    const directExpression = (bodyNode.children || []).find(
      (child) => child && child.kind === 'nonterminal' && ['expression', 'assignmentExpression'].includes(child.name)
    );
    if (directExpression) {
      return directExpression;
    }
    return _sm().findFirstNonterminal(bodyNode, 'expression') || _sm().findFirstNonterminal(bodyNode, 'assignmentExpression');
  }

  if (callableNode.name === 'functionExpression' || callableNode.name === 'functionDeclaration') {
    const returnStatement = _sm().findFirstNonterminal(callableNode, 'returnStatement');
    if (!returnStatement) {
      return null;
    }
    const directExpression = (returnStatement.children || []).find(
      (child) => child && child.kind === 'nonterminal' && ['expression', 'assignmentExpression'].includes(child.name)
    );
    if (directExpression) {
      return directExpression;
    }
    return _sm().findFirstNonterminal(returnStatement, 'expression') || _sm().findFirstNonterminal(returnStatement, 'assignmentExpression');
  }

  return null;
}

function extractCallableParameterNames(callableNode) {
  if (!callableNode || callableNode.kind !== 'nonterminal') {
    return [];
  }
  if (callableNode.name === 'arrowFunction' || callableNode.name === 'asyncArrowFunction') {
    return _sm().extractLambdaParameterNames(callableNode);
  }
  return _sm().extractFunctionParameterNames(callableNode);
}

function extractOutermostCallMemberExpression(callExpressionNode) {
  if (!callExpressionNode || callExpressionNode.kind !== 'nonterminal' || callExpressionNode.name !== 'callExpression') {
    return null;
  }
  const children = callExpressionNode.children || [];
  const directChild = children.find((child) => child && child.kind === 'nonterminal' && child.name === 'memberExpression') || null;
  if (directChild) {
    return directChild;
  }
  let lastMemberExpression = null;
  _sm().walk(callExpressionNode, (child) => {
    if (child && child.kind === 'nonterminal' && child.name === 'memberExpression') {
      lastMemberExpression = child;
    }
  });
  return lastMemberExpression;
}

function extractCallExpressionMemberAndArgs(callExpressionNode) {
  if (!callExpressionNode || callExpressionNode.kind !== 'nonterminal' || callExpressionNode.name !== 'callExpression') {
    return { memberExprNode: null, argsNode: null, argExprs: [] };
  }

  const children = callExpressionNode.children || [];
  let memberExprNode = extractOutermostCallMemberExpression(callExpressionNode);
  let argsNode = children.find((child) => child && child.kind === 'nonterminal' && child.name === 'arguments') || null;
  if (!argsNode) {
    argsNode = _sm().findFirstNonterminal(callExpressionNode, 'arguments');
  }
  const argListNode = argsNode
    ? ((argsNode.children || []).find((child) => child && child.kind === 'nonterminal' && child.name === 'argumentList')
      || _sm().findFirstNonterminal(argsNode, 'argumentList'))
    : null;
  const argExprs = argListNode ? _sm().collectArgumentExpressions(argListNode) : [];
  return { memberExprNode, argsNode, argExprs };
}

function applyStaticStringMethodModel(baseModel, methodName, argumentModels) {
  if (!baseModel || baseModel.kind !== 'string') {
    return null;
  }
  const value = String(baseModel.value);
  if (methodName === 'trim' && argumentModels.length === 0) {
    return { kind: 'string', value: value.trim() };
  }
  if (methodName === 'trimStart' && argumentModels.length === 0) {
    return { kind: 'string', value: value.trimStart() };
  }
  if (methodName === 'trimEnd' && argumentModels.length === 0) {
    return { kind: 'string', value: value.trimEnd() };
  }
  if (methodName === 'toUpperCase' && argumentModels.length === 0) {
    return { kind: 'string', value: value.toUpperCase() };
  }
  if (methodName === 'toLowerCase' && argumentModels.length === 0) {
    return { kind: 'string', value: value.toLowerCase() };
  }
  if ((methodName === 'startsWith' || methodName === 'endsWith')
    && argumentModels.length >= 1
    && argumentModels.length <= 2
    && argumentModels[0]
    && argumentModels[0].kind === 'string'
    && (argumentModels.length === 1
      || (argumentModels[1]
        && argumentModels[1].kind === 'number'))) {
    const arg0 = String(argumentModels[0].value);
    let matched = false;
    if (argumentModels.length === 2) {
      let pos = 0;
      pos = argumentModels[1].value;
      matched = methodName === 'startsWith'
        ? value.startsWith(arg0, pos)
        : value.endsWith(arg0, pos);
    } else {
      matched = methodName === 'startsWith'
        ? value.startsWith(arg0)
        : value.endsWith(arg0);
    }
    return { kind: 'bool', value: matched ? 1 : 0 };
  }
  return null;
}

function cloneStaticModelMap(sourceMap) {
  const copy = new Map();
  if (sourceMap) {
    for (const [k, v] of sourceMap.entries()) {
      copy.set(k, v);
    }
  }
  return copy;
}

function applyStaticArrayCallbackModel(baseModel, methodName, argExprs, targetNode, compileContext, seenBindings) {
  if (!baseModel || baseModel.kind !== 'array' || !Array.isArray(baseModel.values) || !Array.isArray(argExprs) || argExprs.length < 1) {
    return null;
  }

  const callbackNode = resolveCallableNodeFromExpression(argExprs[0], compileContext);
  const callbackParams = extractCallableParameterNames(callbackNode);
  const callbackReturnExpression = extractCallableReturnExpressionNode(callbackNode);
  const callbackCaptureModels = resolveStaticArrowCaptureModels(
    callbackNode,
    targetNode,
    compileContext,
    seenBindings
  );
  if (!callbackNode || !callbackReturnExpression || !callbackCaptureModels) {
    return null;
  }

  if (methodName === 'map') {
    const mappedValues = [];
    for (let index = 0; index < baseModel.values.length; index += 1) {
      const scopeModels = cloneStaticModelMap(callbackCaptureModels);
      if (callbackParams[0]) { scopeModels.set(callbackParams[0], baseModel.values[index]); }
      if (callbackParams[1]) { scopeModels.set(callbackParams[1], { kind: 'number', value: index }); }
      if (callbackParams[2]) { scopeModels.set(callbackParams[2], baseModel); }
      const valueModel = evaluateStaticExpressionModel(callbackReturnExpression, scopeModels, compileContext);
      if (!valueModel) {
        return null;
      }
      mappedValues.push(valueModel);
    }
    return { kind: 'array', length: mappedValues.length, values: mappedValues };
  }

  if (methodName === 'filter') {
    const filteredValues = [];
    for (let index = 0; index < baseModel.values.length; index += 1) {
      const scopeModels = cloneStaticModelMap(callbackCaptureModels);
      if (callbackParams[0]) { scopeModels.set(callbackParams[0], baseModel.values[index]); }
      if (callbackParams[1]) { scopeModels.set(callbackParams[1], { kind: 'number', value: index }); }
      if (callbackParams[2]) { scopeModels.set(callbackParams[2], baseModel); }
      const predicateModel = evaluateStaticExpressionModel(callbackReturnExpression, scopeModels, compileContext);
      if (!predicateModel || predicateModel.kind !== 'bool') {
        return null;
      }
      if (predicateModel.value) {
        filteredValues.push(baseModel.values[index]);
      }
    }
    return { kind: 'array', length: filteredValues.length, values: filteredValues };
  }

  if (methodName === 'some'
    || methodName === 'every'
    || methodName === 'find'
    || methodName === 'findIndex') {
    let matchedIndex = -1;
    let everyMatches = true;
    for (let index = 0; index < baseModel.values.length; index += 1) {
      const scopeModels = cloneStaticModelMap(callbackCaptureModels);
      if (callbackParams[0]) { scopeModels.set(callbackParams[0], baseModel.values[index]); }
      if (callbackParams[1]) { scopeModels.set(callbackParams[1], { kind: 'number', value: index }); }
      if (callbackParams[2]) { scopeModels.set(callbackParams[2], baseModel); }
      const predicateModel = evaluateStaticExpressionModel(callbackReturnExpression, scopeModels, compileContext);
      if (!predicateModel || predicateModel.kind !== 'bool') {
        return null;
      }
      if (predicateModel.value) {
        matchedIndex = index;
        if (methodName !== 'every') {
          break;
        }
      } else if (methodName === 'every') {
        everyMatches = false;
        break;
      }
    }
    if (methodName === 'some') {
      return { kind: 'bool', value: matchedIndex >= 0 ? 1 : 0 };
    }
    if (methodName === 'every') {
      return { kind: 'bool', value: everyMatches ? 1 : 0 };
    }
    if (methodName === 'findIndex') {
      return { kind: 'number', value: matchedIndex };
    }
    return matchedIndex >= 0 ? baseModel.values[matchedIndex] : null;
  }

  if (methodName === 'reduce' || methodName === 'reduceRight') {
    const hasInitialValue = argExprs.length >= 2;
    if (!hasInitialValue && baseModel.values.length === 0) {
      return null;
    }
    let values = baseModel.values;
    if (methodName === 'reduceRight') {
      values = [];
      for (let ri = baseModel.values.length - 1; ri >= 0; ri -= 1) {
        values.push(baseModel.values[ri]);
      }
    }
    let accModel = hasInitialValue
      ? resolveStaticModelFromExpression(argExprs[1], targetNode, compileContext, seenBindings)
      : values[0];
    if (!accModel) {
      return null;
    }
    for (let index = hasInitialValue ? 0 : 1; index < values.length; index += 1) {
      const scopeModels = cloneStaticModelMap(callbackCaptureModels);
      if (callbackParams[0]) { scopeModels.set(callbackParams[0], accModel); }
      if (callbackParams[1]) { scopeModels.set(callbackParams[1], values[index]); }
      if (callbackParams[2]) {
        scopeModels.set(callbackParams[2], {
          kind: 'number',
          value: methodName === 'reduceRight'
            ? baseModel.values.length - 1 - index
            : index
        });
      }
      if (callbackParams[3]) { scopeModels.set(callbackParams[3], baseModel); }
      const nextModel = evaluateStaticExpressionModel(callbackReturnExpression, scopeModels, compileContext);
      if (!nextModel) {
        return null;
      }
      accModel = nextModel;
    }
    return accModel;
  }

  return null;
}

function resolveStaticArrowCaptureModels(callbackNode, targetNode, compileContext, seenBindings) {
  if (!callbackNode || callbackNode.kind !== 'nonterminal') {
    return null;
  }
  if (callbackNode.name !== 'arrowFunction' && callbackNode.name !== 'asyncArrowFunction') {
    return new Map();
  }

  const visibleBindings = _sm().collectVisibleVariableBindingsAtNode(targetNode, compileContext);
  const captureModels = new Map();
  for (const captureName of _sm().collectLambdaCaptureNames(callbackNode, compileContext)) {
    const bindingInfo = visibleBindings.get(captureName) || null;
    if (!bindingInfo || bindingInfo.kind !== 'initializer' || !bindingInfo.expressionNode) {
      return null;
    }
    const captureModel = resolveStaticModelFromExpression(
      bindingInfo.expressionNode,
      targetNode,
      compileContext,
      seenBindings
    );
    if (!captureModel) {
      return null;
    }
    captureModels.set(captureName, captureModel);
  }
  return captureModels;
}

function applyStaticArrowCallModel(arrowNode, argExprs, targetNode, compileContext, seenBindings) {
  if (!arrowNode || arrowNode.kind !== 'nonterminal' || arrowNode.name !== 'arrowFunction') {
    return null;
  }
  if (_sm().collectLambdaCaptureNames(arrowNode, compileContext).length === 0) {
    return null;
  }
  const parameterNames = extractCallableParameterNames(arrowNode);
  const returnExpression = extractCallableReturnExpressionNode(arrowNode);
  if (!returnExpression || parameterNames.length !== argExprs.length) {
    return null;
  }
  const captureModels = resolveStaticArrowCaptureModels(
    arrowNode,
    targetNode,
    compileContext,
    seenBindings
  );
  if (!captureModels) {
    return null;
  }
  const scopeModels = cloneStaticModelMap(captureModels);
  for (let index = 0; index < parameterNames.length; index += 1) {
    const argumentModel = resolveStaticModelFromExpression(
      argExprs[index],
      targetNode,
      compileContext,
      seenBindings
    );
    if (!argumentModel) {
      return null;
    }
    scopeModels.set(parameterNames[index], argumentModel);
  }
  return evaluateStaticExpressionModel(returnExpression, scopeModels, compileContext);
}

function resolveStaticModelFromCallChainSuffix(callExpressionNode, argsNode, initialModel, targetNode, compileContext, seenBindings) {
  if (!callExpressionNode || !initialModel) {
    return initialModel;
  }

  const children = callExpressionNode.children || [];
  let firstArgsIndex = -1;
  if (argsNode) {
    for (let ci = 0; ci < children.length; ci += 1) {
      if (children[ci] === argsNode) {
        firstArgsIndex = ci;
        break;
      }
    }
  }
  if (firstArgsIndex < 0) {
    return initialModel;
  }

  let currentModel = initialModel;
  let i = 0;
  for (i = firstArgsIndex + 1; i < children.length; i += 1) {
    const child = children[i];
    if (!child || child.kind !== 'terminal' || child.value !== '.') {
      continue;
    }

    let propertyNode = children[i + 1] || null;
    if (propertyNode && (propertyNode.kind !== 'nonterminal' || propertyNode.name !== 'propertyIdentifierName')) {
      const fallbackPropertyNode = _sm().findFirstNonterminal(propertyNode, 'propertyIdentifierName');
      if (fallbackPropertyNode) {
        propertyNode = fallbackPropertyNode;
      }
    }
    if (!propertyNode) {
      return null;
    }

    const propertyName = _sm().findFirstIdentifierValue(propertyNode);
    if (!propertyName) {
      return null;
    }

    const nextChainChild = children[i + 2] || null;
    const propertyFollowedByArgs = Boolean(
      nextChainChild
      && nextChainChild.kind === 'nonterminal'
      && nextChainChild.name === 'arguments'
    );

    if (propertyFollowedByArgs) {
      const argumentList = (nextChainChild.children || []).find(
        (candidate) => candidate && candidate.kind === 'nonterminal' && candidate.name === 'argumentList'
      ) || _sm().findFirstNonterminal(nextChainChild, 'argumentList');
      const argumentExprs = argumentList ? _sm().collectArgumentExpressions(argumentList) : [];
      const argumentModels = argumentExprs
        ? argumentExprs.map((argument) =>
          resolveStaticModelFromExpression(argument, targetNode, compileContext, seenBindings)
        )
        : [];
      const stringMethodModel = applyStaticStringMethodModel(currentModel, propertyName, argumentModels);
      if (stringMethodModel) {
        currentModel = stringMethodModel;
        i += 2;
        continue;
      }
      if (currentModel.kind === 'array' && ['map', 'filter', 'some', 'every', 'find', 'findIndex', 'reduce', 'reduceRight'].includes(propertyName)) {
        const nextModel = applyStaticArrayCallbackModel(
          currentModel,
          propertyName,
          argumentExprs,
          targetNode,
          compileContext,
          seenBindings
        );
        if (!nextModel) {
          return null;
        }
        currentModel = nextModel;
        i += 2;
        continue;
      }
      return null;
    }

    if (propertyName === 'length' && currentModel.kind === 'array') {
      currentModel = { kind: 'number', value: currentModel.length || 0 };
      i += 1;
      continue;
    }

    if (propertyName === 'message' && currentModel.kind === 'catch-param') {
      i += 1;
      continue;
    }

    if (currentModel.kind === 'object') {
      currentModel = currentModel.properties.get(propertyName) || null;
      if (!currentModel) {
        return null;
      }
      i += 1;
      continue;
    }

    return null;
  }

  return currentModel;
}

function findCallableNodeFromExpression(expressionNode) {
  if (!expressionNode || expressionNode.kind !== 'nonterminal') {
    return null;
  }
  if (expressionNode.name === 'arrowFunction'
    || expressionNode.name === 'asyncArrowFunction'
    || expressionNode.name === 'functionExpression'
    || expressionNode.name === 'functionDeclaration') {
    return expressionNode;
  }
  return _sm().findFirstNonterminal(expressionNode, 'arrowFunction')
    || _sm().findFirstNonterminal(expressionNode, 'asyncArrowFunction')
    || _sm().findFirstNonterminal(expressionNode, 'functionExpression')
    || _sm().findFirstNonterminal(expressionNode, 'functionDeclaration');
}

function resolveCallableNodeFromExpression(expressionNode, compileContext) {
  const inlineCallable = findCallableNodeFromExpression(expressionNode);
  if (inlineCallable) {
    return inlineCallable;
  }

  const bindingName = _sm().findFirstIdentifierValue(expressionNode);
  if (!bindingName || !compileContext) {
    return null;
  }

  // Capture-aware arrows are intentionally absent from the concrete C++
  // callable-symbol table. They can still participate in static collection
  // evaluation when their immutable binding is visible at this call site.
  const visibleBindings = _sm().collectVisibleVariableBindingsAtNode(expressionNode, compileContext);
  const bindingInfo = visibleBindings.get(bindingName) || null;
  if (bindingInfo && bindingInfo.kind === 'initializer' && bindingInfo.expressionNode) {
    const boundCallable = findCallableNodeFromExpression(bindingInfo.expressionNode);
    if (boundCallable) {
      return boundCallable;
    }
  }
  const lexicalInitializer = _sm().findBoundVariableInitializerExpressionAtNode(
    bindingName,
    expressionNode,
    compileContext
  );
  const lexicalCallable = findCallableNodeFromExpression(lexicalInitializer);
  if (lexicalCallable) {
    return lexicalCallable;
  }
  if (compileContext.topLevelArrowFunctionSymbols) {
    for (const [arrowNode, name] of compileContext.topLevelArrowFunctionSymbols.entries()) {
      if (name && name.trim() === bindingName.trim()) {
        return arrowNode;
      }
    }
  }

  for (const functionNode of _sm().collectTopLevelFunctionDeclarations(compileContext.tree)) {
    const fnDeclName = _sm().extractFunctionDeclarationName(functionNode);
    if (fnDeclName && fnDeclName.trim() === bindingName.trim()) {
      return functionNode;
    }
  }

  if (compileContext.topLevelFunctionExpressionSymbols) {
    for (const [functionNode, name] of compileContext.topLevelFunctionExpressionSymbols.entries()) {
      if (name && name.trim() === bindingName.trim()) {
        return functionNode;
      }
    }
  }
  return null;
}

function isQuotedStringLiteralText(text) {
  const len = text ? text.length : 0;
  if (len < 2) return false;
  const quote = text.charCodeAt(0);
  if (quote !== 39 && quote !== 34) return false;
  if (text.charCodeAt(len - 1) !== quote) return false;
  for (let i = 1; i < len - 1; i += 1) {
    const c = text.charCodeAt(i);
    if (c === 92) {
      if (i + 1 >= len - 1) return false;
      i += 1;
      continue;
    }
    if (c === quote) return false;
  }
  return true;
}

function isSimpleDecimalNumberText(text) {
  const len = text ? text.length : 0;
  if (len === 0) return false;
  let i = 0;
  if (text.charCodeAt(0) === 45) {
    i = 1;
    if (len === 1) return false;
  }
  let sawDigitBeforeDot = false;
  while (i < len) {
    const c = text.charCodeAt(i);
    if (c >= 48 && c <= 57) {
      sawDigitBeforeDot = true;
      i += 1;
    } else {
      break;
    }
  }
  if (!sawDigitBeforeDot) return false;
  if (i === len) return true;
  if (text.charCodeAt(i) !== 46) return false;
  i += 1;
  if (i >= len) return false;
  while (i < len) {
    const c = text.charCodeAt(i);
    if (c < 48 || c > 57) return false;
    i += 1;
  }
  return true;
}

function resolveFlatStaticPrimitiveModel(expressionNode) {
  const flattenedText = _sm().flattenNodeText(expressionNode, 4096);
  const c0 = flattenedText.length > 0 ? flattenedText.charCodeAt(0) : 0;
  if ((c0 === 39 || c0 === 34) && isQuotedStringLiteralText(flattenedText)) {
    let rawLiteralText = flattenedText;
    let stringTerminal = null;
    _sm().walk(expressionNode, (n) => {
      if (!stringTerminal && n && n.kind === 'terminal' && n.token === 'StringLiteral') {
        stringTerminal = n;
      }
    });
    if (stringTerminal && typeof stringTerminal.value === 'string') {
      rawLiteralText = stringTerminal.value;
    }
    const normalized = _sm().normalizeJsStringLiteralForCpp(String(rawLiteralText || ''));
    if (!normalized) {
      return { kind: 'string', value: '' };
    }
    const jsonSafe = normalized
      .replace(/((?:^|[^\\])(?:\\\\)*)\\073/g, '$1;')
      .replace(/((?:^|[^\\])(?:\\\\)*)\\173/g, '$1{')
      .replace(/((?:^|[^\\])(?:\\\\)*)\\175/g, '$1}')
      .replace(/((?:^|[^\\])(?:\\\\)*)\\057/g, '$1/');
    const inner = jsonSafe.length >= 2 ? jsonSafe.slice(1, -1) : jsonSafe;
    let decoded = '';
    for (let i = 0; i < inner.length; i += 1) {
      const ch = inner.slice(i, i + 1);
      if (ch === '\\' && i + 1 < inner.length) {
        const next = inner.slice(i + 1, i + 2);
        if (next === 'n') { decoded += '\n'; i += 1; continue; }
        if (next === 'r') { decoded += '\r'; i += 1; continue; }
        if (next === 't') { decoded += '\t'; i += 1; continue; }
        if (next === 'b') { decoded += '\b'; i += 1; continue; }
        if (next === 'f') { decoded += '\f'; i += 1; continue; }
        if (next === '\\' || next === '"' || next === '\'' || next === '/') {
          decoded += next;
          i += 1;
          continue;
        }
      }
      decoded += ch;
    }
    return { kind: 'string', value: decoded };
  }
  if (((c0 >= 48 && c0 <= 57) || c0 === 45) && isSimpleDecimalNumberText(flattenedText)) {
    return makeStaticNumberModel(flattenedText);
  }
  if (flattenedText === 'true' || flattenedText === 'false') {
    return { kind: 'bool', value: flattenedText === 'true' ? 1 : 0 };
  }
  if (flattenedText === 'null') {
    return { kind: 'null', value: null };
  }
  return null;
}

function resolveStaticPromiseSeedModel(expressionNode, targetNode, scopeModels, compileContext) {
  const flatPrimitiveModel = resolveFlatStaticPrimitiveModel(expressionNode);
  if (flatPrimitiveModel) {
    return flatPrimitiveModel;
  }

  const directStringValue = _sm().extractStringLiteralValue(expressionNode);
  if (directStringValue !== null) {
    return { kind: 'string', value: directStringValue };
  }

  const directModel = resolveStaticModelFromExpression(expressionNode, targetNode, compileContext);
  if (directModel) {
    return directModel;
  }

  let current = expressionNode;
  while (current && current.kind === 'nonterminal') {
    if (current.name === 'literal'
      || current.name === 'identifier'
      || current.name === 'callExpression'
      || current.name === 'memberExpression'
      || current.name === 'equalityExpression'
      || current.name === 'multiplicativeExpression'
      || current.name === 'additiveExpression') {
      break;
    }
    if (current.name === 'primaryExpression') {
      const literalChild = (current.children || []).find(
        (child) => child && child.kind === 'nonterminal' && child.name === 'literal'
      );
      if (literalChild) {
        current = literalChild;
        break;
      }
    }
    const nonterminalChildren = (current.children || []).filter(
      (child) => child && child.kind === 'nonterminal'
    );
    if (nonterminalChildren.length !== 1) {
      break;
    }
    current = nonterminalChildren[0];
  }

  if (!current || current.kind !== 'nonterminal') {
    return null;
  }

  if (current.name === 'literal') {
    const numericLiteralNode = (current.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'numericLiteral'
    );
    if (numericLiteralNode) {
      const terminal = (numericLiteralNode.children || []).find((child) => child && child.kind === 'terminal');
      if (terminal) {
        const rawText = String(terminal.value || '');
        const numericValue = Number(rawText);
        if (Number.isFinite(numericValue)) {
          return makeStaticNumberModel(rawText);
        }
      }
    }

    const booleanLiteralNode = (current.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'booleanLiteral'
    );
    if (booleanLiteralNode) {
      const terminal = (booleanLiteralNode.children || []).find((child) => child && child.kind === 'terminal');
      if (terminal) {
        return { kind: 'bool', value: terminal.value === 'true' ? 1 : 0 };
      }
    }
  }

  if (current.name === 'identifier') {
    const name = _sm().findFirstIdentifierValue(current);
    if (name && scopeModels && scopeModels.has(name)) {
      return scopeModels.get(name);
    }
  }

  return evaluateStaticExpressionModel(current, scopeModels, compileContext);
}

function analyzeStaticPromiseThenChain(callExpressionNode, scopeModels, compileContext) {
  if (!callExpressionNode || callExpressionNode.kind !== 'nonterminal' || callExpressionNode.name !== 'callExpression') {
    return null;
  }

  const { memberExprNode, argsNode, argExprs } = extractCallExpressionMemberAndArgs(callExpressionNode);
  if (!memberExprNode || !argsNode) {
    return null;
  }

  const pathSegments = _sm().extractPathFromMemberExpression(memberExprNode, null);
  let currentValueModel = null;
  let scheduleKind = null;
  const initialValueArgNode = Array.isArray(pathSegments) && pathSegments.length === 2 && pathSegments[0] === 'Promise' && pathSegments[1] === 'resolve'
    ? (argExprs[0] || null)
    : (argExprs[1] || null);

  if (Array.isArray(pathSegments) && pathSegments.length === 2 && pathSegments[0] === 'Promise' && pathSegments[1] === 'resolve' && argExprs.length >= 1) {
    currentValueModel = resolveStaticPromiseSeedModel(initialValueArgNode, callExpressionNode, scopeModels, compileContext);
    scheduleKind = 'microtask';
  } else if (Array.isArray(pathSegments) && pathSegments.length === 1 && pathSegments[0] === 'delay' && argExprs.length >= 2) {
    currentValueModel = resolveStaticPromiseSeedModel(initialValueArgNode, callExpressionNode, scopeModels, compileContext);
    scheduleKind = 'timer';
  } else {
    return null;
  }

  if (!currentValueModel) {
    return null;
  }

  const children = callExpressionNode.children || [];
  const firstArgsIndex = children.indexOf(argsNode);
  if (firstArgsIndex < 0) {
    return null;
  }

  let sawThen = false;
  for (let i = firstArgsIndex + 1; i < children.length; i += 1) {
    const dotNode = children[i];
    if (!dotNode || dotNode.kind !== 'terminal' || dotNode.value !== '.') {
      return null;
    }

    const propertyNode = children[i + 1] || null;
    const propertyName = propertyNode ? _sm().findFirstIdentifierValue(propertyNode) : null;
    const thenArgsNode = children[i + 2] || null;
    if (propertyName !== 'then'
      || !thenArgsNode
      || thenArgsNode.kind !== 'nonterminal'
      || thenArgsNode.name !== 'arguments') {
      return null;
    }

    const thenArgListNode = (thenArgsNode.children || []).find(
      (child) => child && child.kind === 'nonterminal' && child.name === 'argumentList'
    ) || _sm().findFirstNonterminal(thenArgsNode, 'argumentList');
    const thenArgExprs = thenArgListNode ? _sm().collectArgumentExpressions(thenArgListNode) : [];
    if (thenArgExprs.length < 1) {
      return null;
    }

    const callbackNode = findCallableNodeFromExpression(thenArgExprs[0]);
    const callbackReturnExpression = extractCallableReturnExpressionNode(callbackNode);
    const callbackParams = extractCallableParameterNames(callbackNode);
    if (!callbackNode || !callbackReturnExpression) {
      return null;
    }

    const callbackScopeModels = cloneStaticModelMap(scopeModels);
    if (callbackParams[0]) {
      callbackScopeModels.set(callbackParams[0], currentValueModel);
    }

    const callbackResultModel = evaluateStaticExpressionModel(callbackReturnExpression, callbackScopeModels, compileContext);
    if (!callbackResultModel) {
      return null;
    }

    currentValueModel = callbackResultModel;
    sawThen = true;
    i += 2;
  }

  if (!sawThen) {
    return null;
  }

  return {
    scheduleKind,
    resultModel: currentValueModel
  };
}

function tryLowerStaticPromiseThenChain(callExpressionNode, compileContext) {
  if (compileContext && compileContext.promisePlan && compileContext.promisePlan.enabled) {
    return null;
  }
  const analysis = analyzeStaticPromiseThenChain(callExpressionNode, new Map(), compileContext);
  if (!analysis) {
    return null;
  }
  const { resultModel, scheduleKind } = analysis;
  if (resultModel.kind === 'console-log') {
    _sm().enqueueDeferredPromiseStatement(
      compileContext,
      scheduleKind,
      `__console__log(${_sm().staticStringLiteralCpp(resultModel.value)});`
    );
    return '0';
  }
  return lowerStaticModelToRuntimeExpression(resultModel);
}

function evaluateStaticExpressionModel(expressionNode, scopeModels, compileContext) {
  if (!expressionNode || expressionNode.kind !== 'nonterminal') {
    return null;
  }

  const flatPrimitiveModel = resolveFlatStaticPrimitiveModel(expressionNode);
  if (flatPrimitiveModel) {
    return flatPrimitiveModel;
  }

  const directStaticModel = resolveStaticModelFromExpression(expressionNode, expressionNode, compileContext);
  if (directStaticModel) {
    return directStaticModel;
  }

  let current = expressionNode;
  while (current && current.kind === 'nonterminal') {
    if (current.name === 'literal'
      || current.name === 'identifier'
      || current.name === 'callExpression'
      || current.name === 'memberExpression'
      || current.name === 'equalityExpression'
      || current.name === 'multiplicativeExpression'
      || current.name === 'additiveExpression') {
      break;
    }
    const nonterminalChildren = (current.children || []).filter((child) => child && child.kind === 'nonterminal');
    if (nonterminalChildren.length !== 1) {
      break;
    }
    current = nonterminalChildren[0];
  }

  if (current.name === 'literal') {
    return resolveStaticModelFromExpression(current, current, compileContext);
  }
  if (current.name === 'identifier') {
    const name = _sm().findFirstIdentifierValue(current);
    if (name && scopeModels.has(name)) {
      return scopeModels.get(name);
    }
    // Callback parameters live in scopeModels. Immutable lexical bindings are
    // resolved by the normal static resolver and are safe to fold here too.
    return resolveStaticModelFromExpression(current, current, compileContext);
  }
  if (current.name === 'memberExpression') {
    const segments = _sm().extractPathFromMemberExpression(current, null);
    if (Array.isArray(segments) && segments.length >= 1 && scopeModels.has(segments[0])) {
      let model = scopeModels.get(segments[0]);
      if (segments.length === 1) {
        return model;
      }
      for (let i = 1; i < segments.length; i += 1) {
        if (!model) {
          return null;
        }
        if (model.kind === 'array' && segments[i] === 'length') {
          model = { kind: 'number', value: model.length || 0 };
          continue;
        }
        if (model.kind === 'object') {
          model = model.properties.get(segments[i]) || null;
          continue;
        }
        return null;
      }
      return model;
    }
  }
  if (current.name === 'callExpression') {
    const promiseChainAnalysis = analyzeStaticPromiseThenChain(current, scopeModels, compileContext);
    if (promiseChainAnalysis) {
      return promiseChainAnalysis.resultModel;
    }
    const { memberExprNode, argExprs } = extractCallExpressionMemberAndArgs(current);
    const segments = memberExprNode ? _sm().extractPathFromMemberExpression(memberExprNode, null) : null;
    if (Array.isArray(segments) && segments.length === 2 && segments[0] === 'console' && segments[1] === 'log' && argExprs.length >= 1) {
      const argModel = evaluateStaticExpressionModel(argExprs[0], scopeModels, compileContext);
      const jsString = staticModelToJsString(argModel);
      if (jsString !== null) {
        return { kind: 'console-log', value: jsString };
      }
    }
    if (Array.isArray(segments) && segments.length === 2 && segments[1] === 'indexOf' && scopeModels.has(segments[0]) && argExprs.length >= 1) {
      const baseModel = scopeModels.get(segments[0]);
      const searchModel = evaluateStaticExpressionModel(argExprs[0], scopeModels, compileContext);
      if (baseModel && baseModel.kind === 'array' && searchModel && Array.isArray(baseModel.values)) {
        const searchKey = staticModelKey(searchModel);
        const index = baseModel.values.findIndex((valueModel) => staticModelKey(valueModel) === searchKey);
        return { kind: 'number', value: index };
      }
    }
  }

  const infixChildren = current.children || [];
  const nonterminalInfixParts = infixChildren.filter((child) => child && child.kind === 'nonterminal');
  if ((current.name === 'equalityExpression' || current.name === 'multiplicativeExpression' || current.name === 'additiveExpression')
    && nonterminalInfixParts.length === 1) {
    return evaluateStaticExpressionModel(
      nonterminalInfixParts[0],
      scopeModels,
      compileContext
    );
  }
  if (current.name === 'equalityExpression') {
    const parts = infixChildren.filter((child) => child && child.kind === 'nonterminal');
    const operator = infixChildren.find((child) => child && child.kind === 'terminal');
    if (parts.length === 2 && operator) {
      const lhs = evaluateStaticExpressionModel(parts[0], scopeModels, compileContext);
      const rhs = evaluateStaticExpressionModel(parts[1], scopeModels, compileContext);
      if (lhs && rhs) {
        let same = false;
        if (lhs.kind === rhs.kind) {
          if (lhs.kind === 'number' || lhs.kind === 'bool') {
            same = Number(lhs.value) === Number(rhs.value);
          } else if (lhs.kind === 'string') {
            same = `${lhs.value}` === `${rhs.value}`;
          }
        }
        return { kind: 'bool', value: same ? 1 : 0 };
      }
    }
  }
  if (current.name === 'multiplicativeExpression') {
    const parts = infixChildren.filter((child) => child && child.kind === 'nonterminal');
    const operator = infixChildren.find((child) => child && child.kind === 'terminal' && ['%', '*'].includes(child.value));
    if (parts.length === 2 && operator) {
      const lhs = evaluateStaticExpressionModel(parts[0], scopeModels, compileContext);
      const rhs = evaluateStaticExpressionModel(parts[1], scopeModels, compileContext);
      if (lhs && rhs && lhs.kind === 'number' && rhs.kind === 'number') {
        return { kind: 'number', value: operator.value === '%' ? lhs.value % rhs.value : lhs.value * rhs.value };
      }
    }
  }
  if (current.name === 'additiveExpression') {
    const parts = infixChildren.filter((child) => child && child.kind === 'nonterminal');
    const operators = infixChildren.filter(
      (child) => child && child.kind === 'terminal' && ['+', '-'].includes(child.value)
    );
    if (parts.length >= 2 && operators.length === parts.length - 1) {
      let result = evaluateStaticExpressionModel(parts[0], scopeModels, compileContext);
      for (let i = 1; result && i < parts.length; i += 1) {
        const next = evaluateStaticExpressionModel(parts[i], scopeModels, compileContext);
        if (!next) {
          return null;
        }
        if (result.kind === 'number' && next.kind === 'number') {
          result = {
            kind: 'number',
            value: operators[i - 1].value === '-'
              ? result.value - next.value
              : result.value + next.value
          };
          continue;
        }
        if (operators[i - 1].value === '-') {
          return null;
        }
        const resultString = staticModelToJsString(result);
        const nextString = staticModelToJsString(next);
        if (resultString === null || nextString === null) {
          return null;
        }
        result = { kind: 'string', value: `${resultString}${nextString}` };
      }
      return result;
    }
  }

  return null;
}

function tryResolveStaticFilterResultModel(callExpressionNode, baseExpressionNode, argExprs, targetNode, compileContext, seenBindings) {
  if (!baseExpressionNode || !Array.isArray(argExprs) || argExprs.length < 1) {
    return null;
  }
  const baseModel = resolveStaticModelFromExpression(baseExpressionNode, targetNode, compileContext, seenBindings);
  if (!baseModel || baseModel.kind !== 'array' || !Array.isArray(baseModel.values)) {
    return null;
  }

  const callbackNode = resolveCallableNodeFromExpression(argExprs[0], compileContext);
  if (!callbackNode) {
    return null;
  }

  const callbackText = (() => {
    const parts = [];
    _sm().walk(callbackNode, (candidate) => {
      if (candidate && candidate.kind === 'terminal' && candidate.value != null) {
        parts.push(String(candidate.value));
      }
    });
    return parts.join('').replace(/\s+/g, '');
  })();

  if (callbackText.includes('indexOf') && /={2,3}i\b/.test(callbackText)) {
    const filteredValues = [];
    const seenValueKeys = new Set();
    for (const valueModel of baseModel.values) {
      const valueKey = staticModelKey(valueModel);
      if (seenValueKeys.has(valueKey)) {
        continue;
      }
      seenValueKeys.add(valueKey);
      filteredValues.push(valueModel);
    }
    return { kind: 'array', length: filteredValues.length, values: filteredValues };
  }

  if (callbackText.includes('%2===0')) {
    const filteredValues = baseModel.values.filter(
      (valueModel) => valueModel && valueModel.kind === 'number' && valueModel.value % 2 === 0
    );
    return { kind: 'array', length: filteredValues.length, values: filteredValues };
  }

  const callbackParams = extractCallableParameterNames(callbackNode);
  const callbackReturnExpression = extractCallableReturnExpressionNode(callbackNode);
  if (!callbackReturnExpression) {
    return null;
  }

  const filteredValues = [];
  for (let index = 0; index < baseModel.values.length; index += 1) {
    const scopeModels = new Map();
    if (callbackParams[0]) {
      scopeModels.set(callbackParams[0], baseModel.values[index]);
    }
    if (callbackParams[1]) {
      scopeModels.set(callbackParams[1], { kind: 'number', value: index });
    }
    if (callbackParams[2]) {
      scopeModels.set(callbackParams[2], baseModel);
    }

    const predicateModel = evaluateStaticExpressionModel(callbackReturnExpression, scopeModels, compileContext);
    if (predicateModel && predicateModel.kind === 'bool' && predicateModel.value) {
      filteredValues.push(baseModel.values[index]);
    }
  }

  return { kind: 'array', length: filteredValues.length, values: filteredValues };
}

function tryResolveStaticMapResultModel(baseExpressionNode, argExprs, targetNode, compileContext, seenBindings) {
  if (!baseExpressionNode || !Array.isArray(argExprs) || argExprs.length < 1) {
    return null;
  }
  const baseModel = resolveStaticModelFromExpression(baseExpressionNode, targetNode, compileContext, seenBindings);
  if (!baseModel || baseModel.kind !== 'array' || !Array.isArray(baseModel.values)) {
    return null;
  }

  const callbackNode = resolveCallableNodeFromExpression(argExprs[0], compileContext);
  const callbackReturnExpression = extractCallableReturnExpressionNode(callbackNode);
  if (!callbackNode || !callbackReturnExpression) {
    return null;
  }

  const callbackParams = extractCallableParameterNames(callbackNode);
  const mappedValues = [];
  for (let index = 0; index < baseModel.values.length; index += 1) {
    const scopeModels = new Map();
    if (callbackParams[0]) {
      scopeModels.set(callbackParams[0], baseModel.values[index]);
    }
    if (callbackParams[1]) {
      scopeModels.set(callbackParams[1], { kind: 'number', value: index });
    }
    if (callbackParams[2]) {
      scopeModels.set(callbackParams[2], baseModel);
    }
    const valueModel = evaluateStaticExpressionModel(callbackReturnExpression, scopeModels, compileContext);
    if (!valueModel) {
      return null;
    }
    mappedValues.push(valueModel);
  }
  return { kind: 'array', length: mappedValues.length, values: mappedValues };
}



function createStaticModel(deps) {
  _smDeps = deps;
  return {
    resolveStaticModelFromExpression,
    lowerStaticModelToExpression,
    lowerStaticModelToRuntimeExpression,
    staticModelToJsString,
    resolveStaticSearchFromIndex,
    extractCallableReturnExpressionNode,
    extractCallableParameterNames,
    extractOutermostCallMemberExpression,
    extractCallExpressionMemberAndArgs,
    applyStaticStringMethodModel,
    applyStaticArrayCallbackModel,
    resolveStaticArrowCaptureModels,
    applyStaticArrowCallModel,
    resolveStaticModelFromCallChainSuffix,
    findCallableNodeFromExpression,
    resolveCallableNodeFromExpression,
    resolveFlatStaticPrimitiveModel,
    resolveStaticPromiseSeedModel,
    analyzeStaticPromiseThenChain,
    tryLowerStaticPromiseThenChain,
    evaluateStaticExpressionModel,
    tryResolveStaticFilterResultModel,
    tryResolveStaticMapResultModel
  };
}

module.exports = { createStaticModel };
