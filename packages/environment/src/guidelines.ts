/**
 * The guidelines of an environment: the rules of the models of its installed
 * modules, which an AI host puts in its system prompt (see
 * `docs/environment.md`, Guidelines).
 */
import type { InstalledModule, ModuleCatalogue } from "./catalogue.js";

/** The guidelines of a module, loaded. */
export interface ModuleGuidelines {
  /** The key of the module that declares them. */
  readonly module: string;
  /** The Markdown text. */
  readonly instructions: string;
}

/** `env.guidelines`: the guidelines of the installed modules. */
export interface GuidelinesCatalogue {
  /**
   * The guidelines of the installed modules of `modules`, all of them when left
   * out, those of a module after those of its dependencies.
   */
  load(modules?: Iterable<string>): Promise<readonly ModuleGuidelines[]>;
}

export function createGuidelinesCatalogue(modules: ModuleCatalogue): GuidelinesCatalogue {
  /** The installed modules, each after its installed dependencies. */
  function ordered(): InstalledModule[] {
    const seen = new Set<string>();
    const out: InstalledModule[] = [];
    const visit = (installed: InstalledModule) => {
      if (seen.has(installed.key)) return;
      seen.add(installed.key);
      for (const { module } of installed.manifest.dependencies) {
        const dependency = modules.get(module);
        if (dependency) visit(dependency);
      }
      out.push(installed);
    };
    modules.list().forEach(visit);
    return out;
  }

  return {
    async load(keys) {
      const wanted = keys === undefined ? null : new Set(keys);
      const out: ModuleGuidelines[] = [];
      for (const installed of ordered()) {
        if (!installed.guidelines || (wanted && !wanted.has(installed.key))) continue;
        out.push(Object.freeze({ module: installed.key, instructions: await installed.guidelines() }));
      }
      return out;
    },
  };
}
