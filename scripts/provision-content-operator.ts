import {
  CONTENT_OPERATOR_PROVIDERS,
  CONTENT_OPERATOR_ROLES,
  type ContentOperatorProvider,
  type ContentOperatorRole,
} from "../src/lib/content-release-workflow";
import { provisionContentOperator } from "../src/server/content-operator-service";

function argument(name: string) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const providerValue = argument("--provider");
const actor = argument("--actor");
const rolesValue = argument("--roles");
const rawSubject = process.env.VEXLE_CONTENT_OPERATOR_SUBJECT;

if (!providerValue || !CONTENT_OPERATOR_PROVIDERS.includes(providerValue as ContentOperatorProvider)) {
  fail("Use --provider google|apple.");
}
if (!actor) fail("Use --actor <bounded-operational-label>.");
if (!rolesValue) fail("Use --roles editor[,reviewer,publisher].");
if (!rawSubject) {
  fail("Set VEXLE_CONTENT_OPERATOR_SUBJECT for this command only. The raw subject is never printed or stored.");
}

const roles = rolesValue.split(",");
if (
  roles.length === 0 ||
  roles.some((role) => !CONTENT_OPERATOR_ROLES.includes(role as ContentOperatorRole)) ||
  new Set(roles).size !== roles.length
) {
  fail("--roles must be a unique comma-separated subset of editor,reviewer,publisher.");
}

try {
  const result = await provisionContentOperator({
    provider: providerValue as ContentOperatorProvider,
    rawSubject,
    actor,
    roles: roles as ContentOperatorRole[],
    active: !process.argv.includes("--inactive"),
  });
  console.log(JSON.stringify({
    schemaVersion: "content-operator-provision-v1",
    operator: result,
  }, null, 2));
} catch (error) {
  fail(error instanceof Error ? error.message : "The operator could not be provisioned.");
}
