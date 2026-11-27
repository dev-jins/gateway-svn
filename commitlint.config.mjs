export default {
    extends: ["@commitlint/config-conventional"],
    rules: {
        "type-enum": [2, "always", ["feat", "fix", "chore", "docs", "refactor", "style", "ci", "perf", "test"]],
        "scope-enum": [2, "always", ["gateway", "workspace", "deps"]],
        "subject-max-length": [2, "always", 64],
    },
};
