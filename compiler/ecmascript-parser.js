class Lexer {
  constructor(input) {
    this.input = input;
    this.position = 0;
    this.tokens = [];
    this.charClassDepth = 0;
    this.templateDepth = 0;
    this.templateBraceDepthStack = [];
    this._bucketsReady = false;
    this._firstCharBuckets = null;
    this._hasPureWs = false;
    this._wsSpace = false;
    this._wsTab = false;
    this._wsLf = false;
    this._wsCr = false;
    this._hasParenComment = false;
    this.tokenPatterns = [    { type: 'TOKEN__7B_', regex: /^\{/ },    { type: 'TOKEN__7D_', regex: /^\}/ },    { type: 'TOKEN_var', regex: /^var/ },    { type: 'TOKEN_let', regex: /^let/ },    { type: 'TOKEN_const', regex: /^const/ },    { type: 'TOKEN__2C_', regex: /^,/ },    { type: 'TOKEN__3D_', regex: /^=/ },    { type: 'TOKEN_yield', regex: /^yield/ },    { type: 'TOKEN__2A_', regex: /^\*/ },    { type: 'TOKEN__3D__3E_', regex: /^=>/ },    { type: 'TOKEN_async', regex: /^async/ },    { type: 'TOKEN__28_', regex: /^\(/ },    { type: 'TOKEN__29_', regex: /^\)/ },    { type: 'TOKEN__3F_', regex: /^\?/ },    { type: 'TOKEN__3A_', regex: /^:/ },    { type: 'TOKEN__7C__7C_', regex: /^\|\|/ },    { type: 'TOKEN__26__26_', regex: /^&&/ },    { type: 'TOKEN__7C_', regex: /^\|/ },    { type: 'TOKEN__5E_', regex: /^\^/ },    { type: 'TOKEN__26_', regex: /^&/ },    { type: 'TOKEN__3D__3D_', regex: /^==/ },    { type: 'TOKEN__21__3D_', regex: /^!=/ },    { type: 'TOKEN__3D__3D__3D_', regex: /^===/ },    { type: 'TOKEN__21__3D__3D_', regex: /^!==/ },    { type: 'TOKEN__3C_', regex: /^</ },    { type: 'TOKEN__3E_', regex: /^>/ },    { type: 'TOKEN__3C__3D_', regex: /^<=/ },    { type: 'TOKEN__3E__3D_', regex: /^>=/ },    { type: 'TOKEN_instanceof', regex: /^instanceof/ },    { type: 'TOKEN_in', regex: /^in/ },    { type: 'TOKEN__3C__3C_', regex: /^<</ },    { type: 'TOKEN__3E__3E_', regex: /^>>/ },    { type: 'TOKEN__3E__3E__3E_', regex: /^>>>/ },    { type: 'TOKEN__2B_', regex: /^\+/ },    { type: 'TOKEN__2D_', regex: /^-/ },    { type: 'TOKEN__2F_', regex: /^\// },    { type: 'TOKEN__25_', regex: /^%/ },    { type: 'TOKEN__2A__2A_', regex: /^\*\*/ },    { type: 'TOKEN_delete', regex: /^delete/ },    { type: 'TOKEN_void', regex: /^void/ },    { type: 'TOKEN_typeof', regex: /^typeof/ },    { type: 'TOKEN__2B__2B_', regex: /^\+\+/ },    { type: 'TOKEN__2D__2D_', regex: /^--/ },    { type: 'TOKEN__7E_', regex: /^~/ },    { type: 'TOKEN__21_', regex: /^!/ },    { type: 'TOKEN_await', regex: /^await/ },    { type: 'TOKEN_new', regex: /^new/ },    { type: 'TOKEN__5B_', regex: /^\[/ },    { type: 'TOKEN__5D_', regex: /^\]/ },    { type: 'TOKEN__2E_', regex: /^\./ },    { type: 'TOKEN_this', regex: /^this/ },    { type: 'TOKEN__2E__2E__2E_', regex: /^\.\.\./ },    { type: 'TOKEN_get', regex: /^get/ },    { type: 'TOKEN_set', regex: /^set/ },    { type: 'TOKEN_as', regex: /^as/ },    { type: 'TOKEN_from', regex: /^from/ },    { type: 'TOKEN_of', regex: /^of/ },    { type: 'TOKEN_static', regex: /^static/ },    { type: 'TOKEN_target', regex: /^target/ },    { type: 'TOKEN_function', regex: /^function/ },    { type: 'TOKEN_class', regex: /^class/ },    { type: 'TOKEN__3B_', regex: /^;/ },    { type: 'TOKEN__2A__3D_', regex: /^\*=/ },    { type: 'TOKEN__2F__3D_', regex: /^\/=/ },    { type: 'TOKEN__25__3D_', regex: /^%=/ },    { type: 'TOKEN__2A__2A__3D_', regex: /^\*\*=/ },    { type: 'TOKEN__2B__3D_', regex: /^\+=/ },    { type: 'TOKEN__2D__3D_', regex: /^-=/ },    { type: 'TOKEN__3C__3C__3D_', regex: /^<<=/ },    { type: 'TOKEN__3E__3E__3D_', regex: /^>>=/ },    { type: 'TOKEN__3E__3E__3E__3D_', regex: /^>>>=/ },    { type: 'TOKEN__26__3D_', regex: /^&=/ },    { type: 'TOKEN__5E__3D_', regex: /^\^=/ },    { type: 'TOKEN__7C__3D_', regex: /^\|=/ },    { type: 'TOKEN_if', regex: /^if/ },    { type: 'TOKEN_else', regex: /^else/ },    { type: 'TOKEN_do', regex: /^do/ },    { type: 'TOKEN_while', regex: /^while/ },    { type: 'TOKEN_for', regex: /^for/ },    { type: 'TOKEN_continue', regex: /^continue/ },    { type: 'TOKEN_break', regex: /^break/ },    { type: 'TOKEN_return', regex: /^return/ },    { type: 'TOKEN_with', regex: /^with/ },    { type: 'TOKEN_switch', regex: /^switch/ },    { type: 'TOKEN_case', regex: /^case/ },    { type: 'TOKEN_default', regex: /^default/ },    { type: 'TOKEN_throw', regex: /^throw/ },    { type: 'TOKEN_try', regex: /^try/ },    { type: 'TOKEN_catch', regex: /^catch/ },    { type: 'TOKEN_finally', regex: /^finally/ },    { type: 'TOKEN_debugger', regex: /^debugger/ },    { type: 'TOKEN_extends', regex: /^extends/ },    { type: 'TOKEN_super', regex: /^super/ },    { type: 'TOKEN_import', regex: /^import/ },    { type: 'TOKEN_export', regex: /^export/ },    { type: 'Identifier', regex: /^(?:(?:[\u0041-\u005a]|[\u0061-\u007a]|[\u00c0-\u00d6]|[\u00d8-\u00f6]|[\u00f8-\u00ff]|[\u0100-\u0131]|[\u0134-\u013e]|[\u0141-\u0148]|[\u014a-\u017e]|[\u0180-\u01c3]|[\u01cd-\u01f0]|[\u01f4-\u01f5]|[\u01fa-\u0217]|[\u0250-\u02a8]|[\u02bb-\u02c1]|Ά|[\u0388-\u038a]|Ό|[\u038e-\u03a1]|[\u03a3-\u03ce]|[\u03d0-\u03d6]|Ϛ|Ϝ|Ϟ|Ϡ|[\u03e2-\u03f3]|[\u0401-\u040c]|[\u040e-\u044f]|[\u0451-\u045c]|[\u045e-\u0481]|[\u0490-\u04c4]|[\u04c7-\u04c8]|[\u04cb-\u04cc]|[\u04d0-\u04eb]|[\u04ee-\u04f5]|[\u04f8-\u04f9]|[\u0531-\u0556]|ՙ|[\u0561-\u0586]|[\u05d0-\u05ea]|[\u05f0-\u05f2]|[\u0621-\u063a]|[\u0641-\u064a]|[\u0671-\u06b7]|[\u06ba-\u06be]|[\u06c0-\u06ce]|[\u06d0-\u06d3]|ە|[\u06e5-\u06e6]|[\u0905-\u0939]|ऽ|[\u0958-\u0961]|[\u0985-\u098c]|[\u098f-\u0990]|[\u0993-\u09a8]|[\u09aa-\u09b0]|ল|[\u09b6-\u09b9]|[\u09dc-\u09dd]|[\u09df-\u09e1]|[\u09f0-\u09f1]|[\u0a05-\u0a0a]|[\u0a0f-\u0a10]|[\u0a13-\u0a28]|[\u0a2a-\u0a30]|[\u0a32-\u0a33]|[\u0a35-\u0a36]|[\u0a38-\u0a39]|[\u0a59-\u0a5c]|ਫ਼|[\u0a72-\u0a74]|[\u0a85-\u0a8b]|ઍ|[\u0a8f-\u0a91]|[\u0a93-\u0aa8]|[\u0aaa-\u0ab0]|[\u0ab2-\u0ab3]|[\u0ab5-\u0ab9]|ઽ|ૠ|[\u0b05-\u0b0c]|[\u0b0f-\u0b10]|[\u0b13-\u0b28]|[\u0b2a-\u0b30]|[\u0b32-\u0b33]|[\u0b36-\u0b39]|ଽ|[\u0b5c-\u0b5d]|[\u0b5f-\u0b61]|[\u0b85-\u0b8a]|[\u0b8e-\u0b90]|[\u0b92-\u0b95]|[\u0b99-\u0b9a]|ஜ|[\u0b9e-\u0b9f]|[\u0ba3-\u0ba4]|[\u0ba8-\u0baa]|[\u0bae-\u0bb5]|[\u0bb7-\u0bb9]|[\u0c05-\u0c0c]|[\u0c0e-\u0c10]|[\u0c12-\u0c28]|[\u0c2a-\u0c33]|[\u0c35-\u0c39]|[\u0c60-\u0c61]|[\u0c85-\u0c8c]|[\u0c8e-\u0c90]|[\u0c92-\u0ca8]|[\u0caa-\u0cb3]|[\u0cb5-\u0cb9]|ೞ|[\u0ce0-\u0ce1]|[\u0d05-\u0d0c]|[\u0d0e-\u0d10]|[\u0d12-\u0d28]|[\u0d2a-\u0d39]|[\u0d60-\u0d61]|[\u0e01-\u0e2e]|ะ|[\u0e32-\u0e33]|[\u0e40-\u0e45]|[\u0e81-\u0e82]|ຄ|[\u0e87-\u0e88]|ຊ|ຍ|[\u0e94-\u0e97]|[\u0e99-\u0e9f]|[\u0ea1-\u0ea3]|ລ|ວ|[\u0eaa-\u0eab]|[\u0ead-\u0eae]|ະ|[\u0eb2-\u0eb3]|ຽ|[\u0ec0-\u0ec4]|[\u0f40-\u0f47]|[\u0f49-\u0f69]|[\u10a0-\u10c5]|[\u10d0-\u10f6]|ᄀ|[\u1102-\u1103]|[\u1105-\u1107]|ᄉ|[\u110b-\u110c]|[\u110e-\u1112]|ᄼ|ᄾ|ᅀ|ᅌ|ᅎ|ᅐ|[\u1154-\u1155]|ᅙ|[\u115f-\u1161]|ᅣ|ᅥ|ᅧ|ᅩ|[\u116d-\u116e]|[\u1172-\u1173]|ᅵ|ᆞ|ᆨ|ᆫ|[\u11ae-\u11af]|[\u11b7-\u11b8]|ᆺ|[\u11bc-\u11c2]|ᇫ|ᇰ|ᇹ|[\u1e00-\u1e9b]|[\u1ea0-\u1ef9]|[\u1f00-\u1f15]|[\u1f18-\u1f1d]|[\u1f20-\u1f45]|[\u1f48-\u1f4d]|[\u1f50-\u1f57]|Ὑ|Ὓ|Ὕ|[\u1f5f-\u1f7d]|[\u1f80-\u1fb4]|[\u1fb6-\u1fbc]|ι|[\u1fc2-\u1fc4]|[\u1fc6-\u1fcc]|[\u1fd0-\u1fd3]|[\u1fd6-\u1fdb]|[\u1fe0-\u1fec]|[\u1ff2-\u1ff4]|[\u1ff6-\u1ffc]|Ω|[\u212a-\u212b]|℮|[\u2180-\u2182]|[\u3041-\u3094]|[\u30a1-\u30fa]|[\u3105-\u312c]|[\uac00-\ud7a3]|[\u4e00-\u9fa5]|〇|[\u3021-\u3029])|\$|_|\\u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])(?:(?:(?:(?:[\u0041-\u005a]|[\u0061-\u007a]|[\u00c0-\u00d6]|[\u00d8-\u00f6]|[\u00f8-\u00ff]|[\u0100-\u0131]|[\u0134-\u013e]|[\u0141-\u0148]|[\u014a-\u017e]|[\u0180-\u01c3]|[\u01cd-\u01f0]|[\u01f4-\u01f5]|[\u01fa-\u0217]|[\u0250-\u02a8]|[\u02bb-\u02c1]|Ά|[\u0388-\u038a]|Ό|[\u038e-\u03a1]|[\u03a3-\u03ce]|[\u03d0-\u03d6]|Ϛ|Ϝ|Ϟ|Ϡ|[\u03e2-\u03f3]|[\u0401-\u040c]|[\u040e-\u044f]|[\u0451-\u045c]|[\u045e-\u0481]|[\u0490-\u04c4]|[\u04c7-\u04c8]|[\u04cb-\u04cc]|[\u04d0-\u04eb]|[\u04ee-\u04f5]|[\u04f8-\u04f9]|[\u0531-\u0556]|ՙ|[\u0561-\u0586]|[\u05d0-\u05ea]|[\u05f0-\u05f2]|[\u0621-\u063a]|[\u0641-\u064a]|[\u0671-\u06b7]|[\u06ba-\u06be]|[\u06c0-\u06ce]|[\u06d0-\u06d3]|ە|[\u06e5-\u06e6]|[\u0905-\u0939]|ऽ|[\u0958-\u0961]|[\u0985-\u098c]|[\u098f-\u0990]|[\u0993-\u09a8]|[\u09aa-\u09b0]|ল|[\u09b6-\u09b9]|[\u09dc-\u09dd]|[\u09df-\u09e1]|[\u09f0-\u09f1]|[\u0a05-\u0a0a]|[\u0a0f-\u0a10]|[\u0a13-\u0a28]|[\u0a2a-\u0a30]|[\u0a32-\u0a33]|[\u0a35-\u0a36]|[\u0a38-\u0a39]|[\u0a59-\u0a5c]|ਫ਼|[\u0a72-\u0a74]|[\u0a85-\u0a8b]|ઍ|[\u0a8f-\u0a91]|[\u0a93-\u0aa8]|[\u0aaa-\u0ab0]|[\u0ab2-\u0ab3]|[\u0ab5-\u0ab9]|ઽ|ૠ|[\u0b05-\u0b0c]|[\u0b0f-\u0b10]|[\u0b13-\u0b28]|[\u0b2a-\u0b30]|[\u0b32-\u0b33]|[\u0b36-\u0b39]|ଽ|[\u0b5c-\u0b5d]|[\u0b5f-\u0b61]|[\u0b85-\u0b8a]|[\u0b8e-\u0b90]|[\u0b92-\u0b95]|[\u0b99-\u0b9a]|ஜ|[\u0b9e-\u0b9f]|[\u0ba3-\u0ba4]|[\u0ba8-\u0baa]|[\u0bae-\u0bb5]|[\u0bb7-\u0bb9]|[\u0c05-\u0c0c]|[\u0c0e-\u0c10]|[\u0c12-\u0c28]|[\u0c2a-\u0c33]|[\u0c35-\u0c39]|[\u0c60-\u0c61]|[\u0c85-\u0c8c]|[\u0c8e-\u0c90]|[\u0c92-\u0ca8]|[\u0caa-\u0cb3]|[\u0cb5-\u0cb9]|ೞ|[\u0ce0-\u0ce1]|[\u0d05-\u0d0c]|[\u0d0e-\u0d10]|[\u0d12-\u0d28]|[\u0d2a-\u0d39]|[\u0d60-\u0d61]|[\u0e01-\u0e2e]|ะ|[\u0e32-\u0e33]|[\u0e40-\u0e45]|[\u0e81-\u0e82]|ຄ|[\u0e87-\u0e88]|ຊ|ຍ|[\u0e94-\u0e97]|[\u0e99-\u0e9f]|[\u0ea1-\u0ea3]|ລ|ວ|[\u0eaa-\u0eab]|[\u0ead-\u0eae]|ະ|[\u0eb2-\u0eb3]|ຽ|[\u0ec0-\u0ec4]|[\u0f40-\u0f47]|[\u0f49-\u0f69]|[\u10a0-\u10c5]|[\u10d0-\u10f6]|ᄀ|[\u1102-\u1103]|[\u1105-\u1107]|ᄉ|[\u110b-\u110c]|[\u110e-\u1112]|ᄼ|ᄾ|ᅀ|ᅌ|ᅎ|ᅐ|[\u1154-\u1155]|ᅙ|[\u115f-\u1161]|ᅣ|ᅥ|ᅧ|ᅩ|[\u116d-\u116e]|[\u1172-\u1173]|ᅵ|ᆞ|ᆨ|ᆫ|[\u11ae-\u11af]|[\u11b7-\u11b8]|ᆺ|[\u11bc-\u11c2]|ᇫ|ᇰ|ᇹ|[\u1e00-\u1e9b]|[\u1ea0-\u1ef9]|[\u1f00-\u1f15]|[\u1f18-\u1f1d]|[\u1f20-\u1f45]|[\u1f48-\u1f4d]|[\u1f50-\u1f57]|Ὑ|Ὓ|Ὕ|[\u1f5f-\u1f7d]|[\u1f80-\u1fb4]|[\u1fb6-\u1fbc]|ι|[\u1fc2-\u1fc4]|[\u1fc6-\u1fcc]|[\u1fd0-\u1fd3]|[\u1fd6-\u1fdb]|[\u1fe0-\u1fec]|[\u1ff2-\u1ff4]|[\u1ff6-\u1ffc]|Ω|[\u212a-\u212b]|℮|[\u2180-\u2182]|[\u3041-\u3094]|[\u30a1-\u30fa]|[\u3105-\u312c]|[\uac00-\ud7a3]|[\u4e00-\u9fa5]|〇|[\u3021-\u3029])|\$|_|\\u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])|(?:[\u0300-\u0345]|[\u0360-\u0361]|[\u0483-\u0486]|[\u0591-\u05a1]|[\u05a3-\u05b9]|[\u05bb-\u05bd]|ֿ|[\u05c1-\u05c2]|ׄ|[\u064b-\u0652]|ٰ|[\u06d6-\u06dc]|[\u06dd-\u06df]|[\u06e0-\u06e4]|[\u06e7-\u06e8]|[\u06ea-\u06ed]|[\u0901-\u0903]|़|[\u093e-\u094c]|्|[\u0951-\u0954]|[\u0962-\u0963]|[\u0981-\u0983]|়|া|ি|[\u09c0-\u09c4]|[\u09c7-\u09c8]|[\u09cb-\u09cd]|ৗ|[\u09e2-\u09e3]|ਂ|਼|ਾ|ਿ|[\u0a40-\u0a42]|[\u0a47-\u0a48]|[\u0a4b-\u0a4d]|[\u0a70-\u0a71]|[\u0a81-\u0a83]|઼|[\u0abe-\u0ac5]|[\u0ac7-\u0ac9]|[\u0acb-\u0acd]|[\u0b01-\u0b03]|଼|[\u0b3e-\u0b43]|[\u0b47-\u0b48]|[\u0b4b-\u0b4d]|[\u0b56-\u0b57]|[\u0b82-\u0b83]|[\u0bbe-\u0bc2]|[\u0bc6-\u0bc8]|[\u0bca-\u0bcd]|ௗ|[\u0c01-\u0c03]|[\u0c3e-\u0c44]|[\u0c46-\u0c48]|[\u0c4a-\u0c4d]|[\u0c55-\u0c56]|[\u0c82-\u0c83]|[\u0cbe-\u0cc4]|[\u0cc6-\u0cc8]|[\u0cca-\u0ccd]|[\u0cd5-\u0cd6]|[\u0d02-\u0d03]|[\u0d3e-\u0d43]|[\u0d46-\u0d48]|[\u0d4a-\u0d4d]|ൗ|ั|[\u0e34-\u0e3a]|[\u0e47-\u0e4e]|ັ|[\u0eb4-\u0eb9]|[\u0ebb-\u0ebc]|[\u0ec8-\u0ecd]|[\u0f18-\u0f19]|༵|༷|༹|༾|༿|[\u0f71-\u0f84]|[\u0f86-\u0f8b]|[\u0f90-\u0f95]|ྗ|[\u0f99-\u0fad]|[\u0fb1-\u0fb7]|ྐྵ|[\u20d0-\u20dc]|⃡|[\u302a-\u302f]|゙|゚)|(?:[\u0030-\u0039]|[\u0660-\u0669]|[\u06f0-\u06f9]|[\u0966-\u096f]|[\u09e6-\u09ef]|[\u0a66-\u0a6f]|[\u0ae6-\u0aef]|[\u0b66-\u0b6f]|[\u0be7-\u0bef]|[\u0c66-\u0c6f]|[\u0ce6-\u0cef]|[\u0d66-\u0d6f]|[\u0e50-\u0e59]|[\u0ed0-\u0ed9]|[\u0f20-\u0f29])|(?:·|ː|ˑ|·|ـ|ๆ|ໆ|々|[\u3031-\u3035]|[\u309d-\u309e]|[\u30fc-\u30fe])|‌|‍))*/ },    { type: 'IdentifierName', regex: /^(?:(?:[\u0041-\u005a]|[\u0061-\u007a]|[\u00c0-\u00d6]|[\u00d8-\u00f6]|[\u00f8-\u00ff]|[\u0100-\u0131]|[\u0134-\u013e]|[\u0141-\u0148]|[\u014a-\u017e]|[\u0180-\u01c3]|[\u01cd-\u01f0]|[\u01f4-\u01f5]|[\u01fa-\u0217]|[\u0250-\u02a8]|[\u02bb-\u02c1]|Ά|[\u0388-\u038a]|Ό|[\u038e-\u03a1]|[\u03a3-\u03ce]|[\u03d0-\u03d6]|Ϛ|Ϝ|Ϟ|Ϡ|[\u03e2-\u03f3]|[\u0401-\u040c]|[\u040e-\u044f]|[\u0451-\u045c]|[\u045e-\u0481]|[\u0490-\u04c4]|[\u04c7-\u04c8]|[\u04cb-\u04cc]|[\u04d0-\u04eb]|[\u04ee-\u04f5]|[\u04f8-\u04f9]|[\u0531-\u0556]|ՙ|[\u0561-\u0586]|[\u05d0-\u05ea]|[\u05f0-\u05f2]|[\u0621-\u063a]|[\u0641-\u064a]|[\u0671-\u06b7]|[\u06ba-\u06be]|[\u06c0-\u06ce]|[\u06d0-\u06d3]|ە|[\u06e5-\u06e6]|[\u0905-\u0939]|ऽ|[\u0958-\u0961]|[\u0985-\u098c]|[\u098f-\u0990]|[\u0993-\u09a8]|[\u09aa-\u09b0]|ল|[\u09b6-\u09b9]|[\u09dc-\u09dd]|[\u09df-\u09e1]|[\u09f0-\u09f1]|[\u0a05-\u0a0a]|[\u0a0f-\u0a10]|[\u0a13-\u0a28]|[\u0a2a-\u0a30]|[\u0a32-\u0a33]|[\u0a35-\u0a36]|[\u0a38-\u0a39]|[\u0a59-\u0a5c]|ਫ਼|[\u0a72-\u0a74]|[\u0a85-\u0a8b]|ઍ|[\u0a8f-\u0a91]|[\u0a93-\u0aa8]|[\u0aaa-\u0ab0]|[\u0ab2-\u0ab3]|[\u0ab5-\u0ab9]|ઽ|ૠ|[\u0b05-\u0b0c]|[\u0b0f-\u0b10]|[\u0b13-\u0b28]|[\u0b2a-\u0b30]|[\u0b32-\u0b33]|[\u0b36-\u0b39]|ଽ|[\u0b5c-\u0b5d]|[\u0b5f-\u0b61]|[\u0b85-\u0b8a]|[\u0b8e-\u0b90]|[\u0b92-\u0b95]|[\u0b99-\u0b9a]|ஜ|[\u0b9e-\u0b9f]|[\u0ba3-\u0ba4]|[\u0ba8-\u0baa]|[\u0bae-\u0bb5]|[\u0bb7-\u0bb9]|[\u0c05-\u0c0c]|[\u0c0e-\u0c10]|[\u0c12-\u0c28]|[\u0c2a-\u0c33]|[\u0c35-\u0c39]|[\u0c60-\u0c61]|[\u0c85-\u0c8c]|[\u0c8e-\u0c90]|[\u0c92-\u0ca8]|[\u0caa-\u0cb3]|[\u0cb5-\u0cb9]|ೞ|[\u0ce0-\u0ce1]|[\u0d05-\u0d0c]|[\u0d0e-\u0d10]|[\u0d12-\u0d28]|[\u0d2a-\u0d39]|[\u0d60-\u0d61]|[\u0e01-\u0e2e]|ะ|[\u0e32-\u0e33]|[\u0e40-\u0e45]|[\u0e81-\u0e82]|ຄ|[\u0e87-\u0e88]|ຊ|ຍ|[\u0e94-\u0e97]|[\u0e99-\u0e9f]|[\u0ea1-\u0ea3]|ລ|ວ|[\u0eaa-\u0eab]|[\u0ead-\u0eae]|ະ|[\u0eb2-\u0eb3]|ຽ|[\u0ec0-\u0ec4]|[\u0f40-\u0f47]|[\u0f49-\u0f69]|[\u10a0-\u10c5]|[\u10d0-\u10f6]|ᄀ|[\u1102-\u1103]|[\u1105-\u1107]|ᄉ|[\u110b-\u110c]|[\u110e-\u1112]|ᄼ|ᄾ|ᅀ|ᅌ|ᅎ|ᅐ|[\u1154-\u1155]|ᅙ|[\u115f-\u1161]|ᅣ|ᅥ|ᅧ|ᅩ|[\u116d-\u116e]|[\u1172-\u1173]|ᅵ|ᆞ|ᆨ|ᆫ|[\u11ae-\u11af]|[\u11b7-\u11b8]|ᆺ|[\u11bc-\u11c2]|ᇫ|ᇰ|ᇹ|[\u1e00-\u1e9b]|[\u1ea0-\u1ef9]|[\u1f00-\u1f15]|[\u1f18-\u1f1d]|[\u1f20-\u1f45]|[\u1f48-\u1f4d]|[\u1f50-\u1f57]|Ὑ|Ὓ|Ὕ|[\u1f5f-\u1f7d]|[\u1f80-\u1fb4]|[\u1fb6-\u1fbc]|ι|[\u1fc2-\u1fc4]|[\u1fc6-\u1fcc]|[\u1fd0-\u1fd3]|[\u1fd6-\u1fdb]|[\u1fe0-\u1fec]|[\u1ff2-\u1ff4]|[\u1ff6-\u1ffc]|Ω|[\u212a-\u212b]|℮|[\u2180-\u2182]|[\u3041-\u3094]|[\u30a1-\u30fa]|[\u3105-\u312c]|[\uac00-\ud7a3]|[\u4e00-\u9fa5]|〇|[\u3021-\u3029])|\$|_|\\u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])(?:(?:(?:(?:[\u0041-\u005a]|[\u0061-\u007a]|[\u00c0-\u00d6]|[\u00d8-\u00f6]|[\u00f8-\u00ff]|[\u0100-\u0131]|[\u0134-\u013e]|[\u0141-\u0148]|[\u014a-\u017e]|[\u0180-\u01c3]|[\u01cd-\u01f0]|[\u01f4-\u01f5]|[\u01fa-\u0217]|[\u0250-\u02a8]|[\u02bb-\u02c1]|Ά|[\u0388-\u038a]|Ό|[\u038e-\u03a1]|[\u03a3-\u03ce]|[\u03d0-\u03d6]|Ϛ|Ϝ|Ϟ|Ϡ|[\u03e2-\u03f3]|[\u0401-\u040c]|[\u040e-\u044f]|[\u0451-\u045c]|[\u045e-\u0481]|[\u0490-\u04c4]|[\u04c7-\u04c8]|[\u04cb-\u04cc]|[\u04d0-\u04eb]|[\u04ee-\u04f5]|[\u04f8-\u04f9]|[\u0531-\u0556]|ՙ|[\u0561-\u0586]|[\u05d0-\u05ea]|[\u05f0-\u05f2]|[\u0621-\u063a]|[\u0641-\u064a]|[\u0671-\u06b7]|[\u06ba-\u06be]|[\u06c0-\u06ce]|[\u06d0-\u06d3]|ە|[\u06e5-\u06e6]|[\u0905-\u0939]|ऽ|[\u0958-\u0961]|[\u0985-\u098c]|[\u098f-\u0990]|[\u0993-\u09a8]|[\u09aa-\u09b0]|ল|[\u09b6-\u09b9]|[\u09dc-\u09dd]|[\u09df-\u09e1]|[\u09f0-\u09f1]|[\u0a05-\u0a0a]|[\u0a0f-\u0a10]|[\u0a13-\u0a28]|[\u0a2a-\u0a30]|[\u0a32-\u0a33]|[\u0a35-\u0a36]|[\u0a38-\u0a39]|[\u0a59-\u0a5c]|ਫ਼|[\u0a72-\u0a74]|[\u0a85-\u0a8b]|ઍ|[\u0a8f-\u0a91]|[\u0a93-\u0aa8]|[\u0aaa-\u0ab0]|[\u0ab2-\u0ab3]|[\u0ab5-\u0ab9]|ઽ|ૠ|[\u0b05-\u0b0c]|[\u0b0f-\u0b10]|[\u0b13-\u0b28]|[\u0b2a-\u0b30]|[\u0b32-\u0b33]|[\u0b36-\u0b39]|ଽ|[\u0b5c-\u0b5d]|[\u0b5f-\u0b61]|[\u0b85-\u0b8a]|[\u0b8e-\u0b90]|[\u0b92-\u0b95]|[\u0b99-\u0b9a]|ஜ|[\u0b9e-\u0b9f]|[\u0ba3-\u0ba4]|[\u0ba8-\u0baa]|[\u0bae-\u0bb5]|[\u0bb7-\u0bb9]|[\u0c05-\u0c0c]|[\u0c0e-\u0c10]|[\u0c12-\u0c28]|[\u0c2a-\u0c33]|[\u0c35-\u0c39]|[\u0c60-\u0c61]|[\u0c85-\u0c8c]|[\u0c8e-\u0c90]|[\u0c92-\u0ca8]|[\u0caa-\u0cb3]|[\u0cb5-\u0cb9]|ೞ|[\u0ce0-\u0ce1]|[\u0d05-\u0d0c]|[\u0d0e-\u0d10]|[\u0d12-\u0d28]|[\u0d2a-\u0d39]|[\u0d60-\u0d61]|[\u0e01-\u0e2e]|ะ|[\u0e32-\u0e33]|[\u0e40-\u0e45]|[\u0e81-\u0e82]|ຄ|[\u0e87-\u0e88]|ຊ|ຍ|[\u0e94-\u0e97]|[\u0e99-\u0e9f]|[\u0ea1-\u0ea3]|ລ|ວ|[\u0eaa-\u0eab]|[\u0ead-\u0eae]|ະ|[\u0eb2-\u0eb3]|ຽ|[\u0ec0-\u0ec4]|[\u0f40-\u0f47]|[\u0f49-\u0f69]|[\u10a0-\u10c5]|[\u10d0-\u10f6]|ᄀ|[\u1102-\u1103]|[\u1105-\u1107]|ᄉ|[\u110b-\u110c]|[\u110e-\u1112]|ᄼ|ᄾ|ᅀ|ᅌ|ᅎ|ᅐ|[\u1154-\u1155]|ᅙ|[\u115f-\u1161]|ᅣ|ᅥ|ᅧ|ᅩ|[\u116d-\u116e]|[\u1172-\u1173]|ᅵ|ᆞ|ᆨ|ᆫ|[\u11ae-\u11af]|[\u11b7-\u11b8]|ᆺ|[\u11bc-\u11c2]|ᇫ|ᇰ|ᇹ|[\u1e00-\u1e9b]|[\u1ea0-\u1ef9]|[\u1f00-\u1f15]|[\u1f18-\u1f1d]|[\u1f20-\u1f45]|[\u1f48-\u1f4d]|[\u1f50-\u1f57]|Ὑ|Ὓ|Ὕ|[\u1f5f-\u1f7d]|[\u1f80-\u1fb4]|[\u1fb6-\u1fbc]|ι|[\u1fc2-\u1fc4]|[\u1fc6-\u1fcc]|[\u1fd0-\u1fd3]|[\u1fd6-\u1fdb]|[\u1fe0-\u1fec]|[\u1ff2-\u1ff4]|[\u1ff6-\u1ffc]|Ω|[\u212a-\u212b]|℮|[\u2180-\u2182]|[\u3041-\u3094]|[\u30a1-\u30fa]|[\u3105-\u312c]|[\uac00-\ud7a3]|[\u4e00-\u9fa5]|〇|[\u3021-\u3029])|\$|_|\\u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])|(?:[\u0300-\u0345]|[\u0360-\u0361]|[\u0483-\u0486]|[\u0591-\u05a1]|[\u05a3-\u05b9]|[\u05bb-\u05bd]|ֿ|[\u05c1-\u05c2]|ׄ|[\u064b-\u0652]|ٰ|[\u06d6-\u06dc]|[\u06dd-\u06df]|[\u06e0-\u06e4]|[\u06e7-\u06e8]|[\u06ea-\u06ed]|[\u0901-\u0903]|़|[\u093e-\u094c]|्|[\u0951-\u0954]|[\u0962-\u0963]|[\u0981-\u0983]|়|া|ি|[\u09c0-\u09c4]|[\u09c7-\u09c8]|[\u09cb-\u09cd]|ৗ|[\u09e2-\u09e3]|ਂ|਼|ਾ|ਿ|[\u0a40-\u0a42]|[\u0a47-\u0a48]|[\u0a4b-\u0a4d]|[\u0a70-\u0a71]|[\u0a81-\u0a83]|઼|[\u0abe-\u0ac5]|[\u0ac7-\u0ac9]|[\u0acb-\u0acd]|[\u0b01-\u0b03]|଼|[\u0b3e-\u0b43]|[\u0b47-\u0b48]|[\u0b4b-\u0b4d]|[\u0b56-\u0b57]|[\u0b82-\u0b83]|[\u0bbe-\u0bc2]|[\u0bc6-\u0bc8]|[\u0bca-\u0bcd]|ௗ|[\u0c01-\u0c03]|[\u0c3e-\u0c44]|[\u0c46-\u0c48]|[\u0c4a-\u0c4d]|[\u0c55-\u0c56]|[\u0c82-\u0c83]|[\u0cbe-\u0cc4]|[\u0cc6-\u0cc8]|[\u0cca-\u0ccd]|[\u0cd5-\u0cd6]|[\u0d02-\u0d03]|[\u0d3e-\u0d43]|[\u0d46-\u0d48]|[\u0d4a-\u0d4d]|ൗ|ั|[\u0e34-\u0e3a]|[\u0e47-\u0e4e]|ັ|[\u0eb4-\u0eb9]|[\u0ebb-\u0ebc]|[\u0ec8-\u0ecd]|[\u0f18-\u0f19]|༵|༷|༹|༾|༿|[\u0f71-\u0f84]|[\u0f86-\u0f8b]|[\u0f90-\u0f95]|ྗ|[\u0f99-\u0fad]|[\u0fb1-\u0fb7]|ྐྵ|[\u20d0-\u20dc]|⃡|[\u302a-\u302f]|゙|゚)|(?:[\u0030-\u0039]|[\u0660-\u0669]|[\u06f0-\u06f9]|[\u0966-\u096f]|[\u09e6-\u09ef]|[\u0a66-\u0a6f]|[\u0ae6-\u0aef]|[\u0b66-\u0b6f]|[\u0be7-\u0bef]|[\u0c66-\u0c6f]|[\u0ce6-\u0cef]|[\u0d66-\u0d6f]|[\u0e50-\u0e59]|[\u0ed0-\u0ed9]|[\u0f20-\u0f29])|(?:·|ː|ˑ|·|ـ|ๆ|ໆ|々|[\u3031-\u3035]|[\u309d-\u309e]|[\u30fc-\u30fe])|‌|‍))*/ },    { type: 'StringLiteral', regex: /^(?:"(?:(?:(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u0021]|[\u0023-\u005b]|[\u005d-\u2027]|[\u202a-\uffff])|\\(?:(?:['"\\bfnrtv]|[^\n\r\u2028\u2029])|(?:[0-7]|[0-3][0-7]|[4-7][0-7]|[0-3][0-7][0-7])|x[0-9a-fA-F][0-9a-fA-F]|u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])|\\(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)))*"|'(?:(?:(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u0026]|[\u0028-\u005b]|[\u005d-\u2027]|[\u202a-\uffff])|\\(?:(?:['"\\bfnrtv]|[^\n\r\u2028\u2029])|(?:[0-7]|[0-3][0-7]|[4-7][0-7]|[0-3][0-7][0-7])|x[0-9a-fA-F][0-9a-fA-F]|u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])|\\(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)))*')/ },    { type: 'RegularExpressionLiteral', regex: /^\/(?:(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u0029]|[\u002b-\u002e]|[\u0030-\u005a]|[\u005d-\u2027]|[\u202a-\uffff])|\\(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u2027]|[\u202a-\uffff])|\[(?:(?:(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u005b]|[\u005e-\u2027]|[\u202a-\uffff])|\\(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u2027]|[\u202a-\uffff])))*\])(?:(?:(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u002e]|[\u0030-\u005a]|[\u005d-\u2027]|[\u202a-\uffff])|\\(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u2027]|[\u202a-\uffff])|\[(?:(?:(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u005b]|[\u005e-\u2027]|[\u202a-\uffff])|\\(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u2027]|[\u202a-\uffff])))*\]))*\/(?:(?:(?:(?:[\u0041-\u005a]|[\u0061-\u007a]|[\u00c0-\u00d6]|[\u00d8-\u00f6]|[\u00f8-\u00ff]|[\u0100-\u0131]|[\u0134-\u013e]|[\u0141-\u0148]|[\u014a-\u017e]|[\u0180-\u01c3]|[\u01cd-\u01f0]|[\u01f4-\u01f5]|[\u01fa-\u0217]|[\u0250-\u02a8]|[\u02bb-\u02c1]|Ά|[\u0388-\u038a]|Ό|[\u038e-\u03a1]|[\u03a3-\u03ce]|[\u03d0-\u03d6]|Ϛ|Ϝ|Ϟ|Ϡ|[\u03e2-\u03f3]|[\u0401-\u040c]|[\u040e-\u044f]|[\u0451-\u045c]|[\u045e-\u0481]|[\u0490-\u04c4]|[\u04c7-\u04c8]|[\u04cb-\u04cc]|[\u04d0-\u04eb]|[\u04ee-\u04f5]|[\u04f8-\u04f9]|[\u0531-\u0556]|ՙ|[\u0561-\u0586]|[\u05d0-\u05ea]|[\u05f0-\u05f2]|[\u0621-\u063a]|[\u0641-\u064a]|[\u0671-\u06b7]|[\u06ba-\u06be]|[\u06c0-\u06ce]|[\u06d0-\u06d3]|ە|[\u06e5-\u06e6]|[\u0905-\u0939]|ऽ|[\u0958-\u0961]|[\u0985-\u098c]|[\u098f-\u0990]|[\u0993-\u09a8]|[\u09aa-\u09b0]|ল|[\u09b6-\u09b9]|[\u09dc-\u09dd]|[\u09df-\u09e1]|[\u09f0-\u09f1]|[\u0a05-\u0a0a]|[\u0a0f-\u0a10]|[\u0a13-\u0a28]|[\u0a2a-\u0a30]|[\u0a32-\u0a33]|[\u0a35-\u0a36]|[\u0a38-\u0a39]|[\u0a59-\u0a5c]|ਫ਼|[\u0a72-\u0a74]|[\u0a85-\u0a8b]|ઍ|[\u0a8f-\u0a91]|[\u0a93-\u0aa8]|[\u0aaa-\u0ab0]|[\u0ab2-\u0ab3]|[\u0ab5-\u0ab9]|ઽ|ૠ|[\u0b05-\u0b0c]|[\u0b0f-\u0b10]|[\u0b13-\u0b28]|[\u0b2a-\u0b30]|[\u0b32-\u0b33]|[\u0b36-\u0b39]|ଽ|[\u0b5c-\u0b5d]|[\u0b5f-\u0b61]|[\u0b85-\u0b8a]|[\u0b8e-\u0b90]|[\u0b92-\u0b95]|[\u0b99-\u0b9a]|ஜ|[\u0b9e-\u0b9f]|[\u0ba3-\u0ba4]|[\u0ba8-\u0baa]|[\u0bae-\u0bb5]|[\u0bb7-\u0bb9]|[\u0c05-\u0c0c]|[\u0c0e-\u0c10]|[\u0c12-\u0c28]|[\u0c2a-\u0c33]|[\u0c35-\u0c39]|[\u0c60-\u0c61]|[\u0c85-\u0c8c]|[\u0c8e-\u0c90]|[\u0c92-\u0ca8]|[\u0caa-\u0cb3]|[\u0cb5-\u0cb9]|ೞ|[\u0ce0-\u0ce1]|[\u0d05-\u0d0c]|[\u0d0e-\u0d10]|[\u0d12-\u0d28]|[\u0d2a-\u0d39]|[\u0d60-\u0d61]|[\u0e01-\u0e2e]|ะ|[\u0e32-\u0e33]|[\u0e40-\u0e45]|[\u0e81-\u0e82]|ຄ|[\u0e87-\u0e88]|ຊ|ຍ|[\u0e94-\u0e97]|[\u0e99-\u0e9f]|[\u0ea1-\u0ea3]|ລ|ວ|[\u0eaa-\u0eab]|[\u0ead-\u0eae]|ະ|[\u0eb2-\u0eb3]|ຽ|[\u0ec0-\u0ec4]|[\u0f40-\u0f47]|[\u0f49-\u0f69]|[\u10a0-\u10c5]|[\u10d0-\u10f6]|ᄀ|[\u1102-\u1103]|[\u1105-\u1107]|ᄉ|[\u110b-\u110c]|[\u110e-\u1112]|ᄼ|ᄾ|ᅀ|ᅌ|ᅎ|ᅐ|[\u1154-\u1155]|ᅙ|[\u115f-\u1161]|ᅣ|ᅥ|ᅧ|ᅩ|[\u116d-\u116e]|[\u1172-\u1173]|ᅵ|ᆞ|ᆨ|ᆫ|[\u11ae-\u11af]|[\u11b7-\u11b8]|ᆺ|[\u11bc-\u11c2]|ᇫ|ᇰ|ᇹ|[\u1e00-\u1e9b]|[\u1ea0-\u1ef9]|[\u1f00-\u1f15]|[\u1f18-\u1f1d]|[\u1f20-\u1f45]|[\u1f48-\u1f4d]|[\u1f50-\u1f57]|Ὑ|Ὓ|Ὕ|[\u1f5f-\u1f7d]|[\u1f80-\u1fb4]|[\u1fb6-\u1fbc]|ι|[\u1fc2-\u1fc4]|[\u1fc6-\u1fcc]|[\u1fd0-\u1fd3]|[\u1fd6-\u1fdb]|[\u1fe0-\u1fec]|[\u1ff2-\u1ff4]|[\u1ff6-\u1ffc]|Ω|[\u212a-\u212b]|℮|[\u2180-\u2182]|[\u3041-\u3094]|[\u30a1-\u30fa]|[\u3105-\u312c]|[\uac00-\ud7a3]|[\u4e00-\u9fa5]|〇|[\u3021-\u3029])|\$|_|\\u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])|(?:[\u0300-\u0345]|[\u0360-\u0361]|[\u0483-\u0486]|[\u0591-\u05a1]|[\u05a3-\u05b9]|[\u05bb-\u05bd]|ֿ|[\u05c1-\u05c2]|ׄ|[\u064b-\u0652]|ٰ|[\u06d6-\u06dc]|[\u06dd-\u06df]|[\u06e0-\u06e4]|[\u06e7-\u06e8]|[\u06ea-\u06ed]|[\u0901-\u0903]|़|[\u093e-\u094c]|्|[\u0951-\u0954]|[\u0962-\u0963]|[\u0981-\u0983]|়|া|ি|[\u09c0-\u09c4]|[\u09c7-\u09c8]|[\u09cb-\u09cd]|ৗ|[\u09e2-\u09e3]|ਂ|਼|ਾ|ਿ|[\u0a40-\u0a42]|[\u0a47-\u0a48]|[\u0a4b-\u0a4d]|[\u0a70-\u0a71]|[\u0a81-\u0a83]|઼|[\u0abe-\u0ac5]|[\u0ac7-\u0ac9]|[\u0acb-\u0acd]|[\u0b01-\u0b03]|଼|[\u0b3e-\u0b43]|[\u0b47-\u0b48]|[\u0b4b-\u0b4d]|[\u0b56-\u0b57]|[\u0b82-\u0b83]|[\u0bbe-\u0bc2]|[\u0bc6-\u0bc8]|[\u0bca-\u0bcd]|ௗ|[\u0c01-\u0c03]|[\u0c3e-\u0c44]|[\u0c46-\u0c48]|[\u0c4a-\u0c4d]|[\u0c55-\u0c56]|[\u0c82-\u0c83]|[\u0cbe-\u0cc4]|[\u0cc6-\u0cc8]|[\u0cca-\u0ccd]|[\u0cd5-\u0cd6]|[\u0d02-\u0d03]|[\u0d3e-\u0d43]|[\u0d46-\u0d48]|[\u0d4a-\u0d4d]|ൗ|ั|[\u0e34-\u0e3a]|[\u0e47-\u0e4e]|ັ|[\u0eb4-\u0eb9]|[\u0ebb-\u0ebc]|[\u0ec8-\u0ecd]|[\u0f18-\u0f19]|༵|༷|༹|༾|༿|[\u0f71-\u0f84]|[\u0f86-\u0f8b]|[\u0f90-\u0f95]|ྗ|[\u0f99-\u0fad]|[\u0fb1-\u0fb7]|ྐྵ|[\u20d0-\u20dc]|⃡|[\u302a-\u302f]|゙|゚)|(?:[\u0030-\u0039]|[\u0660-\u0669]|[\u06f0-\u06f9]|[\u0966-\u096f]|[\u09e6-\u09ef]|[\u0a66-\u0a6f]|[\u0ae6-\u0aef]|[\u0b66-\u0b6f]|[\u0be7-\u0bef]|[\u0c66-\u0c6f]|[\u0ce6-\u0cef]|[\u0d66-\u0d6f]|[\u0e50-\u0e59]|[\u0ed0-\u0ed9]|[\u0f20-\u0f29])|(?:·|ː|ˑ|·|ـ|ๆ|ໆ|々|[\u3031-\u3035]|[\u309d-\u309e]|[\u30fc-\u30fe])|‌|‍))*/ },    { type: 'NoSubstitutionTemplate', regex: /^`(?:(?:\$(?:[^{])|\\(?:(?:['"\\bfnrtv]|[^\n\r\u2028\u2029])|(?:[0-7]|[0-3][0-7]|[4-7][0-7]|[0-3][0-7][0-7])|x[0-9a-fA-F][0-9a-fA-F]|u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])|\\(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)|(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)|(?:[^`\\$\n\r\u2028\u2029])))*`/ },    { type: 'TemplateHead', regex: /^`(?:(?:\$(?:[^{])|\\(?:(?:['"\\bfnrtv]|[^\n\r\u2028\u2029])|(?:[0-7]|[0-3][0-7]|[4-7][0-7]|[0-3][0-7][0-7])|x[0-9a-fA-F][0-9a-fA-F]|u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])|\\(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)|(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)|(?:[^`\\$\n\r\u2028\u2029])))*\$\{/ },    { type: 'TemplateMiddle', regex: /^\}(?:(?:\$(?:[^{])|\\(?:(?:['"\\bfnrtv]|[^\n\r\u2028\u2029])|(?:[0-7]|[0-3][0-7]|[4-7][0-7]|[0-3][0-7][0-7])|x[0-9a-fA-F][0-9a-fA-F]|u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])|\\(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)|(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)|(?:[^`\\$\n\r\u2028\u2029])))*\$\{/ },    { type: 'TemplateTail', regex: /^\}(?:(?:\$(?:[^{])|\\(?:(?:['"\\bfnrtv]|[^\n\r\u2028\u2029])|(?:[0-7]|[0-3][0-7]|[4-7][0-7]|[0-3][0-7][0-7])|x[0-9a-fA-F][0-9a-fA-F]|u[0-9a-fA-F][0-9a-fA-F][0-9a-fA-F][0-9a-fA-F])|\\(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)|(?:\u000d\u000a|\u000a|\u000d|\u2028|\u2029)|(?:[^`\\$\n\r\u2028\u2029])))*`/ },    { type: 'DecimalLiteral', regex: /^(?:(?:0|[1-9](?:[0-9])*)\.(?:[0-9])*(?:[eE](?:[+-])?(?:[0-9])+)?|\.(?:[0-9])+(?:[eE](?:[+-])?(?:[0-9])+)?|(?:0|[1-9](?:[0-9])*)(?:[eE](?:[+-])?(?:[0-9])+)?)/ },    { type: 'HexIntegerLiteral', regex: /^0[xX](?:[0-9a-fA-F])+/ },    { type: 'BinaryIntegerLiteral', regex: /^0[bB](?:[0-1])+/ },    { type: 'OctalIntegerLiteral', regex: /^0[oO](?:[0-7])+/ },    { type: 'skip', regex: /^(?:[\u0009\u000A\u000D\u0020]+|\/\/[^\n]*\n?|\/\*(?!\s*ws\s*:)[\s\S]*?\*\/)+/, skip: true },    { type: 'skip', regex: /^(?:\/\*(?:(?:(?:[\s\S])|(?:\*(?:[\s\S]))))*\*\/|\/\/(?:(?:[\u0000-\u0009]|[\u000b-\u000c]|[\u000e-\u2027]|[\u202a-\uffff]))*)/, skip: true },    ];
  }

  isTemplateSpanPattern(pos, kind) {
    // Deterministic scan to avoid regex escaping issues in generated code.
    if (this.input[pos] !== '}') return false;
    const BACKTICK = String.fromCharCode(96);
    const max = Math.min(this.input.length, pos + 256);
    let i = pos + 1;
    while (i < max) {
      const ch = this.input[i];
      const next = this.input[i + 1];

      if (ch === '\\') {
        i += 2;
        continue;
      }

      if (ch === '$' && next === '{') {
        return kind === 'TemplateMiddle';
      }

      if (ch === BACKTICK) {
        return kind === 'TemplateTail';
      }

      i++;
    }
    return false;
  }

  enterTemplateSpan() {
    this.templateDepth++;
    this.templateBraceDepthStack.push(0);
  }

  exitTemplateSpan() {
    if (this.templateDepth > 0) {
      this.templateDepth--;
    }
    if (this.templateBraceDepthStack.length > 0) {
      this.templateBraceDepthStack.pop();
    }
  }

  currentTemplateBraceDepth() {
    return this.templateBraceDepthStack.length === 0
      ? 0
      : this.templateBraceDepthStack[this.templateBraceDepthStack.length - 1];
  }

  incrementTemplateBraceDepth() {
    if (this.templateBraceDepthStack.length > 0) {
      this.templateBraceDepthStack[this.templateBraceDepthStack.length - 1] += 1;
    }
  }

  decrementTemplateBraceDepth() {
    const index = this.templateBraceDepthStack.length - 1;
    if (index >= 0 && this.templateBraceDepthStack[index] > 0) {
      this.templateBraceDepthStack[index] -= 1;
    }
  }
  
  _isHexDigit(code) {
    return (code >= 48 && code <= 57) || (code >= 65 && code <= 70) || (code >= 97 && code <= 102);
  }

  _hexVal(code) {
    if (code >= 48 && code <= 57) return code - 48;
    if (code >= 65 && code <= 70) return code - 55;
    return code - 87;
  }

  _pushCaseCode(arr, code, ignoreCase) {
    if (code >= 0 && code < 128) {
      arr.push(code);
      if (ignoreCase) {
        if (code >= 65 && code <= 90) arr.push(code + 32);
        else if (code >= 97 && code <= 122) arr.push(code - 32);
      }
    }
  }

  _extractLiteral(src, ignoreCase) {
    if (ignoreCase || !src || src.charCodeAt(0) !== 94) return '';
    let out = '';
    let i = 1;
    const len = src.length;
    while (i < len) {
      const c = src.charCodeAt(i);
      let ch = '';
      if (c === 92) {
        i++;
        if (i >= len) return '';
        const esc = src.charCodeAt(i);
        if (esc === 110) ch = String.fromCharCode(10);
        else if (esc === 114) ch = String.fromCharCode(13);
        else if (esc === 116) ch = String.fromCharCode(9);
        else if (esc === 102) ch = String.fromCharCode(12);
        else if (esc === 118) ch = String.fromCharCode(11);
        else if (esc === 120) {
          if (i + 2 >= len || !this._isHexDigit(src.charCodeAt(i + 1)) || !this._isHexDigit(src.charCodeAt(i + 2))) return '';
          ch = String.fromCharCode((this._hexVal(src.charCodeAt(i + 1)) * 16) + this._hexVal(src.charCodeAt(i + 2)));
          i += 2;
        } else if (esc === 117) {
          if (i + 4 >= len || src.charCodeAt(i + 1) === 123) return '';
          let u = 0;
          for (let k = 1; k <= 4; k++) {
            const hc = src.charCodeAt(i + k);
            if (!this._isHexDigit(hc)) return '';
            u = (u * 16) + this._hexVal(hc);
          }
          ch = String.fromCharCode(u);
          i += 4;
        } else if (
          esc === 100 || esc === 68 || esc === 119 || esc === 87 ||
          esc === 115 || esc === 83 || esc === 98 || esc === 66 ||
          esc === 112 || esc === 80 || esc === 107 || esc === 99 ||
          (esc >= 48 && esc <= 57)
        ) {
          return '';
        } else {
          ch = String.fromCharCode(esc);
        }
        i++;
      } else if (
        c === 46 || c === 42 || c === 43 || c === 63 ||
        c === 91 || c === 93 || c === 40 || c === 41 ||
        c === 123 || c === 125 || c === 124 || c === 94 || c === 36
      ) {
        return '';
      } else {
        ch = String.fromCharCode(c);
        i++;
      }
      if (i < len) {
        const next = src.charCodeAt(i);
        if (next === 63 || next === 42 || next === 43 || next === 123) return '';
      }
      out += ch;
    }
    return out;
  }

  _analyzeLeadingChars(src, ignoreCase) {
    if (!src || src.length < 2 || src.charCodeAt(0) !== 94) return null;
    const len = src.length;
    let parenDepth = 0;
    let inBracket = false;
    let k = 1;
    while (k < len) {
      const kc = src.charCodeAt(k);
      if (kc === 92) {
        k += 2;
        continue;
      }
      if (inBracket) {
        if (kc === 93) inBracket = false;
      } else {
        if (kc === 91) inBracket = true;
        else if (kc === 40) parenDepth++;
        else if (kc === 41 && parenDepth > 0) parenDepth--;
        else if (kc === 124 && parenDepth === 0) return null;
      }
      k++;
    }

    const isOptionalAt = (idx) => {
      if (idx >= len) return false;
      const nc = src.charCodeAt(idx);
      if (nc === 63 || nc === 42) return true;
      if (nc === 123 && idx + 1 < len && src.charCodeAt(idx + 1) === 48) return true;
      return false;
    };

    const codes = [];
    const c1 = src.charCodeAt(1);
    if (c1 === 91) {
      if (len < 4 || src.charCodeAt(2) === 94) return null;
      let j = 2;
      let closed = false;
      const items = [];
      while (j < len) {
        const jc = src.charCodeAt(j);
        if (jc === 93) {
          closed = true;
          j++;
          break;
        }
        if (jc === 92) {
          j++;
          if (j >= len) return null;
          const esc = src.charCodeAt(j);
          if (esc === 100) {
            for (let d = 48; d <= 57; d++) codes.push(d);
            items.push(-1);
          } else if (esc === 119) {
            for (let d = 48; d <= 57; d++) codes.push(d);
            for (let d = 65; d <= 90; d++) codes.push(d);
            codes.push(95);
            for (let d = 97; d <= 122; d++) codes.push(d);
            items.push(-1);
          } else if (esc === 115) {
            codes.push(9); codes.push(10); codes.push(11); codes.push(12); codes.push(13); codes.push(32);
            items.push(-1);
          } else if (esc === 110) { items.push(10); }
          else if (esc === 114) { items.push(13); }
          else if (esc === 116) { items.push(9); }
          else if (esc === 102) { items.push(12); }
          else if (esc === 118) { items.push(11); }
          else if (esc === 120) {
            if (j + 2 >= len || !this._isHexDigit(src.charCodeAt(j + 1)) || !this._isHexDigit(src.charCodeAt(j + 2))) return null;
            items.push((this._hexVal(src.charCodeAt(j + 1)) * 16) + this._hexVal(src.charCodeAt(j + 2)));
            j += 2;
          } else if (esc === 117) {
            if (j + 4 >= len || src.charCodeAt(j + 1) === 123) return null;
            let u = 0;
            for (let m = 1; m <= 4; m++) {
              const hc = src.charCodeAt(j + m);
              if (!this._isHexDigit(hc)) return null;
              u = (u * 16) + this._hexVal(hc);
            }
            if (u >= 128) return null;
            items.push(u);
            j += 4;
          } else if (esc === 68 || esc === 87 || esc === 83 || esc === 112 || esc === 80) {
            return null;
          } else {
            items.push(esc);
          }
          j++;
        } else {
          if (jc >= 128) return null;
          items.push(jc);
          j++;
        }
      }
      if (!closed || isOptionalAt(j)) return null;
      let idx = 0;
      while (idx < items.length) {
        const cur = items[idx];
        if (cur === -1) {
          idx++;
          continue;
        }
        if (idx + 2 < items.length && items[idx + 1] === 45 && items[idx + 2] >= 0) {
          const endCode = items[idx + 2];
          for (let r = cur; r <= endCode; r++) {
            this._pushCaseCode(codes, r, ignoreCase);
          }
          idx += 3;
        } else {
          this._pushCaseCode(codes, cur, ignoreCase);
          idx++;
        }
      }
      return codes;
    }

    if (c1 === 92) {
      if (len < 3) return null;
      const esc = src.charCodeAt(2);
      let nextIdx = 3;
      if (esc === 115) {
        if (isOptionalAt(nextIdx)) return null;
        return [9, 10, 11, 12, 13, 32];
      }
      if (esc === 100) {
        if (isOptionalAt(nextIdx)) return null;
        for (let d = 48; d <= 57; d++) codes.push(d);
        return codes;
      }
      if (esc === 119) {
        if (isOptionalAt(nextIdx)) return null;
        for (let d = 48; d <= 57; d++) codes.push(d);
        for (let d = 65; d <= 90; d++) codes.push(d);
        codes.push(95);
        for (let d = 97; d <= 122; d++) codes.push(d);
        return codes;
      }
      let chCode = -1;
      if (esc === 110) chCode = 10;
      else if (esc === 114) chCode = 13;
      else if (esc === 116) chCode = 9;
      else if (esc === 102) chCode = 12;
      else if (esc === 118) chCode = 11;
      else if (esc === 120) {
        if (len < 5 || !this._isHexDigit(src.charCodeAt(3)) || !this._isHexDigit(src.charCodeAt(4))) return null;
        chCode = (this._hexVal(src.charCodeAt(3)) * 16) + this._hexVal(src.charCodeAt(4));
        nextIdx = 5;
      } else if (esc === 117) {
        if (len < 7 || src.charCodeAt(3) === 123) return null;
        let u = 0;
        for (let m = 3; m <= 6; m++) {
          const hc = src.charCodeAt(m);
          if (!this._isHexDigit(hc)) return null;
          u = (u * 16) + this._hexVal(hc);
        }
        chCode = u;
        nextIdx = 7;
      } else if (
        esc === 83 || esc === 68 || esc === 87 || esc === 98 || esc === 66 ||
        esc === 112 || esc === 80 || esc === 107 || esc === 99 ||
        (esc >= 48 && esc <= 57)
      ) {
        return null;
      } else {
        chCode = esc;
      }
      if (chCode < 0 || chCode >= 128 || isOptionalAt(nextIdx)) return null;
      this._pushCaseCode(codes, chCode, ignoreCase);
      return codes;
    }

    if (
      c1 === 46 || c1 === 40 || c1 === 94 || c1 === 36 ||
      c1 === 42 || c1 === 43 || c1 === 63 || c1 === 123 || c1 >= 128
    ) {
      return null;
    }
    if (isOptionalAt(2)) return null;
    this._pushCaseCode(codes, c1, ignoreCase);
    return codes;
  }

  _ensureBuckets() {
    if (this._bucketsReady) return;
    const buckets = [];
    for (let i = 0; i < 128; i++) {
      buckets.push([]);
    }
    const patterns = this.tokenPatterns;
    for (let i = 0; i < patterns.length; i++) {
      const pat = patterns[i];
      if (pat.type === 'TemplateMiddle' || pat.type === 'TemplateTail') {
        continue;
      }
      const rawSrc = pat.regex && pat.regex.source ? String(pat.regex.source) : '';
      const ignoreCase = !!(pat.regex && pat.regex.ignoreCase);
      pat._literal = this._extractLiteral(rawSrc, ignoreCase);
      const codes = this._analyzeLeadingChars(rawSrc, ignoreCase);
      if (!codes) {
        for (let b = 0; b < 128; b++) {
          buckets[b].push(pat);
        }
      } else {
        const seen = [];
        for (let c = 0; c < codes.length; c++) {
          const code = codes[c];
          if (code >= 0 && code < 128 && seen.indexOf(code) < 0) {
            seen.push(code);
            buckets[code].push(pat);
          }
        }
      }
    }
    this._firstCharBuckets = buckets;

    const wsCodes = [32, 9, 10, 13];
    let hasPureWs = false;
    this._wsSpace = false;
    this._wsTab = false;
    this._wsLf = false;
    this._wsCr = false;
    for (let w = 0; w < 4; w++) {
      const code = wsCodes[w];
      const bucket = buckets[code];
      if (bucket.length > 0) {
        let allSkip = true;
        let anyMatches = false;
        const chStr = String.fromCharCode(code);
        for (let j = 0; j < bucket.length; j++) {
          if (!bucket[j].skip) {
            allSkip = false;
            break;
          }
          if (bucket[j].regex.test(chStr)) {
            anyMatches = true;
          }
        }
        if (allSkip && anyMatches) {
          hasPureWs = true;
          if (w === 0) this._wsSpace = true;
          else if (w === 1) this._wsTab = true;
          else if (w === 2) this._wsLf = true;
          else if (w === 3) this._wsCr = true;
        }
      }
    }
    this._hasPureWs = hasPureWs;

    let hasParenComment = false;
    const b40 = buckets[40];
    for (let j = 0; j < b40.length; j++) {
      const p40 = b40[j];
      if (!p40._literal && p40.regex && p40.regex.source && String(p40.regex.source).indexOf(';') >= 0) {
        hasParenComment = true;
        break;
      }
    }
    this._hasParenComment = hasParenComment;
    this._bucketsReady = true;
  }

  _matchLiteralAt(input, pos, len, lit) {
    const litLen = lit.length;
    if (pos + litLen > len) return false;
    for (let k = 0; k < litLen; k++) {
      if (input.charCodeAt(pos + k) !== lit.charCodeAt(k)) {
        return false;
      }
    }
    return true;
  }

  _tokenizeChunk(chunk, baseOffset, isFinalChunk) {
    const input = String(chunk || '');
    const len = input.length;
    let pos = 0;
    const hasPureWs = this._hasPureWs;
    const wsSpace = this._wsSpace;
    const wsTab = this._wsTab;
    const wsLf = this._wsLf;
    const wsCr = this._wsCr;
    const buckets = this._firstCharBuckets;
    const isGenericNameType = (type) => (
      type === 'Name' || type === 'NameChar' || type === 'NameStartChar'
    );

    while (pos < len) {
      let ch = input.charCodeAt(pos);

      if (this.charClassDepth === 0 && hasPureWs) {
        if (
          (ch === 32 && wsSpace) ||
          (ch === 9 && wsTab) ||
          (ch === 10 && wsLf) ||
          (ch === 13 && wsCr)
        ) {
          pos++;
          while (pos < len) {
            ch = input.charCodeAt(pos);
            if (
              (ch === 32 && wsSpace) ||
              (ch === 9 && wsTab) ||
              (ch === 10 && wsLf) ||
              (ch === 13 && wsCr)
            ) {
              pos++;
            } else {
              break;
            }
          }
          this.position = baseOffset + pos;
          continue;
        }
      }

      if (!isFinalChunk && this.templateDepth > 0 && ch === 125 && pos + 256 > len) {
        return baseOffset + pos;
      }

      if (!isFinalChunk) {
        if (ch === 47 && (pos + 1 >= len || (input.charCodeAt(pos + 1) === 42 && input.indexOf('*/', pos + 2) < 0))) {
          return baseOffset + pos;
        }
        if (this._hasParenComment && ch === 40 && (pos + 1 >= len || (input.charCodeAt(pos + 1) === 59 && input.indexOf(';)', pos + 2) < 0))) {
          return baseOffset + pos;
        }
        if (ch === 60 && (pos + 3 >= len || (input.charCodeAt(pos + 1) === 33 && input.charCodeAt(pos + 2) === 45 && input.charCodeAt(pos + 3) === 45 && input.indexOf('-->', pos + 4) < 0))) {
          return baseOffset + pos;
        }
        if ((ch === 34 || ch === 39 || ch === 96) && input.indexOf(input[pos], pos + 1) < 0) {
          return baseOffset + pos;
        }
      }

      let bestPattern = null;
      let bestLen = 0;
      const candidates = [];
      const remainingLen = len - pos;
      let windowSize = remainingLen < 4096 ? remainingLen : 4096;
      let lockWindow = false;
      const startCh = input[pos];
      if (startCh === '"' || startCh === "'" || startCh === String.fromCharCode(96)) {
        let j = pos + 1;
        while (j < len) {
          const c = input[j];
          if (c === '\\') {
            j += 2;
            continue;
          }
          if (c === startCh) {
            j++;
            break;
          }
          j++;
        }
        const needed = j - pos;
        if (needed > windowSize) {
          windowSize = needed < remainingLen ? needed : remainingLen;
        }
      } else if (startCh === '/') {
        if (input[pos + 1] === '*') {
          const closeComment = input.indexOf('*/', pos + 2);
          if (closeComment >= 0) {
            windowSize = closeComment + 2 - pos;
            lockWindow = true;
          }
        } else if (input[pos + 1] !== '/') {
          const nlPos = input.indexOf('\n', pos + 1);
          const needed = nlPos >= 0 ? (nlPos + 1 - pos) : remainingLen;
          if (needed > windowSize) {
            windowSize = needed < remainingLen ? needed : remainingLen;
          }
        }
      } else if (this._hasParenComment && startCh === '(' && input[pos + 1] === ';') {
        const closeComment = input.indexOf(';)', pos + 2);
        if (closeComment >= 0) {
          windowSize = closeComment + 2 - pos;
          lockWindow = true;
        }
      }

      const activePatterns = ch < 128 ? buckets[ch] : this.tokenPatterns;

      while (true) {
        let remainingInput = null;
        bestPattern = null;
        bestLen = 0;
        candidates.length = 0;

        for (let pi = 0; pi < activePatterns.length; pi++) {
          const pattern = activePatterns[pi];
          if (pattern.type === 'TemplateMiddle' || pattern.type === 'TemplateTail') {
            continue;
          }

          let matchLen = 0;
          const lit = pattern._literal;
          if (lit && lit.length > 0 && !(this.templateDepth > 0 && pattern.type === 'TOKEN__7D_')) {
            if (this._matchLiteralAt(input, pos, len, lit)) {
              matchLen = lit.length;
            }
          } else {
            if (remainingInput === null) {
              remainingInput = windowSize === remainingLen
                ? (pos === 0 ? input : input.slice(pos))
                : input.slice(pos, pos + windowSize);
            }
            const regex = pattern.regex;
            let match = remainingInput.match(regex);
            while (!lockWindow && match && match.index === 0 && match[0].length === windowSize && pos + windowSize < len) {
              const nextWindowSize = windowSize * 2;
              windowSize = nextWindowSize < remainingLen ? nextWindowSize : remainingLen;
              remainingInput = input.slice(pos, pos + windowSize);
              match = remainingInput.match(regex);
            }
            if (match && match.index === 0 && match[0].length > 0) {
              matchLen = match[0].length;
            }
          }

          if (matchLen > 0) {
            let effectivePattern = pattern;
            let effectiveLen = matchLen;
            if (this.templateDepth > 0
              && pattern.type === 'TOKEN__7D_'
              && this.currentTemplateBraceDepth() === 0) {
              if (this.isTemplateSpanPattern(baseOffset + pos, 'TemplateMiddle')) {
                const templateMiddle = this.tokenPatterns.find((candidate) => candidate.type === 'TemplateMiddle');
                if (remainingInput === null) {
                  remainingInput = input.slice(pos, pos + windowSize);
                }
                let templateMatch = templateMiddle
                  ? remainingInput.match(templateMiddle.regex)
                  : null;
                while (templateMatch && templateMatch.index === 0 && templateMatch[0].length === windowSize && pos + windowSize < len) {
                  const nextWindowSize = windowSize * 2;
                  windowSize = nextWindowSize < remainingLen ? nextWindowSize : remainingLen;
                  remainingInput = input.slice(pos, pos + windowSize);
                  templateMatch = remainingInput.match(templateMiddle.regex);
                }
                if (templateMatch && templateMatch.index === 0 && templateMatch[0].length > 0) {
                  effectivePattern = templateMiddle;
                  effectiveLen = templateMatch[0].length;
                }
              } else if (this.isTemplateSpanPattern(baseOffset + pos, 'TemplateTail')) {
                const templateTail = this.tokenPatterns.find((candidate) => candidate.type === 'TemplateTail');
                if (remainingInput === null) {
                  remainingInput = input.slice(pos, pos + windowSize);
                }
                let templateMatch = templateTail
                  ? remainingInput.match(templateTail.regex)
                  : null;
                while (templateMatch && templateMatch.index === 0 && templateMatch[0].length === windowSize && pos + windowSize < len) {
                  const nextWindowSize = windowSize * 2;
                  windowSize = nextWindowSize < remainingLen ? nextWindowSize : remainingLen;
                  remainingInput = input.slice(pos, pos + windowSize);
                  templateMatch = remainingInput.match(templateTail.regex);
                }
                if (templateMatch && templateMatch.index === 0 && templateMatch[0].length > 0) {
                  effectivePattern = templateTail;
                  effectiveLen = templateMatch[0].length;
                }
              }
            }

            candidates.push({ pattern: effectivePattern, matchLen: effectiveLen });
            if (!bestPattern
                || effectiveLen > bestLen
                || (effectiveLen === bestLen && effectivePattern.skip && !bestPattern.skip)
                || (effectiveLen === bestLen
                    && bestPattern
                    && isGenericNameType(bestPattern.type)
                    && !isGenericNameType(effectivePattern.type))) {
              bestPattern = effectivePattern;
              bestLen = effectiveLen;
            }
          }
        }

        if (bestPattern || windowSize >= remainingLen) {
          break;
        }
        const nextWindowSize = windowSize * 2;
        windowSize = nextWindowSize < remainingLen ? nextWindowSize : remainingLen;
      }

      if (this.charClassDepth > 0 && candidates.length > 0) {
        let localBest = null;
        for (let ci = 0; ci < candidates.length; ci++) {
          const c = candidates[ci];
          const t = c.pattern.type;
          if (t === 'CharCodeRange' || t === 'CharRange' || t === 'CharCode' || t === 'Char' || t === 'TOKEN__5D_') {
            if (!localBest || c.matchLen > localBest.matchLen) {
              localBest = c;
            }
          }
        }
        if (localBest) {
          bestPattern = localBest.pattern;
          bestLen = localBest.matchLen;
        }
      }

      if (candidates.length > 0 && (ch === 32 || ch === 9 || ch === 10 || ch === 13 || ch === 12 || ch === 11)) {
        let localBest = null;
        for (let ci = 0; ci < candidates.length; ci++) {
          const c = candidates[ci];
          if (c.pattern.skip) {
            if (!localBest || c.matchLen > localBest.matchLen) {
              localBest = c;
            }
          }
        }
        if (localBest) {
          bestPattern = localBest.pattern;
          bestLen = localBest.matchLen;
        }
      }

      if (!bestPattern) {
        if (!isFinalChunk) {
          return baseOffset + pos;
        }
        throw new Error(`Unexpected character at position ${baseOffset + pos}: '${input[pos]}'`);
      }

      if (!isFinalChunk && !bestPattern.skip && pos + bestLen === len) {
        return baseOffset + pos;
      }

      if (!bestPattern.skip) {
        const val = bestPattern._literal && bestPattern._literal.length === bestLen
          ? bestPattern._literal
          : input.slice(pos, pos + bestLen);
        const matchedToken = {
          type: bestPattern.type,
          value: val,
          start: baseOffset + pos,
          end: baseOffset + pos + bestLen
        };
        this.tokens.push(matchedToken);

        if (bestPattern.type === 'TOKEN__5B_' || bestPattern.type === 'TOKEN__5B__5E_') {
          this.charClassDepth++;
        } else if (bestPattern.type === 'TOKEN__5D_' && this.charClassDepth > 0) {
          this.charClassDepth--;
        } else if (bestPattern.type === 'TOKEN__7B_' && this.templateDepth > 0) {
          this.incrementTemplateBraceDepth();
        } else if (bestPattern.type === 'TOKEN__7D_' && this.templateDepth > 0) {
          this.decrementTemplateBraceDepth();
        } else if (bestPattern.type === 'TemplateHead') {
          this.enterTemplateSpan();
        } else if (bestPattern.type === 'TemplateTail') {
          this.exitTemplateSpan();
        }
      }

      pos += bestLen;
      this.position = baseOffset + pos;
    }
    return baseOffset + pos;
  }

  tokenize() {
    this._ensureBuckets();
    const fullInput = String(this.input || '');
    const fullLen = fullInput.length;
    if (fullLen <= 512) {
      this._tokenizeChunk(fullInput, 0, true);
    } else {
      let lineStart = 0;
      let linesPerChunk = 1;
      while (lineStart < fullLen) {
        let searchFrom = lineStart;
        let lineEnd = fullLen;
        for (let l = 0; l < linesPerChunk; l++) {
          const nlPos = fullInput.indexOf('\n', searchFrom);
          if (nlPos < 0) {
            lineEnd = fullLen;
            break;
          }
          lineEnd = nlPos + 1;
          searchFrom = lineEnd;
          if (searchFrom >= fullLen) break;
        }
        const isFinal = lineEnd >= fullLen;
        const nextPos = this._tokenizeChunk(fullInput.slice(lineStart, lineEnd), lineStart, isFinal);
        if (nextPos < lineEnd && !isFinal) {
          lineStart = nextPos;
          linesPerChunk = linesPerChunk * 2;
        } else {
          lineStart = nextPos;
          linesPerChunk = 1;
        }
      }
    }

    this.position = fullLen;
    // Add EOF token
    this.tokens.push({
      type: 'EOF',
      value: '',
      start: this.position,
      end: this.position
    });

    return this.tokens;
  }
}

class Parser {
  constructor(input, eventHandler = null) {
    this.lexer = new Lexer(input);
    this.tokens = this.lexer.tokenize();
    this.position = 0;
    this.errors = [];
    this._lastError = null;
    this.eventHandler = eventHandler;
    this.failureMemo = new Set();
    this.successMemo = new Map();
    this._canMemoSuccess = !eventHandler || typeof eventHandler.appendNode === 'function';
  }
  
  peek(offset = 0) {
    return this.tokens[this.position + offset];
  }
  
  consume(expectedType) {
    const token = this.peek();
    if (!token || token.type !== expectedType) {
      const errObj = {
        expected: expectedType,
        found: token ? token.type : 'EOF',
        position: this.position
      };
      this._lastError = errObj;
      if (this.errors.length === 0 || this.position >= this.errors[this.errors.length - 1].position) {
        this.errors.length = 0;
        this.errors.push(errObj);
      }
      return false;
    }
    if (this.eventHandler && typeof this.eventHandler.terminal === 'function') {
      this.eventHandler.terminal(expectedType, token.value, this.position);
    }
    this.position++;
    return true;
  }
  
  match(expectedType) {
    const token = this.peek();
    if (token && token.type === expectedType) {
      if (this.eventHandler && typeof this.eventHandler.terminal === 'function') {
        this.eventHandler.terminal(expectedType, token.value, this.position);
      }
      this.position++;
      return true;
    }
    return false;
  }

  consumeContextual(expectedType) {
    const token = this.peek();
    if (token && token.type === expectedType) {
      return this.consume(expectedType);
    }

    const pattern = this.lexer.tokenPatterns.find((candidate) => candidate.type === expectedType);
    const match = pattern && token ? token.value.match(pattern.regex) : null;
    if (!match || match.index !== 0 || match[0].length !== token.value.length) {
      const errObj = {
        expected: expectedType,
        found: token ? token.type : 'EOF',
        position: this.position
      };
      this._lastError = errObj;
      if (this.errors.length === 0 || this.position >= this.errors[this.errors.length - 1].position) {
        this.errors.length = 0;
        this.errors.push(errObj);
      }
      return false;
    }

    if (this.eventHandler && typeof this.eventHandler.terminal === 'function') {
      this.eventHandler.terminal(token.type, token.value, this.position);
    }
    this.position++;
    return true;
  }

  markEventState() {
    if (this.eventHandler && typeof this.eventHandler.checkpoint === 'function') {
      return this.eventHandler.checkpoint();
    }
    return null;
  }

  restoreEventState(mark) {
    if (mark !== null && this.eventHandler && typeof this.eventHandler.restore === 'function') {
      this.eventHandler.restore(mark);
    }
  }
  
  getErrorMessage() {
    if (this.errors.length === 0) return 'No errors';
    const err = this.errors[0];
    return `Syntax error: expected ${err.expected}, got ${err.found}`;
  }
  parse() {
    if (!this.parseprogram()) {
      const err = this._lastError || this.errors[this.errors.length - 1];
      throw new Error(err ? `Expected '${err.expected}', got '${err.found}'` : this.getErrorMessage());
    }
    const next = this.peek();
    if (!next && this.position === this.tokens.length) {
      return undefined;
    }
    if (!next || next.type !== 'EOF') {
      throw new Error(`Unexpected token at end: ${next ? next.type : 'EOF(consumed)'}`);
    }
    return undefined;
  }
  parseprogram() {
    const __memoStart = this.position;
    const __memoKey = 'program@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('program', this.position);
    }
    const __ok = this._parseprogramBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('program', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('program', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseprogramBody() {
    /* undefined nonterminal 'shebang' (optional) */
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsesourceElement()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.consume('EOF')) { return false; }

    return true;
  }
  parsesourceElement() {
    const __memoStart = this.position;
    const __memoKey = 'sourceElement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('sourceElement', this.position);
    }
    const __ok = this._parsesourceElementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('sourceElement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('sourceElement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesourceElementBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsestatement()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseimportDeclaration()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parseexportDeclaration()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsestatement() {
    const __memoStart = this.position;
    const __memoKey = 'statement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('statement', this.position);
    }
    const __ok = this._parsestatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('statement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('statement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsestatementBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsefunctionDeclaration()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsegeneratorDeclaration()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parseasyncFunctionDeclaration()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.parseclassDeclaration()) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.parseblock()) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.parsevariableStatement()) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.parseletDeclaration()) { _ok_7 = false; }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.parseconstDeclaration()) { _ok_8 = false; }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_9 = true;
    if (!this.parseemptyStatement()) { _ok_9 = false; }
      if (_ok_9) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_10 = true;
    if (!this.parseexpressionStatement()) { _ok_10 = false; }
      if (_ok_10) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_11 = true;
    if (!this.parseifStatement()) { _ok_11 = false; }
      if (_ok_11) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_12 = true;
    if (!this.parseiterationStatement()) { _ok_12 = false; }
      if (_ok_12) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_13 = true;
    if (!this.parsecontinueStatement()) { _ok_13 = false; }
      if (_ok_13) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_14 = true;
    if (!this.parsebreakStatement()) { _ok_14 = false; }
      if (_ok_14) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_15 = true;
    if (!this.parsereturnStatement()) { _ok_15 = false; }
      if (_ok_15) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_16 = true;
    if (!this.parsewithStatement()) { _ok_16 = false; }
      if (_ok_16) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_17 = true;
    if (!this.parselabelledStatement()) { _ok_17 = false; }
      if (_ok_17) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_18 = true;
    if (!this.parseswitchStatement()) { _ok_18 = false; }
      if (_ok_18) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_19 = true;
    if (!this.parsethrowStatement()) { _ok_19 = false; }
      if (_ok_19) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_20 = true;
    if (!this.parsetryStatement()) { _ok_20 = false; }
      if (_ok_20) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_21 = true;
    if (!this.parsedebuggerStatement()) { _ok_21 = false; }
      if (_ok_21) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseblock() {
    const __memoStart = this.position;
    const __memoKey = 'block@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('block', this.position);
    }
    const __ok = this._parseblockBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('block', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('block', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseblockBody() {
    if (!this.consume('TOKEN__7B_')) { return false; }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsestatement()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parsevariableStatement() {
    const __memoStart = this.position;
    const __memoKey = 'variableStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('variableStatement', this.position);
    }
    const __ok = this._parsevariableStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('variableStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('variableStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsevariableStatementBody() {
    if (!this.consume('TOKEN_var')) { return false; }
    if (!this.parsevariableDeclarationList()) { return false; }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parseletDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'letDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('letDeclaration', this.position);
    }
    const __ok = this._parseletDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('letDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('letDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseletDeclarationBody() {
    if (!this.consume('TOKEN_let')) { return false; }
    if (!this.parsevariableDeclarationList()) { return false; }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parseconstDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'constDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('constDeclaration', this.position);
    }
    const __ok = this._parseconstDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('constDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('constDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseconstDeclarationBody() {
    if (!this.consume('TOKEN_const')) { return false; }
    if (!this.parsevariableDeclarationList()) { return false; }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parselexicalDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'lexicalDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('lexicalDeclaration', this.position);
    }
    const __ok = this._parselexicalDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('lexicalDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('lexicalDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselexicalDeclarationBody() {
    if (!this.parseletOrConst()) { return false; }
    if (!this.parsebindingList()) { return false; }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parseletOrConst() {
    const __memoStart = this.position;
    const __memoKey = 'letOrConst@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('letOrConst', this.position);
    }
    const __ok = this._parseletOrConstBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('letOrConst', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('letOrConst', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseletOrConstBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_let')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_const')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsebindingList() {
    const __memoStart = this.position;
    const __memoKey = 'bindingList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bindingList', this.position);
    }
    const __ok = this._parsebindingListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bindingList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bindingList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebindingListBody() {
    if (!this.parselexicalBinding()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parselexicalBinding()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parselexicalBinding() {
    const __memoStart = this.position;
    const __memoKey = 'lexicalBinding@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('lexicalBinding', this.position);
    }
    const __ok = this._parselexicalBindingBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('lexicalBinding', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('lexicalBinding', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselexicalBindingBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsebindingIdentifier()) { _ok_1 = false; }
      if (_ok_1) {
    // Optional: try parsing initializer
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinitializer()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsebindingPattern()) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseinitializer()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsevariableDeclarationList() {
    const __memoStart = this.position;
    const __memoKey = 'variableDeclarationList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('variableDeclarationList', this.position);
    }
    const __ok = this._parsevariableDeclarationListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('variableDeclarationList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('variableDeclarationList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsevariableDeclarationListBody() {
    if (!this.parsevariableDeclaration()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsevariableDeclaration()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsevariableDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'variableDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('variableDeclaration', this.position);
    }
    const __ok = this._parsevariableDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('variableDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('variableDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsevariableDeclarationBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsebindingIdentifier()) { _ok_1 = false; }
      if (_ok_1) {
    // Optional: try parsing initializer
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinitializer()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsebindingPattern()) { _ok_2 = false; }
      if (_ok_2) {
    // Optional: try parsing initializer
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinitializer()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseinitializer() {
    const __memoStart = this.position;
    const __memoKey = 'initializer@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('initializer', this.position);
    }
    const __ok = this._parseinitializerBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('initializer', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('initializer', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseinitializerBody() {
    if (!this.consume('TOKEN__3D_')) { return false; }
    if (!this.parseassignmentExpression()) { return false; }

    return true;
  }
  parseassignmentExpression() {
    const __memoStart = this.position;
    const __memoKey = 'assignmentExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('assignmentExpression', this.position);
    }
    const __ok = this._parseassignmentExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('assignmentExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('assignmentExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseassignmentExpressionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsearrowFunction()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseasyncArrowFunction()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsefunctionExpression()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.parsegeneratorExpression()) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.parseasyncFunctionExpression()) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.parseyieldExpression()) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.parseleftHandSideExpression()) { _ok_7 = false; }
      if (_ok_7) {
    if (!this.parseassignmentOperator()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.parseassignmentExpression()) { _ok_7 = false; }
      }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.parseconditionalExpression()) { _ok_8 = false; }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseyieldExpression() {
    const __memoStart = this.position;
    const __memoKey = 'yieldExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('yieldExpression', this.position);
    }
    const __ok = this._parseyieldExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('yieldExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('yieldExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseyieldExpressionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_yield')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__2A_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_yield')) { _ok_2 = false; }
      if (_ok_2) {
    // Optional: try parsing assignmentExpression
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseassignmentExpression()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsearrowFunction() {
    const __memoStart = this.position;
    const __memoKey = 'arrowFunction@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('arrowFunction', this.position);
    }
    const __ok = this._parsearrowFunctionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('arrowFunction', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('arrowFunction', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsearrowFunctionBody() {
    if (!this.parsearrowFunctionParameters()) { return false; }
    if (!this.consume('TOKEN__3D__3E_')) { return false; }
    if (!this.parsearrowFunctionBody()) { return false; }

    return true;
  }
  parseasyncArrowFunction() {
    const __memoStart = this.position;
    const __memoKey = 'asyncArrowFunction@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('asyncArrowFunction', this.position);
    }
    const __ok = this._parseasyncArrowFunctionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('asyncArrowFunction', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('asyncArrowFunction', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseasyncArrowFunctionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_async')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseasyncArrowBindingIdentifier()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__3D__3E_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseasyncConciseBody()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_async')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__3D__3E_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parseasyncConciseBody()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsecoverCallExpressionAndAsyncArrowHead()) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('TOKEN__3D__3E_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parseasyncConciseBody()) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseasyncArrowBindingIdentifier() {
    const __memoStart = this.position;
    const __memoKey = 'asyncArrowBindingIdentifier@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('asyncArrowBindingIdentifier', this.position);
    }
    const __ok = this._parseasyncArrowBindingIdentifierBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('asyncArrowBindingIdentifier', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('asyncArrowBindingIdentifier', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseasyncArrowBindingIdentifierBody() {
    if (!this.parsebindingIdentifier()) { return false; }

    return true;
  }
  parsecoverCallExpressionAndAsyncArrowHead() {
    const __memoStart = this.position;
    const __memoKey = 'coverCallExpressionAndAsyncArrowHead@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('coverCallExpressionAndAsyncArrowHead', this.position);
    }
    const __ok = this._parsecoverCallExpressionAndAsyncArrowHeadBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('coverCallExpressionAndAsyncArrowHead', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('coverCallExpressionAndAsyncArrowHead', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecoverCallExpressionAndAsyncArrowHeadBody() {
    if (!this.parsememberExpression()) { return false; }
    if (!this.parsearguments()) { return false; }

    return true;
  }
  parseasyncConciseBody() {
    const __memoStart = this.position;
    const __memoKey = 'asyncConciseBody@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('asyncConciseBody', this.position);
    }
    const __ok = this._parseasyncConciseBodyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('asyncConciseBody', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('asyncConciseBody', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseasyncConciseBodyBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseasyncFunctionBody()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__7D_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsearrowFunctionParameters() {
    const __memoStart = this.position;
    const __memoKey = 'arrowFunctionParameters@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('arrowFunctionParameters', this.position);
    }
    const __ok = this._parsearrowFunctionParametersBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('arrowFunctionParameters', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('arrowFunctionParameters', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsearrowFunctionParametersBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseidentifierReference()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsearrowFunctionBody() {
    const __memoStart = this.position;
    const __memoKey = 'arrowFunctionBody@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('arrowFunctionBody', this.position);
    }
    const __ok = this._parsearrowFunctionBodyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('arrowFunctionBody', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('arrowFunctionBody', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsearrowFunctionBodyBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsefunctionBody()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__7D_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseconditionalExpression() {
    const __memoStart = this.position;
    const __memoKey = 'conditionalExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('conditionalExpression', this.position);
    }
    const __ok = this._parseconditionalExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('conditionalExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('conditionalExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseconditionalExpressionBody() {
    if (!this.parselogicalORExpression()) { return false; }
    // Group ?
    {
      const _optStart = this.position;
      const _optMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__3F_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__3A_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _optStart;
        this.restoreEventState(_optMark);
      }
    }

    return true;
  }
  parselogicalORExpression() {
    const __memoStart = this.position;
    const __memoKey = 'logicalORExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('logicalORExpression', this.position);
    }
    const __ok = this._parselogicalORExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('logicalORExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('logicalORExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselogicalORExpressionBody() {
    if (!this.parselogicalANDExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__7C__7C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parselogicalANDExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parselogicalANDExpression() {
    const __memoStart = this.position;
    const __memoKey = 'logicalANDExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('logicalANDExpression', this.position);
    }
    const __ok = this._parselogicalANDExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('logicalANDExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('logicalANDExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselogicalANDExpressionBody() {
    if (!this.parsebitwiseORExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__26__26_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsebitwiseORExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsebitwiseORExpression() {
    const __memoStart = this.position;
    const __memoKey = 'bitwiseORExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bitwiseORExpression', this.position);
    }
    const __ok = this._parsebitwiseORExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bitwiseORExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bitwiseORExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebitwiseORExpressionBody() {
    if (!this.parsebitwiseXORExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__7C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsebitwiseXORExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsebitwiseXORExpression() {
    const __memoStart = this.position;
    const __memoKey = 'bitwiseXORExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bitwiseXORExpression', this.position);
    }
    const __ok = this._parsebitwiseXORExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bitwiseXORExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bitwiseXORExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebitwiseXORExpressionBody() {
    if (!this.parsebitwiseANDExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__5E_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsebitwiseANDExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsebitwiseANDExpression() {
    const __memoStart = this.position;
    const __memoKey = 'bitwiseANDExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bitwiseANDExpression', this.position);
    }
    const __ok = this._parsebitwiseANDExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bitwiseANDExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bitwiseANDExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebitwiseANDExpressionBody() {
    if (!this.parseequalityExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__26_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseequalityExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseequalityExpression() {
    const __memoStart = this.position;
    const __memoKey = 'equalityExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('equalityExpression', this.position);
    }
    const __ok = this._parseequalityExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('equalityExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('equalityExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseequalityExpressionBody() {
    if (!this.parserelationalExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.consume('TOKEN__3D__3D_')) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.consume('TOKEN__21__3D_')) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_4 = true;
    if (!this.consume('TOKEN__3D__3D__3D_')) { _ok_4 = false; }
        if (_ok_4) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_5 = true;
    if (!this.consume('TOKEN__21__3D__3D_')) { _ok_5 = false; }
        if (_ok_5) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_1 = false; }
    }
      if (_ok_1) {
    if (!this.parserelationalExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parserelationalExpression() {
    const __memoStart = this.position;
    const __memoKey = 'relationalExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('relationalExpression', this.position);
    }
    const __ok = this._parserelationalExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('relationalExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('relationalExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parserelationalExpressionBody() {
    if (!this.parseshiftExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.consume('TOKEN__3C_')) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.consume('TOKEN__3E_')) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_4 = true;
    if (!this.consume('TOKEN__3C__3D_')) { _ok_4 = false; }
        if (_ok_4) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_5 = true;
    if (!this.consume('TOKEN__3E__3D_')) { _ok_5 = false; }
        if (_ok_5) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_6 = true;
    if (!this.consume('TOKEN_instanceof')) { _ok_6 = false; }
        if (_ok_6) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_7 = true;
    if (!this.consume('TOKEN_in')) { _ok_7 = false; }
        if (_ok_7) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_1 = false; }
    }
      if (_ok_1) {
    if (!this.parseshiftExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseshiftExpression() {
    const __memoStart = this.position;
    const __memoKey = 'shiftExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('shiftExpression', this.position);
    }
    const __ok = this._parseshiftExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('shiftExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('shiftExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseshiftExpressionBody() {
    if (!this.parseadditiveExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.consume('TOKEN__3C__3C_')) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.consume('TOKEN__3E__3E_')) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_4 = true;
    if (!this.consume('TOKEN__3E__3E__3E_')) { _ok_4 = false; }
        if (_ok_4) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_1 = false; }
    }
      if (_ok_1) {
    if (!this.parseadditiveExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseadditiveExpression() {
    const __memoStart = this.position;
    const __memoKey = 'additiveExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('additiveExpression', this.position);
    }
    const __ok = this._parseadditiveExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('additiveExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('additiveExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseadditiveExpressionBody() {
    if (!this.parsemultiplicativeExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.consume('TOKEN__2B_')) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.consume('TOKEN__2D_')) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_1 = false; }
    }
      if (_ok_1) {
    if (!this.parsemultiplicativeExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsemultiplicativeExpression() {
    const __memoStart = this.position;
    const __memoKey = 'multiplicativeExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('multiplicativeExpression', this.position);
    }
    const __ok = this._parsemultiplicativeExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('multiplicativeExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('multiplicativeExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemultiplicativeExpressionBody() {
    if (!this.parseexponentiationExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.consume('TOKEN__2A_')) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.consume('TOKEN__2F_')) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_4 = true;
    if (!this.consume('TOKEN__25_')) { _ok_4 = false; }
        if (_ok_4) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_1 = false; }
    }
      if (_ok_1) {
    if (!this.parseexponentiationExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseexponentiationExpression() {
    const __memoStart = this.position;
    const __memoKey = 'exponentiationExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('exponentiationExpression', this.position);
    }
    const __ok = this._parseexponentiationExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('exponentiationExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('exponentiationExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexponentiationExpressionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsepostfixExpression()) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__2A__2A_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseexponentiationExpression()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseunaryExpression()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseunaryExpression() {
    const __memoStart = this.position;
    const __memoKey = 'unaryExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('unaryExpression', this.position);
    }
    const __ok = this._parseunaryExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('unaryExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('unaryExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseunaryExpressionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsepostfixExpression()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_delete')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseunaryExpression()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_void')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parseunaryExpression()) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_typeof')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.parseunaryExpression()) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN__2B__2B_')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.parseunaryExpression()) { _ok_5 = false; }
      }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN__2D__2D_')) { _ok_6 = false; }
      if (_ok_6) {
    if (!this.parseunaryExpression()) { _ok_6 = false; }
      }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN__2B_')) { _ok_7 = false; }
      if (_ok_7) {
    if (!this.parseunaryExpression()) { _ok_7 = false; }
      }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.consume('TOKEN__2D_')) { _ok_8 = false; }
      if (_ok_8) {
    if (!this.parseunaryExpression()) { _ok_8 = false; }
      }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_9 = true;
    if (!this.consume('TOKEN__7E_')) { _ok_9 = false; }
      if (_ok_9) {
    if (!this.parseunaryExpression()) { _ok_9 = false; }
      }
      if (_ok_9) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_10 = true;
    if (!this.consume('TOKEN__21_')) { _ok_10 = false; }
      if (_ok_10) {
    if (!this.parseunaryExpression()) { _ok_10 = false; }
      }
      if (_ok_10) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_11 = true;
    if (!this.parseawaitExpression()) { _ok_11 = false; }
      if (_ok_11) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseawaitExpression() {
    const __memoStart = this.position;
    const __memoKey = 'awaitExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('awaitExpression', this.position);
    }
    const __ok = this._parseawaitExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('awaitExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('awaitExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseawaitExpressionBody() {
    if (!this.consume('TOKEN_await')) { return false; }
    if (!this.parseunaryExpression()) { return false; }

    return true;
  }
  parsepostfixExpression() {
    const __memoStart = this.position;
    const __memoKey = 'postfixExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('postfixExpression', this.position);
    }
    const __ok = this._parsepostfixExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('postfixExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('postfixExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsepostfixExpressionBody() {
    if (!this.parseleftHandSideExpression()) { return false; }
    // Group ?
    {
      const _optStart = this.position;
      const _optMark = this.markEventState();
      let _ok_1 = true;
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.consume('TOKEN__2B__2B_')) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.consume('TOKEN__2D__2D_')) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_1 = false; }
      if (!_ok_1) {
        this.position = _optStart;
        this.restoreEventState(_optMark);
      }
    }

    return true;
  }
  parseleftHandSideExpression() {
    const __memoStart = this.position;
    const __memoKey = 'leftHandSideExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('leftHandSideExpression', this.position);
    }
    const __ok = this._parseleftHandSideExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('leftHandSideExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('leftHandSideExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseleftHandSideExpressionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsecallExpression()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsenewExpression()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsenewExpression() {
    const __memoStart = this.position;
    const __memoKey = 'newExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('newExpression', this.position);
    }
    const __ok = this._parsenewExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('newExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('newExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsenewExpressionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsememberExpression()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_new')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsenewExpression()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsememberExpression() {
    const __memoStart = this.position;
    const __memoKey = 'memberExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('memberExpression', this.position);
    }
    const __ok = this._parsememberExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('memberExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('memberExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsememberExpressionBody() {
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_1 = true;
    if (!this.parseprimaryExpression()) { _ok_1 = false; }
        if (_ok_1) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.parsefunctionExpression()) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.parsegeneratorExpression()) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_4 = true;
    if (!this.parseasyncFunctionExpression()) { _ok_4 = false; }
        if (_ok_4) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_5 = true;
    if (!this.parseclassExpression()) { _ok_5 = false; }
        if (_ok_5) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_6 = true;
    if (!this.parsesuperProperty()) { _ok_6 = false; }
        if (_ok_6) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_7 = true;
    if (!this.parsemetaProperty()) { _ok_7 = false; }
        if (_ok_7) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_8 = true;
    if (!this.consume('TOKEN_new')) { _ok_8 = false; }
      if (_ok_8) {
    if (!this.parsememberExpression()) { _ok_8 = false; }
      }
      if (_ok_8) {
    if (!this.parsearguments()) { _ok_8 = false; }
      }
        if (_ok_8) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { return false; }
    }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_9 = true;
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_10 = true;
    if (!this.consume('TOKEN__5B_')) { _ok_10 = false; }
      if (_ok_10) {
    if (!this.parseexpression()) { _ok_10 = false; }
      }
      if (_ok_10) {
    if (!this.consume('TOKEN__5D_')) { _ok_10 = false; }
      }
        if (_ok_10) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_11 = true;
    if (!this.consume('TOKEN__2E_')) { _ok_11 = false; }
      if (_ok_11) {
    if (!this.parsepropertyIdentifierName()) { _ok_11 = false; }
      }
        if (_ok_11) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_12 = true;
    if (!this.parsetemplateLiteral()) { _ok_12 = false; }
        if (_ok_12) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_9 = false; }
      if (!_ok_9) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseprimaryExpression() {
    const __memoStart = this.position;
    const __memoKey = 'primaryExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('primaryExpression', this.position);
    }
    const __ok = this._parseprimaryExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('primaryExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('primaryExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseprimaryExpressionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_this')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseidentifierReference()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parseliteral()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.parsearrayLiteral()) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.parseobjectLiteral()) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.parsetemplateLiteral()) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN__28_')) { _ok_7 = false; }
      if (_ok_7) {
    if (!this.parseexpression()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__29_')) { _ok_7 = false; }
      }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseliteral() {
    const __memoStart = this.position;
    const __memoKey = 'literal@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('literal', this.position);
    }
    const __ok = this._parseliteralBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('literal', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('literal', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseliteralBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    _ok_1 = false;
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    _ok_2 = false;
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsenumericLiteral()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.parsestringLiteral()) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.parseregularExpressionLiteral()) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsenumericLiteral() {
    const __memoStart = this.position;
    const __memoKey = 'numericLiteral@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('numericLiteral', this.position);
    }
    const __ok = this._parsenumericLiteralBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('numericLiteral', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('numericLiteral', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsenumericLiteralBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('DecimalLiteral')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('BinaryIntegerLiteral')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('HexIntegerLiteral')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('OctalIntegerLiteral')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsestringLiteral() {
    const __memoStart = this.position;
    const __memoKey = 'stringLiteral@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('stringLiteral', this.position);
    }
    const __ok = this._parsestringLiteralBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('stringLiteral', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('stringLiteral', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsestringLiteralBody() {
    if (!this.consume('StringLiteral')) { return false; }

    return true;
  }
  parseregularExpressionLiteral() {
    const __memoStart = this.position;
    const __memoKey = 'regularExpressionLiteral@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('regularExpressionLiteral', this.position);
    }
    const __ok = this._parseregularExpressionLiteralBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('regularExpressionLiteral', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('regularExpressionLiteral', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseregularExpressionLiteralBody() {
    if (!this.consume('RegularExpressionLiteral')) { return false; }

    return true;
  }
  parsearrayLiteral() {
    const __memoStart = this.position;
    const __memoKey = 'arrayLiteral@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('arrayLiteral', this.position);
    }
    const __ok = this._parsearrayLiteralBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('arrayLiteral', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('arrayLiteral', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsearrayLiteralBody() {
    if (!this.consume('TOKEN__5B_')) { return false; }
    // Optional: try parsing arrayElement
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsearrayElement()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    // Optional: try parsing arrayElement
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsearrayElement()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }
    if (!this.consume('TOKEN__5D_')) { return false; }

    return true;
  }
  parsearrayElement() {
    const __memoStart = this.position;
    const __memoKey = 'arrayElement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('arrayElement', this.position);
    }
    const __ok = this._parsearrayElementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('arrayElement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('arrayElement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsearrayElementBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsespreadElement()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseelementList() {
    const __memoStart = this.position;
    const __memoKey = 'elementList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('elementList', this.position);
    }
    const __ok = this._parseelementListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('elementList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('elementList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseelementListBody() {
    if (!this.parsearrayElement()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsearrayElement()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseelision() {
    const __memoStart = this.position;
    const __memoKey = 'elision@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('elision', this.position);
    }
    const __ok = this._parseelisionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('elision', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('elision', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseelisionBody() {
    if (!this.consume('TOKEN__2C_')) { return false; } else { while (this.match('TOKEN__2C_')) { /* additional terminal matched */ } }

    return true;
  }
  parsespreadElement() {
    const __memoStart = this.position;
    const __memoKey = 'spreadElement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('spreadElement', this.position);
    }
    const __ok = this._parsespreadElementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('spreadElement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('spreadElement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsespreadElementBody() {
    if (!this.consume('TOKEN__2E__2E__2E_')) { return false; }
    if (!this.parseassignmentExpression()) { return false; }

    return true;
  }
  parseobjectLiteral() {
    const __memoStart = this.position;
    const __memoKey = 'objectLiteral@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('objectLiteral', this.position);
    }
    const __ok = this._parseobjectLiteralBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('objectLiteral', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('objectLiteral', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseobjectLiteralBody() {
    if (!this.consume('TOKEN__7B_')) { return false; }
    // Group ?
    {
      const _optStart = this.position;
      const _optMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsepropertyAssignment()) { _ok_1 = false; }
      if (_ok_1) {
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsepropertyAssignment()) { _ok_2 = false; }
      }
      if (!_ok_2) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }
      }
      if (_ok_1) {
    if (this.match('TOKEN__2C_')) { /* optional matched */ }
      }
      if (!_ok_1) {
        this.position = _optStart;
        this.restoreEventState(_optMark);
      }
    }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parsepropertyAssignment() {
    const __memoStart = this.position;
    const __memoKey = 'propertyAssignment@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('propertyAssignment', this.position);
    }
    const __ok = this._parsepropertyAssignmentBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('propertyAssignment', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('propertyAssignment', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsepropertyAssignmentBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsepropertyName()) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__3A_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsespreadProperty()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parseidentifierReference()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.parsecoverInitializedName()) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.parsemethodDefinition()) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_get')) { _ok_6 = false; }
      if (_ok_6) {
    if (!this.parsepropertyName()) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__28_')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__29_')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__7B_')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.parsefunctionBody()) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__7D_')) { _ok_6 = false; }
      }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN_set')) { _ok_7 = false; }
      if (_ok_7) {
    if (!this.parsepropertyName()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__28_')) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.parsepropertySetParameterList()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__29_')) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__7B_')) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.parsefunctionBody()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__7D_')) { _ok_7 = false; }
      }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsespreadProperty() {
    const __memoStart = this.position;
    const __memoKey = 'spreadProperty@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('spreadProperty', this.position);
    }
    const __ok = this._parsespreadPropertyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('spreadProperty', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('spreadProperty', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsespreadPropertyBody() {
    if (!this.consume('TOKEN__2E__2E__2E_')) { return false; }
    if (!this.parseassignmentExpression()) { return false; }

    return true;
  }
  parsepropertyName() {
    const __memoStart = this.position;
    const __memoKey = 'propertyName@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('propertyName', this.position);
    }
    const __ok = this._parsepropertyNameBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('propertyName', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('propertyName', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsepropertyNameBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseliteralPropertyName()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsecomputedPropertyName()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseliteralPropertyName() {
    const __memoStart = this.position;
    const __memoKey = 'literalPropertyName@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('literalPropertyName', this.position);
    }
    const __ok = this._parseliteralPropertyNameBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('literalPropertyName', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('literalPropertyName', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseliteralPropertyNameBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsepropertyIdentifierName()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsestringLiteral()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsenumericLiteral()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsecomputedPropertyName() {
    const __memoStart = this.position;
    const __memoKey = 'computedPropertyName@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('computedPropertyName', this.position);
    }
    const __ok = this._parsecomputedPropertyNameBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('computedPropertyName', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('computedPropertyName', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecomputedPropertyNameBody() {
    if (!this.consume('TOKEN__5B_')) { return false; }
    if (!this.parseassignmentExpression()) { return false; }
    if (!this.consume('TOKEN__5D_')) { return false; }

    return true;
  }
  parseidentifierReference() {
    const __memoStart = this.position;
    const __memoKey = 'identifierReference@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('identifierReference', this.position);
    }
    const __ok = this._parseidentifierReferenceBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('identifierReference', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('identifierReference', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseidentifierReferenceBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseidentifier()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsecontextualIdentifier()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsecoverInitializedName() {
    const __memoStart = this.position;
    const __memoKey = 'coverInitializedName@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('coverInitializedName', this.position);
    }
    const __ok = this._parsecoverInitializedNameBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('coverInitializedName', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('coverInitializedName', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecoverInitializedNameBody() {
    if (!this.parseidentifierReference()) { return false; }
    if (!this.parseinitializer()) { return false; }

    return true;
  }
  parsebindingIdentifier() {
    const __memoStart = this.position;
    const __memoKey = 'bindingIdentifier@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bindingIdentifier', this.position);
    }
    const __ok = this._parsebindingIdentifierBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bindingIdentifier', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bindingIdentifier', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebindingIdentifierBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseidentifier()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsecontextualIdentifier()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsecontextualIdentifier() {
    const __memoStart = this.position;
    const __memoKey = 'contextualIdentifier@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('contextualIdentifier', this.position);
    }
    const __ok = this._parsecontextualIdentifierBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('contextualIdentifier', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('contextualIdentifier', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecontextualIdentifierBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_as')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_async')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_from')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_get')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_of')) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_set')) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN_static')) { _ok_7 = false; }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.consume('TOKEN_target')) { _ok_8 = false; }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsebindingPattern() {
    const __memoStart = this.position;
    const __memoKey = 'bindingPattern@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bindingPattern', this.position);
    }
    const __ok = this._parsebindingPatternBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bindingPattern', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bindingPattern', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebindingPatternBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseobjectBindingPattern()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsearrayBindingPattern()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseobjectBindingPattern() {
    const __memoStart = this.position;
    const __memoKey = 'objectBindingPattern@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('objectBindingPattern', this.position);
    }
    const __ok = this._parseobjectBindingPatternBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('objectBindingPattern', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('objectBindingPattern', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseobjectBindingPatternBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__7D_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsebindingPropertyList()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__7D_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parsebindingPropertyList()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__2C_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__7D_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsearrayBindingPattern() {
    const __memoStart = this.position;
    const __memoKey = 'arrayBindingPattern@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('arrayBindingPattern', this.position);
    }
    const __ok = this._parsearrayBindingPatternBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('arrayBindingPattern', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('arrayBindingPattern', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsearrayBindingPatternBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__5B_')) { _ok_1 = false; }
      if (_ok_1) {
    // Optional: try parsing elision
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseelision()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    // Optional: try parsing bindingRestElement
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsebindingRestElement()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__5D_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__5B_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsebindingElementList()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__5D_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__5B_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parsebindingElementList()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__2C_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing elision
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseelision()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    // Optional: try parsing bindingRestElement
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsebindingRestElement()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__5D_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsebindingPropertyList() {
    const __memoStart = this.position;
    const __memoKey = 'bindingPropertyList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bindingPropertyList', this.position);
    }
    const __ok = this._parsebindingPropertyListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bindingPropertyList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bindingPropertyList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebindingPropertyListBody() {
    if (!this.parsebindingProperty()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsebindingProperty()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsebindingElementList() {
    const __memoStart = this.position;
    const __memoKey = 'bindingElementList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bindingElementList', this.position);
    }
    const __ok = this._parsebindingElementListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bindingElementList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bindingElementList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebindingElementListBody() {
    if (!this.parsebindingElisionElement()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsebindingElisionElement()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsebindingElisionElement() {
    const __memoStart = this.position;
    const __memoKey = 'bindingElisionElement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bindingElisionElement', this.position);
    }
    const __ok = this._parsebindingElisionElementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bindingElisionElement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bindingElisionElement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebindingElisionElementBody() {
    // Optional: try parsing elision
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseelision()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.parsebindingElement()) { return false; }

    return true;
  }
  parsebindingProperty() {
    const __memoStart = this.position;
    const __memoKey = 'bindingProperty@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bindingProperty', this.position);
    }
    const __ok = this._parsebindingPropertyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bindingProperty', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bindingProperty', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebindingPropertyBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsesingleNameBinding()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsepropertyName()) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN__3A_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsebindingElement()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsebindingElement() {
    const __memoStart = this.position;
    const __memoKey = 'bindingElement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bindingElement', this.position);
    }
    const __ok = this._parsebindingElementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bindingElement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bindingElement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebindingElementBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsesingleNameBinding()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsebindingPattern()) { _ok_2 = false; }
      if (_ok_2) {
    // Optional: try parsing initializer
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinitializer()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsesingleNameBinding() {
    const __memoStart = this.position;
    const __memoKey = 'singleNameBinding@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('singleNameBinding', this.position);
    }
    const __ok = this._parsesingleNameBindingBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('singleNameBinding', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('singleNameBinding', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesingleNameBindingBody() {
    if (!this.parsebindingIdentifier()) { return false; }
    // Optional: try parsing initializer
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinitializer()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }

    return true;
  }
  parsebindingRestElement() {
    const __memoStart = this.position;
    const __memoKey = 'bindingRestElement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bindingRestElement', this.position);
    }
    const __ok = this._parsebindingRestElementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bindingRestElement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bindingRestElement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebindingRestElementBody() {
    if (!this.consume('TOKEN__2E__2E__2E_')) { return false; }
    if (!this.parsebindingIdentifier()) { return false; }

    return true;
  }
  parsefunctionBody() {
    const __memoStart = this.position;
    const __memoKey = 'functionBody@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('functionBody', this.position);
    }
    const __ok = this._parsefunctionBodyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('functionBody', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('functionBody', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefunctionBodyBody() {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsesourceElement()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }

    return true;
  }
  parsepropertySetParameterList() {
    const __memoStart = this.position;
    const __memoKey = 'propertySetParameterList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('propertySetParameterList', this.position);
    }
    const __ok = this._parsepropertySetParameterListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('propertySetParameterList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('propertySetParameterList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsepropertySetParameterListBody() {
    if (!this.parseformalParameter()) { return false; }

    return true;
  }
  parseexpression() {
    const __memoStart = this.position;
    const __memoKey = 'expression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('expression', this.position);
    }
    const __ok = this._parseexpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('expression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('expression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexpressionBody() {
    if (!this.parseassignmentExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsefunctionExpression() {
    const __memoStart = this.position;
    const __memoKey = 'functionExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('functionExpression', this.position);
    }
    const __ok = this._parsefunctionExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('functionExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('functionExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefunctionExpressionBody() {
    if (!this.consume('TOKEN_function')) { return false; }
    // Optional: try parsing identifier
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseidentifier()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__28_')) { return false; }
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.consume('TOKEN__7B_')) { return false; }
    if (!this.parsefunctionBody()) { return false; }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parseasyncFunctionExpression() {
    const __memoStart = this.position;
    const __memoKey = 'asyncFunctionExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('asyncFunctionExpression', this.position);
    }
    const __ok = this._parseasyncFunctionExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('asyncFunctionExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('asyncFunctionExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseasyncFunctionExpressionBody() {
    if (!this.consume('TOKEN_async')) { return false; }
    if (!this.consume('TOKEN_function')) { return false; }
    // Optional: try parsing identifier
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseidentifier()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__28_')) { return false; }
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.consume('TOKEN__7B_')) { return false; }
    if (!this.parseasyncFunctionBody()) { return false; }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parseclassExpression() {
    const __memoStart = this.position;
    const __memoKey = 'classExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('classExpression', this.position);
    }
    const __ok = this._parseclassExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('classExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('classExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseclassExpressionBody() {
    if (!this.consume('TOKEN_class')) { return false; }
    // Optional: try parsing identifier
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseidentifier()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.parseclassTail()) { return false; }

    return true;
  }
  parseformalParameterList() {
    const __memoStart = this.position;
    const __memoKey = 'formalParameterList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('formalParameterList', this.position);
    }
    const __ok = this._parseformalParameterListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('formalParameterList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('formalParameterList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseformalParameterListBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseformalsList()) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsefunctionRestParameter()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseformalsList()) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN__2C_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsefunctionRestParameter()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.parseformalsList()) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseformalsList() {
    const __memoStart = this.position;
    const __memoKey = 'formalsList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('formalsList', this.position);
    }
    const __ok = this._parseformalsListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('formalsList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('formalsList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseformalsListBody() {
    if (!this.parseformalParameter()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseformalParameter()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseformalParameter() {
    const __memoStart = this.position;
    const __memoKey = 'formalParameter@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('formalParameter', this.position);
    }
    const __ok = this._parseformalParameterBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('formalParameter', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('formalParameter', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseformalParameterBody() {
    if (!this.parsebindingElement()) { return false; }

    return true;
  }
  parsefunctionRestParameter() {
    const __memoStart = this.position;
    const __memoKey = 'functionRestParameter@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('functionRestParameter', this.position);
    }
    const __ok = this._parsefunctionRestParameterBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('functionRestParameter', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('functionRestParameter', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefunctionRestParameterBody() {
    if (!this.parsebindingRestElement()) { return false; }

    return true;
  }
  parsearguments() {
    const __memoStart = this.position;
    const __memoKey = 'arguments@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('arguments', this.position);
    }
    const __ok = this._parseargumentsBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('arguments', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('arguments', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseargumentsBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseargumentList()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__28_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parseargumentList()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__2C_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__29_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseargumentList() {
    const __memoStart = this.position;
    const __memoKey = 'argumentList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('argumentList', this.position);
    }
    const __ok = this._parseargumentListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('argumentList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('argumentList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseargumentListBody() {
    if (!this.parseargumentItem()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseargumentItem()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseargumentItem() {
    const __memoStart = this.position;
    const __memoKey = 'argumentItem@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('argumentItem', this.position);
    }
    const __ok = this._parseargumentItemBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('argumentItem', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('argumentItem', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseargumentItemBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__2E__2E__2E_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseassignmentExpression()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsecallExpression() {
    const __memoStart = this.position;
    const __memoKey = 'callExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('callExpression', this.position);
    }
    const __ok = this._parsecallExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('callExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('callExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecallExpressionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsememberExpression()) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsearguments()) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_2 = true;
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.parsearguments()) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_4 = true;
    if (!this.consume('TOKEN__5B_')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.parseexpression()) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__5D_')) { _ok_4 = false; }
      }
        if (_ok_4) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_5 = true;
    if (!this.consume('TOKEN__2E_')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.parsepropertyIdentifierName()) { _ok_5 = false; }
      }
        if (_ok_5) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_6 = true;
    if (!this.parsetemplateLiteral()) { _ok_6 = false; }
        if (_ok_6) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_2 = false; }
      if (!_ok_2) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.parsesuperCall()) { _ok_7 = false; }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseemptyStatement() {
    const __memoStart = this.position;
    const __memoKey = 'emptyStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('emptyStatement', this.position);
    }
    const __ok = this._parseemptyStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('emptyStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('emptyStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseemptyStatementBody() {
    if (!this.consume('TOKEN__3B_')) { return false; }

    return true;
  }
  parseassignmentOperator() {
    const __memoStart = this.position;
    const __memoKey = 'assignmentOperator@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('assignmentOperator', this.position);
    }
    const __ok = this._parseassignmentOperatorBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('assignmentOperator', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('assignmentOperator', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseassignmentOperatorBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__3D_')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__2A__3D_')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__2F__3D_')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN__25__3D_')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN__2A__2A__3D_')) { _ok_5 = false; }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN__2B__3D_')) { _ok_6 = false; }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN__2D__3D_')) { _ok_7 = false; }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.consume('TOKEN__3C__3C__3D_')) { _ok_8 = false; }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_9 = true;
    if (!this.consume('TOKEN__3E__3E__3D_')) { _ok_9 = false; }
      if (_ok_9) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_10 = true;
    if (!this.consume('TOKEN__3E__3E__3E__3D_')) { _ok_10 = false; }
      if (_ok_10) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_11 = true;
    if (!this.consume('TOKEN__26__3D_')) { _ok_11 = false; }
      if (_ok_11) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_12 = true;
    if (!this.consume('TOKEN__5E__3D_')) { _ok_12 = false; }
      if (_ok_12) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_13 = true;
    if (!this.consume('TOKEN__7C__3D_')) { _ok_13 = false; }
      if (_ok_13) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseexpressionStatement() {
    const __memoStart = this.position;
    const __memoKey = 'expressionStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('expressionStatement', this.position);
    }
    const __ok = this._parseexpressionStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('expressionStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('expressionStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexpressionStatementBody() {
    if (!this.parseexpression()) { return false; }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parseifStatement() {
    const __memoStart = this.position;
    const __memoKey = 'ifStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('ifStatement', this.position);
    }
    const __ok = this._parseifStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('ifStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('ifStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseifStatementBody() {
    if (!this.consume('TOKEN_if')) { return false; }
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.parseexpression()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.parsestatement()) { return false; }
    // Group ?
    {
      const _optStart = this.position;
      const _optMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_else')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsestatement()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _optStart;
        this.restoreEventState(_optMark);
      }
    }

    return true;
  }
  parseiterationStatement() {
    const __memoStart = this.position;
    const __memoKey = 'iterationStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('iterationStatement', this.position);
    }
    const __ok = this._parseiterationStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('iterationStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('iterationStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseiterationStatementBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_do')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsestatement()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN_while')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseexpression()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesemicolon()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_while')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parseexpression()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsestatement()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_for')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.consume('TOKEN__28_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing expressionNoIn
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseexpressionNoIn()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__3B_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing expression
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseexpression()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__3B_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing expression
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseexpression()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__29_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parsestatement()) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_for')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.consume('TOKEN__28_')) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN_var')) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.parsevariableDeclarationListNoIn()) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__3B_')) { _ok_4 = false; }
      }
      if (_ok_4) {
    // Optional: try parsing expression
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseexpression()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__3B_')) { _ok_4 = false; }
      }
      if (_ok_4) {
    // Optional: try parsing expression
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseexpression()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__29_')) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.parsestatement()) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_for')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.consume('TOKEN__28_')) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.parseleftHandSideExpression()) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.consume('TOKEN_in')) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.parseexpression()) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.consume('TOKEN__29_')) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.parsestatement()) { _ok_5 = false; }
      }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_for')) { _ok_6 = false; }
      if (_ok_6) {
    if (!this.consume('TOKEN__28_')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN_var')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.parsevariableDeclarationNoIn()) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN_in')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.parseexpression()) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__29_')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.parsestatement()) { _ok_6 = false; }
      }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN_for')) { _ok_7 = false; }
      if (_ok_7) {
    if (!this.consume('TOKEN__28_')) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.parseleftHandSideExpression()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN_of')) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.parseexpression()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__29_')) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.parsestatement()) { _ok_7 = false; }
      }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.consume('TOKEN_for')) { _ok_8 = false; }
      if (_ok_8) {
    if (!this.consume('TOKEN__28_')) { _ok_8 = false; }
      }
      if (_ok_8) {
    if (!this.consume('TOKEN_let')) { _ok_8 = false; }
      }
      if (_ok_8) {
    if (!this.parsevariableDeclarationNoIn()) { _ok_8 = false; }
      }
      if (_ok_8) {
    if (!this.consume('TOKEN_of')) { _ok_8 = false; }
      }
      if (_ok_8) {
    if (!this.parseassignmentExpression()) { _ok_8 = false; }
      }
      if (_ok_8) {
    if (!this.consume('TOKEN__29_')) { _ok_8 = false; }
      }
      if (_ok_8) {
    if (!this.parsestatement()) { _ok_8 = false; }
      }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_9 = true;
    if (!this.consume('TOKEN_for')) { _ok_9 = false; }
      if (_ok_9) {
    if (!this.consume('TOKEN__28_')) { _ok_9 = false; }
      }
      if (_ok_9) {
    if (!this.consume('TOKEN_const')) { _ok_9 = false; }
      }
      if (_ok_9) {
    if (!this.parsevariableDeclarationNoIn()) { _ok_9 = false; }
      }
      if (_ok_9) {
    if (!this.consume('TOKEN_of')) { _ok_9 = false; }
      }
      if (_ok_9) {
    if (!this.parseassignmentExpression()) { _ok_9 = false; }
      }
      if (_ok_9) {
    if (!this.consume('TOKEN__29_')) { _ok_9 = false; }
      }
      if (_ok_9) {
    if (!this.parsestatement()) { _ok_9 = false; }
      }
      if (_ok_9) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_10 = true;
    if (!this.consume('TOKEN_for')) { _ok_10 = false; }
      if (_ok_10) {
    if (!this.consume('TOKEN__28_')) { _ok_10 = false; }
      }
      if (_ok_10) {
    if (!this.parselexicalDeclaration()) { _ok_10 = false; }
      }
      if (_ok_10) {
    // Optional: try parsing expression
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseexpression()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_10) {
    if (!this.consume('TOKEN__3B_')) { _ok_10 = false; }
      }
      if (_ok_10) {
    // Optional: try parsing expression
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseexpression()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_10) {
    if (!this.consume('TOKEN__29_')) { _ok_10 = false; }
      }
      if (_ok_10) {
    if (!this.parsestatement()) { _ok_10 = false; }
      }
      if (_ok_10) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseexpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'expressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('expressionNoIn', this.position);
    }
    const __ok = this._parseexpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('expressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('expressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexpressionNoInBody() {
    if (!this.parseassignmentExpressionNoIn()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseassignmentExpressionNoIn()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseassignmentExpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'assignmentExpressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('assignmentExpressionNoIn', this.position);
    }
    const __ok = this._parseassignmentExpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('assignmentExpressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('assignmentExpressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseassignmentExpressionNoInBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseleftHandSideExpression()) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseassignmentOperator()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseassignmentExpressionNoIn()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseconditionalExpressionNoIn()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseconditionalExpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'conditionalExpressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('conditionalExpressionNoIn', this.position);
    }
    const __ok = this._parseconditionalExpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('conditionalExpressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('conditionalExpressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseconditionalExpressionNoInBody() {
    if (!this.parselogicalORExpressionNoIn()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__3F_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseassignmentExpression()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__3A_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseassignmentExpressionNoIn()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parselogicalORExpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'logicalORExpressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('logicalORExpressionNoIn', this.position);
    }
    const __ok = this._parselogicalORExpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('logicalORExpressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('logicalORExpressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselogicalORExpressionNoInBody() {
    if (!this.parselogicalANDExpressionNoIn()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__7C__7C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parselogicalANDExpressionNoIn()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parselogicalANDExpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'logicalANDExpressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('logicalANDExpressionNoIn', this.position);
    }
    const __ok = this._parselogicalANDExpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('logicalANDExpressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('logicalANDExpressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselogicalANDExpressionNoInBody() {
    if (!this.parsebitwiseORExpressionNoIn()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__26__26_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsebitwiseORExpressionNoIn()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsebitwiseORExpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'bitwiseORExpressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bitwiseORExpressionNoIn', this.position);
    }
    const __ok = this._parsebitwiseORExpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bitwiseORExpressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bitwiseORExpressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebitwiseORExpressionNoInBody() {
    if (!this.parsebitwiseXORExpressionNoIn()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__7C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsebitwiseXORExpressionNoIn()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsebitwiseXORExpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'bitwiseXORExpressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bitwiseXORExpressionNoIn', this.position);
    }
    const __ok = this._parsebitwiseXORExpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bitwiseXORExpressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bitwiseXORExpressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebitwiseXORExpressionNoInBody() {
    if (!this.parsebitwiseANDExpressionNoIn()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__5E_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsebitwiseANDExpressionNoIn()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsebitwiseANDExpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'bitwiseANDExpressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('bitwiseANDExpressionNoIn', this.position);
    }
    const __ok = this._parsebitwiseANDExpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('bitwiseANDExpressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('bitwiseANDExpressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebitwiseANDExpressionNoInBody() {
    if (!this.parseequalityExpressionNoIn()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__26_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseequalityExpressionNoIn()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseequalityExpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'equalityExpressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('equalityExpressionNoIn', this.position);
    }
    const __ok = this._parseequalityExpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('equalityExpressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('equalityExpressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseequalityExpressionNoInBody() {
    if (!this.parserelationalExpressionNoIn()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.consume('TOKEN__3D__3D_')) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.consume('TOKEN__21__3D_')) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_4 = true;
    if (!this.consume('TOKEN__3D__3D__3D_')) { _ok_4 = false; }
        if (_ok_4) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_5 = true;
    if (!this.consume('TOKEN__21__3D__3D_')) { _ok_5 = false; }
        if (_ok_5) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_1 = false; }
    }
      if (_ok_1) {
    if (!this.parserelationalExpressionNoIn()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parserelationalExpressionNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'relationalExpressionNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('relationalExpressionNoIn', this.position);
    }
    const __ok = this._parserelationalExpressionNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('relationalExpressionNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('relationalExpressionNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parserelationalExpressionNoInBody() {
    if (!this.parseshiftExpression()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.consume('TOKEN__3C_')) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_3 = true;
    if (!this.consume('TOKEN__3E_')) { _ok_3 = false; }
        if (_ok_3) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_4 = true;
    if (!this.consume('TOKEN__3C__3D_')) { _ok_4 = false; }
        if (_ok_4) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_5 = true;
    if (!this.consume('TOKEN__3E__3D_')) { _ok_5 = false; }
        if (_ok_5) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_6 = true;
    if (!this.consume('TOKEN_instanceof')) { _ok_6 = false; }
        if (_ok_6) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { _ok_1 = false; }
    }
      if (_ok_1) {
    if (!this.parseshiftExpression()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsevariableDeclarationListNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'variableDeclarationListNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('variableDeclarationListNoIn', this.position);
    }
    const __ok = this._parsevariableDeclarationListNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('variableDeclarationListNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('variableDeclarationListNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsevariableDeclarationListNoInBody() {
    if (!this.parsevariableDeclarationNoIn()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parsevariableDeclarationNoIn()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parsevariableDeclarationNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'variableDeclarationNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('variableDeclarationNoIn', this.position);
    }
    const __ok = this._parsevariableDeclarationNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('variableDeclarationNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('variableDeclarationNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsevariableDeclarationNoInBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsebindingIdentifier()) { _ok_1 = false; }
      if (_ok_1) {
    // Optional: try parsing initializerNoIn
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinitializerNoIn()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsebindingPattern()) { _ok_2 = false; }
      if (_ok_2) {
    // Optional: try parsing initializerNoIn
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseinitializerNoIn()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseinitializerNoIn() {
    const __memoStart = this.position;
    const __memoKey = 'initializerNoIn@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('initializerNoIn', this.position);
    }
    const __ok = this._parseinitializerNoInBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('initializerNoIn', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('initializerNoIn', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseinitializerNoInBody() {
    if (!this.consume('TOKEN__3D_')) { return false; }
    if (!this.parseassignmentExpressionNoIn()) { return false; }

    return true;
  }
  parsecontinueStatement() {
    const __memoStart = this.position;
    const __memoKey = 'continueStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('continueStatement', this.position);
    }
    const __ok = this._parsecontinueStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('continueStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('continueStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecontinueStatementBody() {
    if (!this.consume('TOKEN_continue')) { return false; }
    // Optional: try parsing identifier
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseidentifier()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parsebreakStatement() {
    const __memoStart = this.position;
    const __memoKey = 'breakStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('breakStatement', this.position);
    }
    const __ok = this._parsebreakStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('breakStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('breakStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsebreakStatementBody() {
    if (!this.consume('TOKEN_break')) { return false; }
    // Optional: try parsing identifier
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseidentifier()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parsereturnStatement() {
    const __memoStart = this.position;
    const __memoKey = 'returnStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('returnStatement', this.position);
    }
    const __ok = this._parsereturnStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('returnStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('returnStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsereturnStatementBody() {
    if (!this.consume('TOKEN_return')) { return false; }
    // Optional: try parsing expression
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseexpression()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parsewithStatement() {
    const __memoStart = this.position;
    const __memoKey = 'withStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('withStatement', this.position);
    }
    const __ok = this._parsewithStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('withStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('withStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsewithStatementBody() {
    if (!this.consume('TOKEN_with')) { return false; }
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.parseexpression()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.parsestatement()) { return false; }

    return true;
  }
  parselabelledStatement() {
    const __memoStart = this.position;
    const __memoKey = 'labelledStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('labelledStatement', this.position);
    }
    const __ok = this._parselabelledStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('labelledStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('labelledStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parselabelledStatementBody() {
    if (!this.parseidentifier()) { return false; }
    if (!this.consume('TOKEN__3A_')) { return false; }
    if (!this.parsestatement()) { return false; }

    return true;
  }
  parseswitchStatement() {
    const __memoStart = this.position;
    const __memoKey = 'switchStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('switchStatement', this.position);
    }
    const __ok = this._parseswitchStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('switchStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('switchStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseswitchStatementBody() {
    if (!this.consume('TOKEN_switch')) { return false; }
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.parseexpression()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.parsecaseBlock()) { return false; }

    return true;
  }
  parsecaseBlock() {
    const __memoStart = this.position;
    const __memoKey = 'caseBlock@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('caseBlock', this.position);
    }
    const __ok = this._parsecaseBlockBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('caseBlock', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('caseBlock', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecaseBlockBody() {
    if (!this.consume('TOKEN__7B_')) { return false; }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsecaseClause()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
    // Group ?
    {
      const _optStart = this.position;
      const _optMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsedefaultClause()) { _ok_1 = false; }
      if (_ok_1) {
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsecaseClause()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }
      }
      if (!_ok_1) {
        this.position = _optStart;
        this.restoreEventState(_optMark);
      }
    }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parsecaseClause() {
    const __memoStart = this.position;
    const __memoKey = 'caseClause@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('caseClause', this.position);
    }
    const __ok = this._parsecaseClauseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('caseClause', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('caseClause', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecaseClauseBody() {
    if (!this.consume('TOKEN_case')) { return false; }
    if (!this.parseexpression()) { return false; }
    if (!this.consume('TOKEN__3A_')) { return false; }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsestatement()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }

    return true;
  }
  parsedefaultClause() {
    const __memoStart = this.position;
    const __memoKey = 'defaultClause@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('defaultClause', this.position);
    }
    const __ok = this._parsedefaultClauseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('defaultClause', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('defaultClause', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsedefaultClauseBody() {
    if (!this.consume('TOKEN_default')) { return false; }
    if (!this.consume('TOKEN__3A_')) { return false; }
    while (true) {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsestatement()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
        break;
      }
      if (this.position === savePos) break;
    }

    return true;
  }
  parsethrowStatement() {
    const __memoStart = this.position;
    const __memoKey = 'throwStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('throwStatement', this.position);
    }
    const __ok = this._parsethrowStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('throwStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('throwStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsethrowStatementBody() {
    if (!this.consume('TOKEN_throw')) { return false; }
    if (!this.parseexpression()) { return false; }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parsetryStatement() {
    const __memoStart = this.position;
    const __memoKey = 'tryStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('tryStatement', this.position);
    }
    const __ok = this._parsetryStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('tryStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('tryStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetryStatementBody() {
    if (!this.consume('TOKEN_try')) { return false; }
    if (!this.parseblock()) { return false; }
    // Group
    {
      let _matchedAlt = false;
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_1 = true;
    if (!this.parsecatch()) { _ok_1 = false; }
      if (_ok_1) {
    // Optional: try parsing finally
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsefinally()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
        if (_ok_1) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) {
        const _altStart = this.position;
        const _altMark = this.markEventState();
        let _ok_2 = true;
    if (!this.parsefinally()) { _ok_2 = false; }
        if (_ok_2) {
          _matchedAlt = true;
        } else {
          this.position = _altStart;
          this.restoreEventState(_altMark);
        }
      }
      if (!_matchedAlt) { return false; }
    }

    return true;
  }
  parsecatch() {
    const __memoStart = this.position;
    const __memoKey = 'catch@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('catch', this.position);
    }
    const __ok = this._parsecatchBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('catch', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('catch', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsecatchBody() {
    if (!this.consume('TOKEN_catch')) { return false; }
    if (!this.consume('TOKEN__28_')) { return false; }
    if (!this.parseidentifier()) { return false; }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.parseblock()) { return false; }

    return true;
  }
  parsefinally() {
    const __memoStart = this.position;
    const __memoKey = 'finally@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('finally', this.position);
    }
    const __ok = this._parsefinallyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('finally', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('finally', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefinallyBody() {
    if (!this.consume('TOKEN_finally')) { return false; }
    if (!this.parseblock()) { return false; }

    return true;
  }
  parsedebuggerStatement() {
    const __memoStart = this.position;
    const __memoKey = 'debuggerStatement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('debuggerStatement', this.position);
    }
    const __ok = this._parsedebuggerStatementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('debuggerStatement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('debuggerStatement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsedebuggerStatementBody() {
    if (!this.consume('TOKEN_debugger')) { return false; }
    if (!this.parsesemicolon()) { return false; }

    return true;
  }
  parsefunctionDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'functionDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('functionDeclaration', this.position);
    }
    const __ok = this._parsefunctionDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('functionDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('functionDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefunctionDeclarationBody() {
    if (!this.consume('TOKEN_function')) { return false; }
    if (!this.parseidentifier()) { return false; }
    if (!this.consume('TOKEN__28_')) { return false; }
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.consume('TOKEN__7B_')) { return false; }
    if (!this.parsefunctionBody()) { return false; }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parseasyncFunctionDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'asyncFunctionDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('asyncFunctionDeclaration', this.position);
    }
    const __ok = this._parseasyncFunctionDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('asyncFunctionDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('asyncFunctionDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseasyncFunctionDeclarationBody() {
    if (!this.consume('TOKEN_async')) { return false; }
    if (!this.consume('TOKEN_function')) { return false; }
    if (!this.parseidentifier()) { return false; }
    if (!this.consume('TOKEN__28_')) { return false; }
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.consume('TOKEN__7B_')) { return false; }
    if (!this.parseasyncFunctionBody()) { return false; }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parsegeneratorDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'generatorDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('generatorDeclaration', this.position);
    }
    const __ok = this._parsegeneratorDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('generatorDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('generatorDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsegeneratorDeclarationBody() {
    if (!this.consume('TOKEN_function')) { return false; }
    if (!this.consume('TOKEN__2A_')) { return false; }
    if (!this.parseidentifier()) { return false; }
    if (!this.consume('TOKEN__28_')) { return false; }
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.consume('TOKEN__7B_')) { return false; }
    if (!this.parsegeneratorBody()) { return false; }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parsegeneratorExpression() {
    const __memoStart = this.position;
    const __memoKey = 'generatorExpression@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('generatorExpression', this.position);
    }
    const __ok = this._parsegeneratorExpressionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('generatorExpression', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('generatorExpression', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsegeneratorExpressionBody() {
    if (!this.consume('TOKEN_function')) { return false; }
    if (!this.consume('TOKEN__2A_')) { return false; }
    // Optional: try parsing identifier
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseidentifier()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__28_')) { return false; }
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__29_')) { return false; }
    if (!this.consume('TOKEN__7B_')) { return false; }
    if (!this.parsegeneratorBody()) { return false; }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parsegeneratorBody() {
    const __memoStart = this.position;
    const __memoKey = 'generatorBody@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('generatorBody', this.position);
    }
    const __ok = this._parsegeneratorBodyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('generatorBody', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('generatorBody', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsegeneratorBodyBody() {
    if (!this.parsefunctionBody()) { return false; }

    return true;
  }
  parseasyncFunctionBody() {
    const __memoStart = this.position;
    const __memoKey = 'asyncFunctionBody@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('asyncFunctionBody', this.position);
    }
    const __ok = this._parseasyncFunctionBodyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('asyncFunctionBody', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('asyncFunctionBody', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseasyncFunctionBodyBody() {
    if (!this.parsefunctionBody()) { return false; }

    return true;
  }
  parseclassDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'classDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('classDeclaration', this.position);
    }
    const __ok = this._parseclassDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('classDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('classDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseclassDeclarationBody() {
    if (!this.consume('TOKEN_class')) { return false; }
    if (!this.parseidentifier()) { return false; }
    if (!this.parseclassTail()) { return false; }

    return true;
  }
  parseclassTail() {
    const __memoStart = this.position;
    const __memoKey = 'classTail@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('classTail', this.position);
    }
    const __ok = this._parseclassTailBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('classTail', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('classTail', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseclassTailBody() {
    // Optional: try parsing classHeritage
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseclassHeritage()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__7B_')) { return false; }
    // Optional: try parsing classBody
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseclassBody()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
    if (!this.consume('TOKEN__7D_')) { return false; }

    return true;
  }
  parseclassHeritage() {
    const __memoStart = this.position;
    const __memoKey = 'classHeritage@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('classHeritage', this.position);
    }
    const __ok = this._parseclassHeritageBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('classHeritage', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('classHeritage', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseclassHeritageBody() {
    if (!this.consume('TOKEN_extends')) { return false; }
    if (!this.parseleftHandSideExpression()) { return false; }

    return true;
  }
  parseclassBody() {
    const __memoStart = this.position;
    const __memoKey = 'classBody@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('classBody', this.position);
    }
    const __ok = this._parseclassBodyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('classBody', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('classBody', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseclassBodyBody() {
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parseclassElement()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        return false;
      }
    }

    return true;
  }
  parseclassElement() {
    const __memoStart = this.position;
    const __memoKey = 'classElement@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('classElement', this.position);
    }
    const __ok = this._parseclassElementBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('classElement', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('classElement', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseclassElementBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsemethodDefinition()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_static')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsemethodDefinition()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__3B_')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsemethodDefinition() {
    const __memoStart = this.position;
    const __memoKey = 'methodDefinition@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('methodDefinition', this.position);
    }
    const __ok = this._parsemethodDefinitionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('methodDefinition', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('methodDefinition', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemethodDefinitionBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parsepropertyName()) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__28_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__29_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__7B_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsefunctionBody()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__7D_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__2A_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsepropertyName()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__28_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__29_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__7B_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsegeneratorBody()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__7D_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_async')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parsepropertyName()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__28_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__29_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__7B_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parseasyncFunctionBody()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__7D_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_get')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.consume('TOKEN__28_')) { _ok_4 = false; }
      }
      if (_ok_4) {
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__29_')) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__7B_')) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.parsefunctionBody()) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.consume('TOKEN__7D_')) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_set')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.consume('TOKEN__28_')) { _ok_5 = false; }
      }
      if (_ok_5) {
    // Optional: try parsing formalParameterList
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parseformalParameterList()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }
      }
      if (_ok_5) {
    if (!this.consume('TOKEN__29_')) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.consume('TOKEN__7B_')) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.parsefunctionBody()) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.consume('TOKEN__7D_')) { _ok_5 = false; }
      }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_get')) { _ok_6 = false; }
      if (_ok_6) {
    if (!this.parsepropertyName()) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__28_')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__29_')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__7B_')) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.parsefunctionBody()) { _ok_6 = false; }
      }
      if (_ok_6) {
    if (!this.consume('TOKEN__7D_')) { _ok_6 = false; }
      }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN_set')) { _ok_7 = false; }
      if (_ok_7) {
    if (!this.parsepropertyName()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__28_')) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.parsepropertySetParameterList()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__29_')) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__7B_')) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.parsefunctionBody()) { _ok_7 = false; }
      }
      if (_ok_7) {
    if (!this.consume('TOKEN__7D_')) { _ok_7 = false; }
      }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsepropertyDefinition() {
    const __memoStart = this.position;
    const __memoKey = 'propertyDefinition@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('propertyDefinition', this.position);
    }
    const __ok = this._parsepropertyDefinitionBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('propertyDefinition', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('propertyDefinition', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsepropertyDefinitionBody() {
    if (!this.parseidentifier()) { return false; }
    if (!this.consume('TOKEN__3D_')) { return false; }
    if (!this.parseassignmentExpression()) { return false; }
    if (!this.consume('TOKEN__3B_')) { return false; }

    return true;
  }
  parsesuperProperty() {
    const __memoStart = this.position;
    const __memoKey = 'superProperty@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('superProperty', this.position);
    }
    const __ok = this._parsesuperPropertyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('superProperty', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('superProperty', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesuperPropertyBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_super')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__5B_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parseexpression()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.consume('TOKEN__5D_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_super')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN__2E_')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsepropertyIdentifierName()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsesuperCall() {
    const __memoStart = this.position;
    const __memoKey = 'superCall@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('superCall', this.position);
    }
    const __ok = this._parsesuperCallBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('superCall', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('superCall', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesuperCallBody() {
    if (!this.consume('TOKEN_super')) { return false; }
    if (!this.parsearguments()) { return false; }

    return true;
  }
  parsemetaProperty() {
    const __memoStart = this.position;
    const __memoKey = 'metaProperty@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('metaProperty', this.position);
    }
    const __ok = this._parsemetaPropertyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('metaProperty', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('metaProperty', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemetaPropertyBody() {
    if (!this.consume('TOKEN_new')) { return false; }
    if (!this.consume('TOKEN__2E_')) { return false; }
    if (!this.consume('TOKEN_target')) { return false; }

    return true;
  }
  parsetemplateLiteral() {
    const __memoStart = this.position;
    const __memoKey = 'templateLiteral@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('templateLiteral', this.position);
    }
    const __ok = this._parsetemplateLiteralBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('templateLiteral', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('templateLiteral', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetemplateLiteralBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('NoSubstitutionTemplate')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TemplateHead')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseexpression()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsetemplateSpans()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsetemplateSpans() {
    const __memoStart = this.position;
    const __memoKey = 'templateSpans@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('templateSpans', this.position);
    }
    const __ok = this._parsetemplateSpansBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('templateSpans', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('templateSpans', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsetemplateSpansBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TemplateTail')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TemplateMiddle')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseexpression()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsetemplateSpans()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseimportDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'importDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('importDeclaration', this.position);
    }
    const __ok = this._parseimportDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('importDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('importDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseimportDeclarationBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_import')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseimportClause()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsefromClause()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesemicolon()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_import')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parsemoduleSpecifier()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsesemicolon()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseimportClause() {
    const __memoStart = this.position;
    const __memoKey = 'importClause@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('importClause', this.position);
    }
    const __ok = this._parseimportClauseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('importClause', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('importClause', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseimportClauseBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseimportedDefaultBinding()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parsenameSpaceImport()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsenamedImports()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.parseimportedDefaultBinding()) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.consume('TOKEN__2C_')) { _ok_4 = false; }
      }
      if (_ok_4) {
    if (!this.parsenameSpaceImport()) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.parseimportedDefaultBinding()) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.consume('TOKEN__2C_')) { _ok_5 = false; }
      }
      if (_ok_5) {
    if (!this.parsenamedImports()) { _ok_5 = false; }
      }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseimportedDefaultBinding() {
    const __memoStart = this.position;
    const __memoKey = 'importedDefaultBinding@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('importedDefaultBinding', this.position);
    }
    const __ok = this._parseimportedDefaultBindingBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('importedDefaultBinding', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('importedDefaultBinding', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseimportedDefaultBindingBody() {
    if (!this.parseimportedBinding()) { return false; }

    return true;
  }
  parsenameSpaceImport() {
    const __memoStart = this.position;
    const __memoKey = 'nameSpaceImport@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('nameSpaceImport', this.position);
    }
    const __ok = this._parsenameSpaceImportBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('nameSpaceImport', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('nameSpaceImport', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsenameSpaceImportBody() {
    if (!this.consume('TOKEN__2A_')) { return false; }
    if (!this.consume('TOKEN_as')) { return false; }
    if (!this.parseimportedBinding()) { return false; }

    return true;
  }
  parsenamedImports() {
    const __memoStart = this.position;
    const __memoKey = 'namedImports@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('namedImports', this.position);
    }
    const __ok = this._parsenamedImportsBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('namedImports', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('namedImports', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsenamedImportsBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__7D_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseimportsList()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__7D_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parseimportsList()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__2C_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__7D_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsefromClause() {
    const __memoStart = this.position;
    const __memoKey = 'fromClause@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('fromClause', this.position);
    }
    const __ok = this._parsefromClauseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('fromClause', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('fromClause', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsefromClauseBody() {
    if (!this.consume('TOKEN_from')) { return false; }
    if (!this.parsemoduleSpecifier()) { return false; }

    return true;
  }
  parseimportsList() {
    const __memoStart = this.position;
    const __memoKey = 'importsList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('importsList', this.position);
    }
    const __ok = this._parseimportsListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('importsList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('importsList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseimportsListBody() {
    if (!this.parseimportSpecifier()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseimportSpecifier()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseimportSpecifier() {
    const __memoStart = this.position;
    const __memoKey = 'importSpecifier@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('importSpecifier', this.position);
    }
    const __ok = this._parseimportSpecifierBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('importSpecifier', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('importSpecifier', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseimportSpecifierBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseimportedBinding()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseidentifier()) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_as')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parseimportedBinding()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsemoduleSpecifier() {
    const __memoStart = this.position;
    const __memoKey = 'moduleSpecifier@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('moduleSpecifier', this.position);
    }
    const __ok = this._parsemoduleSpecifierBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('moduleSpecifier', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('moduleSpecifier', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemoduleSpecifierBody() {
    if (!this.parsestringLiteral()) { return false; }

    return true;
  }
  parseimportedBinding() {
    const __memoStart = this.position;
    const __memoKey = 'importedBinding@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('importedBinding', this.position);
    }
    const __ok = this._parseimportedBindingBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('importedBinding', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('importedBinding', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseimportedBindingBody() {
    if (!this.parsebindingIdentifier()) { return false; }

    return true;
  }
  parseexportDeclaration() {
    const __memoStart = this.position;
    const __memoKey = 'exportDeclaration@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('exportDeclaration', this.position);
    }
    const __ok = this._parseexportDeclarationBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('exportDeclaration', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('exportDeclaration', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexportDeclarationBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN_export')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__2A_')) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsefromClause()) { _ok_1 = false; }
      }
      if (_ok_1) {
    if (!this.parsesemicolon()) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN_export')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseexportClause()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsefromClause()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parsesemicolon()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_export')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parseexportClause()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.parsesemicolon()) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_export')) { _ok_4 = false; }
      if (_ok_4) {
    if (!this.parsevariableStatement()) { _ok_4 = false; }
      }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_5 = true;
    if (!this.consume('TOKEN_export')) { _ok_5 = false; }
      if (_ok_5) {
    if (!this.parsefunctionDeclaration()) { _ok_5 = false; }
      }
      if (_ok_5) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_6 = true;
    if (!this.consume('TOKEN_export')) { _ok_6 = false; }
      if (_ok_6) {
    if (!this.parsegeneratorDeclaration()) { _ok_6 = false; }
      }
      if (_ok_6) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_7 = true;
    if (!this.consume('TOKEN_export')) { _ok_7 = false; }
      if (_ok_7) {
    if (!this.parseasyncFunctionDeclaration()) { _ok_7 = false; }
      }
      if (_ok_7) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_8 = true;
    if (!this.consume('TOKEN_export')) { _ok_8 = false; }
      if (_ok_8) {
    if (!this.parseclassDeclaration()) { _ok_8 = false; }
      }
      if (_ok_8) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_9 = true;
    if (!this.consume('TOKEN_export')) { _ok_9 = false; }
      if (_ok_9) {
    if (!this.parselexicalDeclaration()) { _ok_9 = false; }
      }
      if (_ok_9) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_10 = true;
    if (!this.consume('TOKEN_export')) { _ok_10 = false; }
      if (_ok_10) {
    if (!this.consume('TOKEN_default')) { _ok_10 = false; }
      }
      if (_ok_10) {
    if (!this.parsefunctionDeclaration()) { _ok_10 = false; }
      }
      if (_ok_10) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_11 = true;
    if (!this.consume('TOKEN_export')) { _ok_11 = false; }
      if (_ok_11) {
    if (!this.consume('TOKEN_default')) { _ok_11 = false; }
      }
      if (_ok_11) {
    if (!this.parsegeneratorDeclaration()) { _ok_11 = false; }
      }
      if (_ok_11) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_12 = true;
    if (!this.consume('TOKEN_export')) { _ok_12 = false; }
      if (_ok_12) {
    if (!this.consume('TOKEN_default')) { _ok_12 = false; }
      }
      if (_ok_12) {
    if (!this.parseasyncFunctionDeclaration()) { _ok_12 = false; }
      }
      if (_ok_12) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_13 = true;
    if (!this.consume('TOKEN_export')) { _ok_13 = false; }
      if (_ok_13) {
    if (!this.consume('TOKEN_default')) { _ok_13 = false; }
      }
      if (_ok_13) {
    if (!this.parseclassDeclaration()) { _ok_13 = false; }
      }
      if (_ok_13) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_14 = true;
    if (!this.consume('TOKEN_export')) { _ok_14 = false; }
      if (_ok_14) {
    if (!this.consume('TOKEN_default')) { _ok_14 = false; }
      }
      if (_ok_14) {
    if (!this.parseassignmentExpression()) { _ok_14 = false; }
      }
      if (_ok_14) {
    if (!this.parsesemicolon()) { _ok_14 = false; }
      }
      if (_ok_14) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseexportClause() {
    const __memoStart = this.position;
    const __memoKey = 'exportClause@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('exportClause', this.position);
    }
    const __ok = this._parseexportClauseBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('exportClause', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('exportClause', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexportClauseBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.consume('TOKEN__7D_')) { _ok_1 = false; }
      }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.parseexportsList()) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.consume('TOKEN__7D_')) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN__7B_')) { _ok_3 = false; }
      if (_ok_3) {
    if (!this.parseexportsList()) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__2C_')) { _ok_3 = false; }
      }
      if (_ok_3) {
    if (!this.consume('TOKEN__7D_')) { _ok_3 = false; }
      }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseexportsList() {
    const __memoStart = this.position;
    const __memoKey = 'exportsList@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('exportsList', this.position);
    }
    const __ok = this._parseexportsListBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('exportsList', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('exportsList', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexportsListBody() {
    if (!this.parseexportSpecifier()) { return false; }
    // Group *
    while (true) {
      const _loopStart = this.position;
      const _loopMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('TOKEN__2C_')) { _ok_1 = false; }
      if (_ok_1) {
    if (!this.parseexportSpecifier()) { _ok_1 = false; }
      }
      if (!_ok_1) {
        this.position = _loopStart;
        this.restoreEventState(_loopMark);
        break;
      }
      if (this.position === _loopStart) break;
    }

    return true;
  }
  parseexportSpecifier() {
    const __memoStart = this.position;
    const __memoKey = 'exportSpecifier@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('exportSpecifier', this.position);
    }
    const __ok = this._parseexportSpecifierBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('exportSpecifier', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('exportSpecifier', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseexportSpecifierBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseidentifier()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseidentifier()) { _ok_2 = false; }
      if (_ok_2) {
    if (!this.consume('TOKEN_as')) { _ok_2 = false; }
      }
      if (_ok_2) {
    if (!this.parseidentifier()) { _ok_2 = false; }
      }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsescript() {
    const __memoStart = this.position;
    const __memoKey = 'script@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('script', this.position);
    }
    const __ok = this._parsescriptBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('script', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('script', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsescriptBody() {
    // Optional: try parsing scriptBody
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsescriptBody()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }

    return true;
  }
  parsescriptBody() {
    const __memoStart = this.position;
    const __memoKey = 'scriptBody@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('scriptBody', this.position);
    }
    const __ok = this._parsescriptBodyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('scriptBody', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('scriptBody', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsescriptBodyBody() {
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parsesourceElement()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        return false;
      }
    }

    return true;
  }
  parsemodule() {
    const __memoStart = this.position;
    const __memoKey = 'module@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('module', this.position);
    }
    const __ok = this._parsemoduleBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('module', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('module', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemoduleBody() {
    // Optional: try parsing moduleBody
    {
      const savePos = this.position;
      const saveMark = this.markEventState();
      if (!this.parsemoduleBody()) {
        this.position = savePos;
        this.restoreEventState(saveMark);
      }
    }

    return true;
  }
  parsemoduleBody() {
    const __memoStart = this.position;
    const __memoKey = 'moduleBody@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('moduleBody', this.position);
    }
    const __ok = this._parsemoduleBodyBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('moduleBody', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('moduleBody', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemoduleBodyBody() {
    {
      let count = 0;
      while (true) {
        const savePos = this.position;
        const saveMark = this.markEventState();
        if (!this.parsemoduleItem()) {
          this.position = savePos;
          this.restoreEventState(saveMark);
          break;
        }
        if (this.position === savePos) break;
        count++;
      }
      if (count === 0) {
        return false;
      }
    }

    return true;
  }
  parsemoduleItem() {
    const __memoStart = this.position;
    const __memoKey = 'moduleItem@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('moduleItem', this.position);
    }
    const __ok = this._parsemoduleItemBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('moduleItem', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('moduleItem', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsemoduleItemBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseimportDeclaration()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.parseexportDeclaration()) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.parsesourceElement()) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parsesemicolon() {
    const __memoStart = this.position;
    const __memoKey = 'semicolon@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('semicolon', this.position);
    }
    const __ok = this._parsesemicolonBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('semicolon', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('semicolon', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsesemicolonBody() {
    if (!this.consume('TOKEN__3B_')) { return false; }

    return true;
  }
  parsepropertyIdentifierName() {
    const __memoStart = this.position;
    const __memoKey = 'propertyIdentifierName@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('propertyIdentifierName', this.position);
    }
    const __ok = this._parsepropertyIdentifierNameBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('propertyIdentifierName', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('propertyIdentifierName', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parsepropertyIdentifierNameBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.parseidentifier()) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consumeContextual('IdentifierName')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_3 = true;
    if (!this.consume('TOKEN_get')) { _ok_3 = false; }
      if (_ok_3) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_4 = true;
    if (!this.consume('TOKEN_set')) { _ok_4 = false; }
      if (_ok_4) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
  parseidentifier() {
    const __memoStart = this.position;
    const __memoKey = 'identifier@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('identifier', this.position);
    }
    const __ok = this._parseidentifierBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('identifier', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('identifier', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseidentifierBody() {
    if (!this.consume('Identifier')) { return false; }

    return true;
  }
  parseIgnore() {
    const __memoStart = this.position;
    const __memoKey = 'Ignore@' + __memoStart;
    if (this.failureMemo.has(__memoKey)) {
      return false;
    }
    if (this._canMemoSuccess) {
      const __memoHit = this.successMemo.get(__memoKey);
      if (__memoHit !== undefined) {
        this.position = __memoHit.endPos;
        if (this.eventHandler && __memoHit.node) {
          this.eventHandler.appendNode(__memoHit.node);
        }
        return true;
      }
    }
    if (this.eventHandler && typeof this.eventHandler.startNonterminal === 'function') {
      this.eventHandler.startNonterminal('Ignore', this.position);
    }
    const __ok = this._parseIgnoreBody();
    if (!__ok) {
      if (this.failureMemo.size > 200000) {
        this.failureMemo.clear();
      }
      this.failureMemo.add(__memoKey);
    }
    if (this.eventHandler) {
      if (__ok && typeof this.eventHandler.endNonterminal === 'function') {
        this.eventHandler.endNonterminal('Ignore', this.position);
      }
      if (!__ok && typeof this.eventHandler.abortNonterminal === 'function') {
        this.eventHandler.abortNonterminal('Ignore', this.position);
      }
    }
    if (__ok && this._canMemoSuccess) {
      if (this.successMemo.size > 200000) {
        this.successMemo.clear();
      }
      this.successMemo.set(__memoKey, {
        endPos: this.position,
        node: this.eventHandler ? this.eventHandler.lastClosedNode : null
      });
    }
    return __ok;
  }

  _parseIgnoreBody() {
    const _ruleStart = this.position;
    let _matched = false;
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_1 = true;
    if (!this.consume('WhiteSpace')) { _ok_1 = false; }
      if (_ok_1) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      const _ruleMark = this.markEventState();
      let _ok_2 = true;
    if (!this.consume('Comment')) { _ok_2 = false; }
      if (_ok_2) {
        _matched = true;
      } else {
        this.position = _ruleStart;
        this.restoreEventState(_ruleMark);
      }
    }
    if (!_matched) {
      return false;
    }

    return true;
  }
}

module.exports = Parser;