"""Check Project Haunter mods before you open a pull request.

    python tools/check_mod.py              # every mod of this repository
    python tools/check_mod.py my-mod       # one mod (a folder at the root)

Community mods are the folders at the root of this repository; the project's own mods are in
official/ and examples/ (for reference). The game server applies the same rules when it loads the mods, and
it has the last word: this script only saves you a round trip.

Checks: mod.json (ids, switches, settings, store, links, licence), client.js syntax (with
node, if installed), assets/ (types and sizes), README.md / CHANGELOG.md sizes, "requires".
Warns about hook targets given as a bare address (they break when the game updates).
Exit code 1 when anything fails. Needs Python 3.9+ only.
"""
from __future__ import annotations

import argparse
import ast
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT_DIRS = (ROOT / "official", ROOT / "examples")   # the project's own mods

MOD_ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,47}$")
SWITCH_KEY_RE = re.compile(r"^[A-Za-z_$][A-Za-z0-9_$]{2,63}$")
SETTING_KEY_RE = re.compile(r"^[A-Za-z0-9_.-]{1,48}$")
LINK_NAME_RE = re.compile(r"^[a-z][a-z0-9_-]{1,23}$")
ASSET_PATH_RE = re.compile(r"^[A-Za-z0-9_\-./]{1,160}$")
RAW_TARGET = re.compile(r"\bm\.(?:hook|replace|native|resolve)\(\s*(0x[0-9A-Fa-f]+)")
RESERVED_IDS = {"sdk", "bundle"}
KINDS = {"toggle", "feature"}
SETTING_TYPES = {"toggle", "number", "choice", "text"}
ASSET_EXTENSIONS = {".png", ".jpg", ".jpeg", ".wav", ".json", ".txt", ".csv", ".bin"}
ASSET_MAX_FILE = 512 * 1024
ASSET_MAX_TOTAL = 1024 * 1024
DOC_MAX_BYTES = 16 * 1024


class Bad(ValueError):
    pass


def check_manifest(mod_dir: Path, community: bool) -> dict:
    try:
        raw = json.loads((mod_dir / "mod.json").read_text(encoding="utf-8"))
    except ValueError as exc:
        raise Bad(f"mod.json is not valid JSON: {exc}") from exc
    if not isinstance(raw, dict):
        raise Bad("mod.json must be an object")
    if community:
        if raw.get("server") is not None:
            raise Bad("a community mod cannot have a server part (server plugins come from the project only)")
        if not isinstance(raw.get("client"), dict):
            raise Bad("a community mod needs a 'client' part")
        if raw["client"].get("delivery", "server") != "server":
            raise Bad("a community mod is delivered by the server: remove client.delivery or set it to \"server\"")
    mod_id = str(raw.get("id", ""))
    if not MOD_ID_RE.match(mod_id) or mod_id != mod_dir.name:
        raise Bad("'id' must equal the folder name and match [a-z0-9][a-z0-9-]{1,47}")
    if mod_id in RESERVED_IDS:
        raise Bad(f"the id {mod_id!r} is reserved")
    requires = raw.get("requires") or []
    if not isinstance(requires, list) or not all(isinstance(r, str) and MOD_ID_RE.match(r) for r in requires):
        raise Bad("'requires' must be a list of mod ids")
    if mod_id in requires:
        raise Bad("a mod cannot require itself")
    client = raw.get("client")
    if client is not None:
        if not isinstance(client, dict):
            raise Bad("'client' must be an object")
        client = {"file": "client.js", "delivery": "server", "kind": "toggle", **client}
        if client["delivery"] not in {"server", "bundled"}:
            raise Bad("client.delivery must be \"server\"")
        if client["kind"] not in KINDS:
            raise Bad(f"client.kind must be one of {sorted(KINDS)}")
        if not (mod_dir / client["file"]).is_file():
            raise Bad(f"client file {client['file']} is missing")
        check_switches(client)
        check_settings(client)
    server = raw.get("server")
    if server is not None:
        if not isinstance(server, dict):
            raise Bad("'server' must be an object")
        server = {"module": "server.py", **server}
        if not (mod_dir / server["module"]).is_file():
            raise Bad(f"server module {server['module']} is missing")
    if client is None and server is None:
        raise Bad("a mod needs a 'client' part")
    if not isinstance(raw.get("config") or {}, dict):
        raise Bad("'config' must be an object")
    store = raw.get("store")
    if store not in (None, False):
        if store is not True and not isinstance(store, dict):
            raise Bad("'store' must be true or an object")
        if not client or client.get("delivery") != "server":
            raise Bad("a store mod needs a client part delivered by the server")
        for key in ("author", "category"):
            if isinstance(store, dict) and key in store and (not isinstance(store[key], str) or len(store[key]) > 48):
                raise Bad(f"store.{key} must be a short text")
    links = raw.get("links") or {}
    if not isinstance(links, dict) or len(links) > 6 or not all(
            isinstance(k, str) and LINK_NAME_RE.match(k) and isinstance(v, str) and v.startswith("https://") and len(v) <= 300
            for k, v in links.items()):
        raise Bad("'links' must map up to 6 short names (source, homepage...) to https:// URLs")
    license_ = raw.get("license", "")
    if not isinstance(license_, str) or len(license_) > 40:
        raise Bad("'license' must be a short text such as \"MIT\"")
    raw["client"], raw["server"] = client, server
    return raw


def check_switches(client: dict) -> None:
    switches = [{"key": client["key"]}] if "key" in client else []
    toggles = client.get("toggles")
    if toggles is not None:
        if client["kind"] != "toggle" or not isinstance(toggles, list) or not toggles or "key" in client:
            raise Bad("client.toggles must be a non-empty list, on a toggle mod without client.key")
        switches = toggles
    seen = set()
    for t in switches:
        if not isinstance(t, dict) or not isinstance(t.get("key"), str) or not SWITCH_KEY_RE.match(t["key"]):
            raise Bad(f"invalid switch key in {t!r}: expected an identifier such as __haunterMySwitch")
        if t["key"] in seen:
            raise Bad(f"switch {t['key']} is listed twice")
        seen.add(t["key"])


def check_settings(client: dict) -> None:
    settings = client.get("settings")
    if settings is None:
        return
    if not isinstance(settings, list):
        raise Bad("client.settings must be a list")
    seen = set()
    for s in settings:
        if not isinstance(s, dict) or not isinstance(s.get("key"), str) or not SETTING_KEY_RE.match(s["key"]):
            raise Bad(f"invalid client.settings entry {s!r}: needs a key (letters, digits, _ . -)")
        if s["key"] in seen:
            raise Bad(f"client.settings key {s['key']} is listed twice")
        seen.add(s["key"])
        kind = s.get("type", "toggle")
        if kind not in SETTING_TYPES:
            raise Bad(f"client.settings {s['key']}: type must be one of {sorted(SETTING_TYPES)}")
        if kind == "choice" and not (isinstance(s.get("options"), list) and s["options"]):
            raise Bad(f"client.settings {s['key']}: a choice needs a non-empty options list")


def check_assets(mod_dir: Path) -> list[str]:
    root = mod_dir / "assets"
    if not root.is_dir():
        return []
    out, total = [], 0
    for p in sorted(root.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(root).as_posix()
        if p.suffix.lower() not in ASSET_EXTENSIONS:
            out.append(f"assets/{rel}: left out by the server (allowed: {', '.join(sorted(ASSET_EXTENSIONS))})")
            continue
        if not ASSET_PATH_RE.match(rel):
            out.append(f"assets/{rel}: names may only use letters, digits and _ - . /")
        size = p.stat().st_size
        total += size
        if size > ASSET_MAX_FILE:
            out.append(f"assets/{rel} is {size} bytes (max {ASSET_MAX_FILE})")
    if total > ASSET_MAX_TOTAL:
        out.append(f"assets are {total} bytes in total (max {ASSET_MAX_TOTAL})")
    return out


def check_client(path: Path, node: str | None) -> list[str]:
    if node is None:
        return []
    # The game runs client.js as a function body (it may `return`): check it the same way.
    code = path.read_text(encoding="utf-8")
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as tmp:
        tmp.write("(function (m, Haunter) {\n" + code + "\n});\n")
    try:
        res = subprocess.run([node, "--check", tmp.name], capture_output=True, text=True, timeout=60)
    finally:
        Path(tmp.name).unlink(missing_ok=True)
    if res.returncode == 0:
        return []
    lines = [ln for ln in (res.stderr or res.stdout).strip().splitlines()
             if not ln.lstrip().startswith("at ") and not ln.startswith("Node.js")]
    lines = [f"{path.name}:{int(ln.rsplit(':', 1)[1]) - 1}" if ln.startswith(tmp.name) and ln.rsplit(":", 1)[1].isdigit() else ln
             for ln in lines]
    return ["client.js does not parse:\n      " + "\n      ".join(lines[:8])]


def check_server(path: Path) -> list[str]:
    try:
        tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    except SyntaxError as exc:
        return [f"{path.name}:{exc.lineno}: {exc.msg}"]
    if not any(isinstance(n, ast.FunctionDef) and n.name == "register" for n in tree.body):
        return [f"{path.name} has no register(api) function"]
    return []


def mod_dirs(base: Path) -> list[Path]:
    if not base.is_dir():
        return []
    return sorted(p for p in base.iterdir() if p.is_dir() and (p / "mod.json").is_file())


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("ids", nargs="*", help="mods to check (default: all)")
    args = ap.parse_args()
    node = shutil.which("node")
    if node is None:
        print("note: node not found, client.js syntax not checked")
    official = {d.name: d for base in PROJECT_DIRS for d in mod_dirs(base)}
    community = {d.name: d for d in mod_dirs(ROOT)}
    known = set(official) | set(community)
    wanted = set(args.ids) or known
    failed = 0
    for mod_id in sorted(wanted - known):
        print(f"FAIL {mod_id}: no folder {mod_id}/ with a mod.json")
        failed += 1
    for mod_id in sorted(wanted & known):
        is_community = mod_id in community
        mod_dir = community.get(mod_id) or official[mod_id]
        label = mod_id if is_community else f"{mod_dir.parent.name}/{mod_id}"
        problems: list[str] = []
        warnings: list[str] = []
        try:
            raw = check_manifest(mod_dir, is_community)
        except Bad as exc:
            print(f"FAIL {label}: mod.json: {exc}")
            failed += 1
            continue
        if is_community and mod_id in official:
            problems.append(f"the id {mod_id} is already used by a project mod")
        client = raw["client"]
        if client:
            client_file = mod_dir / client["file"]
            problems += check_client(client_file, node)
            problems += check_assets(mod_dir)
            for n, line in enumerate(client_file.read_text(encoding="utf-8").splitlines(), 1):
                for m in RAW_TARGET.finditer(line):
                    warnings.append(f"{client_file.name}:{n}: bare address {m.group(1)} breaks when the game "
                                    "updates: use a name target ({class, method, args})")
        if raw["server"]:
            problems += check_server(mod_dir / raw["server"]["module"])
        for req in raw.get("requires") or []:
            if req not in known:
                problems.append(f"requires {req}, which is not in this repository")
        for doc in ("README.md", "CHANGELOG.md"):
            p = mod_dir / doc
            if p.is_file() and p.stat().st_size > DOC_MAX_BYTES:
                warnings.append(f"{doc} is over {DOC_MAX_BYTES // 1024} KB: the details page will not show it")
        if is_community and not (mod_dir / "README.md").is_file():
            warnings.append("no README.md: players see it on the mod's details page")
        if problems:
            failed += 1
            print(f"FAIL {label}")
            for p in problems:
                print("    " + p)
        else:
            parts = [p for p, on in (("client", client), ("server", raw["server"])) if on]
            print(f"ok   {label} {raw.get('version', '0')} ({', '.join(parts)})")
        for w in warnings:
            print("    warn " + w)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
