export const aliases: Record<string, string[]> = {
  qemu: ["vm", "virtual machine", "kvm guest"],
  lxc: ["container", "ct"],
  vmid: ["guest id", "vm id", "container id"],
  clone: ["copy", "duplicate", "create from template"],
  "status/start": ["start", "boot", "power on"],
  "status/stop": ["stop", "force stop", "power off"],
  "status/shutdown": ["shutdown", "graceful stop"],
  snapshot: ["checkpoint", "backup point"],
  storage: ["datastore", "volume storage"]
};

export function aliasesForPath(path: string): string[] {
  const normalized = path.replace(/^\//, "");
  const parts = normalized.split("/").map((part) => part.replace(/[{}]/g, ""));
  const found = new Set<string>();

  for (const part of parts) {
    for (const alias of aliases[part] ?? []) {
      found.add(alias);
    }
  }

  for (const [key, values] of Object.entries(aliases)) {
    if (key.includes("/") && normalized.includes(key)) {
      for (const alias of values) {
        found.add(alias);
      }
    }
  }

  return [...found];
}
