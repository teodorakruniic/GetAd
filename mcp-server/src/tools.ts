import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { apiRequest } from "./api.js";

const idSchema = z.number()
    .int()
    .positive()
    .max(2147483647);

const commentSchema = z.string()
    .transform(value => value.replace(/\r\n?/g, "\n").trim())
    .refine(
        value => Array.from(value).length >= 1 &&
                 Array.from(value).length <= 500,
        "Comment must contain between 1 and 500 characters."
    )
    .refine(
        value => !value.includes("\0") &&
                 !/[\uD800-\uDFFF]/u.test(value),
        "Comment contains invalid characters."
    );

function success(data: unknown) {
    return {
        content: [
            {
                type: "text" as const,
                text: JSON.stringify(data, null, 2)
            }
        ]
    };
}

function failure(error: unknown) {
    return {
        isError: true,
        content: [
            {
                type: "text" as const,
                text: error instanceof Error
                    ? error.message
                    : "Unexpected API error."
            }
        ]
    };
}

export function registerTools(server: McpServer): void {

    // Tool 1: Read company quests
    server.registerTool(
        "list_my_quests",
        {
            description:
                "List quests owned by the authenticated GetAd company account.",
            inputSchema: {},
            annotations: {
                readOnlyHint: true,
                openWorldHint: false
            }
        },
        async () => {
            try {
                const data = await apiRequest("/quests/mine");
                return success(data);
            } catch (error) {
                return failure(error);
            }
        }
    );

    // Tool 2: Read approved submissions
    server.registerTool(
        "list_approved_submissions",
        {
            description:
                "List approved submissions for a quest owned by the authenticated company, including existing private feedback.",
            inputSchema: {
                questId: idSchema.describe("ID of the company quest")
            },
            annotations: {
                readOnlyHint: true,
                openWorldHint: false
            }
        },
        async ({ questId }) => {
            try {
                const data = await apiRequest(
                    `/quests/${questId}/submissions`
                );

                return success(data);
            } catch (error) {
                return failure(error);
            }
        }
    );

    // Tool 3: Write private submission feedback
    server.registerTool(
        "add_submission_feedback",
        {
            description:
                "Add permanent private feedback to an approved submission on a company-owned quest. Only one comment is allowed per submission. Obtain user approval before calling this tool.",
            inputSchema: {
                questId: idSchema.describe("ID of the company quest"),
                submissionId: idSchema.describe("ID of the approved submission"),
                comment: commentSchema.describe(
                    "Private feedback containing 1 to 500 characters"
                )
            },
            annotations: {
                readOnlyHint: false,
                destructiveHint: false,
                idempotentHint: false,
                openWorldHint: false
            }
        },
        async ({ questId, submissionId, comment }) => {
            try {
                const data = await apiRequest(
                    `/quests/${questId}/submissions/${submissionId}/feedback`,
                    "POST",
                    { comment }
                );

                return success(data);
            } catch (error) {
                return failure(error);
            }
        }
    );
}