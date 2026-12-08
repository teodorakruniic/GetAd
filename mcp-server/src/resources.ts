import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

const dataModel = `
# GetAd Data Model

## User
- id: integer
- email: string
- display_name: string
- role: company | creator | admin
- is_blocked: boolean

## Company
- id: integer
- user_id: reference to User
- name: string

## Quest
- id: integer
- company_id: reference to Company
- title: string
- description: string
- requirements: string
- reward_amount: decimal
- deadline: datetime
- status: draft | in_review | open | judging | closed

## Submission
- id: integer
- quest_id: reference to Quest
- creator_id: reference to User
- title: string
- description: string
- ai_tool: string
- status: pending | approved | rejected | withdrawn

## SubmissionFeedback
- submission_id: reference to Submission (primary key)
- author_company_id: reference to Company
- comment: string (1-500 characters)
- created_at: datetime

## Relationships
- A company belongs to one user.
- A company can own multiple quests.
- A quest can contain multiple submissions.
- A creator can submit one submission per quest.
- A submission can have one feedback entry.

## Business Rules
- The agent uses a dedicated company account.
- Companies can access only their own quests through MCP tools.
- Feedback can be added only to approved submissions.
- Feedback is allowed for open, judging and closed quests.
- Feedback cannot be edited or deleted.
- Feedback is visible only to the author company and the submission creator.
- User approval is required before adding feedback.

## Recommended Workflow
1. Call list_my_quests.
2. Select the appropriate quest.
3. Call list_approved_submissions.
4. Select an approved submission without feedback.
5. Obtain user approval for the exact comment and submission.
6. Call add_submission_feedback.
`;

export function registerResources(server: McpServer): void {
    server.registerResource(
        "getad-data-model",
        "getad://data-model",
        {
            description:
                "Core entities, relationships and business rules of the GetAd application.",
            mimeType: "text/markdown"
        },
        async (uri: URL) => ({
            contents: [
                {
                    uri: uri.href,
                    mimeType: "text/markdown",
                    text: dataModel
                }
            ]
        })
    );
}