'use strict';

/**
 * Pure AST traversal, indexing, and lookup utilities shared across MaiaJS compiler passes.
 */

const TREE_NAV_CACHE = new Map();
let LAST_PROGRAM_ROOT = null;
let LAST_PROGRAM_INDEX = null;
const FIRST_NONTERMINAL_CACHE = new Map();
const FLATTEN_TEXT_CACHE = new Map();
const FLATTEN_TEXT_4096_CACHE = new Map();

function isAsciiIdentifierText(text) {
  if (!text) return false;
  const s = String(text);
  const len = s.length;
  if (len === 0) return false;
  const c0 = s.charCodeAt(0);
  if (!((c0 >= 65 && c0 <= 90) || (c0 >= 97 && c0 <= 122) || c0 === 95 || c0 === 36)) {
    return false;
  }
  for (let i = 1; i < len; i += 1) {
    const c = s.charCodeAt(i);
    if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 95 || c === 36)) {
      return false;
    }
  }
  return true;
}

function isAsciiIdentifierToken(token) {
  if (!token) {
    return false;
  }
  const s = String(token);
  if (s.slice(0, 6) !== 'TOKEN_') {
    return false;
  }
  return isAsciiIdentifierText(s.slice(6));
}

function walk(node, visit) {
  if (!node || typeof node !== 'object') {
    return;
  }

  const stack = [node];
  let stackCount = 1;
  while (stackCount > 0) {
    const current = stack.pop();
    stackCount -= 1;
    if (!current || typeof current !== 'object') {
      continue;
    }
    visit(current);
    const children = current.children;
    if (Array.isArray(children)) {
      for (let i = children.length - 1; i >= 0; i -= 1) {
        stack.push(children[i]);
        stackCount += 1;
      }
    }
  }
}

function collectNodeTextParts(node, parts, state, limit) {
  if (!node || typeof node !== 'object' || state.len >= limit) {
    return;
  }
  if (node.kind === 'terminal' && node.value != null) {
    const s = String(node.value);
    parts.push(s);
    state.len += s.length;
    return;
  }
  const children = node.children;
  if (Array.isArray(children)) {
    for (let i = 0; i < children.length; i += 1) {
      collectNodeTextParts(children[i], parts, state, limit);
      if (state.len >= limit) {
        return;
      }
    }
  }
}

function flattenNodeText(node, maxLen = 160) {
  const effectiveMaxLen = maxLen > 0 ? maxLen : 160;
  const cache = effectiveMaxLen === 160 ? FLATTEN_TEXT_CACHE : (effectiveMaxLen === 4096 ? FLATTEN_TEXT_4096_CACHE : null);
  if (cache && node && typeof node === 'object' && cache.has(node)) {
    return cache.get(node);
  }
  const parts = [];
  const state = { len: 0 };
  collectNodeTextParts(node, parts, state, effectiveMaxLen * 4);
  const text = parts.join('').replace(/\s+/g, ' ').trim();
  const result = text.length <= effectiveMaxLen ? text : `${text.slice(0, effectiveMaxLen - 3)}...`;
  if (cache && node && typeof node === 'object') {
    if (cache.size > 65536) cache.clear();
    cache.set(node, result);
  }
  return result;
}

function getTreeNavigationIndex(root) {
  if (!root || typeof root !== 'object') {
    return null;
  }

  if (root === LAST_PROGRAM_ROOT && LAST_PROGRAM_INDEX) {
    return LAST_PROGRAM_INDEX;
  }

  const cached = TREE_NAV_CACHE.get(root);
  if (cached) {
    return cached;
  }

  const parentByNode = new Map();
  const enterByNode = new Map();
  const exitByNode = new Map();
  let clock = 1;

  function indexNode(node, parent = null) {
    if (!node || typeof node !== 'object') {
      return;
    }

    parentByNode.set(node, parent);
    enterByNode.set(node, clock++);

    const children = node.children;
    if (Array.isArray(children)) {
      for (let i = 0; i < children.length; i += 1) {
        indexNode(children[i], node);
      }
    }

    exitByNode.set(node, clock++);
  }

  indexNode(root, null);

  const index = { parentByNode, enterByNode, exitByNode };
  if (root.kind === 'nonterminal' && root.name === 'program') {
    LAST_PROGRAM_ROOT = root;
    LAST_PROGRAM_INDEX = index;
    return index;
  }
  if (TREE_NAV_CACHE.size > 4096) TREE_NAV_CACHE.clear();
  TREE_NAV_CACHE.set(root, index);
  return index;
}

function findFirstIdentifierValue(node) {
  if (!node || typeof node !== 'object') {
    return null;
  }
  if (node.kind === 'terminal') {
    if (node.token === 'Identifier' || node.token === 'IdentifierName') {
      return String(node.value || '').trim();
    }
    const tokenValue = String(node.value || '').trim();
    if (tokenValue
      && isAsciiIdentifierText(tokenValue)
      && isAsciiIdentifierToken(String(node.token || ''))) {
      return tokenValue;
    }
    return null;
  }
  const children = node.children;
  if (Array.isArray(children)) {
    for (let i = 0; i < children.length; i += 1) {
      const found = findFirstIdentifierValue(children[i]);
      if (found !== null) {
        return found;
      }
    }
  }
  return null;
}

function findNodePath(root, target) {
  if (!root || !target || typeof root !== 'object' || typeof target !== 'object') {
    return [];
  }

  const index = getTreeNavigationIndex(root);
  if (!index) {
    return [];
  }

  if (target !== root && !index.parentByNode.has(target)) {
    return [];
  }

  const path = [];
  let current = target;
  while (current) {
    path.push(current);
    if (current === root) {
      break;
    }
    current = index.parentByNode.get(current) || null;
  }

  if (path.length === 0 || path[path.length - 1] !== root) {
    return [];
  }

  const reversed = [];
  for (let i = path.length - 1; i >= 0; i -= 1) {
    reversed.push(path[i]);
  }
  return reversed;
}

function nodeContainsTarget(root, target) {
  if (!root || !target) {
    return false;
  }

  if (root === target) {
    return true;
  }

  const index = getTreeNavigationIndex(root);
  if (!index) {
    return false;
  }

  const rootEnter = index.enterByNode.get(root);
  const rootExit = index.exitByNode.get(root);
  const targetEnter = index.enterByNode.get(target);
  const targetExit = index.exitByNode.get(target);

  if (![rootEnter, rootExit, targetEnter, targetExit].every((v) => Number.isInteger(v))) {
    return false;
  }

  return rootEnter <= targetEnter && targetExit <= rootExit;
}

function findFirstTerminalByToken(node, tokenName = '') {
  if (!node || typeof node !== 'object') {
    return null;
  }
  const targetToken = String(tokenName || '');
  if (node.kind === 'terminal' && String(node.token || '') === targetToken) {
    return node;
  }
  const children = node.children;
  if (Array.isArray(children)) {
    for (let i = 0; i < children.length; i += 1) {
      const found = findFirstTerminalByToken(children[i], targetToken);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

function hasNonterminal(node, nonterminalName = '') {
  return Boolean(findFirstNonterminal(node, nonterminalName));
}

function findFirstNonterminal(node, nonterminalName = '') {
  if (!node || typeof node !== 'object' || node.kind !== 'nonterminal') {
    return null;
  }
  const targetName = String(nonterminalName || '');
  let cachedByNode = FIRST_NONTERMINAL_CACHE.get(targetName);
  if (cachedByNode && cachedByNode.has(node)) {
    return cachedByNode.get(node);
  }
  let found = null;
  if (String(node.name || '') === targetName) {
    found = node;
  } else {
    const children = node.children;
    if (Array.isArray(children)) {
      for (let i = 0; i < children.length; i += 1) {
        found = findFirstNonterminal(children[i], targetName);
        if (found) {
          break;
        }
      }
    }
  }
  if (!cachedByNode) {
    cachedByNode = new Map();
    FIRST_NONTERMINAL_CACHE.set(targetName, cachedByNode);
  }
  if (cachedByNode.size > 65536) cachedByNode.clear();
  cachedByNode.set(node, found || null);
  return found;
}

module.exports = {
  walk,
  flattenNodeText,
  getTreeNavigationIndex,
  findFirstIdentifierValue,
  findNodePath,
  nodeContainsTarget,
  findFirstTerminalByToken,
  hasNonterminal,
  findFirstNonterminal
};
