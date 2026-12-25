import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { trace } from "../debug.js";
export const HOST_PATH_BRIDGE = Symbol.for("opencode.host.path-bridge");
function pathBridge() {
    const value = globalThis[HOST_PATH_BRIDGE];
    if (!value || typeof value !== "object")
        return undefined;
    const bridge = value;
    return typeof bridge.projectConfigDirs === "function" && typeof bridge.globalConfigDirs === "function"
        ? bridge
        : undefined;
}
function openCodeGlobalDataDir(env = process.env) {
    if (env.XDG_DATA_HOME && env.XDG_DATA_HOME.length > 0)
        return path.join(env.XDG_DATA_HOME, "opencode");
    return path.join(resolveHome(env), ".local", "share", "opencode");
}
function openCodeGlobalCacheDirInner(env = process.env) {
    return path.join(xdgCacheHome(env), "opencode");
}
function bridgeGlobalDataDir() {
    const value = pathBridge()?.globalDataDir?.();
    return typeof value === "string" && value.length > 0 ? path.resolve(value) : undefined;
}
function bridgeGlobalCacheDir() {
    const value = pathBridge()?.globalCacheDir?.();
    return typeof value === "string" && value.length > 0 ? path.resolve(value) : undefined;
}
export function opencodeProjectConfigDirs(workspaceRoot) {
    return pathBridge()?.projectConfigDirs(path.resolve(workspaceRoot)) ?? [path.join(path.resolve(workspaceRoot), ".opencode")];
}
export function opencodeGlobalConfigDirs() {
    return pathBridge()?.globalConfigDirs() ?? [opencodeGlobalConfigDir()];
}
export function opencodeConfigFileNames() {
    return pathBridge()?.configFileNames?.length ? [...pathBridge().configFileNames] : ["opencode.json", "opencode.jsonc"];
}
let hostCacheDirOverride;
function resolveHome(env = process.env) {
    return env.HOME || env.USERPROFILE || homedir();
}
function xdgCacheHome(env = process.env) {
    if (env.XDG_CACHE_HOME && env.XDG_CACHE_HOME.length > 0)
        return env.XDG_CACHE_HOME;
    return path.join(resolveHome(env), ".cache");
}
export function setHostCacheDirOverride(dir) {
    hostCacheDirOverride = dir && dir.length > 0 ? path.resolve(dir) : undefined;
}
export function getHostCacheDirOverride() {
    return hostCacheDirOverride;
}
export function resolveHostCacheDir(env = process.env) {
    return bridgeGlobalCacheDir() ?? openCodeGlobalCacheDirInner(env);
}
export function opencodeGlobalConfigDir() {
    return path.join(resolveHome(), ".config", "opencode");
}
export function opencodeGlobalCacheDir() {
    if (hostCacheDirOverride)
        return hostCacheDirOverride;
    return resolveHostCacheDir();
}
export function opencodeGlobalDataDir(env = process.env) {
    return openCodeGlobalDataDir(env);
}
export function hostGlobalDataDir(env = process.env) {
    return bridgeGlobalDataDir() ?? openCodeGlobalDataDir(env);
}
export function hostPlansDir(_workspaceRoot) {
    return path.join(hostGlobalDataDir(), "plans");
}
export function slugifyWorkspacePath(workspaceRoot) {
    const resolved = path.resolve(workspaceRoot);
    return resolved.replace(/[^a-zA-Z0-9]/g, "-").split("-").filter(Boolean).join("-");
}
export function opencodeProjectDir(workspaceRoot) {
    const projectsRoot = path.join(opencodeGlobalCacheDir(), "projects");
    const slug = slugifyWorkspacePath(workspaceRoot);
    let dir = path.join(projectsRoot, slug);
    if (dir.length > 92) {
        const hash = createHash("sha256").update(dir).digest("hex").slice(0, 7);
        dir = `${dir.slice(0, Math.min(84, dir.length))}-${hash}`;
    }
    return dir;
}
export function ensureOpencodeProjectDir(workspaceRoot) {
    const resolved = path.resolve(workspaceRoot);
    const dir = opencodeProjectDir(resolved);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    trace(`project-dir: workspace=${resolved} slug=${slugifyWorkspacePath(resolved)} dir=${dir}`);
    return dir;
}
export function resolveHomeRelative(p) {
    if (p.startsWith("~/"))
        return path.join(homedir(), p.slice(2));
    return p;
}
