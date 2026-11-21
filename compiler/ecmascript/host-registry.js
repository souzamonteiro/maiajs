'use strict';

function createHostRegistry(options) {
  const opts = options || {};
  const hostPrefix = opts.hostPrefix || '__';
  const separator = opts.separator || '__';
  const internalHostSymbols = new Set(opts.internalHostSymbols || []);

  const normalizeSegment = (value) => {
    const raw = String(value || '').trim();
    if (!raw) {
      return '';
    }
    return raw.replace(new RegExp("[^A-Za-z0-9_$]", "g"), '_');
  };

  const resolvePath = (pathSegments) => {
    if (!Array.isArray(pathSegments) || pathSegments.length === 0) {
      return null;
    }

    const normalized = [];
    for (const segment of pathSegments) {
      const n = normalizeSegment(segment);
      if (n) {
        normalized.push(n);
      }
    }

    if (normalized.length === 0) {
      return null;
    }

    const hostSymbol = `${hostPrefix}${normalized.join(separator)}`;
    if (internalHostSymbols.has(hostSymbol)) {
      return null;
    }

    if (!hostSymbol.startsWith(hostPrefix)) {
      throw new Error(`invalid host symbol generated without required prefix '${hostPrefix}': ${hostSymbol}`);
    }

    return hostSymbol;
  };

  return {
    hostPrefix,
    separator,
    internalHostSymbols,
    normalizeSegment,
    resolvePath,
    resolveMemberCall: (objectName, methodName) => resolvePath([objectName, methodName]),
    resolveFunctionCall: (functionName) => resolvePath([functionName]),
    listMappings: () => [],
    strategy: () => ({
      mode: 'dynamic-prefix',
      hostPrefix,
      separator,
      internalHostSymbols: Array.from(internalHostSymbols)
    })
  };
}

class HostRegistry {
  constructor(options) {
    const impl = createHostRegistry(options);
    this.hostPrefix = impl.hostPrefix;
    this.separator = impl.separator;
    this.internalHostSymbols = impl.internalHostSymbols;
    this._impl = impl;
  }

  resolveMemberCall(objectName, methodName) {
    return this._impl.resolveMemberCall(objectName, methodName);
  }

  resolveFunctionCall(functionName) {
    return this._impl.resolveFunctionCall(functionName);
  }

  resolvePath(pathSegments) {
    return this._impl.resolvePath(pathSegments);
  }

  normalizeSegment(value) {
    return this._impl.normalizeSegment(value);
  }

  listMappings() {
    return this._impl.listMappings();
  }

  strategy() {
    return this._impl.strategy();
  }
}

module.exports = {
  HostRegistry,
  createHostRegistry
};
