import { eslintCompatPlugin } from "@oxlint/plugins";

import { noBarrelFilesRule } from "./no-barrel-files.ts";
import { noDirectEnvRule } from "./no-direct-env.ts";
import { noEmDashRule } from "./no-em-dash.ts";

const projectPlugin = eslintCompatPlugin({
	meta: { name: "project" },
	rules: {
		"no-em-dash": noEmDashRule,
		"no-direct-env": noDirectEnvRule,
		"no-barrel-files": noBarrelFilesRule
	}
});

export default projectPlugin;
