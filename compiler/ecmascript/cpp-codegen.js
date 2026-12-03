'use strict';

let _cgDeps = null;
function _cg() { return _cgDeps; }


function lowerAsyncStateStatements(machine, stateIndex, compileContext) {
  const statementNodes = Array.isArray(machine.statementNodes) ? machine.statementNodes : [];
  const suspendPoints = Array.isArray(machine.body) ? machine.body : [];
  const previousSuspend = stateIndex === 0 ? null : suspendPoints[stateIndex - 1];
  const nextSuspend = suspendPoints[stateIndex] || null;
  const startIndex = previousSuspend ? previousSuspend.statementIndex + 1 : 0;
  const endIndex = nextSuspend ? nextSuspend.statementIndex : statementNodes.length;
  const lines = [];

  _cg().beginDeferredPromiseQueueScope(compileContext);
  for (let index = startIndex; index < endIndex; index += 1) {
    _cg().resetStatementLoweringState(compileContext);
    lines.push(..._cg().lowerStatementNode(statementNodes[index], compileContext, 3, { returnTypeCpp: machine.returnValueCppType }));
  }
  lines.push(..._cg().takeDeferredPromiseStatements(compileContext, '      '));
  return { lines, suspendPoint: nextSuspend };
}

function findAsyncIfGuard(machine, suspendPoint) {
  const awaitNode = suspendPoint && suspendPoint.awaitNode;
  if (!awaitNode) { return null; }

  for (const statementNode of (machine.statementNodes || [])) {
    if (!_cg().nodeContainsTarget(statementNode, awaitNode)) { continue; }
    const ifNodes = [];
    _cg().walk(statementNode, (node) => {
      if (node && node.kind === 'nonterminal' && node.name === 'ifStatement') {
        ifNodes.push(node);
      }
    });

    let ifNodeCount = 0;
    for (const _ifn of ifNodes) {
      ifNodeCount += 1;
    }
    for (let ifIndex = ifNodeCount - 1; ifIndex >= 0; ifIndex -= 1) {
      const ifNode = ifNodes[ifIndex];
      const branchStatements = (ifNode.children || []).filter(
        (child) => child && child.kind === 'nonterminal' && child.name === 'statement'
      );
      const consequent = branchStatements[0] || null;
      const alternate = branchStatements[1] || null;
      const inConsequent = consequent && _cg().nodeContainsTarget(consequent, awaitNode);
      const activeBranch = inConsequent ? consequent : alternate;
      if (!activeBranch || !_cg().nodeContainsTarget(activeBranch, awaitNode)) { continue; }

      const awaitNodes = [];
      _cg().walk(activeBranch, (node) => {
        if (node && node.kind === 'nonterminal' && node.name === 'awaitExpression') {
          awaitNodes.push(node);
        }
      });
      let awaitNodeCount = 0;
      for (const _an of awaitNodes) {
        awaitNodeCount += 1;
      }
      const awaitIndex = awaitNodes.findIndex((n) => n === awaitNode);
      if (awaitIndex < 0) { continue; }

      const condition = (ifNode.children || []).find(
        (child) => child && child.kind === 'nonterminal' && child.name === 'expression'
      ) || null;
      if (condition) {
        const block = _cg().findFirstNonterminal(activeBranch, 'block');
        const consequentStatements = block
          ? (block.children || []).filter((child) => child && child.kind === 'nonterminal' && child.name === 'statement')
          : [consequent];
        const awaitStatementIndex = consequentStatements.findIndex(
          (statement) => _cg().nodeContainsTarget(statement, awaitNode)
        );
        if (awaitStatementIndex < 0) { continue; }
        const previousAwaitStatementIndex = awaitIndex === 0
          ? -1
          : consequentStatements.findIndex((statement) => _cg().nodeContainsTarget(statement, awaitNodes[awaitIndex - 1]));
        const nextAwaitStatementIndex = awaitIndex + 1 < awaitNodeCount
          ? consequentStatements.findIndex((statement) => _cg().nodeContainsTarget(statement, awaitNodes[awaitIndex + 1]))
          : consequentStatements.length;
        if (previousAwaitStatementIndex >= awaitStatementIndex || nextAwaitStatementIndex <= awaitStatementIndex) {
          continue;
        }
        return {
          condition,
          alternate,
          branchKind: inConsequent ? 'consequent' : 'alternate',
          alternateHasAwait: !!_cg().findFirstNonterminal(alternate, 'awaitExpression'),
          ifNode,
          isFirstAwait: awaitIndex === 0,
          isLastAwait: awaitIndex + 1 === awaitNodeCount,
          preAwaitStatements: consequentStatements.slice(previousAwaitStatementIndex + 1, awaitStatementIndex),
          postAwaitStatements: awaitIndex + 1 === awaitNodeCount
            ? consequentStatements.slice(awaitStatementIndex + 1, nextAwaitStatementIndex)
            : []
        };
      }
    }
  }

  return null;
}

function getAsyncLoopKind(loop) {
  const loopToken = (loop && loop.children || []).find(
    (child) => child && child.kind === 'terminal' && (child.value === 'for' || child.value === 'while')
  );
  return loopToken ? loopToken.value : null;
}

function findEnclosingAsyncLoopNodes(machine, awaitNode) {
  const loops = [];
  for (const statementNode of (machine.statementNodes || [])) {
    if (!_cg().nodeContainsTarget(statementNode, awaitNode)) continue;
    _cg().walk(statementNode, (node) => {
      if (
        node
        && node.kind === 'nonterminal'
        && node.name === 'iterationStatement'
        && _cg().nodeContainsTarget(node, awaitNode)
        && getAsyncLoopKind(node)
      ) {
        loops.push(node);
      }
    });
  }
  return loops;
}

function findAsyncWhileGuard(machine, suspendPoint, selectedLoop = null) {
  const awaitNode = suspendPoint && suspendPoint.awaitNode;
  if (!awaitNode) return null;
  const loops = selectedLoop ? [selectedLoop] : findEnclosingAsyncLoopNodes(machine, awaitNode);
  for (const loop of loops) {
    if (getAsyncLoopKind(loop) !== 'while') continue;
    const condition = (loop.children || []).find((child) => child && child.kind === 'nonterminal' && child.name === 'expression');
    const body = (loop.children || []).find((child) => child && child.kind === 'nonterminal' && child.name === 'statement');
    const block = body && _cg().findFirstNonterminal(body, 'block');
    const statements = block ? (block.children || []).filter((child) => child && child.kind === 'nonterminal' && child.name === 'statement') : [];
    const awaitStatements = statements.filter((statement) => _cg().findFirstNonterminal(statement, 'awaitExpression'));
    const awaitIndex = awaitStatements.findIndex((statement) => _cg().nodeContainsTarget(statement, awaitNode));
    if (!condition || awaitIndex < 0) continue;
    const statementIndex = statements.findIndex((statement) => _cg().nodeContainsTarget(statement, awaitNode));
    if (statementIndex < 0) continue;
    const previousStatementIndex = awaitIndex === 0
      ? -1
      : statements.findIndex((statement) => statement === awaitStatements[awaitIndex - 1]);
    return {
      condition,
      isLastAwait: awaitIndex === awaitStatements.length - 1,
      preAwaitStatements: statements.slice(previousStatementIndex + 1, statementIndex),
      postAwaitStatements: awaitIndex === awaitStatements.length - 1 ? statements.slice(statementIndex + 1) : []
    };
  }
  return null;
}

function findAsyncForGuard(machine, suspendPoint, selectedLoop = null) {
  const awaitNode = suspendPoint && suspendPoint.awaitNode;
  if (!awaitNode) return null;
  const loops = selectedLoop ? [selectedLoop] : findEnclosingAsyncLoopNodes(machine, awaitNode);
  for (const loop of loops) {
    if (getAsyncLoopKind(loop) !== 'for') continue;
    const body = (loop.children || []).find((child) => child && child.kind === 'nonterminal' && child.name === 'statement');
    const block = body && _cg().findFirstNonterminal(body, 'block');
    const statements = block ? (block.children || []).filter((child) => child && child.kind === 'nonterminal' && child.name === 'statement') : [];
    const awaitStatements = statements.filter((statement) => _cg().findFirstNonterminal(statement, 'awaitExpression'));
    const awaitIndex = awaitStatements.findIndex((statement) => _cg().nodeContainsTarget(statement, awaitNode));
    if (awaitIndex < 0) continue;

    const lexicalDeclaration = (loop.children || []).find((child) => child && child.kind === 'nonterminal' && child.name === 'lexicalDeclaration');
    const lexicalBinding = lexicalDeclaration && _cg().findFirstNonterminal(lexicalDeclaration, 'lexicalBinding');
    const bindingIdentifier = lexicalBinding && _cg().findFirstNonterminal(lexicalBinding, 'bindingIdentifier');
    const initializer = lexicalBinding && _cg().findFirstNonterminal(lexicalBinding, 'initializer');
    const initializerExpression = initializer && _cg().findFirstNonterminal(initializer, 'assignmentExpression');
    const variableName = bindingIdentifier && _cg().findFirstIdentifierValue(bindingIdentifier);
    const expressions = (loop.children || []).filter((child) => child && child.kind === 'nonterminal' && child.name === 'expression');
    const condition = expressions[0] || null;
    const increment = expressions[1] || null;
    const statementIndex = statements.findIndex((statement) => _cg().nodeContainsTarget(statement, awaitNode));
    if (!variableName || !initializerExpression || !condition || !increment || statementIndex < 0) continue;
    const previousStatementIndex = awaitIndex === 0
      ? -1
      : statements.findIndex((statement) => statement === awaitStatements[awaitIndex - 1]);

    return {
      variableName,
      initializerExpression,
      condition,
      increment,
      isLastAwait: awaitIndex === awaitStatements.length - 1,
      preAwaitStatements: statements.slice(previousStatementIndex + 1, statementIndex),
      postAwaitStatements: awaitIndex === awaitStatements.length - 1 ? statements.slice(statementIndex + 1) : []
    };
  }
  return null;
}

function findAsyncLoopGuards(machine, suspendPoint) {
  const awaitNode = suspendPoint && suspendPoint.awaitNode;
  if (!awaitNode) return [];
  return findEnclosingAsyncLoopNodes(machine, awaitNode)
    .map((loop, depth) => {
      const kind = getAsyncLoopKind(loop);
      const guard = kind === 'while'
        ? findAsyncWhileGuard(machine, suspendPoint, loop)
        : findAsyncForGuard(machine, suspendPoint, loop);
      return guard ? { ...guard, kind, depth } : null;
    })
    .filter((v) => Boolean(v));
}

function getAsyncLoopTailControl(statements) {
  const last = statements && statements[statements.length - 1];
  if (!last) return null;
  if ((last.children || []).some((child) => child && child.kind === 'nonterminal' && child.name === 'breakStatement')) return 'break';
  if ((last.children || []).some((child) => child && child.kind === 'nonterminal' && child.name === 'continueStatement')) return 'continue';
  return null;
}

function extractAsyncAwaitOperand(awaitNode) {
  return awaitNode && (awaitNode.children || []).find(
    (child) => child && child.kind === 'nonterminal'
  ) || null;
}

function extractAsyncPromiseResolveValueNode(suspendPoint) {
  const operand = extractAsyncAwaitOperand(suspendPoint && suspendPoint.awaitNode);
  const callExpression = operand ? _cg().extractDirectCallExpressionNode(operand) : null;
  const { memberExprNode, argExprs } = _cg().extractCallExpressionMemberAndArgs(callExpression);
  const pathSegments = memberExprNode ? _cg().extractPathFromMemberExpression(memberExprNode, null) : null;
  if (!Array.isArray(pathSegments)
    || pathSegments.length !== 2
    || pathSegments[0] !== 'Promise'
    || pathSegments[1] !== 'resolve') {
    return null;
  }
  return argExprs[0] || null;
}

function collectAsyncStateLocalFields(machine, compileContext) {
  const fields = [];
  const bindings = new Set(machine.localBindings || []);

  for (const statementNode of (machine.statementNodes || [])) {
    const declarationNode = (statementNode.children || []).find(
      (child) => child
        && child.kind === 'nonterminal'
        && (child.name === 'variableStatement' || child.name === 'letDeclaration' || child.name === 'constDeclaration')
    );
    const declarationList = declarationNode
      ? (declarationNode.children || []).find(
        (child) => child && child.kind === 'nonterminal' && child.name === 'variableDeclarationList'
      )
      : null;
    for (const declaration of _cg().extractVariableDeclarations(declarationList)) {
      const name = _cg().extractVariableDeclarationName(declaration);
      if (!name || !bindings.has(name) || fields.some((field) => String(field.name) === String(name))) {
        continue;
      }
      const initializer = _cg().extractVariableDeclarationInitializer(declaration);
      const awaitNode = initializer ? _cg().findFirstNonterminal(initializer, 'awaitExpression') : null;
      const awaitedValueNode = awaitNode
        ? extractAsyncPromiseResolveValueNode({ awaitNode })
        : null;
      fields.push({
        name,
        fieldName: `__local_${name}`,
        cppType: awaitedValueNode
          ? _cg().inferInitializerCppType(awaitedValueNode, compileContext)
          : awaitNode
            ? 'int'
          : _cg().inferInitializerCppType(initializer, compileContext)
      });
    }

    _cg().walk(statementNode, (node) => {
      if (node && node.kind === 'nonterminal' && node.name === 'variableDeclaration') {
        const name = _cg().extractVariableDeclarationName(node);
        if (!name || fields.some((field) => String(field.name) === String(name))) return;
        const initializer = _cg().extractVariableDeclarationInitializer(node);
        fields.push({
          name,
          fieldName: `__local_${name}`,
          cppType: _cg().inferInitializerCppType(initializer, compileContext)
        });
        return;
      }
      if (!node || node.kind !== 'nonterminal' || node.name !== 'lexicalBinding') return;
      const bindingIdentifier = _cg().findFirstNonterminal(node, 'bindingIdentifier');
      const initializer = _cg().findFirstNonterminal(node, 'initializer');
      const name = bindingIdentifier && _cg().findFirstIdentifierValue(bindingIdentifier);
      const initializerExpression = initializer && _cg().findFirstNonterminal(initializer, 'assignmentExpression');
      if (!name || !initializerExpression || fields.some((field) => String(field.name) === String(name))) return;
      fields.push({
        name,
        fieldName: `__local_${name}`,
        cppType: _cg().inferInitializerCppType(initializerExpression, compileContext)
      });
    });
  }

  return fields;
}

function awaitUsesDynamicRuntimeTransport(suspendPoint) {
  return !extractAsyncPromiseResolveValueNode(suspendPoint);
}

function collectAsyncStateDynamicHandleFields(machine, localFields) {
  const dynamicFields = new Map(
    machine.body
      .filter((suspendPoint) => suspendPoint && suspendPoint.resultBinding && awaitUsesDynamicRuntimeTransport(suspendPoint))
      .map((suspendPoint) => [
        suspendPoint.resultBinding.name,
        `__local_${suspendPoint.resultBinding.name}`
      ])
  );
  const localFieldNames = new Map(localFields.map((field) => [field.name, field.fieldName]));

  // Method results remain opaque host values. Discover these declarations after
  // the awaited bindings so a later local can be used like any other handle.
  let changed = true;
  while (changed) {
    changed = false;
    for (const statementNode of (machine.statementNodes || [])) {
      _cg().walk(statementNode, (node) => {
        if (!node || node.kind !== 'nonterminal' || node.name !== 'variableDeclaration') return;
        const name = _cg().extractVariableDeclarationName(node);
        const initializer = _cg().extractVariableDeclarationInitializer(node);
        const callNode = initializer ? _cg().extractDirectCallExpressionNode(initializer) : null;
        const memberExprNode = callNode ? _cg().extractOutermostCallMemberExpression(callNode) : null;
        const segments = memberExprNode ? _cg().extractPathFromMemberExpression(memberExprNode, null) : null;
        if (!name || dynamicFields.has(name) || !localFieldNames.has(name)
          || !segments || segments.length < 2 || !dynamicFields.has(segments[0])) {
          return;
        }
        dynamicFields.set(name, localFieldNames.get(name));
        changed = true;
      });
    }
  }
  return dynamicFields;
}

function lowerAsyncAwaitedExpression(suspendPoint, compileContext) {
  const operand = extractAsyncAwaitOperand(suspendPoint && suspendPoint.awaitNode);
  return operand ? _cg().lowerExpressionValue(operand, compileContext) : suspendPoint.awaitedExpr;
}

function lowerAsyncAwaitResultAssignment(suspendPoint, compileContext) {
  const binding = suspendPoint && suspendPoint.resultBinding;
  if (!binding || binding.kind !== 'declaration' || !binding.name) {
    return null;
  }

  const fieldName = compileContext
    && compileContext.asyncStateLocalFields
    && compileContext.asyncStateLocalFields.get(binding.name);
  const valueNode = extractAsyncPromiseResolveValueNode(suspendPoint);
  if (!fieldName) {
    _cg().reportUnsupportedLowering(
      compileContext,
      'async-await-result-unlowerable',
      `await result assignment for '${binding.name}' could not be associated with async state`
    );
    return null;
  }

  if (!valueNode) {
    const fieldType = compileContext
      && compileContext.asyncStateLocalFieldTypes
      && compileContext.asyncStateLocalFieldTypes.get(binding.name);
    if (fieldType === 'const char*' || fieldType === 'void*') {
      _cg().reportUnsupportedLowering(
        compileContext,
        'async-await-result-unlowerable',
        `await result assignment for '${binding.name}' requires a scalar runtime value; string and object transport are not available yet`
      );
      return null;
    }
    const takeResult = fieldType === 'double'
      ? '__async_take_f64((void*)__sm)'
      : '__async_take_i32((void*)__sm)';
    return `      __sm->${fieldName} = ${takeResult};`;
  }

  const value = _cg().lowerExpressionValue(valueNode, compileContext);
  return value === null ? null : `      __sm->${fieldName} = ${value};`;
}

function emitAsyncStateMachinesCpp(machines, bridgePlanByFunctionName = new Map(), compileContext = null) {
  if (!machines || machines.length === 0) { return ''; }

  return machines.map((machine) => {
    const structName = `__async_${machine.name}`;
    const machinePlan = bridgePlanByFunctionName.get(machine.name) || null;
    let terminalState = 0;
    terminalState = machine.suspendPointCount;
    terminalState += 1;
    let nextSyntheticState = terminalState + 1;
    const syntheticCatchStates = [];
    const syntheticFinallyStates = [];
    const syntheticExceptionRouteStates = [];
    const exceptionRoutesBySuspend = new Map();
    for (const suspendPoint of (machine.body || [])) {
      const frames = (suspendPoint && suspendPoint.exceptionFrames) || [{
        catchHandlers: (suspendPoint && suspendPoint.catchHandlers) || [],
        finallyHandler: ((suspendPoint && suspendPoint.finallyHandlers) || [])[0] || null
      }];
      const routes = [];
      for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
        const frame = frames[frameIndex];
        const route = {
          stateId: nextSyntheticState,
          catchStates: [],
          finallyState: null,
          nextStateId: terminalState,
          frameIndex,
          frameDepth: frames.length - frameIndex
        };
        nextSyntheticState += 1;
        for (const handler of (frame.catchHandlers || [])) {
          const entry = {
            stateId: nextSyntheticState,
            handler,
            continuationStateId: suspendPoint.stateId,
            postCatchFinallyState: null
          };
          nextSyntheticState += 1;
          route.catchStates.push(entry);
          syntheticCatchStates.push(entry);
        }
        if (frame.finallyHandler) {
          const entry = { stateId: nextSyntheticState, handler: frame.finallyHandler, nextStateId: terminalState };
          nextSyntheticState += 1;
          route.finallyState = entry;
          syntheticFinallyStates.push(entry);
        }
        if (frame.finallyHandler) {
          for (const catchState of route.catchStates) {
            const entry = {
              stateId: nextSyntheticState,
              handler: frame.finallyHandler,
              nextStateId: catchState.continuationStateId
            };
            nextSyntheticState += 1;
            catchState.postCatchFinallyState = entry;
            syntheticFinallyStates.push(entry);
          }
        }
        syntheticExceptionRouteStates.push(route);
        routes.push(route);
      }
      for (let index = 0; index < routes.length; index += 1) {
        const route = routes[index];
        let nextStateId = terminalState;
        if (index + 1 < routes.length) {
          const nextRoute = routes[index + 1];
          nextStateId = nextRoute.stateId;
        }
        route.nextStateId = nextStateId;
        const finallyState = route.finallyState;
        if (finallyState) {
          finallyState.nextStateId = nextStateId;
        }
      }
      exceptionRoutesBySuspend.set(suspendPoint, routes);
    }
    const ifGuardsBySuspend = new Map();
    const loopGuardsBySuspend = new Map();
    const ifBranchMarkersByNode = new Map();
    let nextIfBranchMarker = 1;
    for (const suspendPoint of (machine.body || [])) {
      const guard = findAsyncIfGuard(machine, suspendPoint);
      if (guard) {
        let markers = ifBranchMarkersByNode.get(guard.ifNode);
        if (!markers) {
          markers = { consequent: nextIfBranchMarker, alternate: nextIfBranchMarker + 1 };
          nextIfBranchMarker += 2;
          ifBranchMarkersByNode.set(guard.ifNode, markers);
        }
        guard.branchMarker = String(guard.branchKind) === 'consequent' ? markers.consequent : markers.alternate;
        guard.otherBranchMarker = String(guard.branchKind) === 'consequent' ? markers.alternate : markers.consequent;
        ifGuardsBySuspend.set(suspendPoint, guard);
      }
      const loopGuards = findAsyncLoopGuards(machine, suspendPoint);
      if (loopGuards.length > 0) loopGuardsBySuspend.set(suspendPoint, loopGuards);
    }
    const localFields = compileContext ? collectAsyncStateLocalFields(machine, compileContext) : [];
    const previousAsyncStateFields = compileContext ? compileContext.asyncStateLocalFields : null;
    const previousAsyncStateFieldTypes = compileContext ? compileContext.asyncStateLocalFieldTypes : null;
    const previousAsyncStateDynamicHandleFields = compileContext ? compileContext.asyncStateDynamicHandleFields : null;
    if (compileContext) {
      const dynamicHandleFields = collectAsyncStateDynamicHandleFields(machine, localFields);
      for (const field of localFields) {
        if (dynamicHandleFields.has(field.name)) {
          field.cppType = 'int';
        }
      }
      compileContext.asyncStateLocalFields = new Map(localFields.map((field) => [field.name, field.fieldName]));
      compileContext.asyncStateLocalFieldTypes = new Map(localFields.map((field) => [field.name, field.cppType]));
      compileContext.asyncStateDynamicHandleFields = dynamicHandleFields;
    }

    const paramFields = machine.params.length === 0
      ? '  /* no parameters */'
      : machine.params.map((p) => `  ${p.cppType} ${p.name};`).join('\n');

    let switchBody = '';
    let spCount = 0;
    spCount = machine.suspendPointCount;

    for (let stateIndex = 0; stateIndex <= spCount; stateIndex += 1) {
      const stateBody = compileContext
        ? lowerAsyncStateStatements(machine, stateIndex, compileContext)
        : { lines: [], suspendPoint: machine.body[stateIndex] || null };
      const suspendPoint = stateBody.suspendPoint;
      const previousSuspendPoint = stateIndex > 0 ? machine.body[stateIndex - 1] : null;
      const previousIfGuard = ifGuardsBySuspend.get(previousSuspendPoint) || null;
      const previousLoopGuards = loopGuardsBySuspend.get(previousSuspendPoint) || [];
      const previousLoopGuard = previousLoopGuards[previousLoopGuards.length - 1] || null;
      const previousParentLoopGuard = previousLoopGuards[previousLoopGuards.length - 2] || null;
      const loopGuards = loopGuardsBySuspend.get(suspendPoint) || [];
      const resumedAssignment = stateIndex > 0
        ? lowerAsyncAwaitResultAssignment(previousSuspendPoint, compileContext)
        : null;
      const previousLoopProgress = previousLoopGuard
        ? `__sm->__loop_progress_${previousLoopGuard.depth | 0}`
        : null;
      const si = stateIndex | 0;
      switchBody += `    case ${si}: ${si === 0 ? '/* initial state */' : `/* resumed after await ${si} */`}\n`;
      let resumeRoutes = [];
      if (exceptionRoutesBySuspend.has(previousSuspendPoint)) {
        resumeRoutes = exceptionRoutesBySuspend.get(previousSuspendPoint);
      }
      if (resumeRoutes.length > 0) {
        switchBody += `      if (__exc_active()) {\n`;
        if (previousIfGuard) {
          switchBody += `        __sm->__branch = 0;\n`;
        }
        let routeStateId = 0;
        routeStateId = resumeRoutes[0].stateId;
        switchBody += `        __sm->__state = ${routeStateId | 0};\n`;
        switchBody += `        ${structName}__resume(__sm);\n`;
        switchBody += `        return;\n`;
        switchBody += `      }\n`;
      }
      if (previousIfGuard && (previousIfGuard.isLastAwait || resumedAssignment || previousIfGuard.postAwaitStatements.length > 0)) {
        switchBody += `      if (__sm->__branch == ${previousIfGuard.branchMarker | 0}) {\n`;
        if (previousIfGuard.isLastAwait && !previousLoopGuard) {
          switchBody += `        __sm->__branch = 0;\n`;
        }
        if (resumedAssignment) {
          switchBody += `${resumedAssignment}\n`;
        }
        for (const statement of previousIfGuard.postAwaitStatements) {
          const postAwaitLines = _cg().lowerStatementNode(
            statement,
            compileContext,
            3,
            { returnTypeCpp: machine.returnValueCppType }
          );
          for (const stmtLine of postAwaitLines) {
            switchBody += `${stmtLine}\n`;
          }
        }
        switchBody += `      }\n`;
      } else if (!previousIfGuard && resumedAssignment) {
        switchBody += `${resumedAssignment}\n`;
      }
      if (previousLoopGuard && previousLoopGuard.isLastAwait) {
        const branchRequirement = previousIfGuard
          ? ` && __sm->__branch == ${previousIfGuard.branchMarker | 0}`
          : '';
        switchBody += `      if (${previousLoopProgress} == 1${branchRequirement}) {\n`;
        const tailControl = getAsyncLoopTailControl(previousLoopGuard.postAwaitStatements);
        const tailStatements = tailControl ? previousLoopGuard.postAwaitStatements.slice(0, -1) : previousLoopGuard.postAwaitStatements;
        for (const statement of tailStatements) {
          for (const stmtLine of _cg().lowerStatementNode(statement, compileContext, 3, { returnTypeCpp: machine.returnValueCppType })) switchBody += `${stmtLine}\n`;
        }
        if (previousIfGuard) {
          switchBody += `        __sm->__branch = 0;\n`;
        }
        if (tailControl === 'break') {
          if (previousParentLoopGuard) {
            switchBody += `        ${previousLoopProgress} = 0;\n`;
            for (const statement of previousParentLoopGuard.postAwaitStatements) {
              for (const stmtLine of _cg().lowerStatementNode(statement, compileContext, 4, { returnTypeCpp: machine.returnValueCppType })) switchBody += `${stmtLine}\n`;
            }
            switchBody += `        __sm->__loop_progress_${previousParentLoopGuard.depth | 0} = 2;\n        __sm->__state = 0;\n        ${structName}__resume(__sm);\n        return;\n      }\n`;
          } else {
            switchBody += `        ${previousLoopProgress} = 0;\n        __sm->__state = ${stateIndex};\n        ${structName}__resume(__sm);\n        return;\n      }\n`;
          }
        } else {
          switchBody += `        ${previousLoopProgress} = 2;\n        __sm->__state = 0;\n        ${structName}__resume(__sm);\n        return;\n      }\n`;
        }
      }
      const initializingLoop = stateIndex === 0 && loopGuards.length > 0;
      const entryLoopProgress = loopGuards.length > 0
        ? `__sm->__loop_progress_${loopGuards[0].depth | 0}`
        : null;
      if (initializingLoop) switchBody += `      if (${entryLoopProgress} == 0) {\n`;
      for (const stmtLine of stateBody.lines) {
        switchBody += `${stmtLine}\n`;
      }
      if (initializingLoop) switchBody += `      }\n`;

      if (!suspendPoint) {
        switchBody += `      __async_complete((void*)__sm);\n`;
        switchBody += `      __free((void*)__sm);\n`;
        switchBody += `      return;\n`;
        continue;
      }

      const i = stateIndex + 1;
      const awaitedExpr = lowerAsyncAwaitedExpression(suspendPoint, compileContext);
      const awaitedExprComment = awaitedExpr
        ? `: ${awaitedExpr}`
        : '';
      const ifGuard = ifGuardsBySuspend.get(suspendPoint) || null;
      const globalScheduleState = machinePlan && Number.isInteger(machinePlan.scheduleStateStart)
        ? (machinePlan.scheduleStateStart + i - 1)
        : i;
      const usesDynamicTransport = awaitUsesDynamicRuntimeTransport(suspendPoint);

      switchBody += `      /* await checkpoint ${i}${awaitedExprComment} */\n`;
      for (let loopIndex = 0; loopIndex < loopGuards.length; loopIndex += 1) {
        const loopGuard = loopGuards[loopIndex];
        const activeLoopProgress = `__sm->__loop_progress_${loopGuard.depth | 0}`;
        const parentLoopGuard = loopGuards[loopIndex - 1] || null;
        const buildLoopExitRoute = () => {
          let routeBody = '';
          if (!parentLoopGuard) {
            const exitProgress = loopGuard.kind === 'for' ? 3 : 0;
            routeBody += `        ${activeLoopProgress} = ${exitProgress};\n        __sm->__state = ${i};\n        ${structName}__resume(__sm);\n        return;\n      }\n`;
            return routeBody;
          }
          routeBody += `        ${activeLoopProgress} = 0;\n`;
          for (const descendantGuard of loopGuards.slice(loopIndex + 1)) {
            routeBody += `        __sm->__loop_progress_${descendantGuard.depth | 0} = 0;\n`;
          }
          for (const statement of parentLoopGuard.postAwaitStatements) {
            for (const stmtLine of _cg().lowerStatementNode(statement, compileContext, 4, { returnTypeCpp: machine.returnValueCppType })) routeBody += `${stmtLine}\n`;
          }
          routeBody += `        __sm->__loop_progress_${parentLoopGuard.depth | 0} = 2;\n        __sm->__state = 0;\n        ${structName}__resume(__sm);\n        return;\n      }\n`;
          return routeBody;
        };
        if (loopGuard.kind === 'while') {
          const loweredCondition = _cg().lowerExpressionValue(loopGuard.condition, compileContext);
          switchBody += `      if (!(${loweredCondition})) {\n`;
          switchBody += buildLoopExitRoute();
          const childLoopGuard = loopGuards[loopIndex + 1] || null;
          if (childLoopGuard) switchBody += `      if (__sm->__loop_progress_${childLoopGuard.depth | 0} == 0) {\n`;
          for (const statement of loopGuard.preAwaitStatements) {
            for (const stmtLine of _cg().lowerStatementNode(statement, compileContext, 3, { returnTypeCpp: machine.returnValueCppType })) switchBody += `${stmtLine}\n`;
          }
          if (childLoopGuard) switchBody += `      }\n`;
          switchBody += `      ${activeLoopProgress} = 1;\n`;
        } else {
          const localField = `__sm->__local_${loopGuard.variableName}`;
          const loweredInitializer = _cg().lowerExpressionValue(loopGuard.initializerExpression, compileContext);
          const loweredCondition = _cg().lowerExpressionValue(loopGuard.condition, compileContext);
          const loweredIncrement = _cg().lowerExpressionValue(loopGuard.increment, compileContext);
          switchBody += `      if (${activeLoopProgress} == 0) {\n        ${localField} = ${loweredInitializer};\n      }\n`;
          switchBody += `      if (${activeLoopProgress} == 2) {\n        ${loweredIncrement};\n      }\n`;
          switchBody += `      if (!(${loweredCondition})) {\n`;
          switchBody += buildLoopExitRoute();
          const childLoopGuard = loopGuards[loopIndex + 1] || null;
          if (childLoopGuard) switchBody += `      if (__sm->__loop_progress_${childLoopGuard.depth | 0} == 0) {\n`;
          for (const statement of loopGuard.preAwaitStatements) {
            for (const stmtLine of _cg().lowerStatementNode(statement, compileContext, 3, { returnTypeCpp: machine.returnValueCppType })) switchBody += `${stmtLine}\n`;
          }
          if (childLoopGuard) switchBody += `      }\n`;
          switchBody += `      ${activeLoopProgress} = 1;\n`;
        }
      }
      if (ifGuard) {
        if (ifGuard.isFirstAwait && ifGuard.branchKind === 'consequent') {
          const loweredCondition = _cg().lowerExpressionValue(ifGuard.condition, compileContext);
          if (loweredCondition !== null) {
            switchBody += `      if (!(${loweredCondition})) {\n`;
            if (ifGuard.alternateHasAwait) {
              switchBody += `        __sm->__branch = ${ifGuard.otherBranchMarker | 0};\n`;
            } else if (ifGuard.alternate) {
              const alternateLines = _cg().lowerStatementNode(
                ifGuard.alternate,
                compileContext,
                3,
                { returnTypeCpp: machine.returnValueCppType }
              );
              for (const stmtLine of alternateLines) {
                switchBody += `${stmtLine}\n`;
              }
            }
            switchBody += `        __sm->__state = ${i};\n`;
            switchBody += `        ${structName}__resume(__sm);\n`;
            switchBody += `        return;\n`;
            switchBody += `      }\n`;
          }
        } else {
          switchBody += `      if (__sm->__branch != ${ifGuard.branchMarker | 0}) {\n`;
          switchBody += `        __sm->__state = ${i};\n`;
          switchBody += `        ${structName}__resume(__sm);\n`;
          switchBody += `        return;\n`;
          switchBody += `      }\n`;
        }
        for (const statement of ifGuard.preAwaitStatements) {
          const preAwaitLines = _cg().lowerStatementNode(
            statement,
            compileContext,
            3,
            { returnTypeCpp: machine.returnValueCppType }
          );
          for (const stmtLine of preAwaitLines) {
            switchBody += `${stmtLine}\n`;
          }
        }
        if (ifGuard.isFirstAwait) {
          switchBody += `      __sm->__branch = ${ifGuard.branchMarker | 0};\n`;
        }
      }
      switchBody += `      __sm->__state = ${i};\n`;
      if (usesDynamicTransport) {
        switchBody += `      __async_prepare_await((void*)__sm, ${globalScheduleState});\n`;
      }
      if (awaitedExpr) {
        switchBody += `      ${awaitedExpr};\n`;
      }
      switchBody += `      __async_schedule((void*)__sm, ${globalScheduleState});\n`;
      switchBody += `      return;\n`;
    }
    for (const entry of syntheticCatchStates) {
      const catchBlock = entry.handler.catchNode
        ? _cg().findFirstNonterminal(entry.handler.catchNode, 'block')
        : null;
      const catchStatements = catchBlock
        ? (catchBlock.children || []).filter((child) => child && child.kind === 'nonterminal' && child.name === 'statement')
        : [];
      switchBody += `    case ${entry.stateId}: { /* async catch handler */\n`;
      switchBody += `      const char* ${entry.handler.paramName} = __async_handle_get_string(__exc_data());\n`;
      switchBody += `      __exc_clear();\n`;
      for (const statement of catchStatements) {
        const loweredCatchLines = _cg().lowerStatementNode(statement, compileContext, 3, { returnTypeCpp: machine.returnValueCppType });
        for (const stmtLine of loweredCatchLines) {
          switchBody += `${stmtLine}\n`;
        }
      }
      const catchContinuationState = entry.postCatchFinallyState
        ? entry.postCatchFinallyState.stateId
        : entry.continuationStateId;
      switchBody += `      __sm->__state = ${catchContinuationState};\n`;
      switchBody += `      ${structName}__resume(__sm);\n`;
      switchBody += `      return;\n`;
      switchBody += `    }\n`;
    }
    for (const route of syntheticExceptionRouteStates) {
      let rStateId = 0;
      rStateId = route.stateId;
      let rFrameIdx = 0;
      rFrameIdx = route.frameIndex;
      let rFrameDepth = 0;
      rFrameDepth = route.frameDepth;
      switchBody += `    case ${rStateId | 0}: { /* async exception frame ${rFrameIdx | 0} */\n`;
      switchBody += `      /* exception frame depth: ${rFrameDepth | 0} */\n`;
      for (const entry of route.catchStates) {
        switchBody += `      if (__exc_active() && __exc_matches(__exc_type(), ${entry.handler.typeCode})) {\n`;
        switchBody += `        /* catch handler for ${entry.handler.paramName} (state ${entry.stateId}) */\n`;
        switchBody += `        __sm->__state = ${entry.stateId};\n`;
        switchBody += `        ${structName}__resume(__sm);\n`;
        switchBody += `        return;\n`;
        switchBody += `      }\n`;
      }
      if (route.finallyState) {
        switchBody += `      if (__exc_active()) {\n`;
        switchBody += `        /* finally handler transition (state ${route.finallyState.stateId}, frame ${route.frameIndex}) */\n`;
        switchBody += `        __sm->__state = ${route.finallyState.stateId};\n`;
        switchBody += `        ${structName}__resume(__sm);\n`;
        switchBody += `        return;\n`;
        switchBody += `      }\n`;
      }
      switchBody += `      __sm->__state = ${route.nextStateId};\n`;
      switchBody += `      ${structName}__resume(__sm);\n`;
      switchBody += `      return;\n`;
      switchBody += `    }\n`;
    }
    for (const entry of syntheticFinallyStates) {
      const finallyBlock = entry.handler.finallyNode
        ? _cg().findFirstNonterminal(entry.handler.finallyNode, 'block')
        : null;
      const finallyStatements = finallyBlock
        ? (finallyBlock.children || []).filter((child) => child && child.kind === 'nonterminal' && child.name === 'statement')
        : [];
      switchBody += `    case ${entry.stateId}: { /* async finally handler */\n`;
      for (const statement of finallyStatements) {
        const loweredFinallyLines = _cg().lowerStatementNode(statement, compileContext, 3, { returnTypeCpp: machine.returnValueCppType });
        for (const stmtLine of loweredFinallyLines) {
          switchBody += `${stmtLine}\n`;
        }
      }
      switchBody += `      __sm->__state = ${entry.nextStateId};\n`;
      switchBody += `      ${structName}__resume(__sm);\n`;
      switchBody += `      return;\n`;
      switchBody += `    }\n`;
    }
    switchBody += `    default:\n`;
    switchBody += `      __exc_clear();\n`;
    switchBody += `      __async_complete((void*)__sm);\n`;
    switchBody += `      __free((void*)__sm);\n`;
    switchBody += `      return;\n`;

    const paramList = machine.params.length === 0
      ? 'void'
      : machine.params.map((p) => `${p.cppType} ${p.name}`).join(', ');
    const paramAssignments = machine.params.map((p) => `  __sm->${p.name} = ${p.name};`);
    const paramLocals = machine.params.map((p) => `  ${p.cppType} ${p.name} = __sm->${p.name};`);
    const localFieldLines = localFields.length === 0
      ? ''
      : localFields.map((field) => `  ${field.cppType} ${field.fieldName};`).join('\n');
    const localFieldAssignments = localFields.map(
      (field) => `  __sm->${field.fieldName} = ${_cg().defaultCppValue(field.cppType)};`
    );
    let loopProgressDepth = 0;
    for (const suspendPoint of (machine.body || [])) {
      const lc = suspendPoint ? suspendPoint.loopChain : null;
      const chainLen = lc ? (lc.length | 0) : 0;
      const lg = loopGuardsBySuspend.get(suspendPoint);
      const guardLen = lg ? (lg.length | 0) : 0;
      const maxLen = chainLen > guardLen ? chainLen : guardLen;
      if (maxLen > loopProgressDepth) {
        loopProgressDepth = maxLen;
      }
    }
    const loopProgressFieldArr = [];
    const loopProgressAssignments = [];
    let depth = 0;
    while (depth < loopProgressDepth) {
      const d = depth | 0;
      loopProgressFieldArr.push(`  int __loop_progress_${d};`);
      loopProgressAssignments.push(`  __sm->__loop_progress_${d} = 0;`);
      depth += 1;
    }
    const loopProgressFieldLines = loopProgressFieldArr.join('\n');

    if (compileContext) {
      compileContext.asyncStateLocalFields = previousAsyncStateFields;
      compileContext.asyncStateLocalFieldTypes = previousAsyncStateFieldTypes;
      compileContext.asyncStateDynamicHandleFields = previousAsyncStateDynamicHandleFields;
    }

    return [
      `/* async function ${machine.name} -> state machine */`,
      `/* host resume bridge symbol: ${machinePlan ? machinePlan.bridgeSymbol : `${structName}__resume_bridge`} */`,
      `struct ${structName} {`,
      `  int __state;`,
      `  int __branch;`,
      `  int __loop;`,
      loopProgressFieldLines,
      `  ${machine.returnValueCppType} __result;`,
      paramFields,
      localFieldLines,
      `};`,
      ``,
      `static void ${structName}__resume(struct ${structName}* __sm) {`,
      paramLocals.join('\n'),
      `  switch (__sm->__state) {`,
      switchBody.replace(/\s+$/, ''),
      `  }`,
      `}`,
      ``,
      `extern "C" void ${structName}__resume_bridge(void* __smv) {`,
      `  ${structName}__resume((struct ${structName}*)__smv);`,
      `}`,
      ``,
      `void ${machine.name}(${paramList}) {`,
      `  struct ${structName}* __sm = (struct ${structName}*)__malloc(sizeof(struct ${structName}));`,
      `  if (!__sm) { return; }`,
      `  __sm->__state = 0;`,
      `  __sm->__branch = 0;`,
      `  __sm->__loop = 0;`,
      loopProgressAssignments.join('\n'),
      `  __sm->__result = 0;`,
      paramAssignments.join('\n'),
      localFieldAssignments.join('\n'),
      `  ${structName}__resume(__sm);`,
      `}`
    ].join('\n');
  }).join('\n\n');
}

function emitAsyncSchedulerHookDeclsCpp(machines) {
  if (!machines || machines.length === 0) { return ''; }

  return [
    '/* async scheduler hooks (runtime-provided) */',
    'extern void __async_schedule(void* sm, int state_id);',
    'extern void __async_prepare_await(void* sm, int state_id);',
    'extern int __async_take_i32(void* sm);',
    'extern double __async_take_f64(void* sm);',
    'extern int __async_handle_get_i32(int handle, const char* key);',
    'extern double __async_handle_get_f64(int handle, const char* key);',
    'extern int __async_handle_get_handle(int handle, const char* key);',
    'extern int __async_handle_call0(int handle, const char* key);',
    'extern int __async_handle_call1_i32(int handle, const char* key, int value);',
    'extern int __async_handle_call1_f64(int handle, const char* key, double value);',
    'extern int __async_handle_call1_string(int handle, const char* key, const char* value);',
    'extern int __async_handle_arg_i32(int value);',
    'extern int __async_handle_arg_f64(double value);',
    'extern int __async_handle_arg_string(const char* value);',
    'extern int __async_handle_arg_handle(int value);',
    'extern int __async_handle_aggregate_begin_array(void);',
    'extern int __async_handle_aggregate_begin_object(void);',
    'extern int __async_handle_aggregate_push_i32(int value);',
    'extern int __async_handle_aggregate_push_f64(double value);',
    'extern int __async_handle_aggregate_push_string(const char* value);',
    'extern int __async_handle_aggregate_push_handle(int value);',
    'extern int __async_handle_aggregate_set_i32(const char* key, int value);',
    'extern int __async_handle_aggregate_set_f64(const char* key, double value);',
    'extern int __async_handle_aggregate_set_string(const char* key, const char* value);',
    'extern int __async_handle_aggregate_set_handle(const char* key, int value);',
    'extern int __async_handle_aggregate_end(void);',
    'extern int __async_handle_callN(int handle, const char* key, int count);',
    'extern int __async_handle_to_i32(int handle);',
    'extern double __async_handle_to_f64(int handle);',
    'extern int __async_handle_equals_string(int handle, const char* value);',
    'extern const char* __async_handle_get_property_string(int handle, const char* key);',
    'extern const char* __async_handle_get_string(int handle);',
    'extern int __async_handle_length(int handle);',
    'extern void __async_complete(void* sm);',
    'extern void* __malloc(unsigned long size);',
    'extern void __free(void* ptr);'
  ].join('\n');
}

function treeUsesExponentiationAssignment(tree) {
  let found = false;
  _cg().walk(tree, (node) => {
    if (found || !node || node.kind !== 'nonterminal' || node.name !== 'assignmentOperator') {
      return;
    }
    const operatorToken = (node.children || []).find((child) => child && child.kind === 'terminal');
    if (operatorToken && String(operatorToken.value || '').trim() === '**=') {
      found = true;
    }
  });
  if (!found) {
    _cg().walk(tree, (node) => {
      if (found || !node || node.kind !== 'nonterminal') return;
      if (node.name === 'exponentiationExpression' || node.name === 'exponentiationExpressionNoIn') {
        if ((node.children || []).some((c) => c && c.kind === 'terminal' && String(c.value || '').trim() === '**')) {
          found = true;
        }
      }
    });
  }
  return found;
}

function treeUsesUnsignedRightShift(tree) {
  let found = false;
  _cg().walk(tree, (node) => {
    if (found || !node || node.kind !== 'terminal') return;
    if (String(node.value || '').trim() === '>>>') found = true;
  });
  return found;
}

function emitExponentiationAssignmentHelpersCpp(tree) {
  const parts = [];
  if (treeUsesUnsignedRightShift(tree)) {
    parts.push([
      'static double __maia_ushift_r(int a, int b) {',
      '  int s = b & 31;',
      '  if (s == 0) {',
      '    return a < 0 ? 4294967296.0 + (double)a : (double)a;',
      '  }',
      '  int masked = (a >> 1) & 0x7fffffff;',
      '  return (double)(masked >> (s - 1));',
      '}'
    ].join('\n'));
  }
  if (!treeUsesExponentiationAssignment(tree)) {
    return parts.join('\n');
  }

  parts.push([
    'static int __maia_pow_i32(int base, int exponent) {',
    '  if (exponent < 0) {',
    '    return 0;',
    '  }',
    '  int result = 1;',
    '  int current = base;',
    '  int power = exponent;',
    '  while (power > 0) {',
    '    if ((power & 1) != 0) {',
    '      result *= current;',
    '    }',
    '    power >>= 1;',
    '    if (power > 0) {',
    '      current *= current;',
    '    }',
    '  }',
    '  return result;',
    '}'
  ].join('\n'));
  return parts.join('\n');
}

function treeUsesConsoleConcatHelper(tree, compileContext) {
  let found = false;
  const helperProbeContext = compileContext
    ? {
      ...compileContext,
      _preludeStatements: [],
      _consoleConcatTempCount: 0,
      _consoleValueTempCount: 0
    }
    : null;
  _cg().walk(tree, (node) => {
    if (found || !node || node.kind !== 'nonterminal' || node.name !== 'callExpression') {
      return;
    }
    const children = node.children || [];
    const memberExprNode = children.find((child) => child && child.kind === 'nonterminal' && child.name === 'memberExpression') || null;
    const argsNode = children.find((child) => child && child.kind === 'nonterminal' && child.name === 'arguments') || null;
    if (!memberExprNode || !argsNode) {
      return;
    }
    const pathSegments = _cg().extractPathFromMemberExpression(memberExprNode, null);
    if (!Array.isArray(pathSegments) || pathSegments.join('.') !== 'console.log') {
      return;
    }
    const argListNode = (argsNode.children || []).find((child) => child && child.kind === 'nonterminal' && child.name === 'argumentList') || null;
    const argExprs = argListNode ? _cg().collectArgumentExpressions(argListNode) : [];
    if (argExprs.length > 1) {
      found = true;
      return;
    }
    if (argExprs.length !== 1) {
      return;
    }
    if (_cg().tryLowerConsoleLogConcatExpression(argExprs[0], helperProbeContext) !== null) {
      found = true;
    }
  });
  return found;
}

function emitConsoleConcatHelpersCpp(tree, compileContext) {
  const needsRuntimeCstr = Boolean(
    compileContext && (
      compileContext.consoleConcatHelperUsed
      || (compileContext.closurePlan && compileContext.closurePlan.orderedClosures.length > 0)
      || (compileContext.promisePlan && compileContext.promisePlan.enabled)
      || (compileContext.iteratorPlan && compileContext.iteratorPlan.enabled)
      || (compileContext.atomicsPlan && compileContext.atomicsPlan.enabled)
    )
  );
  if (!needsRuntimeCstr && !treeUsesConsoleConcatHelper(tree, compileContext)) {
    return '';
  }

  return [
    'extern "C" int snprintf(char* buffer, unsigned long size, const char* format, ...);',
    'static const char* __maia_console_to_cstr_string(const void* value) {',
    '  const char* text = (const char*)value;',
    '  const char* safe_text = text;',
    '  if (!safe_text) { safe_text = ""; }',
    '  return safe_text;',
    '}',
    'static const char* __maia_console_to_cstr_bool(int value) {',
    '  const char* safe_text = "false";',
    '  if (value) { safe_text = "true"; }',
    '  return safe_text;',
    '}',
    'static const char* __maia_console_to_cstr_number(double value) {',
    '  if (value >= 0.0 && value < 2147483647.0) {',
    '    int iv = (int)value;',
    '    if ((double)iv == value) {',
    '      int len = 1;',
    '      int t = iv;',
    '      while (t >= 10) { t /= 10; len += 1; }',
    '      char* buf = new char[len + 1];',
    '      buf[len] = \'\\0\';',
    '      int pos = len - 1;',
    '      if (iv == 0) { buf[0] = \'0\'; }',
    '      else { while (iv > 0) { buf[pos] = (char)(\'0\' + (iv % 10)); iv /= 10; pos -= 1; } }',
    '      return buf;',
    '    }',
    '  }',
    '  char* buffer = new char[256];',
    '  buffer[0] = \'\\0\';',
    '  snprintf(buffer, 256, "%.17g", value);',
    '  return buffer;',
    '}',
    'static const char* __maia_console_to_cstr_ptr(const void* value) {',
    '  if (!value) { return "null"; }',
    '  if (((unsigned long)value) < 1024) {',
    '    return __maia_console_to_cstr_number((double)(long)value);',
    '  }',
    '  int tag = *((const int*)value);',
    '  if ((tag >= 1 && tag <= 16) || tag == 0x01000001 || tag == 0x01000002) { return "[ptr]"; }',
    '  return (const char*)value;',
    '}',
    'static const char* __maia_console_concat2(const void* left, const void* right) {',
    '  const char* left_text = (const char*)left;',
    '  const char* right_text = (const char*)right;',
    '  const char* safe_left_text = left_text;',
    '  const char* safe_right_text = right_text;',
    '  if (!safe_left_text) { safe_left_text = ""; }',
    '  if (!safe_right_text) { safe_right_text = ""; }',
    '  int left_len = 0;',
    '  while (safe_left_text[left_len]) { left_len += 1; }',
    '  int right_len = 0;',
    '  while (safe_right_text[right_len]) { right_len += 1; }',
    '  char* buffer = new char[left_len + right_len + 1];',
    '  int write_index = 0;',
    '  int left_index = 0;',
    '  while (left_index < left_len) {',
    '    buffer[write_index] = safe_left_text[left_index];',
    '    write_index += 1;',
    '    left_index += 1;',
    '  }',
    '  int right_index = 0;',
    '  while (right_index < right_len) {',
    '    buffer[write_index] = safe_right_text[right_index];',
    '    write_index += 1;',
    '    right_index += 1;',
    '  }',
    '  buffer[write_index] = \'\\0\';',
    '  return buffer;',
    '}'
  ].join('\n');
}

function getHostReturnType(fn, compileContext) {
  if (fn === '__Object__getOwnPropertyDescriptors' || fn === '__Object__values' || fn === '__Object__entries' || fn === '__Reflect__ownKeys') {
    return 'void*';
  }
  if (fn === '__str__padStart' || fn === '__str__padEnd') {
    return 'const char*';
  }
  if (fn === '__new__Error') {
    return 'const char*';
  }
  if (fn === '__new__WeakMap') {
    return 'void*';
  }
  if (fn === '__Symbol') {
    return 'void*';
  }
  if (/__reduce(?:Right)?$/.test(fn)) {
    return 'double';
  }
  if (/__(map|filter|find|pop|shift)$/.test(fn)) {
    return 'void*';
  }
  if (/__(indexOf|lastIndexOf|findIndex)$/.test(fn)) {
    return 'int';
  }
  if (/__includes$/.test(fn) || fn === '__Array__isArray' || fn === '__Number__isInteger' || fn === '__Object__prototype__hasOwnProperty__call') {
    return 'int';
  }
  if (fn === '__Math__min' || fn === '__Math__max') {
    return 'double';
  }
  if (fn === '__Number') {
    return 'int';
  }
  if (fn === '__String' || fn === '__String__fromCharCode' || fn === '__JSON__stringify') {
    return 'const char*';
  }
  if (compileContext && compileContext._usedAsValueHosts && compileContext._usedAsValueHosts.has(fn)) {
    return 'int';
  }
  return 'void';
}

function generateCpp(inputPath, tree, hostCalls, compileContext) {
  const signatures = _cg().profileStep('_cg().collectHostSignatures', () => _cg().collectHostSignatures(tree, compileContext));
  const hostConstructorSymbols = _cg().profileStep('_cg().collectHostConstructorSymbols', () => _cg().collectHostConstructorSymbols(tree, compileContext));
  const hostDeclMap = new Map();
  for (const [fn, argTypes] of signatures.entries()) {
    if (fn === '__Reflect' || fn === '__maia_this_ptr' || fn === '__const' || fn === '__let') {
      continue;
    }
    if (/^___/.test(fn)) {
      hostDeclMap.set(fn, `extern void* ${fn}(void*, ...);`);
      continue;
    }
    if (/__call$/.test(fn)) {
      const callRet = fn === '__Object__prototype__hasOwnProperty__call' ? 'int' : 'void';
      hostDeclMap.set(fn, `extern ${callRet} ${fn}(void*, ...);`);
      continue;
    }
    if (/__forEach$/.test(fn)) {
      hostDeclMap.set(fn, `extern void ${fn}(void*, ...);`);
      continue;
    }

    const cppArgs = argTypes.length === 0 ? 'void' : argTypes.map(_cg().cppArgType).join(', ');
    hostDeclMap.set(fn, `extern ${getHostReturnType(fn, compileContext)} ${fn}(${cppArgs});`);
  }
  for (const ctorSymbol of hostConstructorSymbols) {
    if (!hostDeclMap.has(ctorSymbol)) {
      const ctorArgs = ctorSymbol === '__new__WeakMap'
        ? 'void'
        : (ctorSymbol === '__new__Error' ? 'const char*' : 'void');
      hostDeclMap.set(ctorSymbol, `extern ${getHostReturnType(ctorSymbol, compileContext)} ${ctorSymbol}(${ctorArgs});`);
    }
  }

  const functionPrototypes = _cg().profileStep('_cg().emitTopLevelFunctionPrototypes', () => _cg().emitTopLevelFunctionPrototypes(tree, compileContext));
  const functionDefs = _cg().profileStep('_cg().emitTopLevelFunctionDefinitions', () => _cg().emitTopLevelFunctionDefinitions(tree, compileContext));
  const classDefs = _cg().profileStep('_cg().emitTopLevelClassDefinitions', () => _cg().emitTopLevelClassDefinitions(tree, compileContext));
  const sharedRuntimeFallbackHelpers = _cg().profileStep('_cg().emitSharedRuntimeFallbackHelpersCpp', () => _cg().emitSharedRuntimeFallbackHelpersCpp(tree, compileContext));
  const filteredHostDecls = [];
  for (const [fn, decl] of hostDeclMap.entries()) {
    if (sharedRuntimeFallbackHelpers && new RegExp(`static\\s+[^;]*\\b${fn}\\s*\\(`).test(sharedRuntimeFallbackHelpers)) {
      continue;
    }
    filteredHostDecls.push(decl);
  }
  const hostDecls = filteredHostDecls.join('\n');
  const consoleConcatHelpers = _cg().profileStep('emitConsoleConcatHelpersCpp', () => emitConsoleConcatHelpersCpp(tree, compileContext));
  const exponentiationAssignmentHelpers = _cg().profileStep('emitExponentiationAssignmentHelpersCpp', () => emitExponentiationAssignmentHelpersCpp(tree));
  const objectLiteralDecls = _cg().profileStep('_cg().emitObjectLiteralRuntimeDeclsCpp', () => _cg().emitObjectLiteralRuntimeDeclsCpp(tree, compileContext));
  const objectLiteralFallback = _cg().profileStep('_cg().emitObjectLiteralRuntimeFallbackCpp', () => _cg().emitObjectLiteralRuntimeFallbackCpp(tree, compileContext));
  const arrayLiteralDecls = _cg().profileStep('_cg().emitArrayLiteralRuntimeDeclsCpp', () => _cg().emitArrayLiteralRuntimeDeclsCpp(tree));
  const arrayLiteralFallback = _cg().profileStep('_cg().emitArrayLiteralRuntimeFallbackCpp', () => _cg().emitArrayLiteralRuntimeFallbackCpp(tree));
  const lambdaDecls = _cg().profileStep('_cg().emitLambdaRuntimeDeclsCpp', () => _cg().emitLambdaRuntimeDeclsCpp(tree));
  const lambdaFallback = _cg().profileStep('_cg().emitLambdaRuntimeFallbackCpp', () => _cg().emitLambdaRuntimeFallbackCpp(tree));

  const asyncIr = _cg().profileStep('buildAsyncIR', () => _cg().buildAsyncIR(tree, {
    lowerAwaitOperand: (node) => _cg().lowerExpressionValue(node, compileContext)
  }));
  const asyncRuntimeBridgePlan = _cg().profileStep('_cg().buildAsyncRuntimeBridgePlan', () => _cg().buildAsyncRuntimeBridgePlan(asyncIr.asyncFunctions));
  const bridgePlanByFunctionName = new Map(
    asyncRuntimeBridgePlan.map((entry) => [entry.functionName, entry])
  );
  const asyncSchedulerHooks = _cg().profileStep('emitAsyncSchedulerHookDeclsCpp', () => emitAsyncSchedulerHookDeclsCpp(asyncIr.asyncFunctions));
  const hasPromisePlanEarly = Boolean(compileContext && compileContext.promisePlan && compileContext.promisePlan.enabled);
  const asyncCpp = hasPromisePlanEarly ? '' : _cg().profileStep('emitAsyncStateMachinesCpp', () => emitAsyncStateMachinesCpp(asyncIr.asyncFunctions, bridgePlanByFunctionName, compileContext));

  const hasPromisePlan = Boolean(
    compileContext
    && compileContext.promisePlan
    && compileContext.promisePlan.enabled
  );
  const hasClosurePlan = Boolean(
    compileContext
    && compileContext.closurePlan
    && compileContext.closurePlan.orderedClosures.length > 0
  );
  const hasIteratorPlan = Boolean(compileContext && compileContext.iteratorPlan && compileContext.iteratorPlan.enabled);
  const closureHelpers = (hasClosurePlan || hasPromisePlan || hasIteratorPlan)
    ? _cg().profileStep('emitClosureRuntimeHelpersCpp', () => _cg().closures.emitClosureRuntimeHelpersCpp(compileContext.closurePlan, { hasPromises: hasPromisePlan }))
    : '';
  const genResult = hasIteratorPlan
    ? _cg().profileStep('_cg().emitGeneratorFunctionsCpp', () => _cg().emitGeneratorFunctionsCpp(tree, compileContext))
    : { structs: '', stepProtos: '', protos: '', defs: '', generators: [] };
  const iteratorHelpers = hasIteratorPlan
    ? _cg().profileStep('emitIteratorRuntimeHelpersCpp', () => _cg().iterators.emitIteratorRuntimeHelpersCpp({ generators: genResult.generators }).join('\n'))
    : '';
  const hasAtomicsPlan = Boolean(compileContext && compileContext.atomicsPlan && compileContext.atomicsPlan.enabled);
  const atomicsHelpers = hasAtomicsPlan
    ? _cg().profileStep('emitAtomicsRuntimeHelpersCpp', () => _cg().atomics.emitAtomicsRuntimeHelpersCpp())
    : '';
  const hasCollectionsPlan = Boolean(compileContext && compileContext.collectionsPlan && compileContext.collectionsPlan.enabled);
  const collectionsHelpers = hasCollectionsPlan
    ? _cg().profileStep('emitCollectionsRuntimeHelpersCpp', () => _cg().collections.emitCollectionsRuntimeHelpersCpp({ hasClosurePlan: Boolean(compileContext && compileContext.closurePlan && compileContext.closurePlan.orderedClosures && compileContext.closurePlan.orderedClosures.length > 0) }))
    : '';
  const promiseHelpers = hasPromisePlan
    ? _cg().profileStep('emitPromiseRuntimeHelpersCpp', () => _cg().promises.emitPromiseRuntimeHelpersCpp())
    : '';
  const promiseAsyncFns = hasPromisePlan
    ? _cg().profileStep('_cg().emitPromiseAsyncFunctionsCpp', () => _cg().emitPromiseAsyncFunctionsCpp(tree, compileContext))
    : { structs: '', protos: '', defs: '' };
  const closureImpls = hasClosurePlan
    ? _cg().profileStep('_cg().emitClosureImplementationsCpp', () => _cg().emitClosureImplementationsCpp(compileContext))
    : '';

  const prevRootBoxedVars = compileContext.activeBoxedVars || null;
  compileContext.activeBoxedVars = compileContext.closurePlan && compileContext.closurePlan.rootScope
    ? compileContext.closurePlan.rootScope.boxedVars
    : null;
  const statements = _cg().profileStep('_cg().lowerProgramToCppStatements', () => _cg().lowerProgramToCppStatements(tree, compileContext, {
    includeFunctionDeclarations: false,
    includeClassDeclarations: false
  }));
  compileContext.activeBoxedVars = prevRootBoxedVars;
  let bodyStatements = statements;
  let libraryGlobals = '';
  if (statements.length > 0) {
    const globalLines = [];
    const promotedSet = new Set();
    const bodyReplacements = new Map();
    const fnAndClosureCode = `${classDefs}\n${closureImpls}\n${functionDefs}`;
    const isInternalModuleGlobal = (name) => name.startsWith('_') || new RegExp("^[A-Z][A-Z0-9_]+$").test(name) || name === 'closures' || name === 'promises' || name === 'iterators' || name === 'atomics' || name === 'collections';
    for (let si = 0; si < statements.length; si += 1) {
      const stmt = statements[si];
      const cellMatch = String(stmt).match(new RegExp("^\\s{2}int\\*\\s+(__cell_([A-Za-z_][A-Za-z0-9_]*))\\s*=\\s*new int\\[1\\];$"));
      if (cellMatch) {
        if (compileContext && compileContext.library) {
          globalLines.push(`static int ${cellMatch[2]} = 0;`);
          globalLines.push(`static int ${cellMatch[1]}[1] = {0};`);
        } else if (isInternalModuleGlobal(cellMatch[2]) && new RegExp(`\\b${cellMatch[2]}\\b`).test(fnAndClosureCode)) {
          globalLines.push(`static int ${cellMatch[2]} = 0;`);
          globalLines.push(`static int ${cellMatch[1]}[1] = {0};`);
          promotedSet.add(si);
          if (si + 1 < statements.length && String(statements[si + 1]).includes(`${cellMatch[1]}[0]`)) {
            promotedSet.add(si + 1);
          }
        }
        continue;
      }
      if (compileContext && compileContext.library) {
        const m = String(stmt).match(new RegExp("^\\s{2}((?:const\\s+)?(?:int|double|void\\*|const char\\*)\\s+[A-Za-z_][A-Za-z0-9_]*\\s*=\\s*(?:0|0\\.0|1|-?\\d+(?:\\.\\d+)?|\"(?:[^\"\\\\]|\\\\.)*\"|\\(void\\*\\)\\(0\\));)$"));
        if (m) {
          globalLines.push(`static ${m[1].replace(/^const\s+/, '')}`);
          continue;
        }
        const anyDecl = String(stmt).match(new RegExp("^\\s{2}(?:const\\s+)?(int|double|void\\*|const char\\*)\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*.+;$"));
        if (anyDecl) {
          globalLines.push(`static ${anyDecl[1]} ${anyDecl[2]} = 0;`);
        }
      } else {
        const declMatch = String(stmt).match(new RegExp("^\\s{2}(?:const\\s+)?(int|double|void\\*|const char\\*)\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*(.+);$"));
        if (declMatch && (isInternalModuleGlobal(declMatch[2]) || declMatch[3].startsWith('__require(') || declMatch[2] === 'fs' || declMatch[2] === 'path' || declMatch[2] === 'Parser' || declMatch[2] === 'ParseTreeCollector' || declMatch[2] === 'HostRegistry' || declMatch[2] === 'ast_utils' || declMatch[2] === 'async_ir') && new RegExp(`\\b${declMatch[2]}\\b`).test(fnAndClosureCode)) {
          globalLines.push(`static ${declMatch[1]} ${declMatch[2]} = 0;`);
          if (declMatch[3] === '0' || declMatch[3] === '0.0' || declMatch[3] === '(void*)(0)') {
            promotedSet.add(si);
          } else {
            bodyReplacements.set(si, `  ${declMatch[2]} = ${declMatch[3]};`);
          }
        }
      }
    }
    if ((compileContext && compileContext.library || promotedSet.size > 0 || bodyReplacements.size > 0) && /\bprocess\b/.test(fnAndClosureCode)) {
      globalLines.push('static void* process = 0;');
    }
    if (promotedSet.size > 0 || bodyReplacements.size > 0) {
      bodyStatements = [];
      for (let si = 0; si < statements.length; si += 1) {
        if (promotedSet.has(si)) continue;
        bodyStatements.push(bodyReplacements.has(si) ? bodyReplacements.get(si) : statements[si]);
      }
    }
    if (globalLines.length > 0) {
      libraryGlobals = globalLines.join('\n') + '\n\n';
    }
  }
  const body = bodyStatements.length > 0 ? bodyStatements.join('\n') : '';

  const strSliceDecl = (compileContext && compileContext.strSliceUsed)
    ? "extern const char* __maia_str_slice(const char*, int, int, int);\n"
    : "";
  const arrayJoinDecl = (compileContext && compileContext.arrayJoinUsed)
    ? "extern const char* __maia_array_join(void*, const char*);\n"
    : "";
  const mathMinMaxDecls = (compileContext && compileContext.mathMinMaxHelpersUsed)
    ? "static double __maia_math_min2(double a, double b) { return a < b ? a : b; }\nstatic double __maia_math_max2(double a, double b) { return a > b ? a : b; }\n"
    : "";
  const chainedDeclParts = [];
  if (compileContext && compileContext.chainedJsRuntimeMethodsUsed) {
    for (const entry of compileContext.chainedJsRuntimeMethodsUsed) {
      const mName = entry[0];
      const maxArgs = entry[1];
      if (mName === 'trim' && maxArgs === 0) {
        chainedDeclParts.push('static const char* __maia_js_trim(void* raw) {\n  const char* s = (const char*)raw;\n  if (!s) { return ""; }\n  int len = 0;\n  while (s[len]) { len++; }\n  int start = 0;\n  while (start < len && (s[start] == \' \' || s[start] == \'\\t\' || s[start] == \'\\n\' || s[start] == \'\\r\')) { start++; }\n  int end = len;\n  while (end > start && (s[end - 1] == \' \' || s[end - 1] == \'\\t\' || s[end - 1] == \'\\n\' || s[end - 1] == \'\\r\')) { end--; }\n  int out_len = end - start;\n  char* out = new char[out_len + 1];\n  int i = 0;\n  for (i = 0; i < out_len; i++) { out[i] = s[start + i]; }\n  out[out_len] = 0;\n  return out;\n}\n');
      } else if (mName === 'toUpperCase' && maxArgs === 0) {
        chainedDeclParts.push('static const char* __maia_js_toUpperCase(void* raw) {\n  const char* s = (const char*)raw;\n  if (!s) { return ""; }\n  int len = 0;\n  while (s[len]) { len++; }\n  char* out = new char[len + 1];\n  int i = 0;\n  for (i = 0; i < len; i++) { char c = s[i]; out[i] = (c >= \'a\' && c <= \'z\') ? (char)(c - 32) : c; }\n  out[len] = 0;\n  return out;\n}\n');
      } else if (mName === 'toLowerCase' && maxArgs === 0) {
        chainedDeclParts.push('static const char* __maia_js_toLowerCase(void* raw) {\n  const char* s = (const char*)raw;\n  if (!s) { return ""; }\n  int len = 0;\n  while (s[len]) { len++; }\n  char* out = new char[len + 1];\n  int i = 0;\n  for (i = 0; i < len; i++) { char c = s[i]; out[i] = (c >= \'A\' && c <= \'Z\') ? (char)(c + 32) : c; }\n  out[len] = 0;\n  return out;\n}\n');
      } else {
        const isStrRet = mName === 'trim' || mName === 'trimStart' || mName === 'trimEnd' || mName === 'toLowerCase' || mName === 'toUpperCase' || mName === 'charAt' || mName === 'repeat' || mName === 'padStart' || mName === 'padEnd' || mName === 'replaceAll';
        const retType = isStrRet ? 'const char*' : 'void*';
        const paramParts = ['void*'];
        for (let pi = 0; pi < maxArgs; pi += 1) paramParts.push('long');
        chainedDeclParts.push(`extern ${retType} __maia_js_${mName}(${paramParts.join(', ')});\n`);
      }
    }
  }
  const chainedJsDecls = chainedDeclParts.join('');
    const regexHostDecls = (compileContext && compileContext.regexUsed)
    ? "extern void* __maiaregex__new(const char*, const char*);\nextern int __maiaregex__test(void*, const char*);\nextern const char* __maiaregex__replace(const char*, void*, const char*);\nextern void* __maiaregex__match(const char*, void*);\n"
    : "";
  const generatedCpp = `${mathMinMaxDecls}${strSliceDecl}${arrayJoinDecl}${chainedJsDecls}${regexHostDecls}${hostDecls}${hostDecls ? '\n\n' : (regexHostDecls ? '\n' : '')}`
    + `${sharedRuntimeFallbackHelpers}${sharedRuntimeFallbackHelpers ? '\n\n' : ''}`
    + `${consoleConcatHelpers}${consoleConcatHelpers ? '\n\n' : ''}`
    + `${exponentiationAssignmentHelpers}${exponentiationAssignmentHelpers ? '\n\n' : ''}`
    + `${objectLiteralDecls}${objectLiteralDecls ? '\n\n' : ''}`
    + `${objectLiteralFallback}${objectLiteralFallback ? '\n\n' : ''}`
    + `${arrayLiteralDecls}${arrayLiteralDecls ? '\n\n' : ''}`
    + `${arrayLiteralFallback}${arrayLiteralFallback ? '\n\n' : ''}`
    + `${lambdaDecls}${lambdaDecls ? '\n\n' : ''}`
    + `${lambdaFallback}${lambdaFallback ? '\n\n' : ''}`
    + `${closureHelpers}${closureHelpers ? '\n\n' : ''}`
    + `${promiseHelpers}${promiseHelpers ? '\n\n' : ''}`
    + `${genResult.structs}${genResult.structs ? '\n\n' : ''}`
    + `${genResult.stepProtos}${genResult.stepProtos ? '\n\n' : ''}`
    + `${iteratorHelpers}${iteratorHelpers ? '\n\n' : ''}`
    + `${atomicsHelpers}${atomicsHelpers ? '\n\n' : ''}`
    + `${collectionsHelpers}${collectionsHelpers ? '\n\n' : ''}`
    + `${asyncSchedulerHooks}${asyncSchedulerHooks ? '\n\n' : ''}`
    + `${asyncCpp}${asyncCpp ? '\n\n' : ''}`
    + `${classDefs}${classDefs ? '\n\n' : ''}`
    + `${promiseAsyncFns.structs}${promiseAsyncFns.structs ? '\n\n' : ''}`
    + `${libraryGlobals}`
    + `${functionPrototypes}${functionPrototypes ? '\n\n' : ''}`
    + `${promiseAsyncFns.protos}${promiseAsyncFns.protos ? '\n\n' : ''}`
    + `${genResult.protos}${genResult.protos ? '\n\n' : ''}`
    + `${closureImpls}${closureImpls ? '\n\n' : ''}`
    + `${functionDefs}${functionDefs ? '\n\n' : ''}`
    + `${promiseAsyncFns.defs}${promiseAsyncFns.defs ? '\n\n' : ''}`
    + `${genResult.defs}${genResult.defs ? '\n\n' : ''}`
    + (compileContext && compileContext.library ? '' : (
      `int main() {\n`
      + `${body}\n`
      + `${hasPromisePlan ? '  __maia_event_loop_drain();\n' : ''}`
      + `  return 0;\n`
      + `}\n`
    ));

  return generatedCpp;
}


function createCppCodegen(deps) {
  _cgDeps = deps;
  return {
    generateCpp
  };
}

module.exports = { createCppCodegen };
