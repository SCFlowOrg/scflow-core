/// <reference types="@scfloworg/module/yaml" />
/// <reference types="@scfloworg/module/markdown" />
// The entry of the bundle of the module scflow:core, built to dist/module.js
// by scripts/build-module.mjs (see docs/spec/implementation.md, Schemas
// Package). It is not compiled by tsc -b: tsconfig.module.json type-checks it.
import { defineModule, type ModuleBody } from "@scfloworg/module";
import manifest from "../module.yaml";
import actionConventions from "../docs/action-conventions.md";
import actionsReference from "../docs/reference/actions.md";
import modelInOnePage from "../docs/model-in-one-page.md";
import modelInOnePageFr from "../docs/fr/model-in-one-page.md";
import conceptsReference from "../docs/reference/concepts.md";
import namesReference from "../docs/reference/names.md";
import guidelines from "../docs/guidelines.md";
import imageToModel from "../skills/image-to-model.md";
import physicalToInformationFlows from "../skills/physical-to-information-flows.md";
import { ACTION_BODIES } from "./actions/index.js";

// A body takes the context of the action and its parameters, as an environment
// calls it (`ActionContext` of `@scfloworg/environment`), and runs the action.
// The body of a skill is the text of its file, by the name of the skill.
export default defineModule(manifest, {
  actions: ACTION_BODIES as Record<string, ModuleBody>,
  skills: { image_to_model: imageToModel, physical_to_information_flows: physicalToInformationFlows },
  guidelines,
  docs: {
    "docs/reference/concepts.md": conceptsReference,
    "docs/reference/names.md": namesReference,
    "docs/reference/actions.md": actionsReference,
    "docs/action-conventions.md": actionConventions,
    "docs/model-in-one-page.md": modelInOnePage,
    "docs/fr/model-in-one-page.md": modelInOnePageFr,
  },
});
