import { createSdk } from "./plugin-core.js";
import { DevinPlugin } from "./plugin.js";
export function createDevin(options) {
    return createSdk(options);
}
export { DevinPlugin };
export default DevinPlugin;
// Keep root runtime exports plugin-safe. OpenCode's legacy plugin loader
// treats package-root exports as potential plugins, so extra public runtime
// APIs belong on subpaths such as "devin-opencode-provider/errors".
//
// Windsurf aliases are retained for back-compat on the package's `compat`
// subpath, but are not re-exported here so generic plugin loaders see one
// factory and one plugin.
