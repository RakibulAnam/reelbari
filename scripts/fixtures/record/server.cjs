// "server-only" throws outside a server; a check is one. (The react-server condition would do, but the drawing kit cannot load under it.)
const Module = require("module"), load = Module._load;
Module._load = function (id, ...rest) { return id === "server-only" || /[\\/]server-only[\\/]/.test(id) ? {} : load.call(this, id, ...rest); };
Module._cache[require.resolve("server-only")] = Object.assign(new Module(require.resolve("server-only")), { loaded: true, exports: {} });
