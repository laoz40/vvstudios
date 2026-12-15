import { eslintCompatPlugin } from "@oxlint/plugins";

import { noBarrelFilesRule } from "./no-barrel-files.ts";
import { noDirectEnvRule } from "./no-direct-env.ts";
import { noEmDashRule } from "./no-em-dash.ts";
import { noIntersectionTypesRule } from "./no-intersection-types.ts";
import { noUseEffectRule } from "./no-use-effect.ts";

const projectPlugin = eslintCompatPlugin({
	meta: { name: "project" },
	rules: {
		"no-em-dash": noEmDashRule,
		"no-direct-env": noDirectEnvRule,
		"no-barrel-files": noBarrelFilesRule,
		"no-intersection-types": noIntersectionTypesRule,
		"no-use-effect": noUseEffectRule
	}
});

export default projectPlugin;
