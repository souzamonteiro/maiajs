# MaiaJS Self-Hosted WASM & Cross-Platform Toolchain Roadmap

**Baseline (2026-11-27):**
- `maiajs` (`339c35a`), `maiacpp` (`0d5d6aa`), `maiac` (`1dd9e01`).
- `dist/maiajs_bundle.wasm` transpila e passa em todas as suítes JS→C++→WASM (`test:wasm` 406/406, `test:fixtures` 33/33, `test:suite` 11/11, `test:dist`, `test:es8:promise-object`, `test:async:*` 22/22).
- **Lacunas atuais:** bootstrap em `tools/wasm/build_wasm.sh` ainda usa `node compiler/ecmascript-compiler.js`, o módulo WASM depende de shims de host JS (`fs`, `RegExp`, AST/JSON) em `tools/wasm/wasm_compiler_cli.js`, a toolchain/testes usam scripts `.sh` (exigindo MSYS/Cygwin no Windows) e `test:browser:*` precisa ser validado com `WEBJS_USE_WASM=1`.

---

## Fase 1 — Self-Bootstrap (*Fixed-Point*) do Transpilador WASM

**Objetivo:** Provar que `dist/maiajs_bundle.wasm` consegue compilar o próprio compilador `out/maiajs_bundle.js` com saída idêntica.

1. Executar `tools/wasm/wasm_compiler_cli.js` sobre `out/maiajs_bundle.js` gerando `out/maiajs_bundle.stage2.cpp`.
2. Comparar (`diff`) `out/maiajs_bundle.cpp` (Stage 1) vs `out/maiajs_bundle.stage2.cpp` (Stage 2) e corrigir eventuais divergências de paridade no código do próprio compilador.
3. Recompilar o Stage 2 (`maiacpp` → `maiac` → `WatAssembler`) para `maiajs_bundle.stage2.wasm` e validar o ciclo Stage 2 → Stage 3 (*fixed-point*).
4. Adicionar script de verificação `test:bootstrap` e atualizar `tools/wasm/build_wasm.sh` (e futuro `build_wasm.js`) para suportar build self-hosted (`WEBJS_USE_WASM=1`).

**Critério de aceite:** `stage2.cpp == stage3.cpp` (ou paridade funcional total com todas as suítes passando usando o WASM gerado pelo Stage 2).

---

## Fase 2 — Validação em Navegador (`test:browser:*`)

**Objetivo:** Garantir paridade do código gerado pelo transpiler WASM no runtime de browser.

1. Executar `test:browser:es8`, `test:browser:async`, `test:browser:async-locals`, `test:browser:async-nested-loops` e `test:browser:promise-object` com `WEBJS_USE_WASM=1`.
2. Corrigir eventuais diferenças entre o runner Node e o runner browser (carregamento de libs, manifestos, bridges assíncronas).

**Critério de aceite:** 5/5 suítes `test:browser:*` passando com `WEBJS_USE_WASM=1`.

---

## Fase 3 — Migração dos Scripts Bash (`.sh`) para Node.js (Multiplataforma)

**Objetivo:** Eliminar a dependência de Bash/MSYS/Cygwin para que toda a toolchain rode nativamente em Windows, Linux e macOS via Node.js.

**Ordem de migração (de baixo para cima na cadeia):**
1. **`maiac`**: portar `maiac/bin/webc.sh` → `maiac/bin/webc.js` e atualizar `package.json` (`"bin"`).
2. **`maiacpp`**: portar `maiacpp/bin/webcpp.sh` → `maiacpp/bin/webcpp.js` invocando `webc.js` (ou módulo JS direto, sem subshell).
3. **`maiajs`**:
   - Portar `bin/webjs.sh` → `bin/webjs.js` (com suporte nativo a `WEBJS_USE_WASM=1` e `--wasm`).
   - Portar `tools/wasm/build_wasm.sh` → `tools/wasm/build_wasm.js` (eliminando `sed`, `rm` e subshells bash).
   - Consolidar os ~35 scripts `compiler/examples/validate_*.sh`, `build_*.sh` e `run_all.sh` em runners JS parametrizados (um runner único para `async:*`, um para `suite`, um para `browser:*`, etc.).

**Critério de aceite:** `npm test`, `npm run build:wasm`, `test:suite:*`, `test:dist` e `test:async:*` executando 100% via Node sem invocar `bash` (incluindo Windows nativo sem MSYS/Cygwin).

---

## Fase 4 — Motor de Regex Nativo em WASM via `maiaregex`

**Objetivo:** Remover a dependência de `RegExp` do host V8/Node em `tools/wasm/wasm_compiler_cli.js`.

1. Levantar todos os padrões e operações de regex usados pelo `maiajs_bundle.js` (lexer e lowering: grupos não-capturantes `(?:...)`, quantificadores, classes de caracteres, âncoras, flags `g`/`i`/`m`, `test`, `exec`, `match`, `replace`, `split`).
2. Estender `maiaregex` (`maia_regex.c` / `maia_bre.c`) para cobrir esse subconjunto exato e validar contra os testes de regex existentes e casos extraídos do compilador.
3. Compilar `maiaregex` para C/WAT/WASM (via `maiac`/`maiacpp`) e linkar ou embutir no `maiajs_bundle.wasm`, removendo os imports `regexList` / `__maiaregex__*` do host JS.

**Critério de aceite:** `maiajs_bundle.wasm` executa todo o lexer e lowering sem chamar `RegExp` do host, mantendo 100% dos testes passando.

---

## Fase 5 — Desacoplamento Final do Host (WASI / Runtime Portável)

**Objetivo:** Permitir que o compilador WASM rode tanto no browser (VFS em memória) quanto em CLI/runtimes WASM standalone (WASI), além de compilar `maiacpp` e `maiac` para WASM.

1. Abstrair I/O (`readFile`, `writeFile`, `argv`, `stderr`) atrás de WASI (`wasi_snapshot_preview1`) no CLI e VFS em memória no browser.
2. Reduzir `tools/wasm/wasm_compiler_cli.js` a um loader mínimo (WASI/VFS).
3. *(Fechamento do ecossistema)* Compilar também `maiacpp` e `maiac` (incluindo `WatAssembler`) para WASM, permitindo executar toda a cadeia `JS -> C++ -> C -> WAT -> WASM` inteiramente dentro de WebAssembly.
