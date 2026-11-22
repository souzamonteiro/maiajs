const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../../compiler');
const outPath = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../../out/maiajs_bundle.js');
const modules = [
  ['ecmascript_parser', path.join(root, 'ecmascript-parser.js')],
  ['parse_tree_collector', path.join(root, 'parse-tree-collector.js')],
  ['host_registry', path.join(root, 'ecmascript/host-registry.js')],
  ['ast_utils', path.join(root, 'ecmascript/ast-utils.js')],
  ['closures', path.join(root, 'ecmascript/closures.js')],
  ['promises', path.join(root, 'ecmascript/promises.js')],
  ['iterators', path.join(root, 'ecmascript/iterators.js')],
  ['atomics', path.join(root, 'ecmascript/atomics.js')],
  ['collections', path.join(root, 'ecmascript/collections.js')],
  ['async_ir', path.join(root, 'ecmascript/async-ir.js')],
  ['ast_collectors', path.join(root, 'ecmascript/ast-collectors.js')],
  ['static_model', path.join(root, 'ecmascript/static-model.js')],
  ['type_inference', path.join(root, 'ecmascript/type-inference.js')],
  ['literal_lambda_lowering', path.join(root, 'ecmascript/literal-lambda-lowering.js')],
  ['expression_lowering', path.join(root, 'ecmascript/expression-lowering.js')],
  ['runtime_emitters', path.join(root, 'ecmascript/runtime-emitters.js')],
  ['call_lowering', path.join(root, 'ecmascript/call-lowering.js')],
  ['statement_lowering', path.join(root, 'ecmascript/statement-lowering.js')],
  ['cpp_emitters', path.join(root, 'ecmascript/cpp-emitters.js')],
  ['cpp_codegen', path.join(root, 'ecmascript/cpp-codegen.js')]
];

let mainCode = fs.readFileSync(path.join(root, 'ecmascript-compiler.js'), 'utf8');
const mainDecls = new Set([...mainCode.matchAll(/^\s*(?:async\s+)?(?:function|const|let|var)\s+([A-Za-z0-9_$]+)/gm)].map(m => m[1]));

const modDeclCounts = new Map();
for (const [id, filePath] of modules) {
  if (id === 'ecmascript_parser' || id === 'parse_tree_collector' || id === 'host_registry') continue;
  const c = fs.readFileSync(filePath, 'utf8');
  for (const m of c.matchAll(/^(?:async\s+)?(?:function|const|let|var)\s+([A-Za-z0-9_$]+)/gm)) {
    modDeclCounts.set(m[1], (modDeclCounts.get(m[1]) || 0) + 1);
  }
}

const out = ["'use strict';\nconst fs = require('fs');\nconst path = require('path');\n"];
const topLevelIds = new Set(['ecmascript_parser', 'parse_tree_collector', 'host_registry']);
for (const [id, filePath] of modules) {
  let code = fs.readFileSync(filePath, 'utf8');
  code = code.replace(/^'use strict';\s*/m, '');
  if (topLevelIds.has(id)) {
    code = code.replace(/module\.exports\s*=\s*[\s\S]*$/, '');
  } else {
    const modDecls = new Set([...code.matchAll(/^(?:async\s+)?(?:function|const|let|var)\s+([A-Za-z0-9_$]+)/gm)].map(m => m[1]));
    const collisions = [...modDecls].filter(n => mainDecls.has(n) || (modDeclCounts.get(n) || 0) > 1);
    code = code.replace(/module\.exports\s*=\s*([\s\S]*)$/, `function __init_mod_${id}() {\nreturn $1\n}\nconst __mod_${id} = __init_mod_${id}();\n`);
    for (const sym of collisions) {
      const mangled = `__${id}__${sym}`;
      // Rename declarations
      code = code.replace(new RegExp(`^((?:async\\s+)?(?:function|const|let|var)\\s+)${sym}\\b`, 'gm'), `$1${mangled}`);
      // Rename calls sym( not preceded by . or word char
      code = code.replace(new RegExp(`(?<![.\\w$])${sym}(?=\\s*\\()`, 'g'), mangled);
      // Rename shorthand exports in const __mod_... = { ... }
      code = code.replace(new RegExp(`(^|[,{\\s])${sym}(\\s*(?:,|\\s*}))`, 'gm'), `$1${sym}: ${mangled}$2`);
      // Rename callback arguments (, sym) or (sym,
      code = code.replace(new RegExp(`([,(]\\s*)${sym}(\\s*[,)])`, 'g'), `$1${mangled}$2`);
    }
  }
  code = code.replace(/require\(['"]\.\/ecmascript-parser['"]\)/g, 'Parser');
  code = code.replace(/require\(['"]\.\/ast-utils['"]\)/g, '__mod_ast_utils');
  code = code.replace(/require\(['"]\.\/closures['"]\)/g, '__mod_closures');
  code = code.replace(/require\(['"]\.\/promises['"]\)/g, '__mod_promises');
  code = code.replace(/require\(['"]\.\/iterators['"]\)/g, '__mod_iterators');
  code = code.replace(/require\(['"]\.\/atomics['"]\)/g, '__mod_atomics');
  code = code.replace(/require\(['"]\.\/collections['"]\)/g, '__mod_collections');
  code = code.replace(/require\(['"]\.\/async-ir['"]\)/g, '__mod_async_ir');
  out.push(code + '\n');
}

mainCode = mainCode.replace(/^#![^\n]*\n/, '');
mainCode = mainCode.replace(/^'use strict';\s*/m, '');
mainCode = mainCode.replace(/const fs = require\('fs'\);\s*/, '');
mainCode = mainCode.replace(/const path = require\('path'\);\s*/, '');
mainCode = mainCode.replace(/const Parser = require\(['"]\.\/ecmascript-parser['"]\);\s*/, '');
mainCode = mainCode.replace(/const parse_tree_collector = require\(['"]\.\/parse-tree-collector['"]\);\s*const ParseTreeCollector = parse_tree_collector\.ParseTreeCollector;\s*function printTree\(t\) \{ return parse_tree_collector\.printTree\(t\); \}\s*/, '');
mainCode = mainCode.replace(/const \{ HostRegistry \} = require\(['"]\.\/ecmascript\/host-registry['"]\);\s*/, '');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/async-ir['"]\)/g, '__mod_async_ir');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/closures['"]\)/g, '__mod_closures');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/promises['"]\)/g, '__mod_promises');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/iterators['"]\)/g, '__mod_iterators');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/atomics['"]\)/g, '__mod_atomics');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/collections['"]\)/g, '__mod_collections');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/ast-utils['"]\)/g, '__mod_ast_utils');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/ast-collectors['"]\)/g, '__mod_ast_collectors');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/static-model['"]\)/g, '__mod_static_model');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/type-inference['"]\)/g, '__mod_type_inference');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/literal-lambda-lowering['"]\)/g, '__mod_literal_lambda_lowering');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/expression-lowering['"]\)/g, '__mod_expression_lowering');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/runtime-emitters['"]\)/g, '__mod_runtime_emitters');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/call-lowering['"]\)/g, '__mod_call_lowering');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/statement-lowering['"]\)/g, '__mod_statement_lowering');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/cpp-emitters['"]\)/g, '__mod_cpp_emitters');
mainCode = mainCode.replace(/require\(['"]\.\/ecmascript\/cpp-codegen['"]\)/g, '__mod_cpp_codegen');


const allModIds = [
  'ast_utils', 'closures', 'promises', 'iterators', 'atomics', 'collections',
  'async_ir', 'ast_collectors', 'static_model', 'type_inference',
  'literal_lambda_lowering', 'expression_lowering', 'runtime_emitters',
  'call_lowering', 'statement_lowering', 'cpp_emitters', 'cpp_codegen'
];
for (const m of allModIds) {
  mainCode = mainCode.replace(new RegExp(`\\b${m}\\.`, 'g'), `__getMod_${m}().`);
  const pascal = m.split('_').map(s => s[0].toUpperCase() + s.slice(1)).join('');
  mainCode = mainCode.replace(new RegExp(`=\\s*create${pascal}\\(`, 'g'), `= __getMod_${m}().create${pascal}(`);
}
const getters = allModIds.map(m => `function __getMod_${m}() { return __mod_${m}; }`).join('\n');
out.push('\n' + getters + '\n\n' + mainCode);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, out.join('\n'));
console.log('Bundle written:', fs.statSync(outPath).size, 'bytes', '->', outPath);
